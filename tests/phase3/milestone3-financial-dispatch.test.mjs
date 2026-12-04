import { test, describe, before } from 'node:test';
import assert from 'node:assert/strict';
import { getPostgresPool, pgQuery } from '../../src/database/postgres/connection.ts';
import {
  recordLedgerTransaction,
  finalizeRideFinancials,
  processRefund,
  closeAccountingPeriod,
  reopenAccountingPeriod,
  getLedgerByBooking,
  getFinancialSummary,
} from '../../src/services/authoritativeLedgerService.ts';
import {
  runFinancialReconciliation,
  resolveFinancialException,
  listFinancialExceptions,
} from '../../src/services/financialReconciliationService.ts';
import {
  findEligibleDispatchCandidates,
  createDispatchOffer,
  handleOfferTimeoutOrReject,
  getDispatchHistory,
  calculateZoneDemandSupplyMetrics,
  forecastZoneDemand,
  getActiveDispatchConfig,
  updateDispatchConfig,
} from '../../src/services/advancedDispatchService.ts';
import {
  calculateDriverEconomics,
  forecastDriverEarnings,
} from '../../src/services/driverEconomicsService.ts';
import {
  createBooking,
  acceptBookingByDriver,
  updateBookingStatus,
  getBookingById,
} from '../../src/database/postgres/repositories/bookingRepository.ts';
import {
  requestDriverPayout,
  updateDriverPayoutStatus,
  getOrCreateWallet,
} from '../../src/database/postgres/repositories/walletRepository.ts';
import { createCorporateOrganization, linkCorporateRide } from '../../src/services/corporateService.ts';

describe('DriverBee Phase 3 — Milestone 3: Financial Reconciliation + Advanced Dispatch + Driver Economics', () => {
  before(async () => {
    await getPostgresPool();

    // Seed test users and driver profiles
    await pgQuery(`
      INSERT INTO users (id, full_name, phone, email, role)
      VALUES 
        ('m3_cust_1', 'Bhavana Rao', '+91 98480 55111', 'bhavana@example.com', 'customer'),
        ('m3_driver_1', 'Ramesh Varma', '+91 98480 55222', 'ramesh.v@driverbee.in', 'driver'),
        ('m3_driver_2', 'Suresh Kumar', '+91 98480 55333', 'suresh.k@driverbee.in', 'driver'),
        ('m3_driver_ineligible', 'Unverified Boy', '+91 98480 55444', 'unverified@driverbee.in', 'driver')
      ON CONFLICT (id) DO UPDATE SET full_name = EXCLUDED.full_name;

      INSERT INTO driver_profiles (id, user_id, rating, trips_count, today_earnings, lifetime_earnings, is_on_duty)
      VALUES 
        ('dp_m3_1', 'm3_driver_1', 4.95, 24, 1850.00, 48000.00, true),
        ('dp_m3_2', 'm3_driver_2', 4.80, 15, 1200.00, 31000.00, true),
        ('dp_m3_3', 'm3_driver_ineligible', 4.00, 1, 0.00, 0.00, true)
      ON CONFLICT (id) DO NOTHING;

      INSERT INTO driver_applications (id, user_id, full_name, phone, city, state, status)
      VALUES 
        ('da_m3_1', 'm3_driver_1', 'Ramesh Varma', '+91 98480 55222', 'Warangal', 'Telangana', 'APPROVED'),
        ('da_m3_2', 'm3_driver_2', 'Suresh Kumar', '+91 98480 55333', 'Warangal', 'Telangana', 'APPROVED'),
        ('da_m3_3', 'm3_driver_ineligible', 'Unverified Boy', '+91 98480 55444', 'Warangal', 'Telangana', 'REJECTED')
      ON CONFLICT (id) DO NOTHING;

      INSERT INTO bookings (id, customer_id, customer_name, trip_type, status, pickup_address, pickup_date, pickup_time, estimated_fare, created_at)
      VALUES 
        ('DB-M3-TX-1', 'm3_cust_1', 'Bhavana Rao', 'city', 'completed', 'Warangal', '2026-11-26', '10:00 AM', 520.00, CURRENT_TIMESTAMP),
        ('DB-M3-FINAL-1', 'm3_cust_1', 'Bhavana Rao', 'city', 'completed', 'Warangal', '2026-11-26', '10:00 AM', 500.00, CURRENT_TIMESTAMP),
        ('DB-M3-REFUND-TEST', 'm3_cust_1', 'Bhavana Rao', 'city', 'completed', 'Warangal', '2026-11-26', '10:00 AM', 600.00, CURRENT_TIMESTAMP)
      ON CONFLICT (id) DO NOTHING;
    `);
  });

  // ───────────────────────────────────────────────────────────────────────────
  // 1. AUTHORITATIVE FINANCIAL LEDGER & IDEMPOTENCY
  // ───────────────────────────────────────────────────────────────────────────
  describe('1. Authoritative Financial Ledger & Idempotency', () => {
    test('records transaction journal entry with idempotency protection', async () => {
      const tx1 = await recordLedgerTransaction({
        bookingId: 'DB-M3-TX-1',
        accountType: 'CUSTOMER_ACCOUNTS_RECEIVABLE',
        entryType: 'FARE_CHARGE',
        direction: 'DEBIT',
        amount: 520.00,
        idempotencyKey: 'idem_m3_tx1',
        description: 'Ride fare charge test',
      });

      assert.ok(tx1.id.startsWith('ledg_'));
      assert.equal(Number(tx1.amount), 520.00);
      assert.equal(tx1.entry_type, 'FARE_CHARGE');

      // Duplicate submission returns existing record without creating duplicate
      const tx2 = await recordLedgerTransaction({
        bookingId: 'DB-M3-TX-1',
        accountType: 'CUSTOMER_ACCOUNTS_RECEIVABLE',
        entryType: 'FARE_CHARGE',
        direction: 'DEBIT',
        amount: 520.00,
        idempotencyKey: 'idem_m3_tx1',
      });

      assert.equal(tx2.id, tx1.id);
    });

    test('finalizes ride financials with 85/15 split, booking fee, and 5% GST', async () => {
      const finalResult = await finalizeRideFinancials({
        bookingId: 'DB-M3-FINAL-1',
        grossFare: 500.00,
        bookingFee: 20.00,
        taxAmount: 25.00, // 5% GST on 500
        discountAmount: 45.00,
        customerId: 'm3_cust_1',
        driverId: 'm3_driver_1',
      });

      assert.equal(finalResult.alreadyFinalized, false);
      assert.equal(finalResult.grossFare, 500.00);
      // Net customer charge = 500 + 20 + 25 - 45 = 500
      assert.equal(finalResult.customerPaid, 500.00);
      // Driver 85% = 425
      assert.equal(finalResult.driverNetEarnings, 425.00);
      // Platform 15% = 75
      assert.equal(finalResult.driverCommission, 75.00);

      // Verify entries in authoritative ledger
      const entries = await getLedgerByBooking('DB-M3-FINAL-1');
      assert.ok(entries.length >= 4);

      // Calling finalize again is strictly idempotent
      const secondCall = await finalizeRideFinancials({
        bookingId: 'DB-M3-FINAL-1',
        grossFare: 500.00,
      });
      assert.equal(secondCall.alreadyFinalized, true);
    });
  });

  // ───────────────────────────────────────────────────────────────────────────
  // 2. SAFE REFUND ENGINE & OVER-REFUND PREVENTION
  // ───────────────────────────────────────────────────────────────────────────
  describe('2. Safe Refunds & Over-Refund Prevention', () => {
    before(async () => {
      // Create ledger charge of 600 for refund testing
      await recordLedgerTransaction({
        bookingId: 'DB-M3-REFUND-TEST',
        accountType: 'CUSTOMER_ACCOUNTS_RECEIVABLE',
        entryType: 'FARE_CHARGE',
        direction: 'DEBIT',
        amount: 600.00,
        idempotencyKey: 'idem_m3_ref_charge',
      });
    });

    test('executes partial refund safely', async () => {
      const ref = await processRefund({
        bookingId: 'DB-M3-REFUND-TEST',
        amount: 200.00,
        reason: 'Customer delay compensation',
      });

      assert.equal(ref.success, true);
      assert.equal(ref.amount, 200.00);
      assert.equal(ref.remainingBalance, 400.00);
    });

    test('strictly prevents refund exceeding net customer payment', async () => {
      // Remaining is 400, attempting to refund 500 must fail
      await assert.rejects(
        async () => {
          await processRefund({
            bookingId: 'DB-M3-REFUND-TEST',
            amount: 500.00,
            reason: 'Excessive refund attempt',
          });
        },
        /Refund rejected: Requested ₹500.00 exceeds maximum refundable balance/
      );
    });
  });

  // ───────────────────────────────────────────────────────────────────────────
  // 3. ACCOUNTING PERIOD MANAGEMENT
  // ───────────────────────────────────────────────────────────────────────────
  describe('3. Accounting Period Controls', () => {
    test('closes accounting period and blocks new mutations', async () => {
      // Create separate period for test
      await pgQuery(`
        INSERT INTO financial_accounting_periods (id, period_code, start_date, end_date, status)
        VALUES ('period_test_closed', '2026-10', '2026-10-01', '2026-10-31', 'OPEN')
        ON CONFLICT (period_code) DO NOTHING;
      `);

      const closed = await closeAccountingPeriod('2026-10', 'admin_cfo');
      assert.equal(closed.status, 'CLOSED');

      // Attempting to record transaction in closed period must be rejected
      await assert.rejects(
        async () => {
          await recordLedgerTransaction({
            bookingId: 'DB-CLOSED-TEST',
            accountType: 'CUSTOMER_ACCOUNTS_RECEIVABLE',
            entryType: 'FARE_CHARGE',
            direction: 'DEBIT',
            amount: 100.00,
            periodCode: '2026-10',
          });
        },
        /Financial Operation Blocked: Accounting period '2026-10' is closed/
      );
    });

    test('reopens closed accounting period with mandatory audit justification', async () => {
      const reopened = await reopenAccountingPeriod('2026-10', 'admin_cfo', 'Authorized statutory audit reconciliation adjustments');
      assert.equal(reopened.status, 'OPEN');
    });
  });

  // ───────────────────────────────────────────────────────────────────────────
  // 4. FINANCIAL RECONCILIATION ENGINE & EXCEPTION QUEUE
  // ───────────────────────────────────────────────────────────────────────────
  describe('4. Financial Reconciliation Engine & Exceptions', () => {
    test('reconciles completed bookings and flags exceptions', async () => {
      // Create completed booking WITHOUT ledger entry to test discrepancy detection
      const orphanBookingId = `DB-ORPHAN-${Math.floor(1000 + Math.random() * 9000)}`;
      await createBooking({
        id: orphanBookingId,
        customer_id: 'm3_cust_1',
        customer_name: 'Bhavana Rao',
        trip_type: 'city',
        status: 'completed',
        pickup_address: 'Hanamkonda',
        pickup_date: '2026-11-26',
        pickup_time: '10:00 AM',
        estimated_fare: 450.00,
      });

      const recResult = await runFinancialReconciliation();
      assert.ok(recResult.runId.startsWith('rec_'));
      assert.ok(recResult.totalBookingsChecked >= 1);
      assert.ok(recResult.exceptionCount >= 1);

      // Verify exception was queued
      const exceptionsRes = await listFinancialExceptions({ status: 'OPEN' });
      assert.ok(exceptionsRes.exceptions.some(e => e.booking_id === orphanBookingId));
    });

    test('resolves financial exception with audited explanation', async () => {
      const openExceptions = await listFinancialExceptions({ status: 'OPEN' });
      const ex = openExceptions.exceptions[0];

      const resolved = await resolveFinancialException(ex.id, {
        action: 'RESOLVE',
        reason: 'Investigated by finance team. Compensating ledger entry confirmed.',
        adminId: 'admin_finance_lead',
      });

      assert.equal(resolved.status, 'RESOLVED');
      assert.equal(resolved.resolved_by, 'admin_finance_lead');
    });
  });

  // ───────────────────────────────────────────────────────────────────────────
  // 5. DRIVER PAYOUT LIFECYCLE
  // ───────────────────────────────────────────────────────────────────────────
  describe('5. Driver Payout Lifecycle', () => {
    let payoutId;

    test('requests driver payout and debits wallet', async () => {
      // Credit driver wallet first
      await pgQuery(`
        INSERT INTO wallets (id, user_id, balance)
        VALUES ('w_m3_drv1', 'm3_driver_1', 2000.00)
        ON CONFLICT (user_id) DO UPDATE SET balance = 2000.00;
      `);

      const pResult = await requestDriverPayout({
        driverId: 'm3_driver_1',
        amount: 800.00,
        payoutMethod: 'upi',
        payoutAccount: 'ramesh.v@okaxis',
      });

      assert.equal(pResult.success, true);
      assert.ok(pResult.payoutId);
      payoutId = pResult.payoutId;

      // Balance reduced from 2000 to 1200
      const w = await getOrCreateWallet('m3_driver_1');
      assert.equal(Number(w.balance), 1200.00);
    });

    test('completes driver payout successfully', async () => {
      const compRes = await updateDriverPayoutStatus({
        payoutId,
        status: 'completed',
        referenceId: 'UPI-REF-99887766',
      });

      assert.equal(compRes.success, true);
    });
  });

  // ───────────────────────────────────────────────────────────────────────────
  // 6. ADVANCED DISPATCH ENGINE & WATERFALL RETRIES
  // ───────────────────────────────────────────────────────────────────────────
  describe('6. Advanced Dispatch & Waterfall Retries', () => {
    test('enforces driver KYC gate: filters out unverified/suspended drivers', async () => {
      const candidates = await findEligibleDispatchCandidates(17.9689, 79.5941, 'city');

      // Candidate list should NOT include unverified driver
      const ineligiblePresent = candidates.some(c => c.driverId === 'm3_driver_ineligible');
      assert.equal(ineligiblePresent, false);

      // Approved drivers must be present
      const eligiblePresent = candidates.some(c => c.driverId === 'm3_driver_1' || c.driverId === 'm3_driver_2');
      assert.equal(eligiblePresent, true);
    });

    test('manages configurable dispatch weights dynamically', async () => {
      const config = await getActiveDispatchConfig();
      assert.ok(config.distanceWeight > 0);

      const updated = await updateDispatchConfig({ distanceWeight: 0.40, etaWeight: 0.20 });
      assert.equal(updated.distanceWeight, 0.40);
      assert.equal(updated.etaWeight, 0.20);
    });

    test('executes waterfall retry when Candidate A rejects or times out', async () => {
      const bookingId = `DB-M3-DISP-${Math.floor(1000 + Math.random() * 9000)}`;
      await createBooking({
        id: bookingId,
        customer_id: 'm3_cust_1',
        customer_name: 'Bhavana Rao',
        trip_type: 'city',
        status: 'pending',
        pickup_address: 'Kazipet Junction',
        pickup_lat: 17.9780,
        pickup_lng: 79.5210,
        pickup_date: '2026-11-26',
        pickup_time: '11:00 AM',
        estimated_fare: 350.00,
      });

      // Initial Offer to Driver A
      const candidateA = {
        driverId: 'm3_driver_1',
        fullName: 'Ramesh Varma',
        phone: '+91 98480 55222',
        rating: 4.95,
        acceptanceRate: 98,
        cancellationRate: 1,
        distanceKm: 2.1,
        etaMinutes: 6,
        currentWorkload: 2,
        matchingScore: 92,
        latitude: 17.9780,
        longitude: 79.5210,
      };

      const offer1 = await createDispatchOffer(bookingId, candidateA, 1);
      assert.equal(offer1.status, 'OFFERED');

      // Driver A times out or rejects -> waterfall to next candidate
      const waterfallResult = await handleOfferTimeoutOrReject(offer1.id, 'TIMED_OUT');
      assert.equal(waterfallResult.resolvedOffer.status, 'TIMED_OUT');

      // Verify dispatch history captures full waterfall trail
      const history = await getDispatchHistory(bookingId);
      assert.ok(history.length >= 1);
    });
  });

  // ───────────────────────────────────────────────────────────────────────────
  // 7. DEMAND/SUPPLY INTELLIGENCE & DRIVER REPOSITIONING
  // ───────────────────────────────────────────────────────────────────────────
  describe('7. Demand/Supply Intelligence & Forecasts', () => {
    test('calculates live zone demand-supply ratio and repositioning advisory', async () => {
      const zoneMetrics = await calculateZoneDemandSupplyMetrics('zone_wgl_01');
      assert.equal(zoneMetrics.zoneId, 'zone_wgl_01');
      assert.ok(zoneMetrics.demandSupplyRatio > 0);
      assert.ok(['LOW', 'NORMAL', 'HIGH', 'CRITICAL'].includes(zoneMetrics.statusLevel));
      assert.ok(typeof zoneMetrics.recommendedRepositioning === 'string');
    });

    test('generates advisory demand forecast across time horizons', async () => {
      const forecast = await forecastZoneDemand('zone_wgl_01', '1h');
      assert.equal(forecast.zoneId, 'zone_wgl_01');
      assert.equal(forecast.timeframe, '1h');
      assert.ok(forecast.expectedDemandCount >= 1);
      assert.ok(forecast.likelySurgeMultiplier >= 1.00);
    });
  });

  // ───────────────────────────────────────────────────────────────────────────
  // 8. DRIVER ECONOMICS & ADVISORY FORECASTING
  // ───────────────────────────────────────────────────────────────────────────
  describe('8. Driver Economics & Advisory Forecasting', () => {
    test('calculates actual earnings per hour and per km', async () => {
      const econ = await calculateDriverEconomics('m3_driver_1', 'today');
      assert.equal(econ.driverId, 'm3_driver_1');
      assert.ok(econ.netEarnings > 0);
      assert.ok(econ.earningsPerOnlineHour > 0);
      assert.ok(econ.earningsPerTrip > 0);
      assert.equal(econ.isActual, true);
    });

    test('generates driver earnings forecast with explicit advisory label', async () => {
      const fc = await forecastDriverEarnings('m3_driver_1');
      assert.ok(fc.expectedDailyEarnings > 0);
      assert.ok(fc.expectedWeeklyEarnings > fc.expectedDailyEarnings);
      assert.ok(fc.expectedMonthlyEarnings > fc.expectedWeeklyEarnings);
      assert.ok(fc.disclaimer.includes('Earnings forecasts are advisory estimates'));
    });
  });

  // ───────────────────────────────────────────────────────────────────────────
  // 9. COMPLETE FINANCIAL & DISPATCH REAL-WORLD E2E SCENARIO
  // ───────────────────────────────────────────────────────────────────────────
  describe('9. Complete Real-World Financial & Dispatch E2E Scenario', () => {
    test('executes end-to-end customer ride -> dispatch -> completion -> authoritative ledger -> reconciliation', async () => {
      const e2eId = `DB-M3-E2E-${Math.floor(10000 + Math.random() * 90000)}`;

      // 1. Customer creates booking
      const b = await createBooking({
        id: e2eId,
        customer_id: 'm3_cust_1',
        customer_name: 'Bhavana Rao',
        customer_phone: '+91 98480 55111',
        trip_type: 'city',
        status: 'pending',
        pickup_address: 'Kakatiya Medical College, Warangal',
        drop_address: 'Warangal Railway Station',
        pickup_date: '2026-11-26',
        pickup_time: '04:00 PM',
        estimated_fare: 480.00,
        payment_method: 'cash',
      });
      assert.equal(b.id, e2eId);

      // 2. Dispatch offer created
      const candidate = {
        driverId: 'm3_driver_2',
        fullName: 'Suresh Kumar',
        phone: '+91 98480 55333',
        rating: 4.80,
        acceptanceRate: 95,
        cancellationRate: 2,
        distanceKm: 1.8,
        etaMinutes: 5,
        currentWorkload: 3,
        matchingScore: 89,
        latitude: 17.9689,
        longitude: 79.5941,
      };
      const offer = await createDispatchOffer(e2eId, candidate, 1);
      assert.equal(offer.status, 'OFFERED');

      // 3. Driver accepts with atomic lock
      const acceptRes = await acceptBookingByDriver(e2eId, 'm3_driver_2');
      assert.equal(acceptRes.success, true);

      // 4. Ride lifecycle: Arriving -> Started -> Completed
      await updateBookingStatus(e2eId, 'ARRIVED', 'm3_driver_2');
      await updateBookingStatus(e2eId, 'RIDE_STARTED', 'm3_driver_2');
      await updateBookingStatus(e2eId, 'completed', 'm3_driver_2');

      // 5. Authoritative Ledger finalized
      const finalFin = await finalizeRideFinancials({
        bookingId: e2eId,
        grossFare: 480.00,
        customerId: 'm3_cust_1',
        driverId: 'm3_driver_2',
      });
      assert.equal(finalFin.grossFare, 480.00);
      assert.equal(finalFin.driverNetEarnings, 408.00); // 85% of 480
      assert.equal(finalFin.driverCommission, 72.00);   // 15% of 480

      // 6. Reconciliation confirms ledger balance
      const ledgerEntries = await getLedgerByBooking(e2eId);
      assert.ok(ledgerEntries.length >= 3);

      // 7. Financial Summary reflects GMV & commission
      const summary = await getFinancialSummary();
      assert.ok(summary.grossMerchandiseValue >= 480.00);
      assert.ok(summary.netDriverbeeRevenue > 0);
    });
  });
});
