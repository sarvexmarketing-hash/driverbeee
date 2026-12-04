import crypto from 'crypto';
import { pgQuery, getPostgresPool } from '../database/postgres/connection.ts';

export type AccountType =
  | 'CUSTOMER_ACCOUNTS_RECEIVABLE'
  | 'DRIVER_ACCOUNTS_PAYABLE'
  | 'PLATFORM_REVENUE'
  | 'TAX_LIABILITY'
  | 'BOOKING_FEE_REVENUE'
  | 'DISCOUNT_EXPENSE'
  | 'CORPORATE_ACCOUNTS_RECEIVABLE'
  | 'REFUND_EXPENSE'
  | 'WALLET_HOLDING';

export type EntryType =
  | 'FARE_CHARGE'
  | 'BOOKING_FEE'
  | 'TAX'
  | 'DISCOUNT'
  | 'PROMOTION'
  | 'DRIVER_EARNING'
  | 'DRIVER_COMMISSION'
  | 'CORPORATE_CHARGE'
  | 'REFUND'
  | 'PARTIAL_REFUND'
  | 'CANCELLATION_FEE'
  | 'PAYOUT'
  | 'PAYOUT_REVERSAL'
  | 'ADJUSTMENT'
  | 'WALLET_CREDIT'
  | 'WALLET_DEBIT';

export interface LedgerEntryInput {
  bookingId?: string | null;
  organizationId?: string | null;
  userId?: string | null;
  driverId?: string | null;
  accountType: AccountType;
  entryType: EntryType;
  direction: 'DEBIT' | 'CREDIT';
  amount: number;
  currency?: string;
  idempotencyKey?: string | null;
  referenceId?: string | null;
  periodCode?: string;
  description?: string;
}

export interface FinalizeRideParams {
  bookingId: string;
  grossFare: number;
  taxAmount?: number;
  bookingFee?: number;
  discountAmount?: number;
  customerId?: string;
  driverId?: string;
  organizationId?: string;
  isCorporate?: boolean;
}

// ─────────────────────────────────────────────────────────────────────────────
// 1. AUTHORITATIVE LEDGER JOURNAL RECORDER
// ─────────────────────────────────────────────────────────────────────────────

export async function recordLedgerTransaction(input: LedgerEntryInput): Promise<any> {
  await getPostgresPool();
  const period = input.periodCode || new Date().toISOString().slice(0, 7);

  // Check accounting period status
  const periodRes = await pgQuery(`
    SELECT status FROM financial_accounting_periods WHERE period_code = $1;
  `, [period]);

  if (periodRes.rows.length > 0 && periodRes.rows[0].status === 'CLOSED') {
    throw new Error(`Financial Operation Blocked: Accounting period '${period}' is closed. Compensating transactions required.`);
  }

  // Idempotency check
  if (input.idempotencyKey) {
    const existing = await pgQuery(`
      SELECT * FROM authoritative_ledger WHERE idempotency_key = $1;
    `, [input.idempotencyKey]);

    if (existing.rows.length > 0) {
      return existing.rows[0];
    }
  }

  const id = `ledg_${crypto.randomUUID()}`;
  const amount = Math.round(Number(input.amount) * 100) / 100;

  const res = await pgQuery(`
    INSERT INTO authoritative_ledger (
      id, booking_id, organization_id, user_id, driver_id, account_type,
      entry_type, direction, amount, currency, status, idempotency_key,
      reference_id, period_code, description, finalized_at
    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, 'FINALIZED', $11, $12, $13, $14, CURRENT_TIMESTAMP)
    ON CONFLICT (idempotency_key) DO UPDATE SET status = EXCLUDED.status
    RETURNING *;
  `, [
    id,
    input.bookingId || null,
    input.organizationId || null,
    input.userId || null,
    input.driverId || null,
    input.accountType,
    input.entryType,
    input.direction,
    amount,
    input.currency || 'INR',
    input.idempotencyKey || null,
    input.referenceId || null,
    period,
    input.description || null,
  ]);

  return res.rows[0];
}

// ─────────────────────────────────────────────────────────────────────────────
// 2. RIDE FINANCIAL FINALIZATION (IDEMPOTENT & BALANCED)
// ─────────────────────────────────────────────────────────────────────────────

export async function finalizeRideFinancials(params: FinalizeRideParams): Promise<any> {
  await getPostgresPool();
  const bookingId = params.bookingId;
  const grossFare = Math.round(Number(params.grossFare) * 100) / 100;
  const bookingFee = Math.round(Number(params.bookingFee ?? 25.00) * 100) / 100;
  const taxAmount = Math.round(Number(params.taxAmount ?? grossFare * 0.05) * 100) / 100; // 5% GST
  const discount = Math.round(Number(params.discountAmount ?? 0.00) * 100) / 100;

  const netCustomerCharge = Math.round((grossFare + bookingFee + taxAmount - discount) * 100) / 100;
  const driverRate = 0.85; // 85%
  const platformRate = 0.15; // 15%

  const driverGrossEarnings = Math.round(grossFare * driverRate * 100) / 100;
  const platformCommission = Math.round(grossFare * platformRate * 100) / 100;
  const driverNetEarnings = driverGrossEarnings;

  const driverbeeTotalRevenue = Math.round((platformCommission + bookingFee) * 100) / 100;

  // Idempotency: check if already finalized
  const existingFinal = await pgQuery(`
    SELECT * FROM authoritative_ledger 
    WHERE booking_id = $1 AND entry_type = 'FARE_CHARGE';
  `, [bookingId]);

  if (existingFinal.rows.length > 0) {
    return {
      alreadyFinalized: true,
      bookingId,
      grossFare,
      driverEarnings: driverNetEarnings,
      platformFee: driverbeeTotalRevenue,
    };
  }

  const period = new Date().toISOString().slice(0, 7);

  // 1. Customer / Corporate Charge
  const receivableAccount = params.isCorporate
    ? 'CORPORATE_ACCOUNTS_RECEIVABLE'
    : 'CUSTOMER_ACCOUNTS_RECEIVABLE';

  await recordLedgerTransaction({
    bookingId,
    organizationId: params.organizationId,
    userId: params.customerId,
    driverId: params.driverId,
    accountType: receivableAccount,
    entryType: params.isCorporate ? 'CORPORATE_CHARGE' : 'FARE_CHARGE',
    direction: 'DEBIT',
    amount: netCustomerCharge,
    idempotencyKey: `charge_${bookingId}`,
    periodCode: period,
    description: `Ride fare charge for booking #${bookingId}`,
  });

  // 2. Tax Liability
  if (taxAmount > 0) {
    await recordLedgerTransaction({
      bookingId,
      accountType: 'TAX_LIABILITY',
      entryType: 'TAX',
      direction: 'CREDIT',
      amount: taxAmount,
      idempotencyKey: `tax_${bookingId}`,
      periodCode: period,
      description: `5% GST liability on booking #${bookingId}`,
    });
  }

  // 3. Booking Fee
  if (bookingFee > 0) {
    await recordLedgerTransaction({
      bookingId,
      accountType: 'BOOKING_FEE_REVENUE',
      entryType: 'BOOKING_FEE',
      direction: 'CREDIT',
      amount: bookingFee,
      idempotencyKey: `fee_${bookingId}`,
      periodCode: period,
      description: `Platform service booking fee for #${bookingId}`,
    });
  }

  // 4. Discount Expense (if applied)
  if (discount > 0) {
    await recordLedgerTransaction({
      bookingId,
      accountType: 'DISCOUNT_EXPENSE',
      entryType: 'DISCOUNT',
      direction: 'DEBIT',
      amount: discount,
      idempotencyKey: `disc_${bookingId}`,
      periodCode: period,
      description: `Promotional coupon discount absorbed by platform`,
    });
  }

  // 5. Driver Accounts Payable (85% Net Earning)
  if (params.driverId) {
    await recordLedgerTransaction({
      bookingId,
      driverId: params.driverId,
      accountType: 'DRIVER_ACCOUNTS_PAYABLE',
      entryType: 'DRIVER_EARNING',
      direction: 'CREDIT',
      amount: driverNetEarnings,
      idempotencyKey: `driver_earn_${bookingId}`,
      periodCode: period,
      description: `Authoritative 85% driver earnings on booking #${bookingId}`,
    });
  }

  // 6. Platform Commission Revenue (15%)
  await recordLedgerTransaction({
    bookingId,
    accountType: 'PLATFORM_REVENUE',
    entryType: 'DRIVER_COMMISSION',
    direction: 'CREDIT',
    amount: platformCommission,
    idempotencyKey: `comm_${bookingId}`,
    periodCode: period,
    description: `15% platform take-rate revenue on booking #${bookingId}`,
  });

  return {
    alreadyFinalized: false,
    bookingId,
    grossFare,
    bookingFee,
    taxAmount,
    discountAmount: discount,
    customerPaid: netCustomerCharge,
    driverGrossEarnings,
    driverNetEarnings,
    driverCommission: platformCommission,
    driverbeeTotalRevenue,
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// 3. SAFE REFUNDS ENGINE (ANTI-OVER-REFUND)
// ─────────────────────────────────────────────────────────────────────────────

export async function processRefund(params: {
  bookingId: string;
  amount: number;
  reason: string;
  adminId?: string;
  fullRefund?: boolean;
}): Promise<any> {
  await getPostgresPool();
  const bookingId = params.bookingId;
  const requestedAmount = Math.round(Number(params.amount) * 100) / 100;

  if (requestedAmount <= 0) {
    throw new Error('Refund amount must be strictly greater than zero');
  }

  // Fetch all prior charges and refunds for this booking
  const chargesRes = await pgQuery(`
    SELECT COALESCE(SUM(amount), 0) as total_charged
    FROM authoritative_ledger
    WHERE booking_id = $1 AND (entry_type = 'FARE_CHARGE' OR entry_type = 'CORPORATE_CHARGE');
  `, [bookingId]);

  const priorRefundsRes = await pgQuery(`
    SELECT COALESCE(SUM(amount), 0) as total_refunded
    FROM authoritative_ledger
    WHERE booking_id = $1 AND (entry_type = 'REFUND' OR entry_type = 'PARTIAL_REFUND');
  `, [bookingId]);

  const totalCharged = Number(chargesRes.rows[0]?.total_charged || 0);
  const totalPriorRefunded = Number(priorRefundsRes.rows[0]?.total_refunded || 0);
  const maxRefundable = Math.round((totalCharged - totalPriorRefunded) * 100) / 100;

  if (maxRefundable <= 0) {
    throw new Error(`Refund rejected: Booking #${bookingId} has already been fully refunded`);
  }

  if (requestedAmount > maxRefundable) {
    throw new Error(`Refund rejected: Requested ₹${requestedAmount.toFixed(2)} exceeds maximum refundable balance of ₹${maxRefundable.toFixed(2)}`);
  }

  const refundId = `ref_${crypto.randomUUID()}`;
  const period = new Date().toISOString().slice(0, 7);
  const isFull = params.fullRefund || requestedAmount === maxRefundable;

  // Look up or establish payment reference for refund
  const paymentRes = await pgQuery(`SELECT id FROM payments WHERE booking_id = $1 LIMIT 1;`, [bookingId]);
  const paymentId = paymentRes.rows[0]?.id || null;

  // Insert into refunds table
  await pgQuery(`
    INSERT INTO refunds (id, payment_id, booking_id, amount, reason, status, created_at)
    VALUES ($1, $2, $3, $4, $5, 'processed', CURRENT_TIMESTAMP);
  `, [refundId, paymentId, bookingId, requestedAmount, params.reason]);

  // Compensating transaction in Authoritative Ledger
  const ledgerTx = await recordLedgerTransaction({
    bookingId,
    accountType: 'REFUND_EXPENSE',
    entryType: isFull ? 'REFUND' : 'PARTIAL_REFUND',
    direction: 'CREDIT',
    amount: requestedAmount,
    referenceId: refundId,
    idempotencyKey: `refund_${refundId}`,
    periodCode: period,
    description: `Refund processed: ${params.reason}`,
  });

  return {
    success: true,
    refundId,
    amount: requestedAmount,
    remainingBalance: Math.round((maxRefundable - requestedAmount) * 100) / 100,
    ledgerTransactionId: ledgerTx.id,
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// 4. ACCOUNTING PERIOD MANAGEMENT
// ─────────────────────────────────────────────────────────────────────────────

export async function closeAccountingPeriod(periodCode: string, adminId: string): Promise<any> {
  await getPostgresPool();
  const res = await pgQuery(`
    UPDATE financial_accounting_periods
    SET status = 'CLOSED', closed_at = CURRENT_TIMESTAMP, closed_by = $1
    WHERE period_code = $2 AND status = 'OPEN'
    RETURNING *;
  `, [adminId, periodCode]);

  if (res.rows.length === 0) {
    throw new Error(`Period '${periodCode}' not found or already closed`);
  }

  return res.rows[0];
}

export async function reopenAccountingPeriod(periodCode: string, adminId: string, reason: string): Promise<any> {
  await getPostgresPool();
  if (!reason || reason.trim().length < 5) {
    throw new Error('Mandatory justification required to reopen closed accounting period');
  }

  const res = await pgQuery(`
    UPDATE financial_accounting_periods
    SET status = 'OPEN', reopened_at = CURRENT_TIMESTAMP, reopened_by = $1
    WHERE period_code = $2 AND status = 'CLOSED'
    RETURNING *;
  `, [adminId, periodCode]);

  if (res.rows.length === 0) {
    throw new Error(`Period '${periodCode}' not found or already open`);
  }

  return res.rows[0];
}

export async function getLedgerByBooking(bookingId: string): Promise<any[]> {
  await getPostgresPool();
  const res = await pgQuery(`
    SELECT * FROM authoritative_ledger
    WHERE booking_id = $1
    ORDER BY created_at ASC;
  `, [bookingId]);
  return res.rows;
}

export async function getFinancialSummary(periodCode?: string): Promise<any> {
  await getPostgresPool();
  const period = periodCode || new Date().toISOString().slice(0, 7);

  const res = await pgQuery(`
    SELECT 
      COALESCE(SUM(amount) FILTER (WHERE entry_type = 'FARE_CHARGE' OR entry_type = 'CORPORATE_CHARGE'), 0) as total_gmv,
      COALESCE(SUM(amount) FILTER (WHERE entry_type = 'DRIVER_EARNING'), 0) as total_driver_earnings,
      COALESCE(SUM(amount) FILTER (WHERE entry_type = 'DRIVER_COMMISSION'), 0) as platform_commission,
      COALESCE(SUM(amount) FILTER (WHERE entry_type = 'BOOKING_FEE'), 0) as total_booking_fees,
      COALESCE(SUM(amount) FILTER (WHERE entry_type = 'TAX'), 0) as total_tax_collected,
      COALESCE(SUM(amount) FILTER (WHERE entry_type = 'REFUND' OR entry_type = 'PARTIAL_REFUND'), 0) as total_refunds
    FROM authoritative_ledger
    WHERE period_code = $1;
  `, [period]);

  const row = res.rows[0] || {};
  const gmv = Number(row.total_gmv || 0);
  const driverEarnings = Number(row.total_driver_earnings || 0);
  const comm = Number(row.platform_commission || 0);
  const fees = Number(row.total_booking_fees || 0);
  const tax = Number(row.total_tax_collected || 0);
  const refunds = Number(row.total_refunds || 0);
  const netRevenue = comm + fees - refunds;

  return {
    period,
    grossMerchandiseValue: gmv,
    driverEarnings,
    platformCommission: comm,
    bookingFees: fees,
    taxCollected: tax,
    refundsIssued: refunds,
    netDriverbeeRevenue: netRevenue,
  };
}
