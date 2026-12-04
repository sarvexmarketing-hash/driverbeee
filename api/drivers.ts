import {
  getAllDriversFromDb,
  getDriverByIdFromDb,
  createDriverInDb,
  updateDriverInDb,
  toggleDriverDutyInDb,
  deleteDriverInDb,
} from '../src/database/mongodb/repositories/driverRepository.ts';
import type { DriverDoc } from '../src/database/mongodb/models.ts';
import { enforceRole, applySecurityHeaders } from '../src/services/authMiddleware.ts';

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
    // GET /api/drivers
    // ───────────────────────────────────────────────────────────────────────────
    if (method === 'GET') {
      const { id, onDutyOnly } = query;

      if (id) {
        const driver = await getDriverByIdFromDb(id);
        if (!driver) return sendJson(404, { success: false, error: 'Driver not found' });
        return sendJson(200, { success: true, driver });
      }

      const drivers = await getAllDriversFromDb(onDutyOnly === 'true');
      return sendJson(200, { success: true, drivers });
    }

    // ───────────────────────────────────────────────────────────────────────────
    // POST /api/drivers (Create Driver)
    // ───────────────────────────────────────────────────────────────────────────
    if (method === 'POST') {
      const auth = enforceRole(req, res, ['admin', 'driver']);
      if (!auth.authorized) return;
      const payload = req.body || {};

      if (!payload.name || !payload.phone) {
        return sendJson(400, { success: false, error: 'Name and Phone are required' });
      }

      const id = payload.id || (typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : 'drv-' + Date.now());
      const driverDoc: DriverDoc = {
        id,
        name: payload.name,
        phone: payload.phone,
        area: payload.area || 'Warangal Operations',
        badge: payload.badge || 'Verified Professional Driver',
        rating: payload.rating ?? 5.0,
        trips_count: payload.trips_count ?? 0,
        is_on_duty: payload.is_on_duty ?? true,
        photo_url: payload.photo_url || null,
        today_earnings: payload.today_earnings ?? 0,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };

      const created = await createDriverInDb(driverDoc);
      return sendJson(201, { success: true, driver: created });
    }

    // ───────────────────────────────────────────────────────────────────────────
    // PATCH /api/drivers (Update Driver / Duty Toggle)
    // ───────────────────────────────────────────────────────────────────────────
    if (method === 'PATCH' || method === 'PUT') {
      const auth = enforceRole(req, res, ['driver', 'admin']);
      if (!auth.authorized) return;
      const payload = req.body || {};
      const driverId = payload.id || query.id;

      if (!driverId) {
        return sendJson(400, { success: false, error: 'Missing driver ID' });
      }

      if (payload.action === 'heartbeat') {
        const isOnDuty = typeof payload.is_on_duty === 'boolean' ? payload.is_on_duty : true;
        const isAvailable = typeof payload.is_available === 'boolean' ? payload.is_available : isOnDuty;
        const vehicleType = String(payload.vehicle_type || payload.vehicleType || 'sedan').toLowerCase();
        const pushToken = payload.push_token || payload.pushToken || null;
        const lat = payload.latitude !== undefined ? Number(payload.latitude) : null;
        const lng = payload.longitude !== undefined ? Number(payload.longitude) : null;

        try {
          const { getPostgresPool, pgQuery } = await import('../src/database/postgres/connection.ts');
          await getPostgresPool();
          await pgQuery(
            `INSERT INTO users (id, full_name, phone, role)
             VALUES ($1, $2, $3, 'driver')
             ON CONFLICT (id) DO NOTHING;`,
            [driverId, payload.name || 'DriverBee Partner', payload.phone || `+91 98${String(Date.now()).slice(-8)}`]
          );
          await pgQuery(
            `INSERT INTO driver_profiles (id, user_id, is_on_duty, area)
             VALUES ($1, $2, $3, $4)
             ON CONFLICT (user_id) DO UPDATE SET is_on_duty = $3, updated_at = CURRENT_TIMESTAMP;`,
            [`dp_${driverId}`, driverId, isOnDuty, payload.area || 'Telangana & AP']
          );
          await pgQuery(
            `INSERT INTO driver_availability (
               id, driver_id, is_online, is_available, vehicle_type, status,
               push_token, last_location_lat, last_location_lng, last_heartbeat_at
             )
             VALUES ($1, $2, $3, $4, $5, 'ACTIVE', $6, $7, $8, CURRENT_TIMESTAMP)
             ON CONFLICT (driver_id) DO UPDATE SET
               is_online = EXCLUDED.is_online,
               is_available = EXCLUDED.is_available,
               vehicle_type = COALESCE(EXCLUDED.vehicle_type, driver_availability.vehicle_type),
               push_token = COALESCE(EXCLUDED.push_token, driver_availability.push_token),
               last_location_lat = COALESCE(EXCLUDED.last_location_lat, driver_availability.last_location_lat),
               last_location_lng = COALESCE(EXCLUDED.last_location_lng, driver_availability.last_location_lng),
               last_heartbeat_at = CURRENT_TIMESTAMP;`,
            [`dav_${driverId}`, driverId, isOnDuty, isAvailable, vehicleType, pushToken, lat, lng]
          );
        } catch (hbErr: any) {
          console.warn('[DriverBee Drivers API] Heartbeat sync notice:', hbErr.message);
        }

        return sendJson(200, {
          success: true,
          driverId,
          is_on_duty: isOnDuty,
          is_available: isAvailable,
          vehicle_type: vehicleType,
          latitude: lat,
          longitude: lng,
        });
      }

      if (payload.action === 'toggle-duty' || typeof payload.is_on_duty === 'boolean') {
        const isOnDuty = typeof payload.is_on_duty === 'boolean' ? payload.is_on_duty : true;
        const updated = await toggleDriverDutyInDb(driverId, isOnDuty);
        try {
          const { updateDriverDutyStatus } = await import('../src/database/postgres/repositories/userRepository.ts');
          await updateDriverDutyStatus(driverId, isOnDuty);
        } catch (pgDutyErr: any) {
          console.warn('[DriverBee Drivers API] PG duty sync notice:', pgDutyErr.message);
        }
        return sendJson(200, { success: !!updated, driver: updated });
      }

      const updates: Partial<DriverDoc> = { ...payload };
      delete (updates as any).id;
      delete (updates as any).action;

      const updated = await updateDriverInDb(driverId, updates);
      if (!updated) {
        return sendJson(404, { success: false, error: 'Driver not found' });
      }

      return sendJson(200, { success: true, driver: updated });
    }

    // ───────────────────────────────────────────────────────────────────────────
    // DELETE /api/drivers
    // ───────────────────────────────────────────────────────────────────────────
    if (method === 'DELETE') {
      const auth = enforceRole(req, res, ['admin']);
      if (!auth.authorized) return;
      const driverId = query.id || req.body?.id;
      if (!driverId) {
        return sendJson(400, { success: false, error: 'Missing driver ID' });
      }

      const ok = await deleteDriverInDb(driverId);
      return sendJson(200, { success: ok });
    }

    return sendJson(405, { success: false, error: `Method ${method} not allowed` });
  } catch (err: any) {
    console.error('[DriverBee Drivers API] Error:', err);
    return sendJson(500, {
      success: false,
      error: { code: 'INTERNAL_ERROR', message: err.message || 'Internal server error' },
    });
  }
}
