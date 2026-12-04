import { findAndRankDrivers } from '../src/services/driverMatchingEngine.ts';
import { getAvailableDrivers, setDriverStatus } from '../src/services/driverStateMachine.ts';
import { pgQuery } from '../src/database/postgres/connection.ts';
import crypto from 'crypto';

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
  const urlObj = new URL(req.url || '/', `http://${req.headers?.host || 'localhost'}`);
  const query = Object.fromEntries(urlObj.searchParams.entries());
  const body = req.body || {};

  try {
    // ───────────────────────────────────────────────────────────────────────────
    // POST /api/matching (Match top drivers for a ride)
    // ───────────────────────────────────────────────────────────────────────────
    if (method === 'POST') {
      const pickupLat = parseFloat(body.pickupLat || body.latitude || '17.9689');
      const pickupLng = parseFloat(body.pickupLng || body.longitude || '79.5941');
      const category = body.category || 'city';
      const bookingId = body.bookingId;

      const ranked = await findAndRankDrivers(pickupLat, pickupLng, category, 30.0);

      // If a bookingId is provided, log candidate offers to driver_matching_logs
      if (bookingId && ranked.length > 0) {
        for (let i = 0; i < Math.min(5, ranked.length); i++) {
          const candidate = ranked[i];
          const logId = `dml_${crypto.randomUUID()}`;
          await pgQuery(`
            INSERT INTO driver_matching_logs (
              id, booking_id, driver_id, matching_score, distance_km, eta_minutes,
              driver_rating, acceptance_rate, rank_order, status
            ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
            ON CONFLICT DO NOTHING;
          `, [
            logId,
            bookingId,
            candidate.driverId,
            candidate.matchingScore,
            candidate.distanceKm,
            candidate.etaMinutes,
            candidate.rating,
            candidate.acceptanceRate,
            i + 1,
            i === 0 ? 'OFFERED' : 'PENDING',
          ]);
        }
      }

      return sendJson(200, {
        success: true,
        count: ranked.length,
        topCandidate: ranked[0] || null,
        candidates: ranked,
      });
    }

    // ───────────────────────────────────────────────────────────────────────────
    // GET /api/matching (List active/available drivers)
    // ───────────────────────────────────────────────────────────────────────────
    if (method === 'GET') {
      const available = getAvailableDrivers();
      return sendJson(200, { success: true, drivers: available });
    }

    return sendJson(405, { success: false, error: `Method ${method} not allowed` });
  } catch (err: any) {
    console.error('[DriverBee Matching API] Error:', err);
    return sendJson(500, { success: false, error: err.message });
  }
}
