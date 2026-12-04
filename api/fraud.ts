import { pgQuery } from '../src/database/postgres/connection.ts';
import { evaluateBookingFraud } from '../src/services/fraudDetectionService.ts';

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
      // Evaluate fraud risk for a user or action
      const { userId, bookingDetails } = body;
      const result = await evaluateBookingFraud(userId || 'guest_user', bookingDetails || {});
      return sendJson(200, { success: true, analysis: result });
    }

    if (method === 'GET') {
      const alerts = await pgQuery(`
        SELECT fa.*, u.full_name, u.phone
        FROM fraud_alerts fa
        LEFT JOIN users u ON u.id = fa.user_id
        ORDER BY fa.created_at DESC
        LIMIT 50;
      `);
      return sendJson(200, { success: true, alerts: alerts.rows });
    }

    return sendJson(405, { success: false, error: `Method ${method} not allowed` });
  } catch (err: any) {
    console.error('[DriverBee Fraud API] Error:', err);
    return sendJson(500, { success: false, error: err.message });
  }
}
