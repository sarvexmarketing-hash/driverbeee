import { request, ApiResponse } from './client';

export async function fetchDrivers(id?: string): Promise<ApiResponse> {
  const query = id ? `?id=${encodeURIComponent(id)}` : '';
  return request(`/api/drivers${query}`);
}

export async function updateDriverStatus(
  id: string,
  isOnDuty: boolean
): Promise<ApiResponse> {
  return request('/api/drivers', {
    method: 'PATCH',
    body: JSON.stringify({
      id,
      is_on_duty: isOnDuty,
    }),
  });
}

export async function updateDriverDetails(
  id: string,
  updates: Record<string, any>
): Promise<ApiResponse> {
  return request('/api/drivers', {
    method: 'PATCH',
    body: JSON.stringify({
      id,
      ...updates,
    }),
  });
}
