import { request, ApiResponse } from './client';

export interface BookingPayload {
  customer_id?: string | null;
  customer_name: string;
  customer_phone: string;
  customer_email?: string | null;
  trip_type: 'city' | 'outside' | 'intercity' | 'oneway';
  duration: number;
  schedule_type: 'now' | 'later';
  scheduled_date?: string | null;
  scheduled_time?: string | null;
  transmission: 'manual' | 'automatic';
  car_model?: string | null;
  car_plate?: string | null;
  for_whom?: string | null;
  area?: string | null;
  pickup_address?: string | null;
  drop_address?: string | null;
  estimated_fare: number;
  notes?: string | null;
}

export async function fetchBookings(userId?: string): Promise<ApiResponse> {
  const query = userId ? `?userId=${encodeURIComponent(userId)}` : '';
  return request(`/api/bookings${query}`);
}

export async function fetchBookingById(id: string): Promise<ApiResponse> {
  return request(`/api/bookings?id=${encodeURIComponent(id)}`);
}

export async function createBooking(payload: BookingPayload): Promise<ApiResponse> {
  return request('/api/bookings', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function updateBooking(id: string, updates: Record<string, any>): Promise<ApiResponse> {
  return request('/api/bookings', {
    method: 'PATCH',
    body: JSON.stringify({ id, ...updates }),
  });
}

export async function cancelBooking(id: string, reason?: string): Promise<ApiResponse> {
  return request('/api/bookings', {
    method: 'PATCH',
    body: JSON.stringify({
      id,
      status: 'cancelled',
      notes: reason ? `Cancelled by customer: ${reason}` : 'Cancelled by customer',
    }),
  });
}
