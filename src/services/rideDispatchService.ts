import crypto from 'crypto';
import { getPostgresPool, pgQuery, withPgTransaction, type TransactionClient } from '../database/postgres/connection.ts';
import { DISPATCH_CONFIG, DISPATCH_ERROR_CODES, getDispatchRounds, type DispatchErrorCode } from '../config/dispatchConfig.ts';
import { isDriverEligibleForDispatch } from './driverKycService.ts';
import { emitRealtimeEvent, isDriverWsConnected, sendToCustomerWs, sendToDriverWs } from './realtimeService.ts';
import { createInAppNotification, sendPushNotification } from './notificationService.ts';

export interface EligibleDriverCandidate {
  driverId: string;
  fullName: string;
  phone: string;
  rating: number;
  vehicleType: string;
  distanceKm: number;
  etaMinutes: number;
  latitude: number;
  longitude: number;
}

export interface DispatchActionResult {
  success: boolean;
  code?: DispatchErrorCode;
  message?: string;
  rideId?: string;
  status?: string;
  driverId?: string;
  requestId?: string;
  ride?: any;
  driver?: any;
}

const rideAcceptLocks = new Map<string, Promise<void>>();
const activeDispatchTimers = new Map<string, NodeJS.Timeout>();

export function logDispatchEvent(
  event: string,
  meta: {
    ride_id?: string | null;
    driver_id?: string | null;
    request_id?: string | null;
    dispatch_round?: number | null;
    [key: string]: any;
  }
): void {
  const safeMeta: Record<string, any> = {
    event,
    ride_id: meta.ride_id || null,
    driver_id: meta.driver_id || null,
    request_id: meta.request_id || null,
    dispatch_round: meta.dispatch_round ?? null,
    timestamp: new Date().toISOString(),
  };
  for (const [k, v] of Object.entries(meta)) {
    if (!['event', 'ride_id', 'driver_id', 'request_id', 'dispatch_round', 'token', 'accessToken', 'refreshToken', 'otp'].includes(k)) {
      safeMeta[k] = v;
    }
  }
  console.log(JSON.stringify(safeMeta));
}

export function calculateDriverDistance(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Number((R * c).toFixed(3));
}

function clearDispatchTimer(rideId: string): void {
  const existing = activeDispatchTimers.get(rideId);
  if (existing) {
    clearTimeout(existing);
    activeDispatchTimers.delete(rideId);
  }
}

export class RideDispatchService {
  static calculateDriverDistance = calculateDriverDistance;

  /**
   * Finds nearby eligible drivers using a bounding-box + great-circle SQL query
   * ordered strictly by distance in database rather than scanning all drivers in memory.
   */
  static async findEligibleDrivers(params: {
    rideId?: string;
    pickupLat: number;
    pickupLng: number;
    radiusKm: number;
    vehicleCategory?: string;
    limit?: number;
    maxLocationAgeSeconds?: number;
    allowFreshWithoutVehicleStrict?: boolean;
  }): Promise<EligibleDriverCandidate[]> {
    await getPostgresPool();
    const {
      rideId,
      pickupLat,
      pickupLng,
      radiusKm,
      vehicleCategory,
      limit = DISPATCH_CONFIG.MAX_DRIVERS_PER_ROUND,
      maxLocationAgeSeconds = DISPATCH_CONFIG.LOCATION_MAX_AGE_SECONDS,
    } = params;

    const latDelta = radiusKm / 111.0;
    const lngDelta = radiusKm / (111.0 * Math.max(0.2, Math.cos((pickupLat * Math.PI) / 180)));
    const minLat = pickupLat - latDelta;
    const maxLat = pickupLat + latDelta;
    const minLng = pickupLng - lngDelta;
    const maxLng = pickupLng + lngDelta;
    const staleCutoffIso = new Date(Date.now() - maxLocationAgeSeconds * 1000).toISOString();

    const normalizedCat = vehicleCategory ? vehicleCategory.toLowerCase().trim() : '';

    // Geospatial bounding-box pre-filter + distance ordering in SQL
    const dotExpr = `(cos(radians($1)) * cos(radians(da.last_location_lat)) * cos(radians(da.last_location_lng) - radians($2)) + sin(radians($1)) * sin(radians(da.last_location_lat)))`;
    const sqlDistanceExpr = `(6371 * acos(CASE WHEN ${dotExpr} >= 1.0 THEN 1.0 ELSE ${dotExpr} END))`;

    const sqlQuery = DISPATCH_CONFIG.POSTGIS_ENABLED
      ? `SELECT u.id, u.full_name, u.phone, dp.rating,
                COALESCE(da.vehicle_type, 'sedan') AS vehicle_type,
                da.last_location_lat, da.last_location_lng, da.last_heartbeat_at,
                ${sqlDistanceExpr} AS distance_km
         FROM users u
         JOIN driver_profiles dp ON dp.user_id = u.id
         JOIN driver_availability da ON da.driver_id = u.id
         WHERE u.role = 'driver'
           AND COALESCE(da.status, 'ACTIVE') = 'ACTIVE'
           AND da.is_online = true
           AND dp.is_on_duty = true
           AND da.is_available = true
           AND da.last_location_lat IS NOT NULL
           AND da.last_location_lng IS NOT NULL
           AND da.last_heartbeat_at >= $8
           AND ST_DWithin(
             ST_MakePoint(da.last_location_lng, da.last_location_lat)::geography,
             ST_MakePoint($2, $1)::geography,
             $9
           )
         ORDER BY distance_km ASC
         LIMIT $7;`
      : `SELECT u.id, u.full_name, u.phone, dp.rating,
                COALESCE(da.vehicle_type, 'sedan') AS vehicle_type,
                da.last_location_lat, da.last_location_lng, da.last_heartbeat_at,
                ${sqlDistanceExpr} AS distance_km
         FROM users u
         JOIN driver_profiles dp ON dp.user_id = u.id
         JOIN driver_availability da ON da.driver_id = u.id
         WHERE u.role = 'driver'
           AND COALESCE(da.status, 'ACTIVE') = 'ACTIVE'
           AND da.is_online = true
           AND dp.is_on_duty = true
           AND da.is_available = true
           AND da.last_location_lat BETWEEN $3 AND $4
           AND da.last_location_lng BETWEEN $5 AND $6
           AND da.last_heartbeat_at >= $8
         ORDER BY distance_km ASC
         LIMIT $7;`;

    const queryParams = DISPATCH_CONFIG.POSTGIS_ENABLED
      ? [pickupLat, pickupLng, minLat, maxLat, minLng, maxLng, limit * 3, staleCutoffIso, radiusKm * 1000]
      : [pickupLat, pickupLng, minLat, maxLat, minLng, maxLng, limit * 3, staleCutoffIso];

    const [geoRes, busyRes, priorReqRes] = await Promise.all([
      pgQuery(sqlQuery, queryParams),
      pgQuery(`
        SELECT driver_id, status FROM bookings
        WHERE status IN (
            'accepted', 'DRIVER_ASSIGNED', 'DRIVER_ACCEPTED', 'DRIVER_ARRIVING', 'DRIVER_ARRIVED',
            'DRIVER_AT_PICKUP', 'OTP_VERIFIED', 'RIDE_STARTED', 'RIDE_IN_PROGRESS', 'active'
          );
      `),
      rideId
        ? pgQuery(`SELECT driver_id FROM ride_driver_requests WHERE ride_id = $1;`, [rideId])
        : Promise.resolve({ rows: [] as any[] }),
    ]);

    const busySet = new Set<string>(
      busyRes.rows.filter((r: any) => Boolean(r.driver_id)).map((r: any) => String(r.driver_id))
    );
    const alreadyRequestedSet = new Set<string>(priorReqRes.rows.map((r: any) => String(r.driver_id)));

    const eligible: EligibleDriverCandidate[] = [];

    for (const row of geoRes.rows) {
      const driverId = String(row.id);
      if (busySet.has(driverId) || alreadyRequestedSet.has(driverId)) continue;

      const dist = Number(row.distance_km);
      if (Number.isNaN(dist) || dist > radiusKm) continue;

      const drvVehicle = String(row.vehicle_type || 'sedan').toLowerCase();
      if (
        normalizedCat &&
        normalizedCat !== 'all' &&
        drvVehicle !== normalizedCat &&
        !(normalizedCat === 'sedan' && drvVehicle === 'city') &&
        drvVehicle !== 'all'
      ) {
        continue;
      }

      const kycCheck = await isDriverEligibleForDispatch(driverId);
      if (!kycCheck.eligible) continue;

      eligible.push({
        driverId,
        fullName: row.full_name || 'Verified Chauffeur',
        phone: row.phone || '',
        rating: Number(row.rating || 4.9),
        vehicleType: drvVehicle,
        distanceKm: Number(dist.toFixed(3)),
        etaMinutes: Math.max(2, Math.round((dist / 25) * 60) + 2),
        latitude: Number(row.last_location_lat),
        longitude: Number(row.last_location_lng),
      });

      if (eligible.length >= limit) break;
    }

    logDispatchEvent('drivers_found', {
      ride_id: rideId || null,
      count: eligible.length,
      radius_km: radiusKm,
    });

    return eligible;
  }

  /**
   * Creates persisted RideDriverRequest rows (plus legacy dispatch_offers sync) for a round
   */
  static async createDriverRequests(params: {
    rideId: string;
    drivers: EligibleDriverCandidate[];
    round: number;
    radiusKm: number;
    timeoutSeconds?: number;
  }): Promise<any[]> {
    await getPostgresPool();
    const {
      rideId,
      drivers,
      round,
      radiusKm,
      timeoutSeconds = DISPATCH_CONFIG.REQUEST_TIMEOUT_SECONDS,
    } = params;

    await pgQuery(
      `UPDATE bookings SET dispatch_round = $1, search_radius_km = $2, updated_at = CURRENT_TIMESTAMP WHERE id = $3;`,
      [round, radiusKm, rideId]
    );

    const expiresAtIso = new Date(Date.now() + timeoutSeconds * 1000).toISOString();
    const createdRequests: any[] = [];

    for (let i = 0; i < drivers.length; i++) {
      const c = drivers[i];
      const reqId = `REQ_${crypto.randomUUID().replace(/-/g, '').slice(0, 12).toUpperCase()}`;

      const ins = await pgQuery(
        `INSERT INTO ride_driver_requests (
           id, ride_id, driver_id, status, dispatch_round, distance_km, sent_at, expires_at
         ) VALUES ($1, $2, $3, 'PENDING', $4, $5, CURRENT_TIMESTAMP, $6)
         ON CONFLICT (ride_id, driver_id) DO NOTHING
         RETURNING *;`,
        [reqId, rideId, c.driverId, round, c.distanceKm, expiresAtIso]
      );

      if (ins.rows.length > 0) {
        createdRequests.push({ ...ins.rows[0], candidate: c });

        await pgQuery(
          `INSERT INTO dispatch_offers (
             id, booking_id, driver_id, candidate_rank, matching_score, distance_km, eta_minutes, status
           ) VALUES ($1, $2, $3, $4, $5, $6, $7, 'OFFERED');`,
          [
            `off_${crypto.randomUUID().slice(0, 12)}`,
            rideId,
            c.driverId,
            i + 1,
            Math.max(10, Math.round(100 - c.distanceKm * 5)),
            c.distanceKm,
            c.etaMinutes,
          ]
        ).catch(() => {});
      }
    }

    return createdRequests;
  }

  /**
   * Broadcasts RideDriverRequest alerts via WebSocket when connected and high-priority Push otherwise
   */
  static async broadcastRideRequest(
    ride: any,
    requests: any[],
    round: number
  ): Promise<void> {
    if (!requests || requests.length === 0) return;

    const nearbyDriverIds = requests.map((r) => r.driver_id);

    for (const r of requests) {
      const payload = {
        type: 'NEW_RIDE_REQUEST',
        rideId: ride.id,
        ride_id: ride.id,
        requestId: r.id,
        request_id: r.id,
        dispatchRound: round,
        round,
        distanceKm: Number(r.distance_km),
        distance_km: Number(r.distance_km),
        expiresAt: r.expires_at,
        expires_at: r.expires_at,
        ride,
      };

      const deliveredWs = sendToDriverWs(r.driver_id, 'NEW_RIDE_REQUEST', payload);

      // Persist notification & send FCM push when driver is disconnected or for mobile badge reliability
      await sendPushNotification({
        userId: r.driver_id,
        role: 'driver',
        bookingId: ride.id,
        requestId: r.id,
        title: 'New Ride Request Nearby!',
        message: `${ride.pickup_address} → ${ride.drop_address || 'Local City'} (${Number(r.distance_km).toFixed(1)} km away • ₹${ride.estimated_fare})`,
        eventType: 'NEW_RIDE_REQUEST',
        priority: 'high',
      });

      logDispatchEvent('requests_sent', {
        ride_id: ride.id,
        driver_id: r.driver_id,
        request_id: r.id,
        dispatch_round: round,
        channel: deliveredWs || isDriverWsConnected(r.driver_id) ? 'websocket+push' : 'push',
      });
    }

    emitRealtimeEvent('dispatch', {
      eventType: 'NEW_RIDE_REQUEST',
      booking: ride,
      rideId: ride.id,
      dispatchRound: round,
      nearbyDriverIds,
    });
  }

  /**
   * Marks expired requests cleanly in backend DB
   */
  static async expireDriverRequest(requestId: string): Promise<boolean> {
    await getPostgresPool();
    const nowIso = new Date().toISOString();
    const res = await pgQuery(
      `UPDATE ride_driver_requests
       SET status = 'EXPIRED', responded_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP
       WHERE id = $1 AND status = 'PENDING' AND expires_at <= $2
       RETURNING *;`,
      [requestId, nowIso]
    );
    if (res.rows.length > 0) {
      const row = res.rows[0];
      sendToDriverWs(row.driver_id, 'RIDE_REQUEST_EXPIRED', { rideId: row.ride_id, requestId: row.id });
      logDispatchEvent('request_expired', {
        ride_id: row.ride_id,
        driver_id: row.driver_id,
        request_id: row.id,
        dispatch_round: row.dispatch_round,
      });
      return true;
    }
    return false;
  }

  /**
   * Expires all past-due PENDING requests for a ride
   */
  static async expireStaleRequestsForRide(rideId: string): Promise<number> {
    await getPostgresPool();
    const nowIso = new Date().toISOString();
    const res = await pgQuery(
      `UPDATE ride_driver_requests
       SET status = 'EXPIRED', responded_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP
       WHERE ride_id = $1 AND status = 'PENDING' AND expires_at <= $2
       RETURNING *;`,
      [rideId, nowIso]
    );
    for (const row of res.rows) {
      await pgQuery(
        `UPDATE dispatch_offers SET status = 'TIMED_OUT', responded_at = CURRENT_TIMESTAMP
         WHERE booking_id = $1 AND driver_id = $2 AND status = 'OFFERED';`,
        [rideId, row.driver_id]
      ).catch(() => {});
      sendToDriverWs(row.driver_id, 'RIDE_REQUEST_EXPIRED', { rideId, requestId: row.id });
      logDispatchEvent('request_expired', {
        ride_id: rideId,
        driver_id: row.driver_id,
        request_id: row.id,
        dispatch_round: row.dispatch_round,
      });
    }
    return res.rows.length;
  }

  /**
   * Starts progressive dispatch for a searching ride (executes round 1 immediately and schedules expansion)
   */
  static async startDispatch(
    rideId: string,
    options?: { startRound?: number; scheduleBackgroundRounds?: boolean }
  ): Promise<{ dispatchedCount: number; round: number; radiusKm: number }> {
    await getPostgresPool();
    clearDispatchTimer(rideId);

    const rideRes = await pgQuery(`SELECT * FROM bookings WHERE id = $1 LIMIT 1;`, [rideId]);
    if (rideRes.rows.length === 0) return { dispatchedCount: 0, round: 1, radiusKm: DISPATCH_CONFIG.INITIAL_RADIUS_KM };

    const ride = rideRes.rows[0];
    if (!['SEARCHING_DRIVER', 'pending', 'REQUESTED', 'assigned'].includes(ride.status) || ride.driver_id) {
      return { dispatchedCount: 0, round: Number(ride.dispatch_round || 1), radiusKm: Number(ride.search_radius_km || 2) };
    }

    const rounds = getDispatchRounds(ride.trip_type);
    const startIdx = Math.max(0, (options?.startRound || 1) - 1);
    const currentSpec = rounds[startIdx] || rounds[0];

    logDispatchEvent('dispatch_started', {
      ride_id: rideId,
      dispatch_round: currentSpec.round,
      radius_km: currentSpec.radiusKm,
    });

    const candidates = await RideDispatchService.findEligibleDrivers({
      rideId,
      pickupLat: Number(ride.pickup_lat ?? 17.9689),
      pickupLng: Number(ride.pickup_lng ?? 79.5941),
      radiusKm: currentSpec.radiusKm,
      vehicleCategory: ride.vehicle_category,
      limit: DISPATCH_CONFIG.MAX_DRIVERS_PER_ROUND,
    });

    const requests = await RideDispatchService.createDriverRequests({
      rideId,
      drivers: candidates,
      round: currentSpec.round,
      radiusKm: currentSpec.radiusKm,
      timeoutSeconds: currentSpec.timeoutSeconds,
    });

    await RideDispatchService.broadcastRideRequest(ride, requests, currentSpec.round);

    if (options?.scheduleBackgroundRounds !== false) {
      const nextIdx = startIdx + 1;
      const timer = setTimeout(() => {
        RideDispatchService.expandSearchRadius(rideId, nextIdx).catch(() => {});
      }, currentSpec.timeoutSeconds * 1000);
      timer.unref?.();
      activeDispatchTimers.set(rideId, timer);
    }

    return {
      dispatchedCount: requests.length,
      round: currentSpec.round,
      radiusKm: currentSpec.radiusKm,
    };
  }

  /**
   * Expands search radius across configured rounds; transitions ride to NO_DRIVER_AVAILABLE when all fail
   */
  static async expandSearchRadius(rideId: string, nextRoundIndex?: number): Promise<{
    status: string;
    round: number;
    dispatchedCount: number;
  }> {
    await getPostgresPool();
    clearDispatchTimer(rideId);

    await RideDispatchService.expireStaleRequestsForRide(rideId);

    const rideRes = await pgQuery(`SELECT * FROM bookings WHERE id = $1 LIMIT 1;`, [rideId]);
    if (rideRes.rows.length === 0) return { status: 'NOT_FOUND', round: 0, dispatchedCount: 0 };
    const ride = rideRes.rows[0];

    if (ride.driver_id || !['SEARCHING_DRIVER', 'pending', 'REQUESTED', 'assigned'].includes(ride.status)) {
      return { status: ride.status, round: Number(ride.dispatch_round || 1), dispatchedCount: 0 };
    }

    const rounds = getDispatchRounds(ride.trip_type);
    const idx = nextRoundIndex ?? Number(ride.dispatch_round || 1);

    if (idx >= rounds.length) {
      await pgQuery(
        `UPDATE bookings SET status = 'NO_DRIVER_AVAILABLE', updated_at = CURRENT_TIMESTAMP
         WHERE id = $1 AND driver_id IS NULL AND status IN ('SEARCHING_DRIVER', 'pending', 'REQUESTED', 'assigned');`,
        [rideId]
      );
      await RideDispatchService.cancelPendingRequests(rideId, 'DISPATCH_TIMEOUT');

      logDispatchEvent('dispatch_timeout', { ride_id: rideId, dispatch_round: rounds.length });
      logDispatchEvent('no_driver_found', { ride_id: rideId, dispatch_round: rounds.length });

      sendToCustomerWs(ride.customer_id, 'NO_DRIVER_AVAILABLE', {
        rideId,
        message: 'No drivers are currently available nearby.',
      });
      emitRealtimeEvent('bookings', {
        eventType: 'UPDATE',
        new: { ...ride, status: 'NO_DRIVER_AVAILABLE' },
        targetUserId: ride.customer_id,
      });

      return { status: 'NO_DRIVER_AVAILABLE', round: rounds.length, dispatchedCount: 0 };
    }

    const roundSpec = rounds[idx];
    const candidates = await RideDispatchService.findEligibleDrivers({
      rideId,
      pickupLat: Number(ride.pickup_lat ?? 17.9689),
      pickupLng: Number(ride.pickup_lng ?? 79.5941),
      radiusKm: roundSpec.radiusKm,
      vehicleCategory: ride.vehicle_category,
      limit: DISPATCH_CONFIG.MAX_DRIVERS_PER_ROUND,
    });

    const requests = await RideDispatchService.createDriverRequests({
      rideId,
      drivers: candidates,
      round: roundSpec.round,
      radiusKm: roundSpec.radiusKm,
      timeoutSeconds: roundSpec.timeoutSeconds,
    });

    await RideDispatchService.broadcastRideRequest(ride, requests, roundSpec.round);

    const timer = setTimeout(() => {
      RideDispatchService.expandSearchRadius(rideId, idx + 1).catch(() => {});
    }, roundSpec.timeoutSeconds * 1000);
    timer.unref?.();
    activeDispatchTimers.set(rideId, timer);

    return { status: 'SEARCHING_DRIVER', round: roundSpec.round, dispatchedCount: requests.length };
  }

  static async retryDispatch(rideId: string): Promise<{ status: string; round: number; dispatchedCount: number }> {
    await getPostgresPool();
    await pgQuery(
      `UPDATE bookings SET status = 'SEARCHING_DRIVER', dispatch_round = 1, updated_at = CURRENT_TIMESTAMP
       WHERE id = $1 AND driver_id IS NULL;`,
      [rideId]
    );
    const res = await RideDispatchService.startDispatch(rideId, { startRound: 1, scheduleBackgroundRounds: true });
    return { status: 'SEARCHING_DRIVER', round: res.round, dispatchedCount: res.dispatchedCount };
  }

  /**
   * Race-condition safe atomic driver acceptance inside a single PostgreSQL transaction
   */
  static async handleDriverAcceptance(params: {
    rideId: string;
    driverId: string;
    requestId?: string;
  }): Promise<DispatchActionResult> {
    await getPostgresPool();
    const { rideId, driverId, requestId } = params;

    const prevLock = rideAcceptLocks.get(rideId) || Promise.resolve();
    let releaseLock!: () => void;
    const nextLock = new Promise<void>((resolve) => {
      releaseLock = resolve;
    });
    rideAcceptLocks.set(rideId, prevLock.then(() => nextLock, () => nextLock));
    await prevLock;

    try {
      const txResult = await withPgTransaction(async (client: TransactionClient): Promise<DispatchActionResult & { cancelledDriverIds?: string[] }> => {
        // 1. Lock ride row FOR UPDATE
        const rideRes = await client.query(`SELECT * FROM bookings WHERE id = $1 FOR UPDATE;`, [rideId]);
        if (rideRes.rows.length === 0) {
          return { success: false, code: DISPATCH_ERROR_CODES.INVALID_RIDE_STATUS, message: 'Ride not found.' };
        }

        const ride = rideRes.rows[0];
        if (['cancelled', 'CANCELLED_BY_CUSTOMER', 'CANCELLED_BY_DRIVER', 'EXPIRED'].includes(ride.status)) {
          return {
            success: false,
            code: DISPATCH_ERROR_CODES.RIDE_CANCELLED,
            message: 'This ride has already been cancelled.',
          };
        }

        if (ride.driver_id || !['SEARCHING_DRIVER', 'pending', 'REQUESTED', 'assigned'].includes(ride.status)) {
          return {
            success: false,
            code: DISPATCH_ERROR_CODES.RIDE_ALREADY_ASSIGNED,
            message: 'This ride has already been accepted by another driver.',
          };
        }

        // 2. Validate RideDriverRequest ownership, pending state & expiry
        let matchedRequest: any = null;
        if (requestId) {
          const reqRes = await client.query(
            `SELECT * FROM ride_driver_requests WHERE id = $1 FOR UPDATE;`,
            [requestId]
          );
          if (reqRes.rows.length === 0) {
            return {
              success: false,
              code: DISPATCH_ERROR_CODES.REQUEST_ALREADY_HANDLED,
              message: 'Ride request no longer exists.',
            };
          }
          matchedRequest = reqRes.rows[0];
        } else {
          const reqByPair = await client.query(
            `SELECT * FROM ride_driver_requests WHERE ride_id = $1 AND driver_id = $2 FOR UPDATE;`,
            [rideId, driverId]
          );
          if (reqByPair.rows.length > 0) matchedRequest = reqByPair.rows[0];
        }

        if (matchedRequest) {
          if (matchedRequest.driver_id !== driverId || matchedRequest.ride_id !== rideId) {
            return {
              success: false,
              code: DISPATCH_ERROR_CODES.UNAUTHORIZED_REQUEST,
              message: 'Driver does not own this ride request.',
            };
          }
          if (matchedRequest.status === 'EXPIRED') {
            return {
              success: false,
              code: DISPATCH_ERROR_CODES.REQUEST_EXPIRED,
              message: 'Ride request has expired.',
            };
          }
          if (matchedRequest.status !== 'PENDING') {
            return {
              success: false,
              code: DISPATCH_ERROR_CODES.REQUEST_ALREADY_HANDLED,
              message: `Request already marked ${matchedRequest.status}.`,
            };
          }
          if (new Date(matchedRequest.expires_at).getTime() <= Date.now()) {
            await client.query(
              `UPDATE ride_driver_requests SET status = 'EXPIRED', responded_at = CURRENT_TIMESTAMP WHERE id = $1;`,
              [matchedRequest.id]
            );
            return {
              success: false,
              code: DISPATCH_ERROR_CODES.REQUEST_EXPIRED,
              message: 'Ride request expired before acceptance.',
            };
          }
        }

        // 3. Verify driver eligibility, availability, staleness & single active ride constraint
        const availRes = await client.query(
          `SELECT * FROM driver_availability WHERE driver_id = $1 FOR UPDATE;`,
          [driverId]
        );
        if (availRes.rows.length > 0) {
          const av = availRes.rows[0];
          if (!av.is_online || av.is_available === false || av.status === 'SUSPENDED') {
            return {
              success: false,
              code: DISPATCH_ERROR_CODES.DRIVER_UNAVAILABLE,
              message: 'Driver is currently offline or unavailable.',
            };
          }
          if (av.last_heartbeat_at) {
            const ageSec = (Date.now() - new Date(av.last_heartbeat_at).getTime()) / 1000;
            if (ageSec > DISPATCH_CONFIG.LOCATION_MAX_AGE_SECONDS) {
              return {
                success: false,
                code: DISPATCH_ERROR_CODES.DRIVER_LOCATION_STALE,
                message: 'Driver location is stale. Refresh GPS before accepting rides.',
              };
            }
          }
        }

        const busyCheck = await client.query(
          `SELECT id FROM bookings
           WHERE driver_id = $1 AND id <> $2
             AND status IN (
               'accepted', 'DRIVER_ACCEPTED', 'DRIVER_ARRIVING', 'DRIVER_ARRIVED',
               'DRIVER_AT_PICKUP', 'OTP_VERIFIED', 'RIDE_STARTED', 'RIDE_IN_PROGRESS', 'active'
             )
           LIMIT 1;`,
          [driverId, rideId]
        );
        if (busyCheck.rows.length > 0) {
          return {
            success: false,
            code: DISPATCH_ERROR_CODES.DRIVER_UNAVAILABLE,
            message: 'Driver already has an active ride in progress.',
          };
        }

        const kycCheck = await isDriverEligibleForDispatch(driverId);
        if (!kycCheck.eligible) {
          return {
            success: false,
            code: DISPATCH_ERROR_CODES.DRIVER_UNAVAILABLE,
            message: kycCheck.reason || 'Driver is not eligible for dispatch.',
          };
        }

        // 4. Atomic Ride Assignment & Availability Lock
        const pLat = Number(ride.pickup_lat ?? 17.9689);
        const pLng = Number(ride.pickup_lng ?? 79.5941);
        const drvLat = availRes.rows[0]?.last_location_lat ?? pLat + 0.01;
        const drvLng = availRes.rows[0]?.last_location_lng ?? pLng + 0.01;
        const etaMin = Math.max(2, Math.round((calculateDriverDistance(pLat, pLng, Number(drvLat), Number(drvLng)) / 25) * 60) + 2);

        const updRide = await client.query(
          `UPDATE bookings
           SET status = 'DRIVER_ASSIGNED',
               driver_id = $1,
               driver_lat = $2,
               driver_lng = $3,
               driver_eta_minutes = $4,
               assigned_at = CURRENT_TIMESTAMP,
               updated_at = CURRENT_TIMESTAMP
           WHERE id = $5 AND driver_id IS NULL
           RETURNING *;`,
          [driverId, drvLat, drvLng, etaMin, rideId]
        );

        if (updRide.rows.length === 0) {
          return {
            success: false,
            code: DISPATCH_ERROR_CODES.RIDE_ALREADY_ASSIGNED,
            message: 'This ride has already been accepted by another driver.',
          };
        }

        const updatedRide = updRide.rows[0];

        if (availRes.rows.length > 0) {
          await client.query(
            `UPDATE driver_availability SET is_available = false WHERE driver_id = $1;`,
            [driverId]
          );
        }

        if (matchedRequest) {
          await client.query(
            `UPDATE ride_driver_requests
             SET status = 'ACCEPTED', responded_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP
             WHERE id = $1;`,
            [matchedRequest.id]
          );
        }

        const cancelledOthers = await client.query(
          `UPDATE ride_driver_requests
           SET status = 'CANCELLED', responded_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP
           WHERE ride_id = $1 AND driver_id <> $2 AND status = 'PENDING'
           RETURNING driver_id;`,
          [rideId, driverId]
        );

        await client.query(
          `UPDATE dispatch_offers
           SET status = CASE WHEN driver_id = $1 THEN 'ACCEPTED' ELSE 'CANCELLED' END,
               responded_at = CURRENT_TIMESTAMP
           WHERE booking_id = $2 AND status = 'OFFERED';`,
          [driverId, rideId]
        );

        await client.query(
          `INSERT INTO booking_status_history (id, booking_id, from_status, to_status, changed_by, notes)
           VALUES ($1, $2, $3, 'DRIVER_ASSIGNED', $4, 'Atomic Uber/Rapido driver acceptance');`,
          [`bsh_${crypto.randomUUID()}`, rideId, ride.status, driverId]
        );

        const drvInfoRes = await client.query(
          `SELECT u.id, u.full_name, u.phone, u.avatar_url, dp.rating, dp.badge, dp.vehicle_model, dp.vehicle_number
           FROM users u
           LEFT JOIN driver_profiles dp ON dp.user_id = u.id
           WHERE u.id = $1 LIMIT 1;`,
          [driverId]
        ).catch(() => ({ rows: [] as any[] }));

        return {
          success: true,
          rideId,
          status: 'DRIVER_ASSIGNED',
          driverId,
          requestId: matchedRequest?.id,
          ride: updatedRide,
          driver: drvInfoRes.rows[0] || { id: driverId, full_name: 'Verified Chauffeur', rating: 4.95 },
          cancelledDriverIds: cancelledOthers.rows.map((r: any) => String(r.driver_id)),
        };
      });

      if (!txResult.success) {
        return txResult;
      }

      clearDispatchTimer(rideId);

      logDispatchEvent('driver_accepted', {
        ride_id: rideId,
        driver_id: driverId,
        request_id: txResult.requestId,
        dispatch_round: txResult.ride?.dispatch_round,
      });
      logDispatchEvent('ride_assigned', {
        ride_id: rideId,
        driver_id: driverId,
        request_id: txResult.requestId,
        dispatch_round: txResult.ride?.dispatch_round,
      });

      // Notify competing drivers immediately that ride was claimed
      for (const otherDriverId of txResult.cancelledDriverIds || []) {
        sendToDriverWs(otherDriverId, 'RIDE_ALREADY_ASSIGNED', {
          rideId,
          message: 'Ride no longer available',
        });
        await createInAppNotification({
          userId: otherDriverId,
          role: 'driver',
          bookingId: rideId,
          title: 'Ride No Longer Available',
          message: `Ride #${rideId} has been accepted by another driver.`,
          eventType: 'RIDE_REQUEST_CANCELLED',
        });
      }

      // Notify winning driver
      sendToDriverWs(driverId, 'RIDE_ASSIGNED', {
        rideId,
        requestId: txResult.requestId,
        ride: txResult.ride,
      });

      // Immediately push DRIVER_ASSIGNED to Customer via WebSocket & Push
      const customerPayload = {
        rideId,
        status: 'DRIVER_ASSIGNED',
        driver: txResult.driver,
        etaMinutes: txResult.ride?.driver_eta_minutes,
        driverLat: txResult.ride?.driver_lat,
        driverLng: txResult.ride?.driver_lng,
      };
      sendToCustomerWs(txResult.ride.customer_id, 'DRIVER_ASSIGNED', customerPayload);
      emitRealtimeEvent('bookings', {
        eventType: 'UPDATE',
        new: { ...txResult.ride, driver_name: txResult.driver?.full_name, driver_rating: txResult.driver?.rating },
        targetUserId: txResult.ride.customer_id,
      });
      emitRealtimeEvent('dispatch', { eventType: 'RIDE_TAKEN', rideId, acceptedBy: driverId });

      await createInAppNotification({
        userId: txResult.ride.customer_id,
        role: 'customer',
        bookingId: rideId,
        title: 'Driver Assigned!',
        message: `${txResult.driver?.full_name || 'Your chauffeur'} is on the way. Share OTP ${txResult.ride?.ride_otp}.`,
        eventType: 'DRIVER_ASSIGNED',
      });

      return txResult;
    } finally {
      releaseLock();
    }
  }

  /**
   * Driver rejects incoming RideDriverRequest cleanly (will not be re-sent during cycle)
   */
  static async handleDriverRejection(params: {
    rideId: string;
    driverId: string;
    requestId?: string;
  }): Promise<DispatchActionResult> {
    await getPostgresPool();
    const { rideId, driverId, requestId } = params;

    const reqCheck = requestId
      ? await pgQuery(`SELECT * FROM ride_driver_requests WHERE id = $1 LIMIT 1;`, [requestId])
      : await pgQuery(
          `SELECT * FROM ride_driver_requests WHERE ride_id = $1 AND driver_id = $2 LIMIT 1;`,
          [rideId, driverId]
        );

    if (reqCheck.rows.length > 0) {
      const existing = reqCheck.rows[0];
      if (existing.driver_id !== driverId) {
        return { success: false, code: DISPATCH_ERROR_CODES.UNAUTHORIZED_REQUEST, message: 'Driver does not own this request.' };
      }
      if (existing.status !== 'PENDING') {
        return { success: false, code: DISPATCH_ERROR_CODES.REQUEST_ALREADY_HANDLED, message: `Request already ${existing.status}.` };
      }

      await pgQuery(
        `UPDATE ride_driver_requests SET status = 'REJECTED', responded_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP WHERE id = $1;`,
        [existing.id]
      );
      await pgQuery(
        `UPDATE dispatch_offers SET status = 'REJECTED', responded_at = CURRENT_TIMESTAMP WHERE booking_id = $1 AND driver_id = $2 AND status = 'OFFERED';`,
        [rideId, driverId]
      ).catch(() => {});

      logDispatchEvent('driver_rejected', {
        ride_id: rideId,
        driver_id: driverId,
        request_id: existing.id,
        dispatch_round: existing.dispatch_round,
      });
    } else {
      // Record exclusion directly if driver rejected from broadcast list
      await pgQuery(
        `INSERT INTO ride_driver_requests (id, ride_id, driver_id, status, dispatch_round, distance_km, expires_at, responded_at)
         VALUES ($1, $2, $3, 'REJECTED', 1, 0, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
         ON CONFLICT (ride_id, driver_id) DO UPDATE SET status = 'REJECTED', responded_at = CURRENT_TIMESTAMP;`,
        [`REQ_${crypto.randomUUID().slice(0, 12)}`, rideId, driverId]
      );
      logDispatchEvent('driver_rejected', { ride_id: rideId, driver_id: driverId });
    }

    return { success: true, rideId, driverId, status: 'REJECTED' };
  }

  /**
   * Cancels all PENDING requests for a ride (when customer cancels or ride is resolved)
   */
  static async cancelPendingRequests(rideId: string, reason: string = 'RIDE_CANCELLED'): Promise<number> {
    await getPostgresPool();
    clearDispatchTimer(rideId);

    const res = await pgQuery(
      `UPDATE ride_driver_requests
       SET status = 'CANCELLED', responded_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP
       WHERE ride_id = $1 AND status = 'PENDING'
       RETURNING *;`,
      [rideId]
    );
    await pgQuery(
      `UPDATE dispatch_offers SET status = 'CANCELLED', responded_at = CURRENT_TIMESTAMP
       WHERE booking_id = $1 AND status = 'OFFERED';`,
      [rideId]
    ).catch(() => {});

    for (const row of res.rows) {
      sendToDriverWs(row.driver_id, 'RIDE_REQUEST_CANCELLED', { rideId, requestId: row.id, reason });
    }
    return res.rows.length;
  }

  /**
   * Controlled redispatch if an assigned driver cancels after accepting
   */
  static async handleDriverCancellation(params: {
    rideId: string;
    driverId: string;
    reason?: string;
  }): Promise<DispatchActionResult> {
    await getPostgresPool();
    const { rideId, driverId, reason } = params;

    const tx = await withPgTransaction(async (client: TransactionClient): Promise<DispatchActionResult> => {
      const rideRes = await client.query(`SELECT * FROM bookings WHERE id = $1 FOR UPDATE;`, [rideId]);
      if (rideRes.rows.length === 0) {
        return { success: false, code: DISPATCH_ERROR_CODES.INVALID_RIDE_STATUS, message: 'Ride not found.' };
      }
      const ride = rideRes.rows[0];
      if (ride.driver_id !== driverId) {
        return { success: false, code: DISPATCH_ERROR_CODES.UNAUTHORIZED_REQUEST, message: 'Only assigned driver can cancel this ride.' };
      }
      if (['completed', 'RIDE_COMPLETED', 'PAYMENT_COMPLETED', 'RATED', 'RIDE_STARTED', 'RIDE_IN_PROGRESS'].includes(ride.status)) {
        return { success: false, code: DISPATCH_ERROR_CODES.INVALID_RIDE_STATUS, message: `Cannot driver-cancel ride in ${ride.status} status.` };
      }

      await client.query(
        `UPDATE bookings
         SET driver_id = NULL, status = 'SEARCHING_DRIVER', driver_lat = NULL, driver_lng = NULL, updated_at = CURRENT_TIMESTAMP
         WHERE id = $1;`,
        [rideId]
      );
      await client.query(
        `UPDATE driver_availability SET is_available = true WHERE driver_id = $1;`,
        [driverId]
      );
      // Keep driver excluded from immediate redispatch round
      await client.query(
        `UPDATE ride_driver_requests SET status = 'REJECTED', responded_at = CURRENT_TIMESTAMP WHERE ride_id = $1 AND driver_id = $2;`,
        [rideId, driverId]
      );
      await client.query(
        `INSERT INTO booking_status_history (id, booking_id, from_status, to_status, changed_by, notes)
         VALUES ($1, $2, $3, 'SEARCHING_DRIVER', $4, $5);`,
        [`bsh_${crypto.randomUUID()}`, rideId, ride.status, driverId, reason || 'Driver cancelled; controlled redispatch initiated']
      );

      return { success: true, rideId, status: 'SEARCHING_DRIVER', ride };
    });

    if (!tx.success) return tx;

    logDispatchEvent('driver_cancelled', { ride_id: rideId, driver_id: driverId, reason });
    logDispatchEvent('redispatch_started', { ride_id: rideId, driver_id: driverId });

    sendToCustomerWs(tx.ride.customer_id, 'SEARCHING_DRIVER', {
      rideId,
      message: 'Driver cancelled. Reconnecting you to nearby available drivers...',
    });

    await RideDispatchService.startDispatch(rideId, { startRound: 1, scheduleBackgroundRounds: true });

    return { success: true, rideId, status: 'SEARCHING_DRIVER', message: 'Controlled redispatch initiated.' };
  }

  /**
   * Aggregated dispatch telemetry for Admin Dashboard
   */
  static async getAdminDispatchTelemetry(limit: number = 30): Promise<any[]> {
    await getPostgresPool();
    const [ridesRes, reqsRes] = await Promise.all([
      pgQuery(
        `SELECT b.id, b.customer_name, b.pickup_address, b.drop_address, b.status,
                b.dispatch_round, b.search_radius_km, b.driver_id, b.created_at, b.assigned_at,
                u_drv.full_name AS driver_name
         FROM bookings b
         LEFT JOIN users u_drv ON u_drv.id = b.driver_id
         ORDER BY b.created_at DESC
         LIMIT $1;`,
        [limit]
      ),
      pgQuery(`SELECT ride_id, status, dispatch_round FROM ride_driver_requests;`),
    ]);

    const byRide = new Map<string, any[]>();
    for (const r of reqsRes.rows) {
      const key = String(r.ride_id);
      if (!byRide.has(key)) byRide.set(key, []);
      byRide.get(key)!.push(r);
    }

    return ridesRes.rows.map((b: any) => {
      const reqs = byRide.get(String(b.id)) || [];
      const createdMs = b.created_at ? new Date(b.created_at).getTime() : 0;
      const assignedMs = b.assigned_at ? new Date(b.assigned_at).getTime() : 0;
      const assignmentSeconds =
        assignedMs && createdMs && assignedMs >= createdMs
          ? Number(((assignedMs - createdMs) / 1000).toFixed(1))
          : null;

      return {
        rideId: b.id,
        ride_id: b.id,
        customerName: b.customer_name,
        customer_name: b.customer_name,
        pickup: b.pickup_address,
        pickup_address: b.pickup_address,
        destination: b.drop_address || 'Local City',
        destination_address: b.drop_address || 'Local City',
        rideStatus: b.status,
        ride_status: b.status,
        searchRadiusKm: Number(b.search_radius_km || DISPATCH_CONFIG.INITIAL_RADIUS_KM),
        search_radius_km: Number(b.search_radius_km || DISPATCH_CONFIG.INITIAL_RADIUS_KM),
        dispatchRound: Number(b.dispatch_round || 1),
        dispatch_round: Number(b.dispatch_round || 1),
        driversNotified: reqs.length,
        notified_count: reqs.length,
        driversRejected: reqs.filter((x) => x.status === 'REJECTED').length,
        rejected_count: reqs.filter((x) => x.status === 'REJECTED').length,
        driversExpired: reqs.filter((x) => x.status === 'EXPIRED').length,
        expired_count: reqs.filter((x) => x.status === 'EXPIRED').length,
        acceptedDriverId: b.driver_id || null,
        driver_id: b.driver_id || null,
        acceptedDriverName: b.driver_name || null,
        accepted_driver_name: b.driver_name || null,
        dispatchDurationSeconds: assignmentSeconds,
        assignment_time_seconds: assignmentSeconds,
      };
    });
  }
}
