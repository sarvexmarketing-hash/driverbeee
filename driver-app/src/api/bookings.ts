import { request, ApiResponse } from './client';

export async function fetchDriverBookings(
  driverId?: string,
  status?: string
): Promise<ApiResponse> {
  const params = new URLSearchParams();
  if (driverId) params.set('driverId', driverId);
  if (status) params.set('status', status);

  return request(`/api/bookings?${params.toString()}`);
}

export async function fetchBookingById(id: string): Promise<ApiResponse> {
  return request(`/api/bookings?id=${encodeURIComponent(id)}`);
}

export async function acceptBooking(
  id: string,
  driverId: string,
  driverName?: string
): Promise<ApiResponse> {
  return request('/api/bookings', {
    method: 'PATCH',
    body: JSON.stringify({
      id,
      status: 'accepted',
      assigned_driver_id: driverId,
      assigned_driver_name: driverName,
      updated_at: new Date().toISOString(),
    }),
  });
}

export async function declineBooking(id: string): Promise<ApiResponse> {
  return request('/api/bookings', {
    method: 'PATCH',
    body: JSON.stringify({
      id,
      status: 'pending',
      assigned_driver_id: null,
      assigned_driver_name: null,
      updated_at: new Date().toISOString(),
    }),
  });
}

export async function startTrip(id: string): Promise<ApiResponse> {
  return request('/api/bookings', {
    method: 'PATCH',
    body: JSON.stringify({
      id,
      status: 'active',
      started_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    }),
  });
}

export async function completeTrip(id: string): Promise<ApiResponse> {
  return request('/api/bookings', {
    method: 'PATCH',
    body: JSON.stringify({
      id,
      status: 'completed',
      completed_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    }),
  });
}
