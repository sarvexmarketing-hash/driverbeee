import {
  getUserByIdFromDb,
  getUserByFirebaseUidFromDb,
  getUserByPhoneFromDb,
  getUserByEmailFromDb,
  syncFirebaseUserInDb,
  checkUserExistsInDb,
  updateUserInDb,
} from '../src/database/mongodb/repositories/userRepository.ts';
import type { ProfileDoc } from '../src/database/mongodb/models.ts';
import { enforceRole, applySecurityHeaders } from '../src/services/authMiddleware.ts';

export default async function handler(req: any, res: any) {
  applySecurityHeaders(res);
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
    // GET /api/profiles
    // ───────────────────────────────────────────────────────────────────────────
    if (method === 'GET') {
      const { id, firebaseUid, phone, email } = query;

      let user: ProfileDoc | null = null;
      if (id) {
        user = await getUserByIdFromDb(id);
      } else if (firebaseUid) {
        user = await getUserByFirebaseUidFromDb(firebaseUid);
      } else if (phone) {
        user = await getUserByPhoneFromDb(phone);
      } else if (email) {
        user = await getUserByEmailFromDb(email);
      }

      if (!user) {
        return sendJson(404, { success: false, error: 'User profile not found' });
      }

      return sendJson(200, { success: true, profile: user });
    }

    // ───────────────────────────────────────────────────────────────────────────
    // POST /api/profiles (Sync / Check Exists / Update)
    // ───────────────────────────────────────────────────────────────────────────
    if (method === 'POST') {
      const payload = req.body || {};
      const action = payload.action || query.action;

      if (action === 'check-exists') {
        const result = await checkUserExistsInDb({
          phone: payload.phone,
          email: payload.email,
          firebaseUid: payload.firebaseUid,
        });
        return sendJson(200, { success: true, ...result });
      }

      if (action === 'sync' || payload.firebase_uid) {
        if (!payload.firebase_uid) {
          return sendJson(400, { success: false, error: 'firebase_uid is required' });
        }
        const profile = await syncFirebaseUserInDb({
          firebase_uid: payload.firebase_uid,
          phone: payload.phone,
          email: payload.email,
          full_name: payload.full_name,
          avatar_url: payload.avatar_url,
        });
        return sendJson(200, { success: true, profile });
      }

      if (action === 'save-reset-token' && payload.email && payload.token) {
        const { savePasswordResetInDb } = await import('../src/database/mongodb/repositories/userRepository.ts');
        await savePasswordResetInDb(payload.email, payload.token, payload.expiresAt || Date.now() + 15 * 60 * 1000);
        return sendJson(200, { success: true });
      }

      if (action === 'verify-reset-token' && payload.email && payload.token) {
        const { verifyPasswordResetInDb } = await import('../src/database/mongodb/repositories/userRepository.ts');
        const valid = await verifyPasswordResetInDb(payload.email, payload.token);
        return sendJson(200, { success: true, valid });
      }

      if (action === 'delete-reset-token' && payload.email) {
        const { deletePasswordResetInDb } = await import('../src/database/mongodb/repositories/userRepository.ts');
        await deletePasswordResetInDb(payload.email);
        return sendJson(200, { success: true });
      }

      if (action === 'update' && payload.id) {
        const auth = enforceRole(req, res, ['customer', 'driver', 'admin']);
        if (!auth.authorized) return;
        const safeUpdates: Partial<ProfileDoc> = {};
        if (payload.updates?.full_name !== undefined) safeUpdates.full_name = String(payload.updates.full_name);
        if (payload.updates?.avatar_url !== undefined) safeUpdates.avatar_url = String(payload.updates.avatar_url);
        if (payload.updates?.city !== undefined) safeUpdates.city = String(payload.updates.city);

        let updated = await updateUserInDb(payload.id, safeUpdates);
        if (!updated) {
          const { updateUser } = await import('../src/database/postgres/repositories/userRepository.ts');
          const pgUpdated = await updateUser(payload.id, {
            full_name: safeUpdates.full_name,
          });
          if (pgUpdated) {
            updated = {
              id: pgUpdated.id,
              full_name: pgUpdated.full_name,
              role: pgUpdated.role,
              phone: pgUpdated.phone,
              email: pgUpdated.email,
            } as any;
          }
        }
        return sendJson(200, { success: !!updated, profile: updated });
      }

      return sendJson(400, { success: false, error: 'Unknown profile action' });
    }

    // ───────────────────────────────────────────────────────────────────────────
    // DELETE /api/profiles (Google Play Store Account Deletion & Anonymization)
    // ───────────────────────────────────────────────────────────────────────────
    if (method === 'DELETE') {
      const auth = enforceRole(req, res, ['customer', 'driver', 'admin']);
      if (!auth.authorized) return;

      const userId = query.id || req.body?.id || auth.user?.userId;
      if (!userId) {
        return sendJson(400, { success: false, error: 'User ID is required for account deletion' });
      }
      if (auth.user && auth.user.role !== 'admin' && auth.user.userId !== userId) {
        return sendJson(403, { success: false, error: 'Cannot delete another user account' });
      }

      const { pgQuery } = await import('../src/database/postgres/connection.ts');
      const anonSuffix = String(userId).slice(-6);
      const anonPhone = `del_${Date.now().toString(36)}_${anonSuffix.slice(-4)}`.slice(0, 20);
      await pgQuery(`UPDATE refresh_tokens SET is_revoked = true WHERE user_id = $1;`, [userId]).catch(() => {});
      await pgQuery(
        `UPDATE users
         SET full_name = 'Deleted User',
             email = NULL,
             phone = $2,
             avatar_url = NULL,
             google_id = NULL,
             is_verified = false,
             updated_at = CURRENT_TIMESTAMP
         WHERE id = $1;`,
        [userId, anonPhone]
      );

      return sendJson(200, {
        success: true,
        message: 'Account data has been anonymized and deleted in compliance with data privacy policies.',
      });
    }

    return sendJson(405, { success: false, error: `Method ${method} not allowed` });
  } catch (err: any) {
    console.error('[DriverBee Profiles API] Error:', err);
    return sendJson(500, {
      success: false,
      error: { code: 'INTERNAL_ERROR', message: err.message || 'Internal server error' },
    });
  }
}
