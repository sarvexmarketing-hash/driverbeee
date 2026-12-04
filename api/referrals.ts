import crypto from 'crypto';
import { getPostgresPool, pgQuery, withPgTransaction } from '../src/database/postgres/connection.ts';

function generateCodeForUser(name?: string | null): string {
  const prefix = (name || 'DB').replace(/[^a-zA-Z]/g, '').toUpperCase().slice(0, 3) || 'DB';
  return `${prefix}${Math.floor(1000 + Math.random() * 9000)}`;
}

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

      const cfgRes = await pgQuery(`SELECT * FROM referral_configs WHERE id = 'ref_cfg_default' LIMIT 1;`);
      const config = cfgRes.rows[0] || {
        referrer_reward: 100,
        referee_discount: 50,
        min_rides_required: 1,
        max_referrals_per_user: 50,
        is_active: true,
      };

      if (action === 'admin' || !query.userId) {
        const refs = await pgQuery(
          `SELECT r.*, u1.full_name as referrer_name, u1.phone as referrer_phone, u2.full_name as referred_name
           FROM referrals r
           LEFT JOIN users u1 ON u1.id = r.referrer_user_id
           LEFT JOIN users u2 ON u2.id = r.referred_user_id
           ORDER BY r.created_at DESC LIMIT 100;`
        );
        return sendJson(200, { success: true, config, referrals: refs.rows });
      }

      const userId = query.userId;
      let userRes = await pgQuery(`SELECT id, full_name, referral_code FROM users WHERE id = $1 LIMIT 1;`, [userId]);
      let user = userRes.rows[0];

      if (!user) {
        // Ensure record exists for active customer session
        const code = generateCodeForUser('BEE');
        await pgQuery(
          `INSERT INTO users (id, full_name, referral_code, role)
           VALUES ($1, $2, $3, 'customer') ON CONFLICT (id) DO NOTHING;`,
          [userId, 'DriverBee User', code]
        );
        user = { id: userId, full_name: 'DriverBee User', referral_code: code };
      } else if (!user.referral_code) {
        const code = generateCodeForUser(user.full_name);
        await pgQuery(`UPDATE users SET referral_code = $1 WHERE id = $2;`, [code, userId]);
        user.referral_code = code;
      }

      const myReferralsRes = await pgQuery(
        `SELECT r.*, u.full_name as referred_name, u.created_at as joined_at
         FROM referrals r
         LEFT JOIN users u ON u.id = r.referred_user_id
         WHERE r.referrer_user_id = $1
         ORDER BY r.created_at DESC;`,
        [userId]
      );

      const totalEarned = myReferralsRes.rows
        .filter((r: any) => r.status === 'REWARDED' || r.status === 'COMPLETED')
        .reduce((sum: number, r: any) => sum + Number(r.reward_amount || 0), 0);

      return sendJson(200, {
        success: true,
        referralCode: user.referral_code,
        config,
        referrals: myReferralsRes.rows,
        stats: {
          totalInvites: myReferralsRes.rows.length,
          completedInvites: myReferralsRes.rows.filter((r: any) => r.status !== 'PENDING').length,
          totalEarned,
        },
      });
    }

    if (method === 'POST') {
      const action = body.action || query.action;

      if (action === 'update-config') {
        const result = await pgQuery(
          `UPDATE referral_configs
           SET referrer_reward = COALESCE($1, referrer_reward),
               referee_discount = COALESCE($2, referee_discount),
               min_rides_required = COALESCE($3, min_rides_required),
               max_referrals_per_user = COALESCE($4, max_referrals_per_user),
               is_active = COALESCE($5, is_active),
               updated_at = CURRENT_TIMESTAMP
           WHERE id = 'ref_cfg_default'
           RETURNING *;`,
          [
            body.referrer_reward !== undefined ? Number(body.referrer_reward) : null,
            body.referee_discount !== undefined ? Number(body.referee_discount) : null,
            body.min_rides_required !== undefined ? Number(body.min_rides_required) : null,
            body.max_referrals_per_user !== undefined ? Number(body.max_referrals_per_user) : null,
            typeof body.is_active === 'boolean' ? body.is_active : null,
          ]
        );
        return sendJson(200, { success: true, config: result.rows[0] });
      }

      // Apply a referral code for a customer
      const { userId, referralCode } = body;
      if (!userId || !referralCode) {
        return sendJson(400, { success: false, error: 'userId and referralCode are required' });
      }

      const cleanCode = String(referralCode).trim().toUpperCase();
      const cfgRes = await pgQuery(`SELECT * FROM referral_configs WHERE id = 'ref_cfg_default' LIMIT 1;`);
      const config = cfgRes.rows[0];
      if (config && !config.is_active) {
        return sendJson(400, { success: false, error: 'Referral program is currently paused' });
      }

      const referrerRes = await pgQuery(`SELECT id, full_name, referral_code FROM users WHERE UPPER(referral_code) = $1 LIMIT 1;`, [cleanCode]);
      if (referrerRes.rows.length === 0) {
        return sendJson(404, { success: false, error: 'Invalid referral code' });
      }
      const referrer = referrerRes.rows[0];
      if (referrer.id === userId) {
        return sendJson(400, { success: false, error: 'You cannot apply your own referral code' });
      }

      // Check existing referral
      const existingRes = await pgQuery(`SELECT id FROM referrals WHERE referred_user_id = $1 LIMIT 1;`, [userId]);
      if (existingRes.rows.length > 0) {
        return sendJson(409, { success: false, error: 'Referral code has already been applied to this account' });
      }

      const rewardAmount = Number(config?.referrer_reward ?? 100);
      const refereeDiscount = Number(config?.referee_discount ?? 50);

      const created = await withPgTransaction(async (client) => {
        await client.query(
          `INSERT INTO users (id, full_name, role) VALUES ($1, 'Customer', 'customer') ON CONFLICT (id) DO NOTHING;`,
          [userId]
        );
        const refId = `ref_${crypto.randomUUID()}`;
        const ins = await client.query(
          `INSERT INTO referrals (id, referrer_user_id, referred_user_id, referral_code, status, reward_amount)
           VALUES ($1, $2, $3, $4, 'PENDING', $5) RETURNING *;`,
          [refId, referrer.id, userId, cleanCode, rewardAmount]
        );
        // Credit welcome discount to referee wallet immediately
        await client.query(
          `INSERT INTO wallets (id, user_id, balance, currency)
           VALUES ($1, $2, $3, 'INR')
           ON CONFLICT (user_id) DO UPDATE SET balance = wallets.balance + $3, updated_at = CURRENT_TIMESTAMP;`,
          [`wal_${crypto.randomUUID()}`, userId, refereeDiscount]
        );
        return ins.rows[0];
      });

      return sendJson(201, {
        success: true,
        referral: created,
        refereeDiscountCredited: refereeDiscount,
        message: `Referral code ${cleanCode} applied! ₹${refereeDiscount} added to your wallet.`,
      });
    }

    return sendJson(405, { success: false, error: `Method ${method} not allowed` });
  } catch (err: any) {
    console.error('[DriverBee Referrals API] Error:', err);
    return sendJson(500, { success: false, error: err.message });
  }
}
