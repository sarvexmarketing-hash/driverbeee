import { request, ApiResponse } from './client';

export async function fetchDriverWallet(userId: string): Promise<ApiResponse> {
  return request(`/api/wallet?userId=${encodeURIComponent(userId)}`);
}

export async function creditDriverEarnings(
  userId: string,
  amount: number,
  bookingId: string,
  idempotencyKey?: string
): Promise<ApiResponse> {
  return request('/api/wallet', {
    method: 'POST',
    body: JSON.stringify({
      action: 'credit',
      userId,
      amount,
      description: `Trip Earnings for Booking #${bookingId}`,
      bookingId,
      idempotencyKey: idempotencyKey || `earn-${bookingId}-${Date.now()}`,
    }),
  });
}

export async function debitDriverCommission(
  userId: string,
  amount: number,
  bookingId: string
): Promise<ApiResponse> {
  return request('/api/wallet', {
    method: 'POST',
    body: JSON.stringify({
      action: 'debit',
      userId,
      amount,
      description: `Platform Commission for Booking #${bookingId}`,
      bookingId,
    }),
  });
}
