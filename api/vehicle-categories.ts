import crypto from 'crypto';
import { getPostgresPool, pgQuery } from '../src/database/postgres/connection.ts';
import { enforceRole, applySecurityHeaders } from '../src/services/authMiddleware.ts';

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
    const query = Object.fromEntries(urlObj.searchParams.entries());
    const body = req.body || {};

    if (method === 'GET') {
      const includeInactive = query.all === 'true';
      const sql = includeInactive
        ? `SELECT * FROM vehicle_categories ORDER BY sort_order ASC, created_at ASC;`
        : `SELECT * FROM vehicle_categories WHERE is_active = true ORDER BY sort_order ASC, created_at ASC;`;
      const result = await pgQuery(sql);
      return sendJson(200, { success: true, categories: result.rows });
    }

    if (method === 'POST') {
      const auth = enforceRole(req, res, ['admin']);
      if (!auth.authorized) return;
      if (!body.code || !body.name) {
        return sendJson(400, { success: false, error: 'Vehicle category code and name are required' });
      }
      const cleanCode = String(body.code).trim().toLowerCase().replace(/[^a-z0-9_-]/g, '');
      const id = body.id || `vcat_${cleanCode}_${crypto.randomUUID().slice(0, 4)}`;

      const result = await pgQuery(
        `INSERT INTO vehicle_categories (
           id, code, name, description, icon_name, base_fare, per_km_rate, per_minute_rate, per_hour_rate, capacity, eta_offset_min, is_active, sort_order
         ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
         ON CONFLICT (code) DO UPDATE SET
           name = EXCLUDED.name,
           description = EXCLUDED.description,
           base_fare = EXCLUDED.base_fare,
           per_km_rate = EXCLUDED.per_km_rate,
           per_minute_rate = EXCLUDED.per_minute_rate,
           per_hour_rate = EXCLUDED.per_hour_rate,
           capacity = EXCLUDED.capacity,
           is_active = EXCLUDED.is_active,
           updated_at = CURRENT_TIMESTAMP
         RETURNING *;`,
        [
          id,
          cleanCode,
          body.name,
          body.description || '',
          body.icon_name || 'car',
          Number(body.base_fare ?? 149),
          Number(body.per_km_rate ?? 12),
          Number(body.per_minute_rate ?? 1.5),
          Number(body.per_hour_rate ?? 140),
          Number(body.capacity ?? 4),
          Number(body.eta_offset_min ?? 5),
          body.is_active !== false,
          Number(body.sort_order ?? 10),
        ]
      );
      return sendJson(201, { success: true, category: result.rows[0] });
    }

    if (method === 'PATCH' || method === 'PUT') {
      const auth = enforceRole(req, res, ['admin']);
      if (!auth.authorized) return;
      const id = body.id || query.id;
      if (!id) return sendJson(400, { success: false, error: 'Category ID is required' });

      const result = await pgQuery(
        `UPDATE vehicle_categories
         SET name = COALESCE($1, name),
             description = COALESCE($2, description),
             base_fare = COALESCE($3, base_fare),
             per_km_rate = COALESCE($4, per_km_rate),
             per_hour_rate = COALESCE($5, per_hour_rate),
             capacity = COALESCE($6, capacity),
             is_active = COALESCE($7, is_active),
             updated_at = CURRENT_TIMESTAMP
         WHERE id = $8 OR code = $8
         RETURNING *;`,
        [
          body.name ?? null,
          body.description ?? null,
          body.base_fare !== undefined ? Number(body.base_fare) : null,
          body.per_km_rate !== undefined ? Number(body.per_km_rate) : null,
          body.per_hour_rate !== undefined ? Number(body.per_hour_rate) : null,
          body.capacity !== undefined ? Number(body.capacity) : null,
          typeof body.is_active === 'boolean' ? body.is_active : null,
          id,
        ]
      );
      if (result.rows.length === 0) return sendJson(404, { success: false, error: 'Vehicle category not found' });
      return sendJson(200, { success: true, category: result.rows[0] });
    }

    if (method === 'DELETE') {
      const auth = enforceRole(req, res, ['admin']);
      if (!auth.authorized) return;
      const id = query.id || body.id;
      if (!id) return sendJson(400, { success: false, error: 'Category ID is required' });
      await pgQuery(`DELETE FROM vehicle_categories WHERE id = $1 OR code = $1;`, [id]);
      return sendJson(200, { success: true });
    }

    return sendJson(405, { success: false, error: `Method ${method} not allowed` });
  } catch (err: any) {
    console.error('[DriverBee Vehicle Categories API] Error:', err);
    return sendJson(500, { success: false, error: err.message });
  }
}
