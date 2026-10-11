import { request, ApiResponse } from './client';

export interface DriverAuthPayload {
  phone?: string;
  email?: string;
  firebaseUid?: string;
  fullName?: string;
}

export async function checkDriverExists(phone: string): Promise<ApiResponse> {
  return request('/api/profiles', {
    method: 'POST',
    body: JSON.stringify({
      action: 'check-exists',
      phone,
    }),
  });
}

export async function syncDriverProfile(payload: {
  firebase_uid: string;
  phone?: string | null;
  email?: string | null;
  full_name?: string | null;
}): Promise<ApiResponse> {
  return request('/api/profiles', {
    method: 'POST',
    body: JSON.stringify({
      action: 'sync',
      ...payload,
    }),
  });
}

export async function verifyDriverRole(userId: string): Promise<boolean> {
  const res = await request(`/api/profiles?id=${encodeURIComponent(userId)}`);
  if (res.success && res.profile) {
    return res.profile.role === 'driver';
  }
  return false;
}
