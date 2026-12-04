import { RideDispatchService, logDispatchEvent } from '../src/services/rideDispatchService.ts';
import { DISPATCH_ERROR_CODES } from '../src/config/dispatchConfig.ts';
import { enforceRole, applySecurityHeaders } from '../src/services/authMiddleware.ts';
import { getPostgresPool, pgQuery } from '../src/database/postgres/connection.ts';
import { getBookingById } from '../src/database/postgres/repositories/bookingRepository.ts';
import { emitRealtimeEvent, sendToCustomerWs } from '../src/services/realtimeService.ts';

function statusForErrorCode(code?: string): number {
  switch (code) {
    case DISPATCH_ERROR_CODES.UNAUTHORIZED_REQUEST:
      return 403;
    case DISPATCH_ERROR_CODES.REQUEST_EXPIRED:
      return 410;
    case DISPATCH_ERROR_CODES.RIDE_ALREADY_ASSIGNED:
    case DISPATCH_ERROR_CODES.REQUEST_ALREADY_HANDLED:
    case DISPATCH_ERROR_CODES.DRIVER_UNAVAILABLE:
    case DISPATCH_ERROR_CODES.DRIVER_LOCATION_STALE:
      return 409;
    case DISPATCH_ERROR_CODES.RIDE_CANCELLED:
    case DISPATCH_ERROR_CODES.INVALID_RIDE_STATUS:
    default:
      return 400;
  }
}

export default async function handler(req: any, res: any) {
  applySecurityHeaders(res);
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

  try {
    await getPostgresPool();
    const method = req.method || 'GET';
    const urlObj = new URL(req.url || '/', `http://${req.headers?.host || 'localhost'}`);
    const pathname = urlObj.pathname;
    const query = Object.fromEntries(urlObj.searchParams.entries());
    const body = req.body || {};

    // Support /api/rides/{ride_id}/{action} and /rides/{ride_id}/{action}
    const match = pathname.match(/(?:\/api)?\/rides\/([^/]+)\/([^/]+)\/?$/);
    const rideId = match ? decodeURIComponent(match[1]) : (body.ride_id || body.rideId || query.rideId);
    const routeAction = match ? match[2].toLowerCase() : String(body.action || query.action || '').toLowerCase();

    if (!rideId) {
      return sendJson(400, { success: false, code: DISPATCH_ERROR_CODES.INVALID_RIDE_STATUS, message: 'Missing ride_id' });
    }

    // GET /rides/{ride_id}/dispatch — dispatch round & request status summary
    if (method === 'GET' && routeAction === 'dispatch') {
      const auth = enforceRole(req, res, ['customer', 'driver', 'admin']);
      if (!auth.authorized) return;

      const ride = await getBookingById(rideId);
      if (!ride) {
        return sendJson(404, { success: false, code: DISPATCH_ERROR_CODES.INVALID_RIDE_STATUS, message: 'Ride not found' });
      }
      const reqs = await pgQuery(
        `SELECT id, driver_id, status, dispatch_round, distance_km, sent_at, expires_at, responded_at
         FROM ride_driver_requests WHERE ride_id = $1 ORDER BY created_at ASC;`,
        [rideId]
      );
      return sendJson(200, {
        success: true,
        ride_id: ride.id,
        status: ride.status,
        dispatch_round: Number((ride as any).dispatch_round || 1),
        search_radius_km: Number((ride as any).search_radius_km || 2),
        driver_id: ride.driver_id || null,
        requests: reqs.rows,
      });
    }

    // POST /rides/{ride_id}/accept
    if (method === 'POST' && routeAction === 'accept') {
      const auth = enforceRole(req, res, ['driver', 'admin']);
      if (!auth.authorized) return;

      // Never trust driver_id spoofed by client when JWT is present
      const driverId = auth.user?.userId || body.driver_id || body.driverId;
      const requestId = body.request_id || body.requestId;

      if (!driverId) {
        return sendJson(401, {
          success: false,
          code: DISPATCH_ERROR_CODES.UNAUTHORIZED_REQUEST,
          message: 'Authenticated driver identity required.',
        });
      }

      const result = await RideDispatchService.handleDriverAcceptance({
        rideId,
        driverId,
        requestId,
      });

      if (!result.success) {
        return sendJson(statusForErrorCode(result.code), {
          success: false,
          code: result.code,
          message: result.message,
          error: result.message,
        });
      }

      return sendJson(200, {
        success: true,
        ride_id: result.rideId,
        status: 'DRIVER_ASSIGNED',
        driver_id: result.driverId,
        request_id: result.requestId,
        booking: result.ride,
        ride: result.ride,
        driver: result.driver,
      });
    }

    // POST /rides/{ride_id}/reject
    if (method === 'POST' && routeAction === 'reject') {
      const auth = enforceRole(req, res, ['driver', 'admin']);
      if (!auth.authorized) return;

      const driverId = auth.user?.userId || body.driver_id || body.driverId;
      const requestId = body.request_id || body.requestId;
      if (!driverId) {
        return sendJson(401, {
          success: false,
          code: DISPATCH_ERROR_CODES.UNAUTHORIZED_REQUEST,
          message: 'Authenticated driver identity required.',
        });
      }

      const result = await RideDispatchService.handleDriverRejection({
        rideId,
        driverId,
        requestId,
      });

      if (!result.success) {
        return sendJson(statusForErrorCode(result.code), {
          success: false,
          code: result.code,
          message: result.message,
          error: result.message,
        });
      }

      return sendJson(200, {
        success: true,
        ride_id: rideId,
        driver_id: driverId,
        status: 'REJECTED',
      });
    }

    // POST /rides/{ride_id}/cancel — customer cancels search OR assigned driver cancels with controlled redispatch
    if (method === 'POST' && routeAction === 'cancel') {
      const auth = enforceRole(req, res, ['customer', 'driver', 'admin']);
      if (!auth.authorized) return;

      const actorRole = auth.user?.role || body.role || 'customer';
      const actorId = auth.user?.userId || body.driver_id || body.customer_id || 'user';

      if (actorRole === 'driver') {
        const result = await RideDispatchService.handleDriverCancellation({
          rideId,
          driverId: actorId,
          reason: body.reason,
        });
        if (!result.success) {
          return sendJson(statusForErrorCode(result.code), {
            success: false,
            code: result.code,
            message: result.message,
          });
        }
        return sendJson(200, {
          success: true,
          ride_id: rideId,
          status: 'SEARCHING_DRIVER',
          redispatched: result.status === 'SEARCHING_DRIVER',
          message: result.message,
        });
      }

      const ride = await getBookingById(rideId);
      if (!ride) {
        return sendJson(404, { success: false, code: DISPATCH_ERROR_CODES.INVALID_RIDE_STATUS, message: 'Ride not found' });
      }
      if (auth.user && auth.user.role === 'customer' && ride.customer_id !== auth.user.userId) {
        return sendJson(403, { success: false, code: DISPATCH_ERROR_CODES.UNAUTHORIZED_REQUEST, message: 'Cannot cancel another customer ride' });
      }

      await pgQuery(
        `UPDATE bookings SET status = 'CANCELLED_BY_CUSTOMER', cancellation_reason = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2;`,
        [body.reason || 'Customer cancelled', rideId]
      );
      if (ride.driver_id) {
        await pgQuery(`UPDATE driver_availability SET is_available = true WHERE driver_id = $1;`, [ride.driver_id]).catch(() => {});
      }
      await RideDispatchService.cancelPendingRequests(rideId, 'CUSTOMER_CANCELLED');

      logDispatchEvent('ride_cancelled', { ride_id: rideId, driver_id: ride.driver_id, reason: body.reason });
      sendToCustomerWs(ride.customer_id, 'RIDE_CANCELLED', { rideId, status: 'CANCELLED_BY_CUSTOMER' });
      emitRealtimeEvent('bookings', { eventType: 'UPDATE', new: { ...ride, status: 'CANCELLED_BY_CUSTOMER' } });

      return sendJson(200, { success: true, ride_id: rideId, status: 'CANCELLED_BY_CUSTOMER' });
    }

    // POST /rides/{ride_id}/retry — restart search after NO_DRIVER_AVAILABLE
    if (method === 'POST' && routeAction === 'retry') {
      const auth = enforceRole(req, res, ['customer', 'admin']);
      if (!auth.authorized) return;

      const result = await RideDispatchService.retryDispatch(rideId);
      return sendJson(200, { success: true, ride_id: rideId, ...result });
    }

    return sendJson(404, { success: false, code: DISPATCH_ERROR_CODES.INVALID_RIDE_STATUS, message: `Unknown ride action: ${routeAction}` });
  } catch (err: any) {
    console.error('[DriverBee Rides API] Error:', err);
    return sendJson(500, { success: false, message: err.message || 'Internal server error' });
  }
}
