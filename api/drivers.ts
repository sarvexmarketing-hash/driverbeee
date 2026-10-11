import {
  getAllDriversFromDb,
  getDriverByIdFromDb,
  createDriverInDb,
  updateDriverInDb,
  toggleDriverDutyInDb,
  deleteDriverInDb,
} from '../src/database/mongodb/repositories/driverRepository.ts';
import type { DriverDoc } from '../src/database/mongodb/models.ts';

export default async function handler(req: any, res: any) {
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
      const payload = req.body || {};
      const driverId = payload.id || query.id;

      if (!driverId) {
        return sendJson(400, { success: false, error: 'Missing driver ID' });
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
