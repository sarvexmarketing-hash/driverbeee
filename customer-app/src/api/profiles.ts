import { request, ApiResponse } from './client';

export interface ProfileQuery {
  id?: string;
  firebaseUid?: string;
  phone?: string;
  email?: string;
}

export async function fetchProfile(query: ProfileQuery): Promise<ApiResponse> {
  const params = new URLSearchParams();
  if (query.id) params.set('id', query.id);
  if (query.firebaseUid) params.set('firebaseUid', query.firebaseUid);
  if (query.phone) params.set('phone', query.phone);
  if (query.email) params.set('email', query.email);

  return request(`/api/profiles?${params.toString()}`);
}

export async function syncFirebaseProfile(payload: {
  firebase_uid: string;
  phone?: string | null;
  email?: string | null;
  full_name?: string | null;
  avatar_url?: string | null;
}): Promise<ApiResponse> {
  return request('/api/profiles', {
    method: 'POST',
    body: JSON.stringify({
      action: 'sync',
      ...payload,
    }),
  });
}

export async function updateProfile(id: string, updates: Record<string, any>): Promise<ApiResponse> {
  return request('/api/profiles', {
    method: 'POST',
    body: JSON.stringify({
      action: 'update',
      id,
      updates,
    }),
  });
}

export async function checkUserExists(payload: {
  phone?: string;
  email?: string;
  firebaseUid?: string;
}): Promise<ApiResponse> {
  return request('/api/profiles', {
    method: 'POST',
    body: JSON.stringify({
      action: 'check-exists',
      ...payload,
    }),
  });
}
