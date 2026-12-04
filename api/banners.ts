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
        ? `SELECT * FROM promotional_banners ORDER BY sort_order ASC, created_at DESC;`
        : `SELECT * FROM promotional_banners WHERE is_active = true ORDER BY sort_order ASC, created_at DESC;`;
      const result = await pgQuery(sql);
      return sendJson(200, { success: true, banners: result.rows });
    }

    if (method === 'POST') {
      const auth = enforceRole(req, res, ['admin']);
      if (!auth.authorized) return;
      if (!body.title || !body.subtitle) {
        return sendJson(400, { success: false, error: 'Title and subtitle are required' });
      }
      const id = body.id || `banner_${crypto.randomUUID().slice(0, 8)}`;
      const result = await pgQuery(
        `INSERT INTO promotional_banners (id, title, subtitle, badge_text, cta_text, action_type, action_target, bg_color, accent_color, image_url, sort_order, is_active)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
         RETURNING *;`,
        [
          id,
          body.title,
          body.subtitle,
          body.badge_text || 'OFFER',
          body.cta_text || 'Book Now',
          body.action_type || 'promo',
          body.action_target || null,
          body.bg_color || '#FFFBEB',
          body.accent_color || '#D97706',
          body.image_url || null,
          Number(body.sort_order ?? 10),
          body.is_active !== false,
        ]
      );
      return sendJson(201, { success: true, banner: result.rows[0] });
    }

    if (method === 'PATCH' || method === 'PUT') {
      const auth = enforceRole(req, res, ['admin']);
      if (!auth.authorized) return;
      const id = body.id || query.id;
      if (!id) return sendJson(400, { success: false, error: 'Banner ID is required' });

      const result = await pgQuery(
        `UPDATE promotional_banners
         SET title = COALESCE($1, title),
             subtitle = COALESCE($2, subtitle),
             badge_text = COALESCE($3, badge_text),
             cta_text = COALESCE($4, cta_text),
             action_type = COALESCE($5, action_type),
             action_target = COALESCE($6, action_target),
             is_active = COALESCE($7, is_active),
             sort_order = COALESCE($8, sort_order),
             updated_at = CURRENT_TIMESTAMP
         WHERE id = $9
         RETURNING *;`,
        [
          body.title ?? null,
          body.subtitle ?? null,
          body.badge_text ?? null,
          body.cta_text ?? null,
          body.action_type ?? null,
          body.action_target ?? null,
          typeof body.is_active === 'boolean' ? body.is_active : null,
          typeof body.sort_order === 'number' ? body.sort_order : null,
          id,
        ]
      );
      if (result.rows.length === 0) return sendJson(404, { success: false, error: 'Banner not found' });
      return sendJson(200, { success: true, banner: result.rows[0] });
    }

    if (method === 'DELETE') {
      const auth = enforceRole(req, res, ['admin']);
      if (!auth.authorized) return;
      const id = query.id || body.id;
      if (!id) return sendJson(400, { success: false, error: 'Banner ID is required' });
      await pgQuery(`DELETE FROM promotional_banners WHERE id = $1;`, [id]);
      return sendJson(200, { success: true });
    }

    return sendJson(405, { success: false, error: `Method ${method} not allowed` });
  } catch (err: any) {
    console.error('[DriverBee Banners API] Error:', err);
    return sendJson(500, { success: false, error: err.message });
  }
}
