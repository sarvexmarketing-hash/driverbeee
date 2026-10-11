import { request, ApiResponse } from './client';

export async function notifyBookingUpdate(
  bookingId: string,
  event: 'accepted' | 'started' | 'completed' | 'declined'
): Promise<ApiResponse> {
  return request('/api/notify-booking', {
    method: 'POST',
    body: JSON.stringify({
      bookingId,
      event,
    }),
  });
}
