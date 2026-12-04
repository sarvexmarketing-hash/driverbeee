import crypto from 'crypto';
import { pgQuery, getPostgresPool } from '../database/postgres/connection.ts';
import { logCorporateAudit } from './corporateService.ts';

export interface ReconciliationResult {
  runId: string;
  totalBookingsChecked: number;
  totalGmvChecked: number;
  balancedCount: number;
  exceptionCount: number;
  exceptions: any[];
}

export async function runFinancialReconciliation(): Promise<ReconciliationResult> {
  await getPostgresPool();
  const runId = `rec_${crypto.randomUUID()}`;

  // Insert reconciliation run record first to satisfy foreign keys
  await pgQuery(`
    INSERT INTO financial_reconciliation_runs (
      id, run_type, total_bookings_checked, total_gmv_checked, balanced_count, exception_count, status
    ) VALUES ($1, 'AUTOMATED_DAILY', 0, 0, 0, 0, 'IN_PROGRESS');
  `, [runId]);

  // 1. Fetch all completed bookings
  const bookingsRes = await pgQuery(`
    SELECT b.*, cr.final_corporate_charge
    FROM bookings b
    LEFT JOIN corporate_rides cr ON cr.booking_id = b.id
    WHERE b.status = 'completed' OR b.status = 'RIDE_COMPLETED'
    ORDER BY b.created_at DESC
    LIMIT 200;
  `);

  const bookings = bookingsRes.rows;
  let totalGmv = 0;
  let balancedCount = 0;
  let exceptionCount = 0;
  const newExceptions: any[] = [];

  for (const b of bookings) {
    const fare = Number(b.actual_fare || b.estimated_fare || 0);
    totalGmv += fare;

    // A. Check for ledger entries
    const ledgerRes = await pgQuery(`
      SELECT * FROM authoritative_ledger WHERE booking_id = $1;
    `, [b.id]);

    const entries = ledgerRes.rows;

    if (entries.length === 0) {
      // Exception: Missing ledger entries
      const exId = `ex_${crypto.randomUUID()}`;
      await pgQuery(`
        INSERT INTO financial_exceptions (
          id, booking_id, reconciliation_run_id, exception_type, expected_amount,
          actual_amount, discrepancy_amount, severity, status, resolution_notes
        ) VALUES ($1, $2, $3, 'MISSING_LEDGER_ENTRY', $4, 0.00, $4, 'HIGH', 'OPEN', 'Booking completed but no authoritative ledger record found')
        ON CONFLICT DO NOTHING;
      `, [exId, b.id, runId, fare]);

      exceptionCount++;
      newExceptions.push({ bookingId: b.id, type: 'MISSING_LEDGER_ENTRY', discrepancy: fare });
      continue;
    }

    // B. Check for amount mismatch
    const chargeEntry = entries.find(e => e.entry_type === 'FARE_CHARGE' || e.entry_type === 'CORPORATE_CHARGE');
    if (chargeEntry) {
      // In our ledger, netCustomerCharge = grossFare + bookingFee + tax - discount
      // Fare component should correspond to gross fare
      const ledgerAmount = Number(chargeEntry.amount);
      if (Math.abs(ledgerAmount - fare) > 100.0) { // Discrepancy beyond fee/tax buffer
        const exId = `ex_${crypto.randomUUID()}`;
        const discrepancy = Math.abs(ledgerAmount - fare);
        await pgQuery(`
          INSERT INTO financial_exceptions (
            id, booking_id, reconciliation_run_id, exception_type, expected_amount,
            actual_amount, discrepancy_amount, severity, status, resolution_notes
          ) VALUES ($1, $2, $3, 'AMOUNT_MISMATCH', $4, $5, $6, 'MEDIUM', 'OPEN', 'Fare in booking differs significantly from authoritative ledger charge')
          ON CONFLICT DO NOTHING;
        `, [exId, b.id, runId, fare, ledgerAmount, discrepancy]);

        exceptionCount++;
        newExceptions.push({ bookingId: b.id, type: 'AMOUNT_MISMATCH', discrepancy });
        continue;
      }
    }

    // C. Check corporate reconciliation if corporate ride
    if (b.final_corporate_charge && chargeEntry) {
      const corpCharge = Number(b.final_corporate_charge);
      const ledgerCharge = Number(chargeEntry.amount);
      if (Math.abs(corpCharge - ledgerCharge) > 5.0) {
        const exId = `ex_${crypto.randomUUID()}`;
        const discrepancy = Math.abs(corpCharge - ledgerCharge);
        await pgQuery(`
          INSERT INTO financial_exceptions (
            id, booking_id, reconciliation_run_id, exception_type, expected_amount,
            actual_amount, discrepancy_amount, severity, status, resolution_notes
          ) VALUES ($1, $2, $3, 'INVOICE_MISMATCH', $4, $5, $6, 'HIGH', 'OPEN', 'Corporate ride ledger does not match final corporate charge')
          ON CONFLICT DO NOTHING;
        `, [exId, b.id, runId, corpCharge, ledgerCharge, discrepancy]);

        exceptionCount++;
        newExceptions.push({ bookingId: b.id, type: 'INVOICE_MISMATCH', discrepancy });
        continue;
      }
    }

    balancedCount++;
  }

  // Update reconciliation run record with final results
  await pgQuery(`
    UPDATE financial_reconciliation_runs
    SET total_bookings_checked = $2, total_gmv_checked = $3, balanced_count = $4, exception_count = $5, status = 'COMPLETED'
    WHERE id = $1;
  `, [runId, bookings.length, totalGmv, balancedCount, exceptionCount]);

  return {
    runId,
    totalBookingsChecked: bookings.length,
    totalGmvChecked: Math.round(totalGmv * 100) / 100,
    balancedCount,
    exceptionCount,
    exceptions: newExceptions,
  };
}

export async function resolveFinancialException(
  exceptionId: string,
  params: { action: 'RESOLVE' | 'IGNORE'; reason: string; adminId?: string }
): Promise<any> {
  await getPostgresPool();
  if (!params.reason || params.reason.trim().length < 5) {
    throw new Error('Mandatory resolution explanation required');
  }

  const newStatus = params.action === 'RESOLVE' ? 'RESOLVED' : 'IGNORED_WITH_REASON';

  const res = await pgQuery(`
    UPDATE financial_exceptions
    SET status = $1, resolution_notes = $2, resolved_by = $3, resolved_at = CURRENT_TIMESTAMP
    WHERE id = $4
    RETURNING *;
  `, [newStatus, params.reason.trim(), params.adminId || 'admin_finance', exceptionId]);

  if (res.rows.length === 0) {
    throw new Error(`Financial exception #${exceptionId} not found`);
  }

  return res.rows[0];
}

export async function listFinancialExceptions(filter: {
  status?: string;
  severity?: string;
  limit?: number;
  offset?: number;
} = {}): Promise<{ total: number; exceptions: any[] }> {
  await getPostgresPool();
  let query = `
    SELECT fe.*, b.customer_name, b.pickup_address, b.drop_address, b.pickup_date
    FROM financial_exceptions fe
    LEFT JOIN bookings b ON b.id = fe.booking_id
    WHERE 1=1
  `;
  const params: any[] = [];

  if (filter.status && filter.status !== 'ALL') {
    params.push(filter.status);
    query += ` AND fe.status = $${params.length}`;
  }

  if (filter.severity && filter.severity !== 'ALL') {
    params.push(filter.severity);
    query += ` AND fe.severity = $${params.length}`;
  }

  query += ` ORDER BY fe.created_at DESC LIMIT ${filter.limit || 50} OFFSET ${filter.offset || 0};`;

  const res = await pgQuery(query, params);
  const countRes = await pgQuery(`SELECT COUNT(*) as total FROM financial_exceptions;`);

  return {
    total: parseInt(countRes.rows[0]?.total || '0', 10),
    exceptions: res.rows,
  };
}
