import { request, ApiResponse } from './client';

export async function sendBookingNotification(bookingId: string): Promise<ApiResponse> {
  return request('/api/notify-booking', {
    method: 'POST',
    body: JSON.stringify({ bookingId }),
  });
}
