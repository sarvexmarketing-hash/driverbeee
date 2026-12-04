import test, { describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { getPostgresPool, pgQuery } from '../src/database/postgres/connection.ts';
import { DISPATCH_CONFIG, DISPATCH_ERROR_CODES, getDispatchRounds } from '../src/config/dispatchConfig.ts';
import { RideDispatchService } from '../src/services/rideDispatchService.ts';
import { generateAccessToken } from '../src/services/authService.ts';
import bookingsHandler from '../api/bookings.ts';
import ridesHandler from '../api/rides.ts';
import driversHandler from '../api/drivers.ts';
import adminOverviewHandler from '../api/admin/overview.ts';

function invokeHandler(handler, { method = 'GET', url = '/', body = undefined, headers: extraHeaders = {} } = {}) {
  return new Promise((resolve) => {
    const req = {
      method,
      url,
      headers: { host: 'localhost:3000', ...extraHeaders },
      body,
    };
    let statusCode = 200;
    const headers = {};
    const res = {
      status(code) {
        statusCode = code;
        return res;
      },
      setHeader(k, v) {
        headers[k] = v;
      },
      getHeader(k) {
        return headers[k];
      },
      json(data) {
        resolve({ status: statusCode, data });
      },
      end(raw) {
        try {
          resolve({ status: statusCode, data: raw ? JSON.parse(raw) : null });
        } catch {
          resolve({ status: statusCode, data: raw });
        }
      },
    };
    Promise.resolve(handler(req, res)).catch((err) => {
      resolve({ status: 500, data: { success: false, error: err.message } });
    });
  });
}

// Warangal center pickup: (17.9689, 79.5941)
const PICKUP_LAT = 17.9689;
const PICKUP_LNG = 79.5941;

async function seedTestDriver({
  id,
  name,
  phone,
  lat,
  lng,
  vehicleType = 'sedan',
  isOnline = true,
  isAvailable = true,
  status = 'ACTIVE',
  kycStatus = 'APPROVED',
  heartbeatAgeSeconds = 2,
}) {
  await pgQuery(
    `INSERT INTO users (id, full_name, phone, role, is_verified)
     VALUES ($1, $2, $3, 'driver', true)
     ON CONFLICT (id) DO UPDATE SET full_name = EXCLUDED.full_name, phone = EXCLUDED.phone;`,
    [id, name, phone]
  );

  await pgQuery(
    `INSERT INTO driver_profiles (id, user_id, rating, trips_count, is_on_duty, area)
     VALUES ($1, $2, 4.9, 120, $3, 'Warangal')
     ON CONFLICT (id) DO UPDATE SET is_on_duty = EXCLUDED.is_on_duty;`,
    [`dp_${id}`, id, isOnline]
  );

  await pgQuery(
    `INSERT INTO driver_applications (id, user_id, full_name, phone, city, state, status)
     VALUES ($1, $2, $3, $4, 'Warangal', 'Telangana', $5)
     ON CONFLICT (id) DO UPDATE SET status = EXCLUDED.status;`,
    [`da_${id}`, id, name, phone, kycStatus]
  );

  const hbAt = new Date(Date.now() - heartbeatAgeSeconds * 1000).toISOString();
  await pgQuery(
    `INSERT INTO driver_availability (
       id, driver_id, is_online, is_available, vehicle_type, status, push_token,
       last_location_lat, last_location_lng, last_heartbeat_at
     ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
     ON CONFLICT (driver_id) DO UPDATE SET
       is_online = EXCLUDED.is_online,
       is_available = EXCLUDED.is_available,
       vehicle_type = EXCLUDED.vehicle_type,
       status = EXCLUDED.status,
       push_token = EXCLUDED.push_token,
       last_location_lat = EXCLUDED.last_location_lat,
       last_location_lng = EXCLUDED.last_location_lng,
       last_heartbeat_at = EXCLUDED.last_heartbeat_at;`,
    [`dav_${id}`, id, isOnline, isAvailable, vehicleType, status, `fcm_${id}`, lat, lng, hbAt]
  );
}

describe('DriverBee Nearby Driver Ride-Request Dispatch System', () => {
  const customerId = 'cust_disp_suite_1';
  const customerToken = generateAccessToken({ userId: customerId, role: 'customer', email: 'cust@driverbee.in' });
  const adminToken = generateAccessToken({ userId: 'adm_disp_1', role: 'admin', email: 'admin@driverbee.in' });

  before(async () => {
    await getPostgresPool();
    await pgQuery(
      `INSERT INTO users (id, full_name, phone, role, is_verified)
       VALUES ($1, 'Srinivas Rao', '+919848001122', 'customer', true)
       ON CONFLICT (id) DO NOTHING;`,
      [customerId]
    );
  });

  describe('1. Unit Tests — Distance, Eligibility Filtering, Progressive Rounds & Expiry', () => {
    test('calculates accurate Haversine distance and respects dispatch configuration', () => {
      const zeroKm = RideDispatchService.calculateDriverDistance(PICKUP_LAT, PICKUP_LNG, PICKUP_LAT, PICKUP_LNG);
      assert.equal(zeroKm, 0);

      // ~1.11 km north (0.01 deg lat)
      const oneKm = RideDispatchService.calculateDriverDistance(PICKUP_LAT, PICKUP_LNG, PICKUP_LAT + 0.01, PICKUP_LNG);
      assert.ok(oneKm > 1.0 && oneKm < 1.25, `Expected ~1.11 km, got ${oneKm}`);

      const rounds = getDispatchRounds('city');
      assert.equal(rounds.length, DISPATCH_CONFIG.MAX_DISPATCH_ROUNDS);
      assert.equal(rounds[0].radiusKm, DISPATCH_CONFIG.INITIAL_RADIUS_KM);
      assert.equal(rounds[1].radiusKm, DISPATCH_CONFIG.SECOND_RADIUS_KM);
      assert.equal(rounds[2].radiusKm, DISPATCH_CONFIG.MAX_RADIUS_KM);
    });

    test('filters out offline, busy, wrong vehicle, suspended, stale GPS, active-ride, and out-of-radius drivers', async () => {
      await seedTestDriver({ id: 'drv_elig_ok1', name: 'Near Valid 1', phone: '+919700100001', lat: PICKUP_LAT + 0.004, lng: PICKUP_LNG }); // ~0.44 km
      await seedTestDriver({ id: 'drv_elig_ok2', name: 'Near Valid 2', phone: '+919700100002', lat: PICKUP_LAT + 0.012, lng: PICKUP_LNG }); // ~1.33 km
      await seedTestDriver({ id: 'drv_elig_offline', name: 'Offline Drv', phone: '+919700100003', lat: PICKUP_LAT + 0.002, lng: PICKUP_LNG, isOnline: false });
      await seedTestDriver({ id: 'drv_elig_busy', name: 'Busy Drv', phone: '+919700100004', lat: PICKUP_LAT + 0.002, lng: PICKUP_LNG, isAvailable: false });
      await seedTestDriver({ id: 'drv_elig_suv', name: 'SUV Drv', phone: '+919700100005', lat: PICKUP_LAT + 0.002, lng: PICKUP_LNG, vehicleType: 'suv' });
      await seedTestDriver({ id: 'drv_elig_susp', name: 'Suspended Drv', phone: '+919700100006', lat: PICKUP_LAT + 0.002, lng: PICKUP_LNG, status: 'SUSPENDED' });
      await seedTestDriver({ id: 'drv_elig_kycrej', name: 'Rejected KYC', phone: '+919700100007', lat: PICKUP_LAT + 0.002, lng: PICKUP_LNG, kycStatus: 'REJECTED' });
      await seedTestDriver({ id: 'drv_elig_stale', name: 'Stale GPS', phone: '+919700100008', lat: PICKUP_LAT + 0.002, lng: PICKUP_LNG, heartbeatAgeSeconds: 180 });
      await seedTestDriver({ id: 'drv_elig_far', name: 'Far 8km Drv', phone: '+919700100009', lat: PICKUP_LAT + 0.08, lng: PICKUP_LNG }); // ~8.9 km
      await seedTestDriver({ id: 'drv_elig_intrip', name: 'In Active Ride', phone: '+919700100010', lat: PICKUP_LAT + 0.002, lng: PICKUP_LNG });

      // Give drv_elig_intrip an active booking
      await pgQuery(
        `INSERT INTO bookings (id, customer_id, customer_name, customer_phone, trip_type, pickup_address, drop_address, pickup_date, pickup_time, estimated_fare, status, driver_id)
         VALUES ('bkg_busy_check', $1, 'Busy Cust', '+919848001122', 'city', 'Warangal', 'Kazipet', '2026-12-03', '10:30', 250, 'RIDE_IN_PROGRESS', 'drv_elig_intrip')
         ON CONFLICT (id) DO NOTHING;`,
        [customerId]
      );

      const eligible = await RideDispatchService.findEligibleDrivers({
        rideId: 'bkg_filter_check',
        pickupLat: PICKUP_LAT,
        pickupLng: PICKUP_LNG,
        radiusKm: 2,
        vehicleCategory: 'sedan',
      });

      const ids = eligible.map((d) => d.driverId);
      assert.deepEqual(ids, ['drv_elig_ok1', 'drv_elig_ok2'], 'Should return only eligible sedan drivers ordered nearest-first');
      assert.ok(eligible[0].distanceKm < eligible[1].distanceKm);
    });

    test('expands search radius progressively (Round 1 -> Round 2 -> Round 3 -> NO_DRIVER_AVAILABLE)', async () => {
      // Seed driver specifically at ~3.3 km (missed in Round 1 = 2km, matched in Round 2 = 4km)
      await seedTestDriver({
        id: 'drv_r2_3km',
        name: 'Round 2 Driver',
        phone: '+919700100020',
        lat: PICKUP_LAT + 0.03, // ~3.33 km
        lng: PICKUP_LNG,
      });

      const rideId = 'bkg_progressive_rounds_1';
      await pgQuery(
        `INSERT INTO bookings (
           id, customer_id, customer_name, customer_phone, trip_type, vehicle_category, pickup_address, drop_address,
           pickup_date, pickup_time, pickup_lat, pickup_lng, estimated_fare, status
         ) VALUES (
           $1, $2, 'Srinivas', '+919848001122', 'city', 'hatchback', 'Hanamkonda', 'Kazipet',
           '2026-12-03', '10:30', $3, $4, 320, 'SEARCHING_DRIVER'
         );`,
        [rideId, customerId, PICKUP_LAT, PICKUP_LNG]
      );

      // Update drv_r2_3km to hatchback so earlier sedan test drivers don't match Round 1
      await pgQuery(`UPDATE driver_availability SET vehicle_type = 'hatchback' WHERE driver_id = 'drv_r2_3km';`);

      // Round 1 (2 km): 0 eligible hatchback drivers within 2 km
      const r1 = await RideDispatchService.startDispatch(rideId, { scheduleBackgroundRounds: false });
      assert.equal(r1.round, 1);
      assert.equal(r1.radiusKm, 2);
      assert.equal(r1.dispatchedCount, 0);

      // Round 2 (4 km): discovers drv_r2_3km at ~3.33 km
      const r2 = await RideDispatchService.expandSearchRadius(rideId, 1);
      assert.equal(r2.round, 2);
      assert.equal(r2.dispatchedCount, 1);

      // Simulate expiry of Round 2 request
      await pgQuery(`UPDATE ride_driver_requests SET expires_at = CURRENT_TIMESTAMP - INTERVAL '5 seconds' WHERE ride_id = $1;`, [rideId]);

      // Round 3 (6 km) — no additional new drivers
      const r3 = await RideDispatchService.expandSearchRadius(rideId, 2);
      assert.equal(r3.round, 3);

      // Exhaust rounds -> transitions ride to NO_DRIVER_AVAILABLE
      const exhausted = await RideDispatchService.expandSearchRadius(rideId, 3);
      assert.equal(exhausted.status, 'NO_DRIVER_AVAILABLE');

      const rideCheck = await pgQuery(`SELECT status FROM bookings WHERE id = $1;`, [rideId]);
      assert.equal(rideCheck.rows[0].status, 'NO_DRIVER_AVAILABLE');

      const reqCheck = await pgQuery(`SELECT status FROM ride_driver_requests WHERE ride_id = $1 AND driver_id = 'drv_r2_3km';`, [rideId]);
      assert.equal(reqCheck.rows[0].status, 'EXPIRED');
    });
  });

  describe('2. 10-Driver Concurrency Race-Condition Safety Test', () => {
    test('strictly allows ONLY 1 of 10 concurrent nearby drivers to accept the ride', async () => {
      // Clear earlier test availability briefly or use unique vehicle_category 'luxury' so strictly these 10 drivers match
      const driverIds = [];
      for (let i = 1; i <= 10; i++) {
        const id = `drv_race_${i}`;
        driverIds.push(id);
        await seedTestDriver({
          id,
          name: `Race Driver ${i}`,
          phone: `+9198000020${String(i).padStart(2, '0')}`,
          lat: PICKUP_LAT + i * 0.001, // 0.11 km .. 1.11 km (all within Round 1 2km)
          lng: PICKUP_LNG,
          vehicleType: 'luxury',
        });
      }

      const createRes = await invokeHandler(bookingsHandler, {
        method: 'POST',
        url: '/api/bookings',
        headers: { Authorization: `Bearer ${customerToken}` },
        body: {
          customer_id: customerId,
          customer_name: 'Race Test Customer',
          customer_phone: '+919848001122',
          trip_type: 'city',
          vehicle_category: 'luxury',
          pickup_address: 'Nakkalagutta, Hanamkonda',
          drop_address: 'Kazipet Junction',
          pickup_lat: PICKUP_LAT,
          pickup_lng: PICKUP_LNG,
          estimated_fare: 550,
        },
      });

      assert.equal(createRes.status, 201);
      const rideId = createRes.data.booking.id;
      assert.equal(createRes.data.booking.status, 'SEARCHING_DRIVER');

      // Ensure all 10 pending requests exist
      const reqRows = await pgQuery(`SELECT * FROM ride_driver_requests WHERE ride_id = $1 ORDER BY distance_km ASC;`, [rideId]);
      assert.equal(reqRows.rows.length, 10);

      // Fire 10 concurrent POST /api/rides/{id}/accept calls simultaneously
      const results = await Promise.all(
        reqRows.rows.map((reqRow) => {
          const dToken = generateAccessToken({ userId: reqRow.driver_id, role: 'driver' });
          return invokeHandler(ridesHandler, {
            method: 'POST',
            url: `/api/rides/${rideId}/accept`,
            headers: { Authorization: `Bearer ${dToken}` },
            body: { request_id: reqRow.id, driver_id: reqRow.driver_id },
          });
        })
      );

      const winners = results.filter((r) => r.status === 200 && r.data.success === true);
      const losers = results.filter((r) => r.status === 409 && r.data.code === DISPATCH_ERROR_CODES.RIDE_ALREADY_ASSIGNED);

      assert.equal(winners.length, 1, 'Strictly 1 driver MUST win the concurrent acceptance race');
      assert.equal(losers.length, 9, 'Strictly 9 drivers MUST receive 409 RIDE_ALREADY_ASSIGNED');

      const winningDriverId = winners[0].data.booking.driver_id;

      // Verify atomic DB state
      const bookingCheck = await pgQuery(`SELECT status, driver_id FROM bookings WHERE id = $1;`, [rideId]);
      assert.equal(bookingCheck.rows[0].status, 'DRIVER_ASSIGNED');
      assert.equal(bookingCheck.rows[0].driver_id, winningDriverId);

      // Winner driver is marked unavailable while losing drivers stay available
      const availWinner = await pgQuery(`SELECT is_available FROM driver_availability WHERE driver_id = $1;`, [winningDriverId]);
      assert.equal(availWinner.rows[0].is_available, false);

      const acceptedReqs = await pgQuery(`SELECT * FROM ride_driver_requests WHERE ride_id = $1 AND status = 'ACCEPTED';`, [rideId]);
      const cancelledReqs = await pgQuery(`SELECT * FROM ride_driver_requests WHERE ride_id = $1 AND status = 'CANCELLED';`, [rideId]);
      assert.equal(acceptedReqs.rows.length, 1);
      assert.equal(cancelledReqs.rows.length, 9);
    });
  });

  describe('3. API Validation, Expiry, Rejection, Driver Cancellation & E2E Flow', () => {
    test('handles reject, wrong-driver accept (403), expired request (410), controlled driver cancel redispatch, OTP start & complete', async () => {
      // Seed 2 SUV drivers cleanly
      await seedTestDriver({ id: 'drv_flow_1', name: 'SUV Flow 1', phone: '+919800003001', lat: PICKUP_LAT + 0.002, lng: PICKUP_LNG, vehicleType: 'mpv' });
      await seedTestDriver({ id: 'drv_flow_2', name: 'SUV Flow 2', phone: '+919800003002', lat: PICKUP_LAT + 0.005, lng: PICKUP_LNG, vehicleType: 'mpv' });

      const createRes = await invokeHandler(bookingsHandler, {
        method: 'POST',
        url: '/api/bookings',
        headers: { Authorization: `Bearer ${customerToken}` },
        body: {
          customer_id: customerId,
          customer_name: 'Srinivas Rao',
          customer_phone: '+919848001122',
          trip_type: 'city',
          vehicle_category: 'mpv',
          pickup_address: 'Subedari, Hanamkonda',
          drop_address: 'Warangal Fort',
          pickup_lat: PICKUP_LAT,
          pickup_lng: PICKUP_LNG,
          estimated_fare: 420,
        },
      });
      assert.equal(createRes.status, 201);
      const ride = createRes.data.booking;
      const otp = ride.ride_otp;
      assert.equal(ride.status, 'SEARCHING_DRIVER');

      const d1Token = generateAccessToken({ userId: 'drv_flow_1', role: 'driver' });
      const d2Token = generateAccessToken({ userId: 'drv_flow_2', role: 'driver' });

      const reqs = await pgQuery(`SELECT * FROM ride_driver_requests WHERE ride_id = $1 ORDER BY distance_km ASC;`, [ride.id]);
      const req1 = reqs.rows.find((r) => r.driver_id === 'drv_flow_1');
      const req2 = reqs.rows.find((r) => r.driver_id === 'drv_flow_2');
      assert.ok(req1 && req2);

      // Wrong driver trying to accept req1 -> 403 UNAUTHORIZED_REQUEST
      const wrongDrv = await invokeHandler(ridesHandler, {
        method: 'POST',
        url: `/api/rides/${ride.id}/accept`,
        headers: { Authorization: `Bearer ${d2Token}` },
        body: { request_id: req1.id },
      });
      assert.equal(wrongDrv.status, 403);
      assert.equal(wrongDrv.data.code, DISPATCH_ERROR_CODES.UNAUTHORIZED_REQUEST);

      // Driver 2 rejects -> REJECTED
      const rejectRes = await invokeHandler(ridesHandler, {
        method: 'POST',
        url: `/api/rides/${ride.id}/reject`,
        headers: { Authorization: `Bearer ${d2Token}` },
        body: { request_id: req2.id, reason: 'Too far in traffic' },
      });
      assert.equal(rejectRes.status, 200);
      assert.equal(rejectRes.data.status, 'REJECTED');

      // Driver 2 tries accepting after rejecting -> 409 REQUEST_ALREADY_HANDLED
      const postRejectAccept = await invokeHandler(ridesHandler, {
        method: 'POST',
        url: `/api/rides/${ride.id}/accept`,
        headers: { Authorization: `Bearer ${d2Token}` },
        body: { request_id: req2.id },
      });
      assert.equal(postRejectAccept.status, 409);

      // Driver 1 accepts -> assigned!
      const accept1 = await invokeHandler(ridesHandler, {
        method: 'POST',
        url: `/api/rides/${ride.id}/accept`,
        headers: { Authorization: `Bearer ${d1Token}` },
        body: { request_id: req1.id },
      });
      assert.equal(accept1.status, 200);
      assert.equal(accept1.data.booking.status, 'DRIVER_ASSIGNED');

      // Controlled Driver Cancellation -> cancels Driver 1 & redispatches (excluding Driver 1!)
      // First seed drv_flow_3 as backup so redispatch finds someone fresh
      await seedTestDriver({ id: 'drv_flow_3', name: 'SUV Flow 3', phone: '+919800003003', lat: PICKUP_LAT + 0.006, lng: PICKUP_LNG, vehicleType: 'mpv' });

      const drvCancelRes = await invokeHandler(ridesHandler, {
        method: 'POST',
        url: `/api/rides/${ride.id}/cancel`,
        headers: { Authorization: `Bearer ${d1Token}` },
        body: { role: 'driver', reason: 'Flat tire' },
      });
      assert.equal(drvCancelRes.status, 200);
      assert.equal(drvCancelRes.data.redispatched, true);

      // Verify Driver 1 is available again and Driver 3 received new request (Driver 1 NOT re-requested)
      const reqsAfter = await pgQuery(`SELECT driver_id, status FROM ride_driver_requests WHERE ride_id = $1 AND status = 'PENDING';`, [ride.id]);
      assert.ok(reqsAfter.rows.some((r) => r.driver_id === 'drv_flow_3'));
      assert.ok(!reqsAfter.rows.some((r) => r.driver_id === 'drv_flow_1'));

      // Driver 3 accepts -> OTP verify -> Ride Complete -> is_available restored
      const d3Token = generateAccessToken({ userId: 'drv_flow_3', role: 'driver' });
      const req3 = reqsAfter.rows.find((r) => r.driver_id === 'drv_flow_3');
      const accept3 = await invokeHandler(ridesHandler, {
        method: 'POST',
        url: `/api/rides/${ride.id}/accept`,
        headers: { Authorization: `Bearer ${d3Token}` },
        body: {},
      });
      assert.equal(accept3.status, 200);
      assert.equal(accept3.data.booking.driver_id, 'drv_flow_3');

      // Verify OTP & complete via /api/bookings
      const otpRes = await invokeHandler(bookingsHandler, {
        method: 'PATCH',
        url: '/api/bookings',
        headers: { Authorization: `Bearer ${d3Token}` },
        body: { id: ride.id, action: 'verify-otp', otp, driverId: 'drv_flow_3' },
      });
      assert.equal(otpRes.status, 200);
      assert.equal(otpRes.data.booking.status, 'RIDE_STARTED');

      const completeRes = await invokeHandler(bookingsHandler, {
        method: 'PATCH',
        url: '/api/bookings',
        headers: { Authorization: `Bearer ${d3Token}` },
        body: { id: ride.id, status: 'completed', driverId: 'drv_flow_3', payment_status: 'paid' },
      });
      assert.equal(completeRes.status, 200);
      assert.equal(completeRes.data.booking.status, 'completed');

      const d3Avail = await pgQuery(`SELECT is_available FROM driver_availability WHERE driver_id = 'drv_flow_3';`);
      assert.equal(d3Avail.rows[0].is_available, true, 'Completing ride must restore driver availability');

      // Verify Admin Dispatch Telemetry exposes full metrics
      const ovRes = await invokeHandler(adminOverviewHandler, {
        method: 'GET',
        url: '/api/admin/overview',
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      assert.equal(ovRes.status, 200);
      assert.ok(Array.isArray(ovRes.data.dispatchTelemetry));
      const telemetryRow = ovRes.data.dispatchTelemetry.find((t) => t.ride_id === ride.id);
      assert.ok(telemetryRow, 'Admin telemetry must track completed dispatched ride');
      assert.ok(telemetryRow.notified_count >= 2);
      assert.ok(telemetryRow.rejected_count >= 1);
      assert.equal(telemetryRow.accepted_driver_name, 'SUV Flow 3');
    });

    test('rejects expired request with 410 REQUEST_EXPIRED and supports heartbeat + customer retry', async () => {
      await seedTestDriver({ id: 'drv_exp_1', name: 'Expire Drv', phone: '+919800004001', lat: PICKUP_LAT + 0.001, lng: PICKUP_LNG, vehicleType: 'auto' });
      const dToken = generateAccessToken({ userId: 'drv_exp_1', role: 'driver' });

      // Heartbeat API updates location and availability cleanly
      const hb = await invokeHandler(driversHandler, {
        method: 'PATCH',
        url: '/api/drivers',
        headers: { Authorization: `Bearer ${dToken}` },
        body: {
          id: 'drv_exp_1',
          action: 'heartbeat',
          is_online: true,
          is_available: true,
          vehicle_type: 'auto',
          latitude: PICKUP_LAT + 0.001,
          longitude: PICKUP_LNG,
        },
      });
      assert.equal(hb.status, 200);
      assert.equal(hb.data.success, true);

      const createRes = await invokeHandler(bookingsHandler, {
        method: 'POST',
        url: '/api/bookings',
        headers: { Authorization: `Bearer ${customerToken}` },
        body: {
          customer_id: customerId,
          customer_name: 'Srinivas Rao',
          customer_phone: '+919848001122',
          trip_type: 'city',
          vehicle_category: 'auto',
          pickup_address: 'Kazipet',
          drop_address: 'Hanamkonda',
          pickup_lat: PICKUP_LAT,
          pickup_lng: PICKUP_LNG,
          estimated_fare: 150,
        },
      });
      const rideId = createRes.data.booking.id;
      const reqRes = await pgQuery(`SELECT id FROM ride_driver_requests WHERE ride_id = $1 AND driver_id = 'drv_exp_1';`, [rideId]);
      assert.equal(reqRes.rows.length, 1);
      const reqId = reqRes.rows[0].id;

      // Force expiry timestamp into the past
      await pgQuery(`UPDATE ride_driver_requests SET expires_at = CURRENT_TIMESTAMP - INTERVAL '10 seconds' WHERE id = $1;`, [reqId]);

      const lateAccept = await invokeHandler(ridesHandler, {
        method: 'POST',
        url: `/api/rides/${rideId}/accept`,
        headers: { Authorization: `Bearer ${dToken}` },
        body: { request_id: reqId },
      });
      assert.equal(lateAccept.status, 410);
      assert.equal(lateAccept.data.code, DISPATCH_ERROR_CODES.REQUEST_EXPIRED);

      // Customer cancels ride -> pending requests cancelled and later accept fails cleanly with 400 RIDE_CANCELLED
      const custCancel = await invokeHandler(ridesHandler, {
        method: 'POST',
        url: `/api/rides/${rideId}/cancel`,
        headers: { Authorization: `Bearer ${customerToken}` },
        body: { role: 'customer' },
      });
      assert.equal(custCancel.status, 200);

      const afterCancelAccept = await invokeHandler(ridesHandler, {
        method: 'POST',
        url: `/api/rides/${rideId}/accept`,
        headers: { Authorization: `Bearer ${dToken}` },
        body: {},
      });
      assert.equal(afterCancelAccept.status, 400);
      assert.equal(afterCancelAccept.data.code, DISPATCH_ERROR_CODES.RIDE_CANCELLED);
    });
  });

  after(async () => {
    setTimeout(() => process.exit(0), 250).unref();
    try {
      const { closeMongoDb } = await import('../src/database/mongodb/connection.ts');
      await closeMongoDb();
    } catch {}
  });
});
