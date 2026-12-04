import crypto from 'crypto';
import { getPostgresPool, pgQuery } from '../src/database/postgres/connection.ts';

const TELANGANA_AP_LANDMARKS = [
  { name: 'Hanamkonda Bus Station, Warangal', city: 'Warangal, Telangana', lat: 18.0061, lng: 79.5584 },
  { name: 'Kazipet Railway Junction, Warangal', city: 'Warangal, Telangana', lat: 17.9784, lng: 79.5112 },
  { name: 'Kakatiya University Main Gate, Hanamkonda', city: 'Warangal, Telangana', lat: 18.0343, lng: 79.5567 },
  { name: 'Nakkalagutta Circle, Hanamkonda', city: 'Warangal, Telangana', lat: 18.0021, lng: 79.5612 },
  { name: 'Subedari, Hanamkonda', city: 'Warangal, Telangana', lat: 18.0091, lng: 79.5521 },
  { name: 'Warangal Railway Station', city: 'Warangal, Telangana', lat: 17.9689, lng: 79.5941 },
  { name: 'NIT Warangal Campus, Kazipet', city: 'Warangal, Telangana', lat: 17.9836, lng: 79.5308 },
  { name: 'Hitec City Cyber Towers, Hyderabad', city: 'Hyderabad, Telangana', lat: 17.4504, lng: 78.3808 },
  { name: 'Gachibowli Financial District, Hyderabad', city: 'Hyderabad, Telangana', lat: 17.4401, lng: 78.3489 },
  { name: 'RGIA Shamshabad Airport, Hyderabad', city: 'Hyderabad, Telangana', lat: 17.2403, lng: 78.4294 },
  { name: 'Secunderabad Railway Station', city: 'Hyderabad, Telangana', lat: 17.4344, lng: 78.5013 },
  { name: 'Banjara Hills Road No 12, Hyderabad', city: 'Hyderabad, Telangana', lat: 17.4126, lng: 78.4398 },
  { name: 'Jubilee Hills Check Post, Hyderabad', city: 'Hyderabad, Telangana', lat: 17.4286, lng: 78.4126 },
  { name: 'Benz Circle, Vijayawada', city: 'Vijayawada, Andhra Pradesh', lat: 16.4997, lng: 80.6560 },
  { name: 'Vijayawada Railway Station', city: 'Vijayawada, Andhra Pradesh', lat: 16.5187, lng: 80.6197 },
  { name: 'Gannavaram Airport, Vijayawada', city: 'Vijayawada, Andhra Pradesh', lat: 16.5304, lng: 80.7968 },
  { name: 'Siripuram Junction, Visakhapatnam', city: 'Visakhapatnam, Andhra Pradesh', lat: 17.7219, lng: 83.3149 },
  { name: 'RK Beach Road, Visakhapatnam', city: 'Visakhapatnam, Andhra Pradesh', lat: 17.7143, lng: 83.3237 },
  { name: 'MVP Colony, Visakhapatnam', city: 'Visakhapatnam, Andhra Pradesh', lat: 17.7418, lng: 83.3347 },
  { name: 'Alipiri Toll Gate, Tirupati', city: 'Tirupati, Andhra Pradesh', lat: 13.6542, lng: 79.4063 },
  { name: 'Tirupati Central Railway Station', city: 'Tirupati, Andhra Pradesh', lat: 13.6288, lng: 79.4192 },
  { name: 'Lodge Center, Guntur', city: 'Guntur, Andhra Pradesh', lat: 16.3067, lng: 80.4365 },
  { name: 'Karimnagar Bus Stand', city: 'Karimnagar, Telangana', lat: 18.4386, lng: 79.1288 },
  { name: 'Khammam Railway Station', city: 'Khammam, Telangana', lat: 17.2473, lng: 80.1514 },
];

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

  try {
    await getPostgresPool();
    const method = req.method || 'GET';
    const urlObj = new URL(req.url || '/', `http://${req.headers?.host || 'localhost'}`);
    const query = Object.fromEntries(urlObj.searchParams.entries());
    const body = req.body || {};

    if (method === 'GET') {
      const action = query.action;
      if (action === 'search') {
        const q = String(query.q || '').trim().toLowerCase();
        let matches = q
          ? TELANGANA_AP_LANDMARKS.filter(
              (l) => l.name.toLowerCase().includes(q) || l.city.toLowerCase().includes(q)
            )
          : TELANGANA_AP_LANDMARKS.slice(0, 10);

        if (q.length >= 3 && matches.length < 5) {
          try {
            const controller = new AbortController();
            const t = setTimeout(() => controller.abort(), 2500);
            const nomRes = await fetch(
              `https://nominatim.openstreetmap.org/search?format=jsonv2&q=${encodeURIComponent(q)}&countrycodes=in&viewbox=76.7,20.0,84.9,12.6&bounded=1&addressdetails=1&limit=8`,
              {
                signal: controller.signal,
                headers: { 'User-Agent': 'DriverBeeLocations/1.0' },
              }
            );
            clearTimeout(t);
            if (nomRes.ok) {
              const rows: any[] = await nomRes.json();
              const extra = rows
                .filter((r) => {
                  const st = String(r.address?.state || '').toLowerCase();
                  return !st || st.includes('telangana') || st.includes('andhra');
                })
                .map((r) => {
                  const addr = r.address || {};
                  const area = addr.town || addr.city || addr.village || addr.state_district || '';
                  const st = addr.state || 'Telangana';
                  return {
                    name: String(r.display_name || '').split(',').slice(0, 3).join(',').trim(),
                    city: area ? `${area}, ${st}` : st,
                    lat: Number(r.lat),
                    lng: Number(r.lon),
                  };
                });
              matches = [...matches, ...extra];
            }
          } catch {
            // Live external geocoder optional; local AP/TS catalog still returns
          }
        }
        return sendJson(200, { success: true, locations: matches });
      }

      const userId = query.userId || 'cust-demo-1';
      const savedRes = await pgQuery(
        `SELECT * FROM customer_saved_places WHERE user_id = $1 ORDER BY created_at DESC;`,
        [userId]
      );
      const recentRes = await pgQuery(
        `SELECT * FROM recent_locations WHERE user_id = $1 ORDER BY last_used_at DESC LIMIT 8;`,
        [userId]
      );
      return sendJson(200, {
        success: true,
        savedPlaces: savedRes.rows,
        recentLocations: recentRes.rows,
        suggestions: TELANGANA_AP_LANDMARKS.slice(0, 10),
      });
    }

    if (method === 'POST') {
      const userId = body.userId || 'cust-demo-1';
      await pgQuery(
        `INSERT INTO users (id, full_name, role) VALUES ($1, 'Customer', 'customer') ON CONFLICT (id) DO NOTHING;`,
        [userId]
      );

      if (body.type === 'recent') {
        if (!body.address) return sendJson(400, { success: false, error: 'address required' });
        const existing = await pgQuery(
          `SELECT id FROM recent_locations WHERE user_id = $1 AND LOWER(address) = LOWER($2) LIMIT 1;`,
          [userId, body.address]
        );
        if (existing.rows.length > 0) {
          const upd = await pgQuery(
            `UPDATE recent_locations SET use_count = use_count + 1, last_used_at = CURRENT_TIMESTAMP WHERE id = $1 RETURNING *;`,
            [existing.rows[0].id]
          );
          return sendJson(200, { success: true, location: upd.rows[0] });
        }
        const id = `rec_${crypto.randomUUID()}`;
        const ins = await pgQuery(
          `INSERT INTO recent_locations (id, user_id, address, city, latitude, longitude)
           VALUES ($1, $2, $3, $4, $5, $6) RETURNING *;`,
          [id, userId, body.address, body.city || null, body.latitude || null, body.longitude || null]
        );
        return sendJson(201, { success: true, location: ins.rows[0] });
      }

      // Save Home / Work / Custom place
      if (!body.label || !body.address) {
        return sendJson(400, { success: false, error: 'label and address are required' });
      }

      const existingSaved = await pgQuery(
        `SELECT id FROM customer_saved_places WHERE user_id = $1 AND LOWER(label) = LOWER($2) LIMIT 1;`,
        [userId, body.label]
      );
      if (existingSaved.rows.length > 0 && ['home', 'work'].includes(String(body.label).toLowerCase())) {
        const upd = await pgQuery(
          `UPDATE customer_saved_places
           SET address = $1, latitude = $2, longitude = $3, custom_name = $4
           WHERE id = $5 RETURNING *;`,
          [body.address, body.latitude || null, body.longitude || null, body.custom_name || null, existingSaved.rows[0].id]
        );
        return sendJson(200, { success: true, place: upd.rows[0] });
      }

      const id = `plc_${crypto.randomUUID()}`;
      const ins = await pgQuery(
        `INSERT INTO customer_saved_places (id, user_id, label, custom_name, address, latitude, longitude)
         VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *;`,
        [id, userId, body.label, body.custom_name || null, body.address, body.latitude || null, body.longitude || null]
      );
      return sendJson(201, { success: true, place: ins.rows[0] });
    }

    if (method === 'DELETE') {
      const id = query.id || body.id;
      if (!id) return sendJson(400, { success: false, error: 'Location ID required' });
      await pgQuery(`DELETE FROM customer_saved_places WHERE id = $1;`, [id]);
      return sendJson(200, { success: true });
    }

    return sendJson(405, { success: false, error: `Method ${method} not allowed` });
  } catch (err: any) {
    console.error('[DriverBee Locations API] Error:', err);
    return sendJson(500, { success: false, error: err.message });
  }
}
