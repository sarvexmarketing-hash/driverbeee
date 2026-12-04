import test, { describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { getPostgresPool, pgQuery } from '../src/database/postgres/connection.ts';
import phoneOtpHandler from '../api/auth/phone-otp.ts';
import googleAuthHandler from '../api/auth/google.ts';
import bannersHandler from '../api/banners.ts';
import categoriesHandler from '../api/vehicle-categories.ts';
import referralsHandler from '../api/referrals.ts';
import locationsHandler from '../api/locations.ts';
import bookingsHandler from '../api/bookings.ts';
import notificationsHandler from '../api/notifications.ts';
import adminOverviewHandler from '../api/admin/overview.ts';
import profilesHandler from '../api/profiles.ts';
import driverKycHandler from '../api/driver-kyc.ts';
import driversHandler from '../api/drivers.ts';
import { generateAccessToken } from '../src/services/authService.ts';
import { DriverProviderRegistry } from '../src/services/driverProvider.ts';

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

describe('DriverBee Complete App E2E Verification Suite', () => {
  before(async () => {
    await getPostgresPool();
    // Seed 2 KYC-approved on-duty drivers for dispatch tests
    await pgQuery(`
      INSERT INTO users (id, full_name, phone, role, is_verified)
      VALUES
        ('drv_e2e_a', 'Ramesh Naidu', '+919849111223', 'driver', true),
        ('drv_e2e_b', 'Imran Khan', '+919849222334', 'driver', true)
      ON CONFLICT (id) DO NOTHING;

      INSERT INTO driver_profiles (id, user_id, rating, trips_count, is_on_duty, area)
      VALUES
        ('dp_e2e_a', 'drv_e2e_a', 4.95, 420, true, 'Warangal'),
        ('dp_e2e_b', 'drv_e2e_b', 4.91, 310, true, 'Warangal')
      ON CONFLICT (id) DO NOTHING;

      INSERT INTO driver_applications (id, user_id, full_name, phone, city, state, status)
      VALUES
        ('da_e2e_a', 'drv_e2e_a', 'Ramesh Naidu', '+919849111223', 'Warangal', 'Telangana', 'APPROVED'),
        ('da_e2e_b', 'drv_e2e_b', 'Imran Khan', '+919849222334', 'Warangal', 'Telangana', 'APPROVED')
      ON CONFLICT (id) DO NOTHING;
    `);
  });

  describe('1. Authentication & Deduplication (Phone OTP + Google Sign-In)', () => {
    let userAId;

    test('rejects invalid OTP and authenticates valid OTP without duplicate user creation', async () => {
      const otpReq = await invokeHandler(phoneOtpHandler, {
        method: 'POST',
        url: '/api/auth/phone-otp',
        body: { action: 'request', phone: '9848099887' },
      });
      assert.equal(otpReq.status, 200);
      assert.equal(otpReq.data.success, true);

      const badVerify = await invokeHandler(phoneOtpHandler, {
        method: 'POST',
        url: '/api/auth/phone-otp',
        body: { action: 'verify', phone: '9848099887', otp: '999999' },
      });
      assert.equal(badVerify.status, 401);
      assert.equal(badVerify.data.success, false);

      const goodVerify = await invokeHandler(phoneOtpHandler, {
        method: 'POST',
        url: '/api/auth/phone-otp',
        body: { action: 'verify', phone: '9848099887', otp: '123456', fullName: 'Priya Reddy' },
      });
      assert.equal(goodVerify.status, 200);
      assert.equal(goodVerify.data.success, true);
      assert.ok(goodVerify.data.accessToken);
      assert.ok(goodVerify.data.user.referral_code);
      userAId = goodVerify.data.user.id;

      // Second login with same phone must return exact same user ID
      const repeatVerify = await invokeHandler(phoneOtpHandler, {
        method: 'POST',
        url: '/api/auth/phone-otp',
        body: { action: 'verify', phone: '+91 98480 99887', otp: '123456' },
      });
      assert.equal(repeatVerify.status, 200);
      assert.equal(repeatVerify.data.user.id, userAId);
    });

    test('Google Sign-In deduplicates on email', async () => {
      const g1 = await invokeHandler(googleAuthHandler, {
        method: 'POST',
        url: '/api/auth/google',
        body: { email: 'kiran.kumar@gmail.com', fullName: 'Kiran Kumar', googleId: 'g_101' },
      });
      assert.equal(g1.status, 200);
      assert.equal(g1.data.success, true);

      const g2 = await invokeHandler(googleAuthHandler, {
        method: 'POST',
        url: '/api/auth/google',
        body: { email: 'KIRAN.KUMAR@GMAIL.COM', fullName: 'Kiran Kumar' },
      });
      assert.equal(g2.status, 200);
      assert.equal(g2.data.user.id, g1.data.user.id);
    });
  });

  describe('2. Admin-Controlled Banners, Vehicle Categories & DriveU Abstraction', () => {
    test('returns and manages scrolling promotional banners', async () => {
      const list1 = await invokeHandler(bannersHandler, { method: 'GET', url: '/api/banners' });
      assert.equal(list1.status, 200);
      assert.ok(list1.data.banners.length >= 3);

      const created = await invokeHandler(bannersHandler, {
        method: 'POST',
        url: '/api/banners',
        body: { title: 'Monsoon 25% Off', subtitle: 'Safe night chauffeurs', badge_text: 'NEW' },
      });
      assert.equal(created.status, 201);
      assert.equal(created.data.banner.title, 'Monsoon 25% Off');
    });

    test('supports configurable vehicle categories (Bike, Auto, Sedan, SUV + custom)', async () => {
      const cats = await invokeHandler(categoriesHandler, { method: 'GET', url: '/api/vehicle-categories' });
      assert.equal(cats.status, 200);
      const codes = cats.data.categories.map((c) => c.code);
      assert.ok(codes.includes('bike'));
      assert.ok(codes.includes('auto'));
      assert.ok(codes.includes('sedan'));
      assert.ok(codes.includes('suv'));

      const added = await invokeHandler(categoriesHandler, {
        method: 'POST',
        url: '/api/vehicle-categories',
        body: { code: 'prime_ev', name: 'Electric Prime', base_fare: 179, per_km_rate: 13 },
      });
      assert.equal(added.status, 201);
      assert.equal(added.data.category.code, 'prime_ev');
    });

    test('DriveU-style DriverProvider abstraction reports internal + integration-ready external providers', () => {
      const providers = DriverProviderRegistry.listProviders();
      const internal = providers.find((p) => p.providerId === 'driverbee');
      const external = providers.find((p) => p.providerId === 'external_driveu');
      assert.equal(internal.configured, true);
      assert.equal(external.configured, false);
    });
  });

  describe('3. Referrals & Saved Locations', () => {
    test('saves Home/Work places and searches AP & Telangana landmarks', async () => {
      const saveHome = await invokeHandler(locationsHandler, {
        method: 'POST',
        url: '/api/locations',
        body: { userId: 'cust_loc_1', label: 'Home', address: 'Subedari, Hanamkonda', latitude: 18.009, longitude: 79.552 },
      });
      assert.equal(saveHome.status, 201);

      const search = await invokeHandler(locationsHandler, {
        method: 'GET',
        url: '/api/locations?action=search&q=Vijayawada',
      });
      assert.equal(search.status, 200);
      assert.ok(search.data.locations.some((l) => l.city.includes('Vijayawada')));
    });

    test('generates referral code, applies invite, and updates admin config', async () => {
      const refOwner = await invokeHandler(referralsHandler, {
        method: 'GET',
        url: '/api/referrals?userId=ref_owner_1',
      });
      assert.equal(refOwner.status, 200);
      const code = refOwner.data.referralCode;
      assert.ok(code);

      const apply = await invokeHandler(referralsHandler, {
        method: 'POST',
        url: '/api/referrals',
        body: { userId: 'ref_friend_1', referralCode: code },
      });
      assert.equal(apply.status, 201);
      assert.equal(apply.data.refereeDiscountCredited, 50);
    });
  });

  describe('4. Critical Full Ride Lifecycle: Book -> Alert -> Accept -> Live GPS -> OTP Gate -> Complete -> Admin', () => {
    test('executes full end-to-end ride with strict OTP verification gate and atomic driver lock', async () => {
      try {
      // 1. Customer books ride
      const createRes = await invokeHandler(bookingsHandler, {
        method: 'POST',
        url: '/api/bookings',
        body: {
          customer_id: 'ref_friend_1',
          customer_name: 'Sita Devi',
          customer_phone: '+91 98480 55001',
          trip_type: 'city',
          vehicle_category: 'sedan',
          pickup_address: 'Hanamkonda Bus Station, Warangal',
          drop_address: 'Kazipet Railway Junction, Warangal',
          pickup_lat: 18.0061,
          pickup_lng: 79.5584,
          drop_lat: 17.9784,
          drop_lng: 79.5112,
          estimated_distance_km: 6.5,
          estimated_duration_minutes: 18,
          estimated_fare: 280,
          payment_method: 'upi',
        },
      });
      assert.equal(createRes.status, 201);
      const booking = createRes.data.booking;
      assert.ok(booking.id);
      assert.match(String(booking.ride_otp), /^\d{4}$/);

      // 2. Two drivers try to accept simultaneously -> strictly one wins!
      const [accA, accB] = await Promise.all([
        invokeHandler(bookingsHandler, {
          method: 'PATCH',
          url: '/api/bookings',
          body: { id: booking.id, action: 'accept', status: 'accepted', driverId: 'drv_e2e_a' },
        }),
        invokeHandler(bookingsHandler, {
          method: 'PATCH',
          url: '/api/bookings',
          body: { id: booking.id, action: 'accept', status: 'accepted', driverId: 'drv_e2e_b' },
        }),
      ]);
      const statuses = [accA.status, accB.status].sort();
      assert.deepEqual(statuses, [200, 409]);
      const winningDriverId = accA.status === 200 ? 'drv_e2e_a' : 'drv_e2e_b';

      // 3. Driver updates live GPS & dynamic ETA
      const locUpd = await invokeHandler(bookingsHandler, {
        method: 'PATCH',
        url: '/api/bookings',
        body: {
          id: booking.id,
          action: 'update-location',
          driverId: winningDriverId,
          latitude: 18.002,
          longitude: 79.555,
        },
      });
      assert.equal(locUpd.status, 200);
      assert.ok(locUpd.data.etaMinutes >= 1);

      // 4. Driver progresses to pickup
      await invokeHandler(bookingsHandler, {
        method: 'PATCH',
        url: '/api/bookings',
        body: { id: booking.id, status: 'DRIVER_ARRIVING', driverId: winningDriverId },
      });
      await invokeHandler(bookingsHandler, {
        method: 'PATCH',
        url: '/api/bookings',
        body: { id: booking.id, status: 'DRIVER_ARRIVED', driverId: winningDriverId },
      });

      // 5. Wrong OTP MUST block ride start!
      const wrongOtp = booking.ride_otp === '0000' ? '9999' : '0000';
      const badOtpRes = await invokeHandler(bookingsHandler, {
        method: 'PATCH',
        url: '/api/bookings',
        body: { id: booking.id, action: 'verify-otp', otp: wrongOtp, driverId: winningDriverId },
      });
      assert.equal(badOtpRes.status, 400);
      assert.equal(badOtpRes.data.success, false);

      // Verify status did NOT start
      const checkBeforeOtp = await invokeHandler(bookingsHandler, {
        method: 'GET',
        url: `/api/bookings?id=${booking.id}`,
      });
      assert.equal(checkBeforeOtp.data.booking.status, 'DRIVER_ARRIVED');
      assert.equal(checkBeforeOtp.data.booking.otp_verified, false);

      // 6. Correct OTP starts the ride!
      const goodOtpRes = await invokeHandler(bookingsHandler, {
        method: 'PATCH',
        url: '/api/bookings',
        body: { id: booking.id, action: 'verify-otp', otp: booking.ride_otp, driverId: winningDriverId },
      });
      assert.equal(goodOtpRes.status, 200);
      assert.equal(goodOtpRes.data.booking.status, 'RIDE_STARTED');
      assert.equal(goodOtpRes.data.booking.otp_verified, true);
      assert.ok(goodOtpRes.data.booking.started_at);

      // 7. Complete ride -> records completion, payment, ledger, and referral reward!
      const completeRes = await invokeHandler(bookingsHandler, {
        method: 'PATCH',
        url: '/api/bookings',
        body: { id: booking.id, status: 'completed', driverId: winningDriverId, payment_method: 'upi' },
      });
      assert.equal(completeRes.status, 200);
      assert.equal(completeRes.data.booking.status, 'completed');
      assert.equal(completeRes.data.booking.payment_status, 'paid');
      assert.ok(completeRes.data.booking.completed_at);

      // 8. Check notifications recorded for customer
      const notifRes = await invokeHandler(notificationsHandler, {
        method: 'GET',
        url: `/api/notifications?userId=ref_friend_1&role=customer`,
      });
      assert.equal(notifRes.status, 200);
      assert.ok(notifRes.data.notifications.some((n) => n.booking_id === booking.id && n.event_type === 'RIDE_COMPLETED'));

      // 9. Check Admin overview shows completed booking & driver telemetry
      const adminRes = await invokeHandler(adminOverviewHandler, {
        method: 'GET',
        url: '/api/admin/overview',
      });
      assert.equal(adminRes.status, 200);
      assert.ok(adminRes.data.bookings.some((b) => b.id === booking.id));
      } catch (err) {
        console.error('TEST 4 FAILURE DETAILS:', err);
        throw err;
      }
    });
  });

  describe('5. Security, RBAC, Fare Integrity, Outstation & Account Deletion', () => {
    test('enforces JWT RBAC, blocks bad tokens, cross-role privilege escalation, and fare tampering', async () => {
      const customerToken = generateAccessToken({ userId: 'cust_sec_1', role: 'customer', phone: '+919900112233' });
      const driverToken = generateAccessToken({ userId: 'drv_sec_1', role: 'driver', phone: '+919800112233' });

      // Invalid JWT rejected with 401
      const badJwtRes = await invokeHandler(adminOverviewHandler, {
        method: 'GET',
        url: '/api/admin/overview',
        headers: { authorization: 'Bearer invalid.jwt.token' },
      });
      assert.equal(badJwtRes.status, 401);

      // Customer token blocked from Admin endpoint (403) & KYC approval (403)
      const custAdminRes = await invokeHandler(adminOverviewHandler, {
        method: 'GET',
        url: '/api/admin/overview',
        headers: { authorization: `Bearer ${customerToken}` },
      });
      assert.equal(custAdminRes.status, 403);

      const custKycApprove = await invokeHandler(driverKycHandler, {
        method: 'POST',
        url: '/api/driver-kyc',
        headers: { authorization: `Bearer ${customerToken}` },
        body: { action: 'UPDATE_STATUS', driverId: 'drv_sec_1', status: 'APPROVED' },
      });
      assert.equal(custKycApprove.status, 403);

      // Customer token blocked from accepting rides (403)
      const custAcceptRes = await invokeHandler(bookingsHandler, {
        method: 'PATCH',
        url: '/api/bookings',
        headers: { authorization: `Bearer ${customerToken}` },
        body: { id: 'DB-NONEXISTENT', action: 'accept', driverId: 'drv_sec_1' },
      });
      // Either 404 (not found before accept check) or 403 if exists -> verify on real booking below!
      assert.ok([403, 404].includes(custAcceptRes.status));

      // Outstation full lifecycle + Fare tampering protection + Unstarted completion block
      const outRes = await invokeHandler(bookingsHandler, {
        method: 'POST',
        url: '/api/bookings',
        headers: { authorization: `Bearer ${customerToken}` },
        body: {
          customer_id: 'cust_sec_1',
          customer_name: 'Outstation Security Rider',
          customer_phone: '+91 99001 12233',
          trip_type: 'outside',
          outstation_days: 2,
          vehicle_category: 'suv',
          pickup_address: 'Hanamkonda, Warangal',
          drop_address: 'Gachibowli, Hyderabad',
          payment_method: 'cash',
        },
      });
      assert.equal(outRes.status, 201);
      const outBooking = outRes.data.booking;
      assert.ok(Number(outBooking.estimated_fare) >= 3000, 'Server computes outstation fare (>= 1500/day * 2)');

      // Completing an unstarted ride MUST fail with 400
      const unstartedComplete = await invokeHandler(bookingsHandler, {
        method: 'PATCH',
        url: '/api/bookings',
        headers: { authorization: `Bearer ${driverToken}` },
        body: { id: outBooking.id, status: 'completed', driverId: 'drv_sec_1' },
      });
      assert.equal(unstartedComplete.status, 400);

      // Customer token blocked from accepting a real booking
      const custRealAccept = await invokeHandler(bookingsHandler, {
        method: 'PATCH',
        url: '/api/bookings',
        headers: { authorization: `Bearer ${customerToken}` },
        body: { id: outBooking.id, action: 'accept', status: 'accepted', driverId: 'drv_sec_1' },
      });
      assert.equal(custRealAccept.status, 403);

      // Driver accepts first booking
      const drvAccept1 = await invokeHandler(bookingsHandler, {
        method: 'PATCH',
        url: '/api/bookings',
        headers: { authorization: `Bearer ${driverToken}` },
        body: { id: outBooking.id, action: 'accept', status: 'accepted', driverId: 'drv_sec_1' },
      });
      assert.equal(drvAccept1.status, 200);

      // Driver CANNOT accept a second simultaneous active ride -> 409 Conflict
      const secondRide = await invokeHandler(bookingsHandler, {
        method: 'POST',
        url: '/api/bookings',
        body: {
          customer_id: 'cust_sec_1',
          customer_name: 'Concurrent Guard Rider',
          pickup_address: 'Kazipet, Warangal',
          trip_type: 'city',
        },
      });
      assert.equal(secondRide.status, 201);
      const drvAccept2 = await invokeHandler(bookingsHandler, {
        method: 'PATCH',
        url: '/api/bookings',
        headers: { authorization: `Bearer ${driverToken}` },
        body: { id: secondRide.data.booking.id, action: 'accept', status: 'accepted', driverId: 'drv_sec_1' },
      });
      assert.equal(drvAccept2.status, 409);

      // Verify OTP & complete outstation ride while attempting client fare tampering (actual_fare: 1)
      const otpOk = await invokeHandler(bookingsHandler, {
        method: 'PATCH',
        url: '/api/bookings',
        headers: { authorization: `Bearer ${driverToken}` },
        body: { id: outBooking.id, action: 'verify-otp', otp: outBooking.ride_otp, driverId: 'drv_sec_1' },
      });
      assert.equal(otpOk.status, 200);

      const tamperedComplete = await invokeHandler(bookingsHandler, {
        method: 'PATCH',
        url: '/api/bookings',
        headers: { authorization: `Bearer ${customerToken}` },
        body: { id: outBooking.id, status: 'completed', actual_fare: 1 },
      });
      assert.equal(tamperedComplete.status, 200);
      assert.equal(
        Number(tamperedComplete.data.booking.actual_fare),
        Number(outBooking.estimated_fare),
        'Client actual_fare tampering MUST be ignored server-side'
      );
    });

    test('supports Play Store account deletion and anonymization via DELETE /api/profiles', async () => {
      const delUserId = `usr_del_${Date.now()}`;
      await pgQuery(
        `INSERT INTO users (id, full_name, phone, email, role) VALUES ($1, 'Delete Me User', '+919700001122', 'deleteme@driverbee.in', 'customer');`,
        [delUserId]
      );
      const userToken = generateAccessToken({ userId: delUserId, role: 'customer', phone: '+919700001122' });

      const delRes = await invokeHandler(profilesHandler, {
        method: 'DELETE',
        url: `/api/profiles?id=${delUserId}`,
        headers: { authorization: `Bearer ${userToken}` },
      });
      assert.equal(delRes.status, 200);
      assert.equal(delRes.data.success, true);

      const checkUser = await pgQuery(`SELECT full_name, email FROM users WHERE id = $1;`, [delUserId]);
      assert.equal(checkUser.rows[0].full_name, 'Deleted User');
      assert.equal(checkUser.rows[0].email, null);
    });
  });

  describe('6. Uber/Rapido Multi-Driver Nearby Broadcast & Single-Winner Accept', () => {
    test('alerts all nearby online drivers (>3) and allows strictly first driver to win accept race', async () => {
      const nearbyDriverIds = ['drv_near_1', 'drv_near_2', 'drv_near_3', 'drv_near_4', 'drv_near_5'];
      for (let i = 0; i < nearbyDriverIds.length; i++) {
        await invokeHandler(driversHandler, {
          method: 'PATCH',
          url: '/api/drivers',
          body: {
            id: nearbyDriverIds[i],
            action: 'heartbeat',
            is_on_duty: true,
            name: `Nearby Partner ${i + 1}`,
            phone: `+91 98481 0000${i}`,
            latitude: 17.7219 + i * 0.0025,
            longitude: 83.3149 + i * 0.0025,
          },
        });
      }

      // Far-away driver (> 200 km away in Hyderabad) must NOT get local city broadcast offer
      await invokeHandler(driversHandler, {
        method: 'PATCH',
        url: '/api/drivers',
        body: {
          id: 'drv_far_hyd',
          action: 'heartbeat',
          is_on_duty: true,
          name: 'Far Hyderabad Partner',
          phone: '+91 98481 99999',
          latitude: 17.385,
          longitude: 78.4867,
        },
      });

      const rideRes = await invokeHandler(bookingsHandler, {
        method: 'POST',
        url: '/api/bookings',
        body: {
          customer_id: 'cust_vizag_1',
          customer_name: 'Vizag Broadcast Test',
          pickup_address: 'Siripuram Junction, Visakhapatnam',
          drop_address: 'RK Beach Road, Visakhapatnam',
          pickup_lat: 17.7219,
          pickup_lng: 83.3149,
          drop_lat: 17.7143,
          drop_lng: 83.3237,
          trip_type: 'city',
        },
      });
      assert.equal(rideRes.status, 201);
      const rideId = rideRes.data.booking.id;

      // Verify ALL 5 nearby drivers received dispatch_offers & NEW_RIDE_REQUEST alerts (not capped at 3)
      const offersRes = await pgQuery(
        `SELECT driver_id, status FROM dispatch_offers WHERE booking_id = $1 AND status = 'OFFERED';`,
        [rideId]
      );
      const offeredIds = offersRes.rows.map((r) => r.driver_id);
      for (const dId of nearbyDriverIds) {
        assert.ok(offeredIds.includes(dId), `Expected nearby driver ${dId} to receive broadcast offer`);
      }
      assert.equal(offeredIds.includes('drv_far_hyd'), false, 'Far driver must not receive nearby city alert');

      // Verify Driver App nearby poll endpoint returns request with distance & pickup ETA
      const pollRes = await invokeHandler(bookingsHandler, {
        method: 'GET',
        url: `/api/bookings?nearbyForDriver=drv_near_3&lat=17.7299&lng=83.3229`,
      });
      assert.equal(pollRes.status, 200);
      const matchedItem = pollRes.data.bookings.find((b) => b.id === rideId);
      assert.ok(matchedItem, 'Nearby driver poll must include the new ride');
      assert.ok(typeof matchedItem.distance_to_pickup_km === 'number');

      // Simulate all 5 nearby drivers tapping Accept at once -> strictly ONE wins (200), others 409
      const raceResults = await Promise.all(
        nearbyDriverIds.map((dId) =>
          invokeHandler(bookingsHandler, {
            method: 'PATCH',
            url: '/api/bookings',
            body: { id: rideId, action: 'accept', status: 'accepted', driverId: dId },
          })
        )
      );
      const winners = raceResults.filter((r) => r.status === 200);
      const losers = raceResults.filter((r) => r.status === 409);
      assert.equal(winners.length, 1);
      assert.equal(losers.length, nearbyDriverIds.length - 1);

      // Verify other drivers no longer see the claimed ride in nearbyForDriver feed
      const afterPoll = await invokeHandler(bookingsHandler, {
        method: 'GET',
        url: `/api/bookings?nearbyForDriver=drv_near_5&lat=17.7379&lng=83.3309`,
      });
      assert.equal(afterPoll.data.bookings.some((b) => b.id === rideId), false);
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
