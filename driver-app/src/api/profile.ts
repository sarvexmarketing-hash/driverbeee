import { request, ApiResponse } from './client';

export async function fetchDriverUserProfile(userId: string): Promise<ApiResponse> {
  return request(`/api/profiles?id=${encodeURIComponent(userId)}`);
}

export async function updateDriverUserProfile(
  userId: string,
  updates: Record<string, any>
): Promise<ApiResponse> {
  return request('/api/profiles', {
    method: 'POST',
    body: JSON.stringify({
      action: 'update',
      id: userId,
      updates,
    }),
  });
}
