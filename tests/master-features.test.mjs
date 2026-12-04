import test, { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { getPostgresPool } from '../src/database/postgres/connection.ts';
import {
  validateRideTransition,
  normalizeRideState,
  isRideActive,
  isRideTerminated,
} from '../src/services/rideStateMachine.ts';
import {
  validateDriverTransition,
  setDriverStatus,
  getDriverStatus,
  getAvailableDrivers,
} from '../src/services/driverStateMachine.ts';
import {
  calculateHaversineDistance,
  findAndRankDrivers,
} from '../src/services/driverMatchingEngine.ts';
import { calculateFare } from '../src/services/fareEngine.ts';
import { scheduleFutureRide, getUpcomingScheduledRides } from '../src/services/scheduledRideService.ts';
import { triggerSosAlert, createTripShareToken, getSharedTripDetails } from '../src/services/safetyService.ts';
import { evaluateBookingFraud } from '../src/services/fraudDetectionService.ts';
import { processAiAssistantQuery } from '../src/services/aiAssistantService.ts';
import { createBooking, getBookingById, updateBookingStatus } from '../src/database/postgres/repositories/bookingRepository.ts';

describe('DriverBee Master Feature Implementation Suite', () => {
  let pool;

  before(async () => {
    pool = await getPostgresPool();
  });

  // 1. RIDE LIFECYCLE STATE MACHINE
  describe('1. Ride Lifecycle State Machine', () => {
    it('normalizes legacy and authoritative states correctly', () => {
      assert.equal(normalizeRideState('pending'), 'REQUESTED');
      assert.equal(normalizeRideState('accepted'), 'DRIVER_ACCEPTED');
      assert.equal(normalizeRideState('active'), 'RIDE_IN_PROGRESS');
      assert.equal(normalizeRideState('completed'), 'RIDE_COMPLETED');
      assert.equal(normalizeRideState('cancelled'), 'CANCELLED_BY_CUSTOMER');
    });

    it('allows valid sequential transitions', () => {
      assert.equal(validateRideTransition('REQUESTED', 'SEARCHING_DRIVER').valid, true);
      assert.equal(validateRideTransition('SEARCHING_DRIVER', 'DRIVER_ASSIGNED').valid, true);
      assert.equal(validateRideTransition('DRIVER_ASSIGNED', 'DRIVER_ACCEPTED').valid, true);
      assert.equal(validateRideTransition('DRIVER_ACCEPTED', 'DRIVER_ARRIVING').valid, true);
      assert.equal(validateRideTransition('DRIVER_ARRIVING', 'DRIVER_ARRIVED').valid, true);
      assert.equal(validateRideTransition('DRIVER_ARRIVED', 'RIDE_STARTED').valid, true);
      assert.equal(validateRideTransition('RIDE_STARTED', 'RIDE_IN_PROGRESS').valid, true);
      assert.equal(validateRideTransition('RIDE_IN_PROGRESS', 'RIDE_COMPLETED').valid, true);
      assert.equal(validateRideTransition('RIDE_COMPLETED', 'PAYMENT_COMPLETED').valid, true);
      assert.equal(validateRideTransition('PAYMENT_COMPLETED', 'RATED').valid, true);
    });

    it('blocks illegal transitions and maintains safety invariants', () => {
      const invalidJump = validateRideTransition('REQUESTED', 'RIDE_COMPLETED');
      assert.equal(invalidJump.valid, false);
      assert.match(invalidJump.reason, /Illegal state transition/);

      const cancelCompleted = validateRideTransition('RIDE_COMPLETED', 'CANCELLED_BY_CUSTOMER');
      assert.equal(cancelCompleted.valid, false);
    });

    it('identifies active and terminated states', () => {
      assert.equal(isRideActive('RIDE_IN_PROGRESS'), true);
      assert.equal(isRideActive('DRIVER_ARRIVING'), true);
      assert.equal(isRideActive('REQUESTED'), false);

      assert.equal(isRideTerminated('RIDE_COMPLETED'), true);
      assert.equal(isRideTerminated('CANCELLED_BY_CUSTOMER'), true);
      assert.equal(isRideTerminated('RIDE_IN_PROGRESS'), false);
    });
  });

  // 2. DRIVER STATE MACHINE
  describe('2. Driver State Machine', () => {
    it('manages driver state transitions properly', () => {
      assert.equal(validateDriverTransition('OFFLINE', 'ONLINE'), true);
      assert.equal(validateDriverTransition('ONLINE', 'AVAILABLE'), true);
      assert.equal(validateDriverTransition('AVAILABLE', 'RIDE_REQUESTED'), true);
      assert.equal(validateDriverTransition('RIDE_REQUESTED', 'ACCEPTED'), true);
      assert.equal(validateDriverTransition('ACCEPTED', 'ARRIVING'), true);
      assert.equal(validateDriverTransition('ARRIVING', 'ARRIVED'), true);
      assert.equal(validateDriverTransition('ARRIVED', 'ON_TRIP'), true);
      assert.equal(validateDriverTransition('ON_TRIP', 'COMPLETED'), true);
      assert.equal(validateDriverTransition('COMPLETED', 'AVAILABLE'), true);
      // Illegal jump:
      assert.equal(validateDriverTransition('OFFLINE', 'ON_TRIP'), false);
    });

    it('tracks active and available drivers in memory pool', () => {
      setDriverStatus('drv_test_101', 'ONLINE', { currentLat: 17.9689, currentLng: 79.5941 });
      setDriverStatus('drv_test_102', 'AVAILABLE', { currentLat: 17.4435, currentLng: 78.3772 });

      const d1 = getDriverStatus('drv_test_101');
      assert.equal(d1.state, 'ONLINE');

      const available = getAvailableDrivers();
      assert.ok(available.some((d) => d.driverId === 'drv_test_102'));
    });
  });

  // 3. DRIVER MATCHING ENGINE
  describe('3. Smart Driver Matching Engine', () => {
    it('calculates Haversine distance correctly', () => {
      // Warangal (17.9689, 79.5941) to Kazipet (17.9789, 79.5241) is approx 7-8 km
      const dist = calculateHaversineDistance(17.9689, 79.5941, 17.9789, 79.5241);
      assert.ok(dist >= 5 && dist <= 12, `Distance was ${dist} km`);
    });

    it('ranks available drivers by composite matching score', async () => {
      const candidates = await findAndRankDrivers(17.9689, 79.5941, 'city', 40.0);
      assert.ok(Array.isArray(candidates));
      assert.ok(candidates.length > 0);

      // Verify scores are sorted descending
      for (let i = 0; i < candidates.length - 1; i++) {
        assert.ok(candidates[i].matchingScore >= candidates[i + 1].matchingScore);
      }

      // Check fields
      const top = candidates[0];
      assert.ok(top.driverId);
      assert.ok(top.matchingScore > 0);
      assert.ok(top.etaMinutes >= 2);
      assert.ok(top.distanceKm >= 0);
    });
  });

  // 4. CENTRALIZED FARE ENGINE & SURGE
  describe('4. Centralized Fare Calculation Engine', () => {
    it('calculates city fare breakdown accurately', async () => {
      const fare = await calculateFare({
        serviceCategory: 'city',
        distanceKm: 15.0,
        durationMinutes: 60,
        waitingMinutes: 10,
      });

      assert.equal(fare.serviceCategory, 'city');
      assert.ok(fare.baseFare > 0);
      assert.ok(fare.distanceFare > 0);
      assert.ok(fare.timeFare > 0);
      assert.ok(fare.waitingCharge > 0);
      assert.ok(fare.bookingFee > 0);
      assert.ok(fare.finalFare > fare.baseFare);
    });

    it('applies promotional discounts correctly', async () => {
      // Insert test promo coupon
      const validUntil = new Date(Date.now() + 86400000).toISOString();
      await pool.query(`
        INSERT INTO promo_coupons (id, code, discount_type, discount_value, max_discount, valid_until)
        VALUES ('promo_test_100', 'BEESAVE50', 'PERCENT', 20.00, 100.00, $1)
        ON CONFLICT (code) DO NOTHING;
      `, [validUntil]);

      const standardFare = await calculateFare({
        serviceCategory: 'city',
        distanceKm: 20.0,
        durationMinutes: 60,
      });

      const discountedFare = await calculateFare({
        serviceCategory: 'city',
        distanceKm: 20.0,
        durationMinutes: 60,
        promoCode: 'BEESAVE50',
      });

      assert.ok(discountedFare.discountAmount > 0);
      assert.ok(discountedFare.finalFare < standardFare.finalFare);
    });

    it('applies night surge multiplier', async () => {
      const dayFare = await calculateFare({
        serviceCategory: 'city',
        distanceKm: 15.0,
        durationMinutes: 45,
        isNightRide: false,
      });

      const nightFare = await calculateFare({
        serviceCategory: 'city',
        distanceKm: 15.0,
        durationMinutes: 45,
        isNightRide: true,
      });

      assert.ok(nightFare.surgeMultiplier >= 1.25);
      assert.ok(nightFare.finalFare > dayFare.finalFare);
    });
  });

  // 5. SCHEDULED RIDES & MULTI-STOP
  describe('5. Scheduled Rides & Multi-Stop Bookings', () => {
    it('creates and retrieves scheduled future rides', async () => {
      const booking = await createBooking({
        customer_name: 'Dr. Srinivas Rao',
        customer_phone: '+91 98480 33445',
        pickup_address: 'Hanamkonda, Warangal',
        drop_address: 'Gachibowli, Hyderabad',
        trip_type: 'outside',
        pickup_date: '2026-12-01',
        pickup_time: '08:00 AM',
        estimated_fare: 2200,
      });

      const scheduledFor = new Date(Date.now() + 86400000).toISOString();
      const sched = await scheduleFutureRide({
        bookingId: booking.id,
        customerId: booking.customer_id,
        scheduledFor,
        advanceNoticeMinutes: 45,
      });

      assert.equal(sched.booking_id, booking.id);
      assert.equal(sched.status, 'SCHEDULED');

      const upcoming = await getUpcomingScheduledRides(booking.customer_id);
      assert.ok(upcoming.some((s) => s.booking_id === booking.id));
    });
  });

  // 6. SAFETY CENTER & SOS
  describe('6. Safety Center & SOS Broadcast', () => {
    it('triggers SOS alert and logs safety event', async () => {
      const sos = await triggerSosAlert({
        userId: 'cust_safety_test',
        userRole: 'customer',
        latitude: 17.9689,
        longitude: 79.5941,
        notes: 'Test SOS Emergency Alert Verification',
      });

      assert.ok(sos.eventId.startsWith('sos_'));
      assert.equal(sos.status, 'OPEN');

      const check = await pool.query('SELECT * FROM safety_events WHERE id = $1;', [sos.eventId]);
      assert.equal(check.rows.length, 1);
      assert.equal(check.rows[0].emergency_contacts_alerted, true);
    });

    it('generates secure live trip share token and resolves trip info', async () => {
      const booking = await createBooking({
        customer_name: 'Ananya Sharma',
        customer_phone: '+91 99887 66554',
        pickup_address: 'Beach Road, Visakhapatnam',
        drop_address: 'Airport, Visakhapatnam',
        trip_type: 'city',
        pickup_date: '2026-11-26',
        pickup_time: '12:00 PM',
        estimated_fare: 450,
      });

      const token = await createTripShareToken(booking.id, booking.customer_id, 12);
      assert.ok(token);

      const shared = await getSharedTripDetails(token);
      assert.ok(shared);
      assert.equal(shared.booking_id, booking.id);
      assert.equal(shared.pickup_address, 'Beach Road, Visakhapatnam');
    });
  });

  // 7. FRAUD DETECTION & ANTI-ABUSE
  describe('7. Fraud Detection Engine', () => {
    it('evaluates normal user with clean score', async () => {
      const analysis = await evaluateBookingFraud('user_clean_1', {
        pickupLat: 17.9689,
        pickupLng: 79.5941,
        estimatedFare: 350,
      });

      assert.equal(analysis.isSuspicious, false);
      assert.ok(analysis.riskScore < 50);
    });
  });

  // 8. AI RIDE ASSISTANT
  describe('8. AI Natural Language Ride Assistant', () => {
    it('extracts booking intent and locations across Telangana & AP', async () => {
      const res = await processAiAssistantQuery(
        'cust_ai_test',
        'I need to book a chauffeur from Warangal to Hyderabad tomorrow morning'
      );

      assert.equal(res.intent, 'BOOK_RIDE');
      assert.equal(res.pickupLocation, 'Warangal');
      assert.equal(res.dropLocation, 'Hyderabad');
      assert.ok(res.estimatedFare > 0);
      assert.match(res.message, /Warangal/);
    });

    it('provides fare estimate for questions', async () => {
      const res = await processAiAssistantQuery(
        'cust_ai_test',
        'How much will it cost to drive in Vijayawada?'
      );

      assert.equal(res.intent, 'FARE_ESTIMATE');
      assert.ok(res.estimatedFare > 0);
      assert.match(res.message, /estimated fare/i);
    });
  });

  after(async () => {
    // Teardown
  });
});
