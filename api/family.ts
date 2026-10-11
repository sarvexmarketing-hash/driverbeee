import {
  getFamilyMembersFromDb,
  addFamilyMemberInDb,
  removeFamilyMemberInDb,
} from '../src/database/mongodb/repositories/familyRepository.ts';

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
    // GET /api/family?userId=...
    // ───────────────────────────────────────────────────────────────────────────
    if (method === 'GET') {
      const { userId } = query;
      if (!userId) {
        return sendJson(400, { success: false, error: 'Missing userId parameter' });
      }

      const members = await getFamilyMembersFromDb(userId);
      return sendJson(200, { success: true, members });
    }

    // ───────────────────────────────────────────────────────────────────────────
    // POST /api/family (Add Member)
    // ───────────────────────────────────────────────────────────────────────────
    if (method === 'POST') {
      const payload = req.body || {};
      if (!payload.user_id || !payload.name || !payload.relation) {
        return sendJson(400, {
          success: false,
          error: 'user_id, name, and relation are required',
        });
      }

      const member = await addFamilyMemberInDb({
        user_id: payload.user_id,
        name: payload.name,
        relation: payload.relation,
        phone: payload.phone || null,
      });

      return sendJson(201, { success: true, member });
    }

    // ───────────────────────────────────────────────────────────────────────────
    // DELETE /api/family?id=...
    // ───────────────────────────────────────────────────────────────────────────
    if (method === 'DELETE') {
      const id = query.id || req.body?.id;
      if (!id) {
        return sendJson(400, { success: false, error: 'Missing member ID' });
      }

      const ok = await removeFamilyMemberInDb(id);
      return sendJson(200, { success: ok });
    }

    return sendJson(405, { success: false, error: `Method ${method} not allowed` });
  } catch (err: any) {
    console.error('[DriverBee Family API] Error:', err);
    return sendJson(500, {
      success: false,
      error: { code: 'INTERNAL_ERROR', message: err.message || 'Internal server error' },
    });
  }
}
