import { pgQuery, withPgTransaction, type TransactionClient } from '../connection.ts';
import crypto from 'crypto';

export interface UserRow {
  id: string;
  phone: string | null;
  email: string | null;
  full_name: string | null;
  password_hash: string | null;
  google_id?: string | null;
  avatar_url?: string | null;
  referral_code?: string | null;
  referred_by?: string | null;
  role: 'customer' | 'driver' | 'admin';
  is_active: boolean;
  is_verified: boolean;
  created_at: string;
  updated_at: string;
}

export interface DriverProfileRow {
  id: string;
  user_id: string;
  badge: string;
  rating: number;
  trips_count: number;
  is_on_duty: boolean;
  area: string;
  experience_years: number;
  vehicle_classes: string;
  today_earnings: number;
  lifetime_earnings: number;
  photo_url: string | null;
  created_at: string;
  updated_at: string;
}

function generateReferralCode(seedName?: string | null): string {
  const prefix = (seedName || 'DB').replace(/[^a-zA-Z]/g, '').toUpperCase().slice(0, 3) || 'DB';
  const suffix = Math.random().toString(36).substring(2, 6).toUpperCase();
  return `${prefix}${suffix}`;
}

export async function createUser(data: {
  id?: string;
  phone?: string | null;
  email?: string | null;
  full_name?: string | null;
  password_hash?: string | null;
  google_id?: string | null;
  avatar_url?: string | null;
  referral_code?: string | null;
  referred_by?: string | null;
  role?: 'customer' | 'driver' | 'admin';
  is_verified?: boolean;
}): Promise<UserRow> {
  // Prevent duplicate accounts by phone, email, or google_id
  if (data.phone) {
    const existingByPhone = await getUserByPhone(data.phone);
    if (existingByPhone) {
      return existingByPhone;
    }
  }
  if (data.email) {
    const existingByEmail = await getUserByEmail(data.email);
    if (existingByEmail) {
      return existingByEmail;
    }
  }

  const id = data.id || `usr_${crypto.randomUUID()}`;
  const role = data.role || 'customer';
  const is_verified = data.is_verified ?? false;
  const referral_code = data.referral_code || generateReferralCode(data.full_name);

  return withPgTransaction(async (client: TransactionClient) => {
    const res = await client.query(
      `INSERT INTO users (id, phone, email, full_name, password_hash, google_id, avatar_url, referral_code, referred_by, role, is_verified)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
       RETURNING *;`,
      [
        id,
        data.phone || null,
        data.email || null,
        data.full_name || null,
        data.password_hash || null,
        data.google_id || null,
        data.avatar_url || null,
        referral_code,
        data.referred_by || null,
        role,
        is_verified,
      ]
    );

    const user = res.rows[0];

    // Auto-create wallet
    const walletId = `wal_${crypto.randomUUID()}`;
    await client.query(
      `INSERT INTO wallets (id, user_id, balance, currency)
       VALUES ($1, $2, 0.00, 'INR')
       ON CONFLICT (user_id) DO NOTHING;`,
      [walletId, id]
    );

    // If driver, create driver profile
    if (role === 'driver') {
      const drvProfileId = `drv_${crypto.randomUUID()}`;
      await client.query(
        `INSERT INTO driver_profiles (id, user_id, is_on_duty)
         VALUES ($1, $2, false)
         ON CONFLICT (user_id) DO NOTHING;`,
        [drvProfileId, id]
      );
    } else {
      const custProfileId = `cust_${crypto.randomUUID()}`;
      await client.query(
        `INSERT INTO customer_profiles (id, user_id)
         VALUES ($1, $2)
         ON CONFLICT (user_id) DO NOTHING;`,
        [custProfileId, id]
      );
    }

    return user;
  });
}

export async function getUserById(id: string): Promise<UserRow | null> {
  const res = await pgQuery<UserRow>(`SELECT * FROM users WHERE id = $1 LIMIT 1;`, [id]);
  return res.rows[0] || null;
}

export async function getUserByPhone(phone: string): Promise<UserRow | null> {
  const res = await pgQuery<UserRow>(`SELECT * FROM users WHERE phone = $1 LIMIT 1;`, [phone]);
  return res.rows[0] || null;
}

export async function getUserByEmail(email: string): Promise<UserRow | null> {
  const res = await pgQuery<UserRow>(`SELECT * FROM users WHERE LOWER(email) = LOWER($1) LIMIT 1;`, [email]);
  return res.rows[0] || null;
}

export async function updateUser(id: string, updates: Partial<UserRow>): Promise<UserRow | null> {
  const fields: string[] = [];
  const values: any[] = [];
  let index = 1;

  for (const [key, val] of Object.entries(updates)) {
    if (['phone', 'email', 'full_name', 'role', 'is_active', 'is_verified', 'password_hash', 'google_id', 'avatar_url', 'referral_code', 'referred_by'].includes(key)) {
      fields.push(`${key} = $${index++}`);
      values.push(val);
    }
  }

  if (fields.length === 0) return getUserById(id);

  fields.push(`updated_at = CURRENT_TIMESTAMP`);
  values.push(id);

  const res = await pgQuery<UserRow>(
    `UPDATE users SET ${fields.join(', ')} WHERE id = $${index} RETURNING *;`,
    values
  );

  return res.rows[0] || null;
}

export async function getDriverProfileByUserId(userId: string): Promise<DriverProfileRow | null> {
  const res = await pgQuery<DriverProfileRow>(
    `SELECT * FROM driver_profiles WHERE user_id = $1 LIMIT 1;`,
    [userId]
  );
  return res.rows[0] || null;
}

export async function updateDriverDutyStatus(userId: string, isOnDuty: boolean): Promise<DriverProfileRow | null> {
  const res = await pgQuery<DriverProfileRow>(
    `UPDATE driver_profiles
     SET is_on_duty = $1, updated_at = CURRENT_TIMESTAMP
     WHERE user_id = $2
     RETURNING *;`,
    [isOnDuty, userId]
  );
  return res.rows[0] || null;
}

export async function createRefreshToken(userId: string, tokenHash: string, expiresAt: Date): Promise<void> {
  const id = `rt_${crypto.randomUUID()}`;
  await pgQuery(
    `INSERT INTO refresh_tokens (id, user_id, token_hash, expires_at)
     VALUES ($1, $2, $3, $4);`,
    [id, userId, tokenHash, expiresAt.toISOString()]
  );
}

export async function findRefreshToken(tokenHash: string): Promise<any | null> {
  const res = await pgQuery(
    `SELECT * FROM refresh_tokens WHERE token_hash = $1 AND is_revoked = false AND expires_at > NOW() LIMIT 1;`,
    [tokenHash]
  );
  return res.rows[0] || null;
}

export async function revokeRefreshToken(tokenHash: string): Promise<void> {
  await pgQuery(`UPDATE refresh_tokens SET is_revoked = true WHERE token_hash = $1;`, [tokenHash]);
}
