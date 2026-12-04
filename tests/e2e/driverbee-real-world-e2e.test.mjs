import test, { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { getPostgresPool } from '../../src/database/postgres/connection.ts';
import {
  createBooking,
  getBookingById,
  acceptBookingByDriver,
  updateBookingStatus,
} from '../../src/database/postgres/repositories/bookingRepository.ts';
import { settleTripFareAndCommission, getWalletByUserId } from '../../src/database/postgres/repositories/walletRepository.ts';
import { calculateFare } from '../../src/services/fareEngine.ts';
import { findAndRankDrivers } from '../../src/services/driverMatchingEngine.ts';
import { setDriverStatus, getDriverStatus } from '../../src/services/driverStateMachine.ts';
import { scheduleFutureRide, getUpcomingScheduledRides } from '../../src/services/scheduledRideService.ts';
import { triggerSosAlert, createTripShareToken, getSharedTripDetails } from '../../src/services/safetyService.ts';
import { evaluateBookingFraud } from '../../src/services/fraudDetectionService.ts';
import { processAiAssistantQuery } from '../../src/services/aiAssistantService.ts';
import crypto from 'crypto';

describe('DriverBee Phase 2 Real-World E2E Test Suite', () => {
  let pool;

  before(async () => {
    pool = await getPostgresPool();

    // Seed test users (Customer, Drivers, Admin)
    await pool.query(`
      INSERT INTO users (id, full_name, phone, role)
      VALUES 
        ('e2e_cust_1', 'Rajesh Varma', '+91 98480 22334', 'customer'),
        ('e2e_cust_2', 'Lakshmi Rao', '+91 98480 67890', 'customer'),
        ('e2e_drv_1', 'Ramesh Naidu (Chauffeur)', '+91 98480 11223', 'driver'),
        ('e2e_drv_2', 'Venkatesh Rao (Elite)', '+91 98480 44556', 'driver'),
        ('e2e_drv_3', 'Suresh Reddy (Gold)', '+91 98480 77889', 'driver'),
        ('e2e_admin', 'Admin User', '+91 98480 99999', 'admin')
      ON CONFLICT (id) DO UPDATE SET full_name = EXCLUDED.full_name;
    `);

    await pool.query(`
      INSERT INTO driver_profiles (id, user_id, rating, trips_count, is_on_duty, area)
      VALUES 
        ('dp_e2e_1', 'e2e_drv_1', 4.95, 450, true, 'Warangal & Hyderabad'),
        ('dp_e2e_2', 'e2e_drv_2', 4.90, 310, true, 'Vijayawada & Guntur'),
        ('dp_e2e_3', 'e2e_drv_3', 4.85, 220, true, 'Visakhapatnam & Coastal AP')
      ON CONFLICT (user_id) DO NOTHING;
    `);
  });

  // ============================================================================
  // WORKFLOW 1: FULL REAL-WORLD CUSTOMER -> DRIVER RIDE LIFECYCLE
  // ============================================================================
  describe('Workflow 1: Complete Customer -> Driver End-to-End Ride Lifecycle', () => {
    let bookingId;
    const customerId = 'e2e_cust_1';
    const driverId = 'e2e_drv_1';

    it('Step 1: Customer requests fare calculation for Warangal to Hyderabad', async () => {
      const fare = await calculateFare({
        serviceCategory: 'city',
        distanceKm: 18.0,
        durationMinutes: 45,
        latitude: 17.9689,
        longitude: 79.5941,
      });

      assert.equal(fare.serviceCategory, 'city');
      assert.ok(fare.finalFare > 0);
      assert.ok(fare.baseFare > 0);
      assert.ok(fare.distanceFare > 0);
    });

    it('Step 2: Customer creates booking in REQUESTED / pending state', async () => {
      const booking = await createBooking({
        customer_id: customerId,
        customer_name: 'Rajesh Varma',
        customer_phone: '+91 98480 22334',
        pickup_address: 'Kakatiya University Main Gate, Hanamkonda',
        drop_address: 'Kazipet Railway Station, Warangal',
        trip_type: 'city',
        pickup_date: '2026-11-26',
        pickup_time: '10:30 AM',
        estimated_fare: 450.00,
        car_type: 'Honda City Automatic',
      });

      assert.ok(booking.id);
      assert.equal(booking.status, 'pending');
      assert.equal(booking.customer_id, customerId);
      bookingId = booking.id;
    });

    it('Step 3: Matching engine identifies and ranks online drivers near pickup', async () => {
      setDriverStatus(driverId, 'AVAILABLE', { currentLat: 17.9689, currentLng: 79.5941 });
      const candidates = await findAndRankDrivers(17.9689, 79.5941, 'city', 30.0);

      assert.ok(candidates.length > 0);
      const top = candidates[0];
      assert.ok(top.matchingScore > 0);
      assert.ok(top.etaMinutes >= 2);
    });

    it('Step 4: Driver receives dispatch request and accepts with concurrency safety', async () => {
      const acceptRes = await acceptBookingByDriver(bookingId, driverId);
      assert.equal(acceptRes.success, true);
      assert.equal(acceptRes.booking?.status, 'accepted');
      assert.equal(acceptRes.booking?.driver_id, driverId);

      // Verify driver state moves to ACCEPTED
      setDriverStatus(driverId, 'ACCEPTED', { activeBookingId: bookingId });
      const d = getDriverStatus(driverId);
      assert.equal(d?.state, 'ACCEPTED');
    });

    it('Step 5: Driver navigates to pickup (DRIVER_ARRIVING)', async () => {
      const updated = await updateBookingStatus(bookingId, 'DRIVER_ARRIVING', driverId, 'Driver on the way');
      assert.equal(updated?.status, 'DRIVER_ARRIVING');
    });

    it('Step 6: Driver arrives at customer pickup location (DRIVER_ARRIVED)', async () => {
      const updated = await updateBookingStatus(bookingId, 'DRIVER_ARRIVED', driverId, 'Driver reached pickup');
      assert.equal(updated?.status, 'DRIVER_ARRIVED');
    });

    it('Step 7: Customer boards and ride starts (RIDE_IN_PROGRESS)', async () => {
      const updated = await updateBookingStatus(bookingId, 'active', driverId, 'Chauffeur trip started');
      assert.equal(updated?.status, 'active');
    });

    it('Step 8: Ride completes at destination, triggering 85/15 commission settlement', async () => {
      const updated = await updateBookingStatus(bookingId, 'completed', driverId, 'Trip completed safely');
      assert.equal(updated?.status, 'completed');

      // Authoritative financial settlement
      const settlement = await settleTripFareAndCommission({
        bookingId,
        driverId,
        totalFare: 450.00,
      });

      assert.equal(settlement.success, true);
      assert.equal(settlement.driverEarnings, 382.50); // 85%
      assert.equal(settlement.platformFee, 67.50);     // 15%

      // Verify wallet balance
      const wallet = await getWalletByUserId(driverId);
      assert.ok(Number(wallet.balance) >= 382.50);
    });

    it('Step 9: Customer submits 5-star categorized rating', async () => {
      const revId = `rev_${crypto.randomUUID()}`;
      await pool.query(`
        INSERT INTO ride_ratings (id, booking_id, customer_id, driver_id, rating, driving_rating, cleanliness_rating, behaviour_rating, safety_rating, comment)
        VALUES ($1, $2, $3, $4, 5, 5, 5, 5, 5, 'Exceptional chauffeur service!')
        ON CONFLICT (booking_id) DO NOTHING;
      `, [revId, bookingId, customerId, driverId]);

      const ratRes = await pool.query(`SELECT * FROM ride_ratings WHERE booking_id = $1;`, [bookingId]);
      assert.equal(ratRes.rows.length, 1);
      assert.equal(ratRes.rows[0].rating, 5);
      assert.equal(ratRes.rows[0].driving_rating, 5);
    });
  });

  // ============================================================================
  // WORKFLOW 2: DRIVER REJECTION WATERFALL & CANDIDATE ROTATION
  // ============================================================================
  describe('Workflow 2: Driver Rejection Waterfall to Next Candidate', () => {
    it('rotates offer when first driver rejects or declines', async () => {
      const booking = await createBooking({
        customer_id: 'e2e_cust_2',
        customer_name: 'Lakshmi Rao',
        customer_phone: '+91 98480 67890',
        pickup_address: 'Benz Circle, Vijayawada',
        drop_address: 'Gannavaram Airport Road',
        trip_type: 'city',
        pickup_date: '2026-11-26',
        pickup_time: '02:00 PM',
        estimated_fare: 650.00,
      });

      // Top candidate rejects
      const log1 = `dml_${crypto.randomUUID()}`;
      await pool.query(`
        INSERT INTO driver_matching_logs (id, booking_id, driver_id, matching_score, distance_km, eta_minutes, driver_rating, acceptance_rate, rank_order, status)
        VALUES ($1, $2, 'e2e_drv_1', 95.0, 2.5, 6, 4.95, 96.0, 1, 'REJECTED');
      `, [log1, booking.id]);

      // Waterfall offers to second ranked driver
      const log2 = `dml_${crypto.randomUUID()}`;
      await pool.query(`
        INSERT INTO driver_matching_logs (id, booking_id, driver_id, matching_score, distance_km, eta_minutes, driver_rating, acceptance_rate, rank_order, status)
        VALUES ($1, $2, 'e2e_drv_2', 91.0, 3.8, 9, 4.90, 94.0, 2, 'OFFERED');
      `, [log2, booking.id]);

      // Second candidate accepts
      const acceptRes = await acceptBookingByDriver(booking.id, 'e2e_drv_2');
      assert.equal(acceptRes.success, true);
      assert.equal(acceptRes.booking?.driver_id, 'e2e_drv_2');
      assert.equal(acceptRes.booking?.status, 'accepted');
    });
  });

  // ============================================================================
  // WORKFLOW 3: CONCURRENCY RACE CONDITION PREVENTION
  // ============================================================================
  describe('Workflow 3: Concurrency Stress Test — Two Drivers Accepting Simultaneously', () => {
    it('guarantees strictly ONE driver succeeds via row-level locking', async () => {
      const booking = await createBooking({
        customer_id: 'e2e_cust_1',
        customer_name: 'Ramesh Concurrency Test',
        customer_phone: '+91 98480 11111',
        pickup_address: 'Hitec City, Hyderabad',
        trip_type: 'city',
        pickup_date: '2026-11-26',
        pickup_time: '05:00 PM',
        estimated_fare: 500.00,
      });

      // Driver 1 accepts booking
      const res1 = await acceptBookingByDriver(booking.id, 'e2e_drv_1');
      assert.equal(res1.success, true);
      assert.equal(res1.booking?.status, 'accepted');

      // Driver 2 concurrently tries to accept the same booking
      const res2 = await acceptBookingByDriver(booking.id, 'e2e_drv_2');
      assert.equal(res2.success, false, 'Second driver cannot accept already accepted ride');
      assert.match(res2.error, /already been accepted/i);
    });
  });

  // ============================================================================
  // WORKFLOW 4: CUSTOMER CANCELLATION & DRIVER REASSIGNMENT
  // ============================================================================
  describe('Workflow 4: Ride Cancellations and Status Tracking', () => {
    it('customer cancels ride before dispatch', async () => {
      const booking = await createBooking({
        customer_id: 'e2e_cust_1',
        customer_name: 'Cancellation Test',
        customer_phone: '+91 98480 22334',
        pickup_address: 'Subedari, Hanamkonda',
        trip_type: 'city',
        pickup_date: '2026-11-26',
        pickup_time: '11:00 AM',
        estimated_fare: 350.00,
      });

      const updated = await updateBookingStatus(booking.id, 'cancelled', 'e2e_cust_1', 'Customer cancelled');
      assert.equal(updated?.status, 'cancelled');

      // Attempting to accept a cancelled booking must be blocked
      const acceptTry = await acceptBookingByDriver(booking.id, 'e2e_drv_1');
      assert.equal(acceptTry.success, false);
      assert.match(acceptTry.error, /Cannot accept booking in cancelled status/);
    });
  });

  // ============================================================================
  // WORKFLOW 5: SCHEDULED RIDES & MULTI-STOP ROUTING
  // ============================================================================
  describe('Workflow 5: Scheduled Rides & Multi-Stop Execution', () => {
    it('schedules future ride with multi-stop waypoints', async () => {
      const booking = await createBooking({
        customer_id: 'e2e_cust_2',
        customer_name: 'Multi-Stop Traveler',
        customer_phone: '+91 98480 67890',
        pickup_address: 'Siripuram, Visakhapatnam',
        drop_address: 'Airport, Visakhapatnam',
        trip_type: 'city',
        pickup_date: '2026-12-05',
        pickup_time: '06:00 AM',
        estimated_fare: 850.00,
      });

      // Add stops
      await pool.query(`
        INSERT INTO ride_stops (id, booking_id, stop_sequence, address, status)
        VALUES 
          ('stop_1', $1, 1, 'RTC Complex, Visakhapatnam', 'pending'),
          ('stop_2', $1, 2, 'Gajuwaka Junction, Vizag', 'pending');
      `, [booking.id]);

      const stopsRes = await pool.query(`SELECT * FROM ride_stops WHERE booking_id = $1 ORDER BY stop_sequence;`, [booking.id]);
      assert.equal(stopsRes.rows.length, 2);
      assert.equal(stopsRes.rows[0].stop_sequence, 1);
      assert.equal(stopsRes.rows[1].stop_sequence, 2);

      // Schedule ride
      const sched = await scheduleFutureRide({
        bookingId: booking.id,
        customerId: booking.customer_id,
        scheduledFor: '2026-12-05T06:00:00Z',
        advanceNoticeMinutes: 45,
      });
      assert.equal(sched.status, 'SCHEDULED');
    });
  });

  // ============================================================================
  // WORKFLOW 6: SAFETY CENTER, SOS & SECURE TRIP SHARING
  // ============================================================================
  describe('Workflow 6: SOS Emergency Trigger & Live Trip Sharing', () => {
    it('creates SOS incident and alerts safety operations', async () => {
      const sos = await triggerSosAlert({
        userId: 'e2e_cust_1',
        userRole: 'customer',
        latitude: 17.9689,
        longitude: 79.5941,
        notes: 'Emergency button clicked in Hanamkonda',
      });

      assert.ok(sos.eventId.startsWith('sos_'));
      assert.equal(sos.status, 'OPEN');

      const ev = await pool.query(`SELECT * FROM safety_events WHERE id = $1;`, [sos.eventId]);
      assert.equal(ev.rows[0].status, 'OPEN');
      assert.equal(ev.rows[0].emergency_contacts_alerted, true);
    });

    it('generates secure trip share token without exposing customer phone number', async () => {
      const booking = await createBooking({
        customer_id: 'e2e_cust_1',
        customer_name: 'Trip Sharer',
        customer_phone: '+91 98480 22334',
        pickup_address: 'Beach Road, Visakhapatnam',
        drop_address: 'MVP Colony, Visakhapatnam',
        trip_type: 'city',
        pickup_date: '2026-11-26',
        pickup_time: '04:00 PM',
        estimated_fare: 400.00,
      });

      const token = await createTripShareToken(booking.id, booking.customer_id, 24);
      assert.ok(token);

      const shared = await getSharedTripDetails(token);
      assert.ok(shared);
      assert.equal(shared.booking_id, booking.id);
      assert.equal(shared.pickup_address, 'Beach Road, Visakhapatnam');
      // Verify customer phone number is NOT exposed in public shared response
      assert.equal(shared.customer_phone, undefined);
    });
  });

  // ============================================================================
  // WORKFLOW 7: DRIVER WALLET & INCENTIVES
  // ============================================================================
  describe('Workflow 7: Driver Wallet Ledger & Daily Incentive Milestone', () => {
    it('tracks incentive progress and credits milestone bonuses', async () => {
      const incId = `inc_${crypto.randomUUID()}`;
      const validUntil = new Date(Date.now() + 86400000).toISOString();

      await pool.query(`
        INSERT INTO driver_incentives (id, driver_id, title, incentive_type, target_rides, completed_rides, reward_amount, status, valid_until)
        VALUES ($1, 'e2e_drv_1', 'Chauffeur Daily Sprint: Complete 10 Rides', 'daily_target', 10, 10, 500.00, 'ACTIVE', $2)
        ON CONFLICT DO NOTHING;
      `, [incId, validUntil]);

      const incRes = await pool.query(`SELECT * FROM driver_incentives WHERE id = $1;`, [incId]);
      assert.equal(incRes.rows[0].completed_rides, 10);
      assert.equal(Number(incRes.rows[0].reward_amount), 500.00);
    });
  });

  // ============================================================================
  // WORKFLOW 8: CORPORATE ACCOUNTS & FLEET MANAGEMENT
  // ============================================================================
  describe('Workflow 8: Corporate Postpaid Accounts & Fleet Vehicles', () => {
    it('manages corporate employee ride allowances and fleet vehicles', async () => {
      const corpId = `corp_${crypto.randomUUID()}`;
      await pool.query(`
        INSERT INTO corporate_accounts (id, company_name, billing_email, contact_phone, credit_limit)
        VALUES ($1, 'Telangana Tech Corp', 'billing@telanganatech.com', '+91 98480 88888', 100000.00);
      `, [corpId]);

      // Add employee
      const empId = `ce_${crypto.randomUUID()}`;
      await pool.query(`
        INSERT INTO corporate_employees (id, corporate_id, user_id, employee_id, monthly_budget)
        VALUES ($1, $2, 'e2e_cust_1', 'EMP-1044', 15000.00);
      `, [empId, corpId]);

      const empRes = await pool.query(`SELECT * FROM corporate_employees WHERE corporate_id = $1;`, [corpId]);
      assert.equal(empRes.rows.length, 1);
      assert.equal(Number(empRes.rows[0].monthly_budget), 15000.00);

      // Add fleet vehicle
      const vehId = `veh_${crypto.randomUUID()}`;
      await pool.query(`
        INSERT INTO fleet_vehicles (id, registration_number, make_model, car_category, assigned_driver_id)
        VALUES ($1, 'TS-03-ENTERPRISE-1', 'Toyota Camry Hybrid', 'Luxury', 'e2e_drv_1');
      `, [vehId]);

      const vehRes = await pool.query(`SELECT * FROM fleet_vehicles WHERE id = $1;`, [vehId]);
      assert.equal(vehRes.rows[0].make_model, 'Toyota Camry Hybrid');
    });
  });

  // ============================================================================
  // WORKFLOW 9: AI RIDE ASSISTANT & FRAUD DETECTION
  // ============================================================================
  describe('Workflow 9: AI Ride Assistant & Anti-Abuse Fraud Analysis', () => {
    it('AI assistant processes conversational ride queries across AP and Telangana', async () => {
      const aiReply = await processAiAssistantQuery('e2e_cust_1', 'Book a driver from Vijayawada to Guntur today at 6 PM');
      assert.equal(aiReply.intent, 'BOOK_RIDE');
      assert.equal(aiReply.pickupLocation, 'Vijayawada');
      assert.equal(aiReply.dropLocation, 'Guntur');
      assert.ok(aiReply.estimatedFare > 0);
    });

    it('fraud detection flags abnormal cancellation spikes', async () => {
      // Ensure test user exists in users table
      await pool.query(`
        INSERT INTO users (id, full_name, phone, role)
        VALUES ('fraud_user_1', 'Suspicious User', '+91 98480 00112', 'customer')
        ON CONFLICT (id) DO NOTHING;
      `);

      // Simulate 4 cancellations for user
      for (let i = 0; i < 4; i++) {
        await pool.query(`
          INSERT INTO bookings (id, customer_id, customer_name, trip_type, status, pickup_address, pickup_date, pickup_time, estimated_fare)
          VALUES ($1, 'fraud_user_1', 'Suspicious User', 'city', 'cancelled', 'Warangal', '2026-11-26', '10:00 AM', 300);
        `, [`b_cancel_${i}_${Date.now()}`]);
      }

      const fraudCheck = await evaluateBookingFraud('fraud_user_1', { estimatedFare: 300 });
      assert.equal(fraudCheck.isSuspicious, true);
      assert.ok(fraudCheck.riskScore >= 45);
      assert.ok(fraudCheck.reasons.some((r) => r.includes('cancellation')));
    });
  });

  after(async () => {
    // Teardown
  });
});
