import { triggerSosAlert } from '../src/services/safetyService.ts';
import { pgQuery } from '../src/database/postgres/connection.ts';

export default async function handler(req: any, res: any) {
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

  const method = req.method || 'GET';
  const body = req.body || {};

  try {
    if (method === 'POST') {
      const result = await triggerSosAlert({
        bookingId: body.bookingId,
        userId: body.userId || 'emergency_user',
        userRole: body.userRole || 'customer',
        latitude: parseFloat(body.latitude || '0') || undefined,
        longitude: parseFloat(body.longitude || '0') || undefined,
        notes: body.notes,
      });

      return sendJson(200, {
        success: true,
        message: 'Emergency SOS broadcasted successfully to DriverBee Safety Center and emergency contacts.',
        ...result,
      });
    }

    if (method === 'GET') {
      const events = await pgQuery(`
        SELECT * FROM safety_events
        ORDER BY created_at DESC
        LIMIT 20;
      `);
      return sendJson(200, { success: true, safetyEvents: events.rows });
    }

    return sendJson(405, { success: false, error: `Method ${method} not allowed` });
  } catch (err: any) {
    console.error('[DriverBee Safety API] Error:', err);
    return sendJson(500, { success: false, error: err.message });
  }
}
