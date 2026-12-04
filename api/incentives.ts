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
  const urlObj = new URL(req.url || '/', `http://${req.headers?.host || 'localhost'}`);
  const query = Object.fromEntries(urlObj.searchParams.entries());
  const body = req.body || {};

  try {
    if (method === 'GET') {
      const driverId = query.driverId || 'drv-demo-1';

      // Query active incentives for this driver
      let incentives = await pgQuery(`
        SELECT * FROM driver_incentives
        WHERE driver_id = $1 AND status = 'ACTIVE'
        ORDER BY created_at DESC;
      `, [driverId]);

      // If no active incentives yet, populate default daily challenges
      if (incentives.rows.length === 0) {
        const expiresAt = new Date();
        expiresAt.setHours(23, 59, 59, 999);

        await pgQuery(`
          INSERT INTO driver_incentives (id, driver_id, title, incentive_type, target_rides, completed_rides, reward_amount, status, valid_until)
          VALUES 
            ($1, $2, 'Daily Chauffeur Sprint: Complete 10 Rides', 'daily_target', 10, 6, 500.00, 'ACTIVE', $3),
            ($4, $2, 'Warangal & Hyderabad Peak Hour Bonus (5-8 PM)', 'peak_hour', 4, 3, 250.00, 'ACTIVE', $3),
            ($5, $2, 'Weekend Milestone Challenge', 'weekend_bonus', 25, 14, 1500.00, 'ACTIVE', $3)
          ON CONFLICT DO NOTHING;
        `, [
          `inc_daily_${driverId}`,
          driverId,
          expiresAt.toISOString(),
          `inc_peak_${driverId}`,
          `inc_wknd_${driverId}`,
        ]);

        incentives = await pgQuery(`
          SELECT * FROM driver_incentives WHERE driver_id = $1 ORDER BY created_at DESC;
        `, [driverId]);
      }

      return sendJson(200, {
        success: true,
        driverId,
        incentives: incentives.rows,
      });
    }

    return sendJson(405, { success: false, error: `Method ${method} not allowed` });
  } catch (err: any) {
    console.error('[DriverBee Incentives API] Error:', err);
    return sendJson(500, { success: false, error: err.message });
  }
}
