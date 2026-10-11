import { request, ApiResponse } from './client';

export async function fetchDrivers(id?: string): Promise<ApiResponse> {
  const query = id ? `?id=${encodeURIComponent(id)}` : '';
  return request(`/api/drivers${query}`);
}
