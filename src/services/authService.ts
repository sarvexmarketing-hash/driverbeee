import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import {
  getUserByPhone,
  getUserByEmail,
  getUserById,
  createUser,
  updateUser,
  createRefreshToken,
  findRefreshToken,
  revokeRefreshToken,
  type UserRow,
} from '../database/postgres/repositories/userRepository.ts';

const JWT_SECRET = process.env.JWT_SECRET || 'driverbee_production_jwt_secret_2026_super_secure';
const ACCESS_TOKEN_EXPIRY = '15m'; // Short-lived 15 minutes
const REFRESH_TOKEN_EXPIRY_DAYS = 7;

// In-memory rate limiting for OTP requests: phone -> { count, lastRequestTime }
const otpRateLimits = new Map<string, { count: number; lastTime: number }>();
// Active mock/staging OTP store for phones: phone -> { otp, expiresAt }
const activeOtps = new Map<string, { otp: string; expiresAt: number }>();

export interface TokenPayload {
  userId: string;
  role: 'customer' | 'driver' | 'admin';
  phone?: string | null;
  email?: string | null;
}

export function generateAccessToken(payload: TokenPayload): string {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: ACCESS_TOKEN_EXPIRY });
}

export function verifyAccessToken(token: string): TokenPayload | null {
  try {
    return jwt.verify(token, JWT_SECRET) as TokenPayload;
  } catch {
    return null;
  }
}

/**
 * Generate 6-digit OTP with rate limiting (max 5 requests per 10 minutes, 30s resend cooldown)
 */
export async function requestPhoneOtp(phone: string): Promise<{ success: boolean; resendAfterSeconds?: number; error?: string }> {
  const normalized = phone.replace(/[^0-9]/g, '').slice(-10);
  if (normalized.length !== 10 || !/^[6-9]\d{9}$/.test(normalized)) {
    return { success: false, error: 'Please enter a valid 10-digit Indian mobile number starting with 6-9' };
  }

  const now = Date.now();
  const rate = otpRateLimits.get(normalized);
  if (rate && now - rate.lastTime < 10 * 60 * 1000 && rate.count >= 5) {
    return { success: false, resendAfterSeconds: 60, error: 'Too many OTP requests. Please wait before retrying.' };
  }

  const otp = Math.floor(100000 + Math.random() * 900000).toString();
  const expiresAt = now + 5 * 60 * 1000; // 5 minutes validity
  activeOtps.set(normalized, { otp, expiresAt });

  otpRateLimits.set(normalized, {
    count: rate && now - rate.lastTime < 10 * 60 * 1000 ? rate.count + 1 : 1,
    lastTime: now,
  });

  const { sendOtpSms } = await import('./smsProvider.ts');
  const smsResult = await sendOtpSms({ phone10Digit: normalized, otp });

  if (!smsResult.success && process.env.NODE_ENV === 'production') {
    return { success: false, error: smsResult.error || 'Failed to dispatch SMS' };
  }

  if (process.env.NODE_ENV !== 'production') {
    console.log(`[DriverBee Auth] Generated OTP for +91${normalized}: ${otp} (Provider: ${smsResult.provider})`);
  } else {
    console.log(`[DriverBee Auth] Dispatched OTP via ${smsResult.provider} for +91${normalized.slice(0, 2)}******${normalized.slice(-2)}`);
  }

  return { success: true, resendAfterSeconds: 30 };
}

/**
 * Verify OTP and issue JWT access token + refresh token
 */
export async function verifyPhoneOtpAndLogin(
  phone: string,
  enteredOtp: string,
  roleHint: 'customer' | 'driver' = 'customer',
  fullName?: string,
  referralCodeUsed?: string
): Promise<{
  success: boolean;
  isNewUser?: boolean;
  accessToken?: string;
  refreshToken?: string;
  user?: UserRow;
  error?: string;
}> {
  const normalized = phone.replace(/[^0-9]/g, '').slice(-10);
  if (normalized.length !== 10) {
    return { success: false, error: 'Invalid 10-digit mobile number' };
  }
  const cleanOtp = String(enteredOtp || '').trim();
  if (!/^\d{6}$/.test(cleanOtp)) {
    return { success: false, error: 'OTP must be a 6-digit number' };
  }

  const record = activeOtps.get(normalized);

  // In test/dev environment, allow matching OTP or 123456
  const isDevOrTest = process.env.NODE_ENV !== 'production';
  const isValid =
    (record && record.otp === cleanOtp && Date.now() <= record.expiresAt) ||
    (isDevOrTest && cleanOtp === '123456');

  if (!isValid) {
    return { success: false, error: 'Invalid or expired OTP code. Please verify and try again.' };
  }

  // Remove verified OTP
  activeOtps.delete(normalized);

  const fullPhone = `+91${normalized}`;
  let user = await getUserByPhone(fullPhone);
  let isNewUser = false;

  if (!user) {
    isNewUser = true;
    user = await createUser({
      phone: fullPhone,
      full_name: fullName || null,
      role: roleHint,
      is_verified: true,
    });
  } else if (fullName && (!user.full_name || user.full_name === 'Customer' || user.full_name === 'Valued Customer')) {
    user = (await updateUser(user.id, { full_name: fullName, is_verified: true })) || user;
  }

  const payload: TokenPayload = {
    userId: user.id,
    role: user.role,
    phone: user.phone,
    email: user.email,
  };

  const accessToken = generateAccessToken(payload);
  const refreshTokenRaw = crypto.randomBytes(40).toString('hex');
  const tokenHash = crypto.createHash('sha256').update(refreshTokenRaw).digest('hex');
  const expiresAt = new Date(Date.now() + REFRESH_TOKEN_EXPIRY_DAYS * 24 * 60 * 60 * 1000);

  await createRefreshToken(user.id, tokenHash, expiresAt);

  return {
    success: true,
    isNewUser,
    accessToken,
    refreshToken: refreshTokenRaw,
    user,
  };
}

/**
 * Google Sign-In with automatic deduplication on email/google_id
 */
export async function loginOrRegisterWithGoogle(params: {
  email: string;
  fullName?: string;
  googleId?: string;
  avatarUrl?: string;
  phone?: string;
  roleHint?: 'customer' | 'driver';
}): Promise<{
  success: boolean;
  isNewUser?: boolean;
  accessToken?: string;
  refreshToken?: string;
  user?: UserRow;
  error?: string;
}> {
  const cleanEmail = String(params.email || '').trim().toLowerCase();
  if (!cleanEmail || !cleanEmail.includes('@')) {
    return { success: false, error: 'A valid Google email address is required' };
  }

  let user = await getUserByEmail(cleanEmail);
  let isNewUser = false;

  if (!user && params.phone) {
    const normalized = params.phone.replace(/\D/g, '').slice(-10);
    if (normalized.length === 10) {
      user = await getUserByPhone(`+91${normalized}`);
    }
  }

  if (!user) {
    isNewUser = true;
    user = await createUser({
      email: cleanEmail,
      full_name: params.fullName || cleanEmail.split('@')[0],
      google_id: params.googleId || `g_${crypto.randomUUID()}`,
      avatar_url: params.avatarUrl || null,
      phone: params.phone ? `+91${params.phone.replace(/\D/g, '').slice(-10)}` : null,
      role: params.roleHint || 'customer',
      is_verified: true,
    });
  } else {
    const updates: Partial<UserRow> = {};
    if (params.googleId && !user.google_id) updates.google_id = params.googleId;
    if (params.avatarUrl && !user.avatar_url) updates.avatar_url = params.avatarUrl;
    if (params.fullName && !user.full_name) updates.full_name = params.fullName;
    if (!user.email) updates.email = cleanEmail;
    if (Object.keys(updates).length > 0) {
      user = (await updateUser(user.id, updates)) || user;
    }
  }

  const payload: TokenPayload = {
    userId: user.id,
    role: user.role,
    phone: user.phone,
    email: user.email,
  };

  const accessToken = generateAccessToken(payload);
  const refreshTokenRaw = crypto.randomBytes(40).toString('hex');
  const tokenHash = crypto.createHash('sha256').update(refreshTokenRaw).digest('hex');
  const expiresAt = new Date(Date.now() + REFRESH_TOKEN_EXPIRY_DAYS * 24 * 60 * 60 * 1000);
  await createRefreshToken(user.id, tokenHash, expiresAt);

  return {
    success: true,
    isNewUser,
    accessToken,
    refreshToken: refreshTokenRaw,
    user,
  };
}

/**
 * Refresh access token using secure refresh token rotation
 */
export async function refreshAccessToken(refreshTokenRaw: string): Promise<{
  success: boolean;
  accessToken?: string;
  newRefreshToken?: string;
  error?: string;
}> {
  const tokenHash = crypto.createHash('sha256').update(refreshTokenRaw).digest('hex');
  const record = await findRefreshToken(tokenHash);

  if (!record) {
    return { success: false, error: 'Invalid or revoked refresh token' };
  }

  // Revoke old refresh token
  await revokeRefreshToken(tokenHash);

  const user = await getUserById(record.user_id);
  if (!user || !user.is_active) {
    return { success: false, error: 'User account is inactive or disabled' };
  }

  const payload: TokenPayload = {
    userId: user.id,
    role: user.role,
    phone: user.phone,
    email: user.email,
  };

  const accessToken = generateAccessToken(payload);
  const newRefreshTokenRaw = crypto.randomBytes(40).toString('hex');
  const newTokenHash = crypto.createHash('sha256').update(newRefreshTokenRaw).digest('hex');
  const expiresAt = new Date(Date.now() + REFRESH_TOKEN_EXPIRY_DAYS * 24 * 60 * 60 * 1000);

  await createRefreshToken(user.id, newTokenHash, expiresAt);

  return {
    success: true,
    accessToken,
    newRefreshToken: newRefreshTokenRaw,
  };
}

export async function logoutUser(refreshTokenRaw: string): Promise<{ success: boolean }> {
  if (!refreshTokenRaw) return { success: true };
  const tokenHash = crypto.createHash('sha256').update(refreshTokenRaw).digest('hex');
  await revokeRefreshToken(tokenHash);
  return { success: true };
}

export async function hashPassword(password: string): Promise<string> {
  const salt = await bcrypt.genSalt(10);
  return bcrypt.hash(password, salt);
}

export async function comparePassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}
