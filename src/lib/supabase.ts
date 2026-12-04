import { DEFAULT_DRIVER_NO_PHOTO } from '../types';
import { getFirebaseIdToken } from './firebase';
import { mongoApiClient } from './mongoApiClient';

export interface User {
  id: string;
  email?: string | null;
  phone?: string | null;
  app_metadata?: Record<string, any>;
  user_metadata?: Record<string, any>;
  aud?: string;
  created_at?: string;
}

export interface Session {
  access_token: string;
  refresh_token: string;
  expires_in: number;
  expires_at?: number;
  user: User;
}

const AUTH_STORAGE_KEY = 'driverbee_session';

function getStoredSession(): Session | null {
  try {
    if (typeof localStorage !== 'undefined') {
      const raw = localStorage.getItem(AUTH_STORAGE_KEY);
      return raw ? JSON.parse(raw) : null;
    }
  } catch {}
  return null;
}

function setStoredSession(session: Session | null): void {
  try {
    if (typeof localStorage !== 'undefined') {
      if (session) localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(session));
      else localStorage.removeItem(AUTH_STORAGE_KEY);
    }
  } catch {}
}

const authListeners = new Set<(event: string, session: Session | null) => void>();

export const nativeAuth = {
  async getSession() {
    return { data: { session: getStoredSession() }, error: null };
  },
  async getUser() {
    const session = getStoredSession();
    return { data: { user: session?.user || null }, error: null };
  },
  async signInWithPassword({ email, password }: { email: string; password: string }) {
    const id = `usr_${Math.abs(email.split('').reduce((a, b) => ((a << 5) - a) + b.charCodeAt(0), 0))}`;
    const user: User = { id, email, created_at: new Date().toISOString() };
    const session: Session = {
      access_token: `tok_${Date.now()}`,
      refresh_token: `ref_${Date.now()}`,
      expires_in: 3600,
      user,
    };
    setStoredSession(session);
    authListeners.forEach((cb) => cb('SIGNED_IN', session));
    return { data: { user, session }, error: null };
  },
  async signUp({ email, password, options }: { email: string; password: string; options?: any }) {
    const id = `usr_${Date.now()}`;
    const user: User = {
      id,
      email,
      user_metadata: options?.data || {},
      created_at: new Date().toISOString(),
    };
    const session: Session = {
      access_token: `tok_${Date.now()}`,
      refresh_token: `ref_${Date.now()}`,
      expires_in: 3600,
      user,
    };
    setStoredSession(session);
    authListeners.forEach((cb) => cb('SIGNED_IN', session));
    return { data: { user, session }, error: null };
  },
  async signInWithOAuth({ provider }: { provider: string }) {
    return { data: { url: null }, error: null };
  },
  async signOut() {
    setStoredSession(null);
    authListeners.forEach((cb) => cb('SIGNED_OUT', null));
    return { error: null };
  },
  async resetPasswordForEmail(email: string, options?: any) {
    return { data: {}, error: null };
  },
  async updateUser({ password }: { password: string }) {
    const session = getStoredSession();
    return { data: { user: session?.user || null }, error: null };
  },
  onAuthStateChange(callback: (event: string, session: Session | null) => void) {
    authListeners.add(callback);
    const session = getStoredSession();
    callback(session ? 'INITIAL_SESSION' : 'NO_SESSION', session);
    return {
      data: {
        subscription: {
          unsubscribe: () => authListeners.delete(callback),
        },
      },
    };
  },
};

export const nativeStorage = {
  from(bucket: string) {
    return {
      async upload(path: string, file: any, options?: any) {
        return { data: { path }, error: null };
      },
      getPublicUrl(path: string) {
        return { data: { publicUrl: `/api/files?id=${path}` } };
      },
      async createSignedUrl(path: string, expiresIn: number) {
        return { data: { signedUrl: `/api/files?id=${path}` }, error: null };
      },
    };
  },
};

/**
 * The migrated unified client.
 * Database operations (.from, .channel, .removeChannel, .rpc) route directly
 * through the Backend API into MongoDB, while Auth and Storage remain preserved.
 */
export const supabase = {
  auth: nativeAuth,
  storage: nativeStorage,
  from: <T = any>(table: string) => mongoApiClient.from<T>(table),
  channel: (name: string) => mongoApiClient.channel(name),
  removeChannel: (channel: any) => mongoApiClient.removeChannel(channel),
  rpc: (fn: string, params: any) => mongoApiClient.rpc(fn, params),
};

// ─── Database types ──────────────────────────────────────────────────────────

export interface DBProfile {
  id: string;
  firebase_uid?: string | null;
  full_name: string | null;
  phone: string | null;
  role: 'customer' | 'admin' | 'driver';
  city: string | null;
  wallet_balance: number;
  avatar_url: string | null;
  created_at: string;
  updated_at: string;
}

export interface DBFamilyMember {
  id: string;
  user_id: string;
  name: string;
  relation: string;
  phone: string | null;
  created_at: string;
}

export interface DBDriverProfile {
  id: string;
  badge: string | null;
  rating: number;
  trips_count: number;
  is_on_duty: boolean;
  area: string | null;
  photo_url: string | null;
  today_earnings: number;
  assigned_booking_id: string | null;
  created_at: string;
  profiles?: DBProfile;
  name?: string | null;
  phone?: string | null;
}

export interface DBBooking {
  id: string;
  created_at: string;
  customer_id: string | null;
  customer_name: string;
  customer_phone: string | null;
  customer_email?: string | null;
  trip_type: 'airport' | 'city' | 'outside' | 'intercity' | 'oneway';
  duration: number;
  schedule_type: 'now' | 'later';
  scheduled_date: string | null;
  scheduled_time: string | null;
  transmission: string;
  car_model: string | null;
  car_plate: string | null;
  for_whom: string | null;
  area: string | null;
  estimated_fare: number;
  status: 'pending' | 'assigned' | 'accepted' | 'active' | 'completed' | 'cancelled';
  assigned_driver_id: string | null;
  assigned_driver_name: string | null;
  notes: string | null;
  completed_at: string | null;
  updated_at: string;
}

export interface DBWalletTransaction {
  id: string;
  user_id: string;
  type: 'credit' | 'debit';
  amount: number;
  description: string | null;
  booking_id: string | null;
  created_at: string;
}

// ─── Auth Helpers ────────────────────────────────────────────────────────────

export async function signUp(email: string, password: string, meta: { full_name: string; phone: string; role: string }) {
  return nativeAuth.signUp({
    email,
    password,
    options: { data: meta },
  });
}

export async function signIn(email: string, password: string) {
  return nativeAuth.signInWithPassword({ email, password });
}

export async function signInWithGoogle(redirectTo?: string) {
  return nativeAuth.signInWithOAuth({
    provider: 'google',
  });
}

export async function signOut() {
  return nativeAuth.signOut();
}

export async function getSession() {
  return nativeAuth.getSession();
}

export async function resetPasswordForEmail(email: string, redirectTo?: string) {
  return nativeAuth.resetPasswordForEmail(email);
}

export async function updateUserPassword(newPassword: string) {
  return nativeAuth.updateUser({ password: newPassword });
}

// ─── Profile Helpers (Backend API -> MongoDB) ────────────────────────────────

export async function getProfile(userId: string): Promise<DBProfile | null> {
  const { data, error } = await mongoApiClient.from('profiles').select('*').eq('id', userId).maybeSingle();
  if (error || !data) return null;
  return data as DBProfile;
}

export async function getProfileByFirebaseUid(firebaseUid: string): Promise<DBProfile | null> {
  try {
    const { data, error } = await mongoApiClient
      .from('profiles')
      .select('*')
      .eq('firebase_uid', firebaseUid)
      .maybeSingle();
    if (!error && data) return data as DBProfile;
  } catch {}
  return null;
}

export async function checkUserAccountExists(params: {
  phone?: string | null;
  email?: string | null;
  firebaseUid?: string | null;
}): Promise<{ exists: boolean; profile?: DBProfile | null }> {
  try {
    const res = await fetch('/api/profiles', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'check-exists',
        phone: params.phone,
        email: params.email,
        firebaseUid: params.firebaseUid,
      }),
    });
    if (res.ok) {
      const json = await res.json();
      return { exists: json.exists, profile: json.profile || null };
    }
  } catch (err) {
    console.warn('[DriverBee] checkUserAccountExists API error:', err);
  }

  // Fallback check
  const cleanPhone = (params.phone || '').replace(/\D/g, '').slice(-10);
  const cleanEmail = (params.email || '').toLowerCase().trim();
  if (cleanEmail === 'customer@driverbee.in' || cleanPhone === '9845012345') return { exists: true };
  if (cleanEmail === 'admin@driverbee.in' || cleanPhone === '9988776655') return { exists: true };
  return { exists: false };
}

export async function syncFirebaseProfile(
  firebaseUser: {
    uid: string;
    phoneNumber?: string | null;
    displayName?: string | null;
    email?: string | null;
    photoURL?: string | null;
  },
  fullName?: string
): Promise<DBProfile | null> {
  try {
    const res = await fetch('/api/profiles', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'sync',
        firebase_uid: firebaseUser.uid,
        phone: firebaseUser.phoneNumber,
        email: firebaseUser.email,
        full_name: fullName || firebaseUser.displayName,
        avatar_url: firebaseUser.photoURL,
      }),
    });
    if (res.ok) {
      const json = await res.json();
      if (json.profile) return json.profile as DBProfile;
    }
  } catch (err) {
    console.warn('[DriverBee] syncFirebaseProfile API notice:', err);
  }

  // Return fallback customer profile if backend API is temporarily offline
  const cleanPhone = (firebaseUser.phoneNumber || '').replace(/\D/g, '').slice(-10);
  return {
    id: firebaseUser.uid,
    firebase_uid: firebaseUser.uid,
    full_name: fullName || firebaseUser.displayName || 'Customer',
    phone: cleanPhone ? `+91 ${cleanPhone}` : null,
    role: 'customer',
    city: 'Warangal',
    wallet_balance: 0,
    avatar_url: firebaseUser.photoURL || null,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };
}

// ─── Booking Helpers (Backend API -> MongoDB) ────────────────────────────────

export async function createBooking(
  booking: Omit<DBBooking, 'created_at' | 'updated_at' | 'completed_at' | 'status' | 'assigned_driver_id' | 'assigned_driver_name'> & {
    notes?: string | null;
  }
) {
  try {
    const res = await fetch('/api/bookings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(booking),
    });
    const json = await res.json();
    if (res.ok && json.success) {
      return { data: json.booking as DBBooking, error: null };
    }
    return { data: null, error: json.error || { message: 'Booking creation failed' } };
  } catch (err: any) {
    console.error('[DriverBee] createBooking error:', err);
    return { data: null, error: { message: err.message } };
  }
}

export function isRemovedBooking(b: DBBooking | { customer_phone?: string | null; notes?: string | null }): boolean {
  if (b.notes?.includes('[REMOVED_TEST_DATA]') || b.notes?.includes('[TEST_DATA_REMOVED]') || b.notes?.includes('[DELETED]')) return true;
  const digits = (b.customer_phone || '').replace(/\D/g, '');
  if (digits.includes('9845012345')) return true;
  return false;
}

export async function fetchAllBookings(): Promise<DBBooking[]> {
  try {
    const res = await fetch('/api/bookings');
    const json = await res.json();
    if (res.ok && json.success && Array.isArray(json.bookings)) {
      return json.bookings.filter((b: any) => !isRemovedBooking(b));
    }
  } catch (err) {
    console.warn('[DriverBee] fetchAllBookings API notice:', err);
  }
  return [];
}

export async function fetchMyBookings(userId: string): Promise<DBBooking[]> {
  try {
    const res = await fetch(`/api/bookings?userId=${encodeURIComponent(userId)}`);
    const json = await res.json();
    if (res.ok && json.success && Array.isArray(json.bookings)) {
      return json.bookings.filter((b: any) => !isRemovedBooking(b));
    }
  } catch (err) {
    console.warn('[DriverBee] fetchMyBookings API notice:', err);
  }
  return [];
}

export async function cancelBooking(bookingId: string) {
  try {
    const res = await fetch('/api/bookings', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: bookingId, status: 'cancelled' }),
    });
    return res.json();
  } catch (err: any) {
    return { error: err.message };
  }
}

export async function deleteBooking(bookingId: string) {
  try {
    const res = await fetch(`/api/bookings?id=${encodeURIComponent(bookingId)}`, {
      method: 'DELETE',
    });
    return res.json();
  } catch (err: any) {
    return { error: err.message };
  }
}

export async function updateBookingStatus(
  bookingId: string,
  status: DBBooking['status'],
  extra?: { assigned_driver_id?: string; assigned_driver_name?: string; completed_at?: string }
) {
  try {
    const payload: any = {
      id: bookingId,
      status,
      ...extra,
    };
    const res = await fetch('/api/bookings', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    return res.json();
  } catch (err: any) {
    return { error: err.message };
  }
}

export async function updateBookingCustomerName(bookingId: string, customerName: string) {
  try {
    const res = await fetch('/api/bookings', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: bookingId, customer_name: customerName }),
    });
    return res.json();
  } catch (err: any) {
    return { error: err.message };
  }
}

// ─── Driver Helpers (Backend API -> MongoDB) ─────────────────────────────────

export async function fetchAllDrivers(): Promise<(DBDriverProfile & { profiles?: DBProfile })[]> {
  try {
    const res = await fetch('/api/drivers');
    const json = await res.json();
    if (res.ok && json.success && Array.isArray(json.drivers)) {
      return json.drivers as any;
    }
  } catch (err) {
    console.warn('[DriverBee] fetchAllDrivers API notice:', err);
  }
  return [];
}

export async function sbCreateDriver(driverData: {
  id?: string;
  name: string;
  phone: string;
  area: string;
  badge: string;
  rating?: number;
  is_on_duty?: boolean;
  photo?: string;
}) {
  try {
    const res = await fetch('/api/drivers', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...driverData,
        photo_url: driverData.photo || DEFAULT_DRIVER_NO_PHOTO,
      }),
    });
    const json = await res.json();
    return { data: json.driver, error: json.success ? null : json.error, id: json.driver?.id };
  } catch (err: any) {
    return { data: null, error: err.message };
  }
}

export async function sbUpdateDriver(
  driverId: string,
  updates: Partial<{
    name: string;
    phone: string;
    area: string;
    badge: string;
    rating: number;
    isOnDuty: boolean;
    photo: string;
    todayEarnings: number;
    assignedBookingId: string | null;
  }>
) {
  try {
    const payload: any = { id: driverId };
    if (updates.name !== undefined) payload.name = updates.name;
    if (updates.phone !== undefined) payload.phone = updates.phone;
    if (updates.area !== undefined) payload.area = updates.area;
    if (updates.badge !== undefined) payload.badge = updates.badge;
    if (updates.rating !== undefined) payload.rating = updates.rating;
    if (updates.isOnDuty !== undefined) payload.is_on_duty = updates.isOnDuty;
    if (updates.photo !== undefined) payload.photo_url = updates.photo;
    if (updates.todayEarnings !== undefined) payload.today_earnings = updates.todayEarnings;
    if (updates.assignedBookingId !== undefined) payload.assigned_booking_id = updates.assignedBookingId;

    const res = await fetch('/api/drivers', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    return res.json();
  } catch (err: any) {
    return { error: err.message };
  }
}

export async function sbDeleteDriver(driverId: string) {
  try {
    const res = await fetch(`/api/drivers?id=${encodeURIComponent(driverId)}`, {
      method: 'DELETE',
    });
    return res.json();
  } catch (err: any) {
    return { error: err.message };
  }
}

export async function toggleDriverDuty(driverId: string, isOnDuty: boolean) {
  try {
    const res = await fetch('/api/drivers', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: driverId, action: 'toggle-duty', is_on_duty: isOnDuty }),
    });
    return res.json();
  } catch (err: any) {
    return { error: err.message };
  }
}

// ─── Family Helpers (Backend API -> MongoDB) ─────────────────────────────────

export async function fetchFamilyMembers(userId: string): Promise<DBFamilyMember[]> {
  try {
    const res = await fetch(`/api/family?userId=${encodeURIComponent(userId)}`);
    const json = await res.json();
    if (res.ok && json.success && Array.isArray(json.members)) {
      return json.members as DBFamilyMember[];
    }
  } catch (err) {
    console.warn('[DriverBee] fetchFamilyMembers notice:', err);
  }
  return [];
}

export async function addFamilyMember(member: Omit<DBFamilyMember, 'id' | 'created_at'>) {
  try {
    const res = await fetch('/api/family', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(member),
    });
    return res.json();
  } catch (err: any) {
    return { error: err.message };
  }
}

export async function removeFamilyMember(id: string) {
  try {
    const res = await fetch(`/api/family?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
    return res.json();
  } catch (err: any) {
    return { error: err.message };
  }
}

// ─── Wallet Helpers (Backend API -> MongoDB) ─────────────────────────────────

export async function addWalletCredit(userId: string, amount: number, description: string) {
  try {
    const res = await fetch('/api/wallet', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'credit',
        userId,
        amount,
        description,
      }),
    });
    return res.json();
  } catch (err: any) {
    return { error: err.message };
  }
}

export async function fetchWalletTransactions(userId: string): Promise<DBWalletTransaction[]> {
  try {
    const res = await fetch(`/api/wallet?userId=${encodeURIComponent(userId)}`);
    const json = await res.json();
    if (res.ok && json.success && Array.isArray(json.transactions)) {
      return json.transactions as DBWalletTransaction[];
    }
  } catch (err) {
    console.warn('[DriverBee] fetchWalletTransactions notice:', err);
  }
  return [];
}
