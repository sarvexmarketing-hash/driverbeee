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

  try {
    if (method === 'GET') {
      const state = query.state;
      let sql = `SELECT * FROM demand_zones`;
      const params: any[] = [];

      if (state) {
        sql += ` WHERE state = $1`;
        params.push(state);
      }

      sql += ` ORDER BY surge_multiplier DESC;`;
      const zones = await pgQuery(sql, params);

      return sendJson(200, {
        success: true,
        count: zones.rows.length,
        demandZones: zones.rows,
      });
    }

    return sendJson(405, { success: false, error: `Method ${method} not allowed` });
  } catch (err: any) {
    console.error('[DriverBee Demand API] Error:', err);
    return sendJson(500, { success: false, error: err.message });
  }
}
