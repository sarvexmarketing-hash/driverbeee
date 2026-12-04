import {
  createBooking,
  getBookingById,
  getAllBookings,
  getBookingsByCustomer,
  getBookingsByDriver,
  updateBooking,
  deleteBooking,
  acceptBookingByDriver,
  updateBookingStatus,
  verifyBookingOtp,
  updateDriverLiveLocation,
} from '../src/database/postgres/repositories/bookingRepository.ts';
import { settleTripFareAndCommission } from '../src/database/postgres/repositories/walletRepository.ts';
import { processNotifyBooking } from './notify-booking.ts';
import { emitRealtimeEvent } from '../src/services/realtimeService.ts';
import { validateRideTransition, normalizeRideState } from '../src/services/rideStateMachine.ts';
import { scheduleFutureRide } from '../src/services/scheduledRideService.ts';
import { pgQuery } from '../src/database/postgres/connection.ts';
import {
  validateRideAgainstPolicy,
  checkBudgetAvailability,
  createCorporateApprovalRequest,
  linkCorporateRide,
  deductCorporateBudgetAtomic,
} from '../src/services/corporateService.ts';
import { finalizeRideFinancials } from '../src/services/authoritativeLedgerService.ts';
import { DriverProviderRegistry } from '../src/services/driverProvider.ts';
import { createInAppNotification } from '../src/services/notificationService.ts';
import { calculateFare } from '../src/services/fareEngine.ts';
import { enforceRole, applySecurityHeaders } from '../src/services/authMiddleware.ts';
import { RideDispatchService, logDispatchEvent } from '../src/services/rideDispatchService.ts';
import crypto from 'crypto';

export default async function handler(req: any, res: any) {
  applySecurityHeaders(res);
  const method = req.method || 'GET';

  const sendJson = (status: number, data: any) => {
    if (typeof res.status === 'function') res.status(status);
    else res.statusCode = status;
    if (typeof res.json === 'function') res.json(data);
    else {
      if (!res.getHeader || !res.getHeader('Content-Type')) {
        res.setHeader('Content-Type', 'application/json');
      }
      res.end(JSON.stringify(data));
    }
  };

  const urlObj = new URL(req.url || '/', `http://${req.headers?.host || 'localhost'}`);
  const query = Object.fromEntries(urlObj.searchParams.entries());

  try {
    // ───────────────────────────────────────────────────────────────────────────
    // GET /api/bookings
    // ───────────────────────────────────────────────────────────────────────────
    if (method === 'GET') {
      const auth = enforceRole(req, res, ['customer', 'driver', 'admin']);
      if (!auth.authorized) return;
      const { id, userId, driverId, status, nearbyForDriver, lat, lng, radiusKm } = query;

      if (id) {
        const booking = await getBookingById(id);
        if (!booking) return sendJson(404, { success: false, error: 'Booking not found' });
        const stopsRes = await pgQuery(`SELECT * FROM ride_stops WHERE booking_id = $1 ORDER BY stop_sequence ASC;`, [id]);
        return sendJson(200, { success: true, booking: { ...booking, stops: stopsRes.rows } });
      }

      if (nearbyForDriver) {
        const { calculateHaversineDistance } = await import('../src/services/driverMatchingEngine.ts');
        const allOpen = (await getAllBookings()).filter(
          (b) =>
            ['pending', 'REQUESTED', 'SEARCHING_DRIVER', 'assigned', 'DRIVER_ASSIGNED'].includes(b.status) &&
            !b.driver_id
        );
        const drvLat = lat !== undefined && !Number.isNaN(Number(lat)) ? Number(lat) : null;
        const drvLng = lng !== undefined && !Number.isNaN(Number(lng)) ? Number(lng) : null;
        const maxRadius = radiusKm ? Number(radiusKm) : 30;

        const [offersRes, rideReqRes] = await Promise.all([
          pgQuery(
            `SELECT booking_id, distance_km, eta_minutes FROM dispatch_offers WHERE driver_id = $1 AND status = 'OFFERED';`,
            [nearbyForDriver]
          ),
          pgQuery(
            `SELECT id, ride_id, status, dispatch_round, distance_km, expires_at
             FROM ride_driver_requests
             WHERE driver_id = $1 AND status = 'PENDING' AND expires_at > $2;`,
            [nearbyForDriver, new Date().toISOString()]
          ),
        ]);
        const offeredMap = new Map<string, any>(offersRes.rows.map((r: any) => [r.booking_id, r]));
        const reqMap = new Map<string, any>(rideReqRes.rows.map((r: any) => [r.ride_id, r]));

        const enriched = allOpen
          .map((b) => {
            const pLat = Number(b.pickup_lat ?? 17.9689);
            const pLng = Number(b.pickup_lng ?? 79.5941);
            const activeReq = reqMap.get(b.id);
            const distKm =
              drvLat !== null && drvLng !== null
                ? Number(calculateHaversineDistance(drvLat, drvLng, pLat, pLng).toFixed(2))
                : Number(activeReq?.distance_km ?? offeredMap.get(b.id)?.distance_km ?? 2.4);
            const pickupEta = Math.max(2, Math.round((distKm / 25) * 60) + 2);
            return {
              ...b,
              distance_to_pickup_km: distKm,
              pickup_eta_minutes: pickupEta,
              is_direct_offer: offeredMap.has(b.id) || Boolean(activeReq),
              request_id: activeReq?.id || null,
              expires_at: activeReq?.expires_at || null,
              dispatch_round: activeReq?.dispatch_round || b.dispatch_round || 1,
            };
          })
          .filter((b) => b.is_direct_offer || drvLat === null || b.distance_to_pickup_km <= maxRadius || b.trip_type === 'outside')
          .sort((a, b) => a.distance_to_pickup_km - b.distance_to_pickup_km);

        return sendJson(200, { success: true, bookings: enriched });
      }

      if (userId) {
        const bookings = await getBookingsByCustomer(userId);
        return sendJson(200, { success: true, bookings });
      }

      if (driverId) {
        const bookings = await getBookingsByDriver(driverId);
        return sendJson(200, { success: true, bookings });
      }

      const bookings = await getAllBookings(status as string);
      return sendJson(200, { success: true, bookings });
    }

    // ───────────────────────────────────────────────────────────────────────────
    // POST /api/bookings (Create Booking)
    // ───────────────────────────────────────────────────────────────────────────
    if (method === 'POST') {
      const auth = enforceRole(req, res, ['customer', 'admin']);
      if (!auth.authorized) return;
      const payload = req.body || {};

      if (!payload.customer_name && !payload.pickup_address) {
        return sendJson(400, {
          success: false,
          error: 'Missing required booking fields (customer_name or pickup_address)',
        });
      }

      const id = payload.id || `DB-${Math.floor(100000 + Math.random() * 900000)}`;
      const vehicleCategory = String(payload.vehicle_category || payload.vehicleCategory || 'sedan').toLowerCase();
      const distanceKm = Number(payload.estimated_distance_km || payload.distanceKm || (payload.trip_type === 'outside' ? 120 : 8.5));
      const durationHours = Number(payload.duration || payload.estimated_duration_hours || 2.0);
      const durationMinutes = Number(payload.estimated_duration_minutes || Math.round(durationHours * 60));

      // Server-side authoritative fare estimation (never trust arbitrary low client price)
      let authoritativeFare = Number(payload.estimated_fare || 0);
      try {
        const catRes = await pgQuery(`SELECT * FROM vehicle_categories WHERE code = $1 LIMIT 1;`, [vehicleCategory]);
        const cat = catRes.rows[0];
        if (cat) {
          const tripType = payload.trip_type || 'city';
          if (tripType === 'outside') {
            const days = Math.max(1, Number(payload.outstation_days || Math.ceil(durationHours / 8) || 1));
            authoritativeFare = Math.max(Number(cat.base_fare) * 3, 1500 * days);
          } else {
            const calc = await calculateFare({
              serviceCategory: tripType === 'oneway' ? 'city' : tripType,
              distanceKm,
              durationMinutes: Math.min(durationMinutes, 180),
              promoCode: payload.promo_code,
              latitude: payload.pickup_lat,
              longitude: payload.pickup_lng,
            });
            const catEstimated = Math.round(Number(cat.base_fare) + Math.max(0, distanceKm - 2) * Number(cat.per_km_rate));
            authoritativeFare = authoritativeFare > 0
              ? Math.max(catEstimated, Math.min(authoritativeFare, catEstimated * 3))
              : Math.max(catEstimated, calc.finalFare);
          }
        } else if (authoritativeFare <= 0) {
          const calc = await calculateFare({
            serviceCategory: payload.trip_type || 'city',
            distanceKm,
            durationMinutes,
            promoCode: payload.promo_code,
          });
          authoritativeFare = calc.finalFare;
        }
      } catch {
        if (authoritativeFare <= 0) authoritativeFare = 349;
      }

      // ── Corporate B2B Policy & Budget Pre-validation ──
      const isCorporate = Boolean(payload.is_corporate || payload.organization_id);
      const orgId = payload.organization_id;
      const employeeUserId = payload.customer_id || payload.userId;
      let corporateApprovalRecord: any = null;

      if (isCorporate && orgId && employeeUserId) {
        const policyCheck = await validateRideAgainstPolicy({
          orgId,
          employeeUserId,
          category: payload.car_model || payload.category || 'Sedan',
          estimatedFare: authoritativeFare,
          rideTimeString: payload.scheduled_time || '10:00',
        });

        if (!policyCheck.allowed) {
          return sendJson(403, {
            success: false,
            error: `Corporate policy violation: ${policyCheck.reasons.join('; ')}`,
            policyViolations: policyCheck.reasons,
          });
        }

        const budgetCheck = await checkBudgetAvailability(orgId, employeeUserId, authoritativeFare);
        if (!budgetCheck.available) {
          return sendJson(403, {
            success: false,
            error: `Corporate budget exceeded: ${budgetCheck.reasons.join('; ')}`,
            budgetViolations: budgetCheck.reasons,
          });
        }

        if (policyCheck.requiresApproval && !payload.approved_by) {
          corporateApprovalRecord = await createCorporateApprovalRequest({
            orgId,
            bookingId: id,
            employeeUserId,
            estimatedFare: authoritativeFare,
            policyReason: policyCheck.reasons.join('; '),
          });
        }
      }

      const initialStatus = corporateApprovalRecord ? 'pending_approval' : (payload.status || 'SEARCHING_DRIVER');

      const created = await createBooking({
        id,
        customer_id: payload.customer_id || payload.userId || 'cust_guest',
        customer_name: payload.customer_name || 'DriverBee Customer',
        customer_phone: payload.customer_phone,
        customer_email: payload.customer_email,
        trip_type: payload.trip_type || 'city',
        status: initialStatus,
        pickup_address: payload.pickup_address || 'Warangal',
        drop_address: payload.drop_address || null,
        pickup_lat: payload.pickup_lat ? Number(payload.pickup_lat) : 17.9689,
        pickup_lng: payload.pickup_lng ? Number(payload.pickup_lng) : 79.5941,
        drop_lat: payload.drop_lat ? Number(payload.drop_lat) : 17.9985,
        drop_lng: payload.drop_lng ? Number(payload.drop_lng) : 79.5612,
        pickup_date: payload.scheduled_date || payload.pickup_date || new Date().toISOString().split('T')[0],
        pickup_time: payload.scheduled_time || payload.pickup_time || '09:00 AM',
        estimated_duration_hours: durationHours,
        estimated_distance_km: distanceKm,
        estimated_duration_minutes: durationMinutes,
        vehicle_category: vehicleCategory,
        car_type: payload.car_model || payload.car_type || 'Manual / Automatic',
        estimated_fare: authoritativeFare,
        driver_provider: payload.driver_provider || 'driverbee',
        payment_method: isCorporate ? 'corporate_billing' : (payload.payment_method || 'cash'),
        special_instructions: payload.notes || payload.special_instructions,
      });

      // Record recent locations cleanly
      try {
        if (payload.drop_address) {
          await pgQuery(
            `INSERT INTO recent_locations (id, user_id, address, city, latitude, longitude)
             VALUES ($1, $2, $3, $4, $5, $6);`,
            [
              `rec_${crypto.randomUUID()}`,
              created.customer_id,
              payload.drop_address,
              payload.pickup_address,
              created.drop_lat,
              created.drop_lng,
            ]
          );
        }
      } catch {}

      // Link corporate ride
      if (isCorporate && orgId && employeeUserId) {
        await linkCorporateRide({
          orgId,
          bookingId: created.id,
          employeeUserId,
          grossFare: Number(created.estimated_fare),
          departmentId: payload.department_id,
          costCenterId: payload.cost_center_id,
          policyId: payload.policy_id,
          approvalId: corporateApprovalRecord?.id || payload.approval_id,
        });
      }

      // Multi-stop routes
      if (Array.isArray(payload.stops) && payload.stops.length > 0) {
        for (let i = 0; i < payload.stops.length; i++) {
          const s = payload.stops[i];
          const stopId = `stp_${crypto.randomUUID()}`;
          await pgQuery(`
            INSERT INTO ride_stops (id, booking_id, stop_sequence, address, latitude, longitude)
            VALUES ($1, $2, $3, $4, $5, $6);
          `, [stopId, created.id, i + 1, s.address || String(s), s.latitude || null, s.longitude || null]);
        }
      }

      // Scheduled rides
      if (payload.is_scheduled || payload.scheduled_for) {
        try {
          await scheduleFutureRide({
            bookingId: created.id,
            customerId: created.customer_id,
            scheduledFor: payload.scheduled_for || `${created.pickup_date}T${created.pickup_time || '09:00:00'}Z`,
            advanceNoticeMinutes: payload.advance_notice_minutes || 30,
          });
        } catch (schedErr) {
          console.warn('[DriverBee Bookings API] Schedule notice:', schedErr);
        }
      }

      logDispatchEvent('ride_created', { ride_id: created.id, customer_id: created.customer_id });

      // Trigger Progressive RideDispatchService (geospatial SQL query + RideDriverRequest + WS/Push)
      let matchedCandidatesCount = 0;
      let nearbyDriverIds: string[] = [];
      try {
        const dispatchRes = await RideDispatchService.startDispatch(created.id, {
          startRound: 1,
          scheduleBackgroundRounds: true,
        });
        matchedCandidatesCount = dispatchRes.dispatchedCount;

        // If progressive radius (2km) had 0 seeded/test drivers, include legacy provider fallback within 25km
        if (matchedCandidatesCount === 0) {
          const candidates = await DriverProviderRegistry.findAllCandidates({
            pickupLat: Number(created.pickup_lat || 17.9689),
            pickupLng: Number(created.pickup_lng || 79.5941),
            dropLat: Number(created.drop_lat || 17.9985),
            dropLng: Number(created.drop_lng || 79.5612),
            vehicleCategory,
            tripType: created.trip_type,
            radiusKm: created.trip_type === 'outside' ? 50 : 25,
          });
          matchedCandidatesCount = candidates.length;
          const broadcastPool = candidates.slice(0, 50);
          nearbyDriverIds = broadcastPool.map((c) => c.driverId);

          for (let i = 0; i < broadcastPool.length; i++) {
            const c = broadcastPool[i];
            await pgQuery(
              `INSERT INTO dispatch_offers (id, booking_id, driver_id, candidate_rank, matching_score, distance_km, eta_minutes, status)
               VALUES ($1, $2, $3, $4, $5, $6, $7, 'OFFERED');`,
              [`off_${crypto.randomUUID()}`, created.id, c.driverId, i + 1, c.matchingScore, c.distanceKm, c.etaMinutes]
            );
            await createInAppNotification({
              userId: c.driverId,
              role: 'driver',
              bookingId: created.id,
              title: 'New Ride Request Nearby!',
              message: `${created.pickup_address} → ${created.drop_address || 'Local City'} (${c.distanceKm.toFixed(1)} km away • ₹${created.estimated_fare})`,
              eventType: 'NEW_RIDE_REQUEST',
            });
          }
          emitRealtimeEvent('dispatch', {
            eventType: 'NEW_RIDE_REQUEST',
            booking: created,
            nearbyDriverIds,
          });
        }
      } catch (dispErr) {
        console.warn('[DriverBee Bookings API] Candidate dispatch notice:', dispErr);
      }

      await createInAppNotification({
        userId: created.customer_id,
        role: 'customer',
        bookingId: created.id,
        title: 'Booking Confirmed',
        message: `Searching ${matchedCandidatesCount || 'nearby'} drivers near ${created.pickup_address}. Your Ride Start PIN is ${created.ride_otp}.`,
        eventType: 'BOOKING_CONFIRMED',
      });

      // Broadcast instant Uber/Rapido alert to all real-time subscribers & nearby drivers
      emitRealtimeEvent('bookings', { eventType: 'INSERT', new: created, nearbyDriverIds });

      // Async WhatsApp / Email notification dispatch
      processNotifyBooking(created.id, created as any).catch((err) => {
        console.warn('[DriverBee Bookings API] Notification notice:', err);
      });

      return sendJson(201, {
        success: true,
        booking: created,
        matchedDriversCount: matchedCandidatesCount,
      });
    }

    // ───────────────────────────────────────────────────────────────────────────
    // PATCH /api/bookings (Update Booking, Verify OTP, Update Location, Accept, Complete)
    // ───────────────────────────────────────────────────────────────────────────
    if (method === 'PATCH' || method === 'PUT') {
      const patchAuth = enforceRole(req, res, ['customer', 'driver', 'admin']);
      if (!patchAuth.authorized) return;
      const payload = req.body || {};
      const bookingId = payload.id || query.id;

      if (!bookingId) {
        return sendJson(400, { success: false, error: 'Missing booking ID' });
      }

      const existingBooking = await getBookingById(bookingId);
      if (!existingBooking) {
        return sendJson(404, { success: false, error: 'Booking not found' });
      }

      // A. OTP Verification Gate before starting ride (Driver / Admin only)
      if (payload.action === 'verify-otp') {
        const drvAuth = enforceRole(req, res, ['driver', 'admin']);
        if (!drvAuth.authorized) return;
        const otpRes = await verifyBookingOtp(bookingId, payload.otp, payload.driverId || payload.driver_id);
        if (!otpRes.success) {
          return sendJson(400, { success: false, error: otpRes.error });
        }
        const hydrated = await getBookingById(bookingId);
        if (hydrated) {
          await createInAppNotification({
            userId: hydrated.customer_id,
            role: 'customer',
            bookingId,
            title: 'Ride Started!',
            message: `OTP verified. Your trip to ${hydrated.drop_address || 'your destination'} has started.`,
            eventType: 'RIDE_STARTED',
          });
          emitRealtimeEvent('bookings', { eventType: 'UPDATE', new: hydrated });
        }
        return sendJson(200, { success: true, booking: hydrated || otpRes.booking });
      }

      // B. Live Driver GPS Location & Dynamic ETA (Driver / Admin only)
      if (payload.action === 'update-location') {
        const drvAuth = enforceRole(req, res, ['driver', 'admin']);
        if (!drvAuth.authorized) return;
        const lat = Number(payload.latitude ?? payload.lat);
        const lng = Number(payload.longitude ?? payload.lng);
        if (Number.isNaN(lat) || Number.isNaN(lng)) {
          return sendJson(400, { success: false, error: 'Valid latitude and longitude are required' });
        }
        const locRes = await updateDriverLiveLocation({
          bookingId,
          driverId: payload.driverId || payload.driver_id || 'drv-demo-1',
          latitude: lat,
          longitude: lng,
        });
        const hydrated = await getBookingById(bookingId);
        if (hydrated) {
          emitRealtimeEvent('locations', {
            eventType: 'LOCATION_UPDATE',
            bookingId,
            latitude: lat,
            longitude: lng,
            etaMinutes: locRes.etaMinutes,
            distanceKm: locRes.distanceKm,
          });
          emitRealtimeEvent('bookings', { eventType: 'UPDATE', new: hydrated });
        }
        return sendJson(200, {
          success: true,
          booking: hydrated || locRes.booking,
          etaMinutes: locRes.etaMinutes,
          distanceKm: locRes.distanceKm,
        });
      }

      const updates: any = { ...payload };
      delete updates.id;
      delete updates.action;
      // Prevent client-side fare tampering unless authenticated admin explicitly adjusts fare
      if (!patchAuth.user || patchAuth.user.role !== 'admin') {
        delete updates.actual_fare;
        delete updates.estimated_fare;
      }

      // C. Atomic Driver Acceptance (Driver / Admin only)
      if ((updates.status === 'accepted' || updates.status === 'DRIVER_ACCEPTED' || payload.action === 'accept') && (updates.assigned_driver_id || payload.driverId || updates.driver_id)) {
        const drvAuth = enforceRole(req, res, ['driver', 'admin']);
        if (!drvAuth.authorized) return;
        const driverId = updates.assigned_driver_id || payload.driverId || updates.driver_id;
        const acceptRes = await acceptBookingByDriver(bookingId, driverId);
        if (!acceptRes.success) {
          return sendJson(409, { success: false, error: acceptRes.error || 'Booking already accepted by another driver' });
        }
        const hydrated = await getBookingById(bookingId);
        const finalBooking = hydrated || acceptRes.booking;
        if (finalBooking) {
          await createInAppNotification({
            userId: finalBooking.customer_id,
            role: 'customer',
            bookingId,
            title: 'Driver Assigned & Accepted!',
            message: `${finalBooking.driver_name || 'Your chauffeur'} is on the way. Share OTP ${finalBooking.ride_otp} when driver arrives.`,
            eventType: 'DRIVER_ACCEPTED',
          });
          emitRealtimeEvent('bookings', { eventType: 'UPDATE', new: finalBooking });
          emitRealtimeEvent('dispatch', {
            eventType: 'RIDE_TAKEN',
            bookingId,
            acceptedBy: driverId,
          });
        }
        return sendJson(200, { success: true, booking: finalBooking });
      } else if (updates.status) {
        if (
          (updates.status === 'completed' || updates.status === 'RIDE_COMPLETED') &&
          [
            'pending', 'pending_approval', 'REQUESTED', 'SEARCHING_DRIVER',
            'assigned', 'DRIVER_ASSIGNED',
            'cancelled', 'CANCELLED_BY_CUSTOMER', 'CANCELLED_BY_DRIVER', 'EXPIRED',
          ].includes(existingBooking.status)
        ) {
          return sendJson(400, {
            success: false,
            error: `Cannot complete booking in ${existingBooking.status} state before trip has started`,
          });
        }
        try {
          await updateBookingStatus(bookingId, updates.status, payload.driverId || payload.userId);
        } catch (statusErr: any) {
          // Enforce state transitions strictly when requested explicitly
          if (
            statusErr.message?.includes('Illegal state transition') ||
            statusErr.message?.includes('Invalid booking transition')
          ) {
            return sendJson(400, { success: false, error: statusErr.message });
          }
          console.warn('[DriverBee Bookings API] Status transition notice:', statusErr.message);
        }
      }

      // Send customer lifecycle notifications on key states
      const normalizedNext = normalizeRideState(updates.status || '');
      const currentForNotif = await getBookingById(bookingId);
      if (currentForNotif) {
        if (normalizedNext === 'DRIVER_ARRIVING') {
          await createInAppNotification({
            userId: currentForNotif.customer_id,
            role: 'customer',
            bookingId,
            title: 'Driver Arriving',
            message: `${currentForNotif.driver_name || 'Your driver'} is heading to your pickup location.`,
            eventType: 'DRIVER_ARRIVING',
          });
        } else if (normalizedNext === 'DRIVER_ARRIVED' || normalizedNext === 'DRIVER_AT_PICKUP') {
          await createInAppNotification({
            userId: currentForNotif.customer_id,
            role: 'customer',
            bookingId,
            title: 'Driver Reached Pickup!',
            message: `Your driver has arrived. Share OTP ${currentForNotif.ride_otp} to begin your trip.`,
            eventType: 'DRIVER_ARRIVED',
          });
        } else if (normalizedNext === 'CANCELLED_BY_CUSTOMER' || normalizedNext === 'CANCELLED_BY_DRIVER' || updates.status === 'cancelled') {
          await RideDispatchService.cancelPendingRequests(bookingId, normalizedNext).catch(() => {});
          if (currentForNotif.driver_id) {
            await pgQuery(`UPDATE driver_availability SET is_available = true WHERE driver_id = $1;`, [currentForNotif.driver_id]).catch(() => {});
          }
          await createInAppNotification({
            userId: currentForNotif.customer_id,
            role: 'customer',
            bookingId,
            title: 'Booking Cancelled',
            message: `Booking #${bookingId} has been cancelled.`,
            eventType: normalizedNext,
          });
          if (currentForNotif.driver_id) {
            await createInAppNotification({
              userId: currentForNotif.driver_id,
              role: 'driver',
              bookingId,
              title: 'Ride Cancelled',
              message: `Customer ride #${bookingId} was cancelled.`,
              eventType: normalizedNext,
            });
          }
        }
      }

      // D. Ride Completion -> Server Final Fare, Settlement, Ledger & Referral Reward
      if (updates.status === 'completed' || updates.status === 'RIDE_COMPLETED') {
        const currentBooking = await getBookingById(bookingId);
        const driverId = currentBooking?.driver_id;
        const authoritativeTotalFare = Math.max(
          Number(currentBooking?.actual_fare || 0),
          Number(currentBooking?.estimated_fare || 0)
        );
        const totalFare = patchAuth.user?.role === 'admin' && updates.actual_fare !== undefined
          ? Number(updates.actual_fare)
          : authoritativeTotalFare;
        updates.actual_fare = totalFare;
        updates.completed_at = updates.completed_at || new Date().toISOString();
        updates.payment_status = updates.payment_status || 'paid';

        if (driverId) {
          await pgQuery(`UPDATE driver_availability SET is_available = true WHERE driver_id = $1;`, [driverId]).catch(() => {});
        }

        if (driverId && totalFare > 0) {
          try {
            await settleTripFareAndCommission({
              bookingId,
              driverId,
              totalFare,
            });
          } catch (settleErr: any) {
            console.error('[DriverBee Bookings API] Commission settlement error:', settleErr);
          }
        }

        // Finalize Authoritative Financial Ledger and Corporate Budget
        try {
          const corpRideRes = await pgQuery(`SELECT * FROM corporate_rides WHERE booking_id = $1;`, [bookingId]);
          const isCorp = corpRideRes.rows.length > 0;
          const cRide = isCorp ? corpRideRes.rows[0] : null;

          await finalizeRideFinancials({
            bookingId,
            grossFare: totalFare,
            customerId: currentBooking?.customer_id,
            driverId: driverId || undefined,
            organizationId: cRide?.organization_id,
            isCorporate: isCorp,
          });

          if (isCorp && cRide) {
            await deductCorporateBudgetAtomic(cRide.organization_id, cRide.employee_id, Number(cRide.final_corporate_charge));
          }
        } catch (ledgerErr: any) {
          console.warn('[DriverBee Bookings API] Ledger finalization notice:', ledgerErr.message);
        }

        // Credit referral reward if customer has pending referral
        if (currentBooking?.customer_id) {
          try {
            const pendingRef = await pgQuery(
              `SELECT * FROM referrals WHERE referred_user_id = $1 AND status = 'PENDING' LIMIT 1;`,
              [currentBooking.customer_id]
            );
            if (pendingRef.rows.length > 0) {
              const ref = pendingRef.rows[0];
              await pgQuery(
                `UPDATE referrals SET status = 'REWARDED', completed_at = CURRENT_TIMESTAMP WHERE id = $1;`,
                [ref.id]
              );
              await pgQuery(
                `INSERT INTO wallets (id, user_id, balance, currency)
                 VALUES ($1, $2, $3, 'INR')
                 ON CONFLICT (user_id) DO UPDATE SET balance = wallets.balance + $3, updated_at = CURRENT_TIMESTAMP;`,
                [`wal_${crypto.randomUUID()}`, ref.referrer_user_id, Number(ref.reward_amount)]
              );
            }
          } catch {}

          await createInAppNotification({
            userId: currentForNotif?.customer_id || currentBooking.customer_id,
            role: 'customer',
            bookingId,
            title: 'Ride Completed & Receipt Ready',
            message: `Total Fare: ₹${totalFare}. Payment recorded (${updates.payment_method || currentBooking.payment_method}).`,
            eventType: 'RIDE_COMPLETED',
          });
        }
      }

      const updated = await updateBooking(bookingId, updates);
      if (!updated) {
        return sendJson(404, { success: false, error: 'Booking not found' });
      }
      const hydrated = (await getBookingById(bookingId)) || updated;

      // Broadcast update to real-time subscribers & customer
      emitRealtimeEvent('bookings', { eventType: 'UPDATE', new: hydrated });

      return sendJson(200, { success: true, booking: hydrated });
    }

    // ───────────────────────────────────────────────────────────────────────────
    // DELETE /api/bookings (Delete booking)
    // ───────────────────────────────────────────────────────────────────────────
    if (method === 'DELETE') {
      const auth = enforceRole(req, res, ['admin']);
      if (!auth.authorized) return;
      const bookingId = query.id || req.body?.id;
      if (!bookingId) {
        return sendJson(400, { success: false, error: 'Missing booking ID' });
      }

      const ok = await deleteBooking(bookingId);
      return sendJson(200, { success: ok });
    }

    return sendJson(405, { success: false, error: `Method ${method} not allowed` });
  } catch (err: any) {
    console.error('[DriverBee Bookings API] Error:', err);
    return sendJson(500, {
      success: false,
      error: { code: 'INTERNAL_ERROR', message: err.message || 'Internal server error' },
    });
  }
}
