import { request, ApiResponse } from './client';

export async function fetchWallet(userId: string): Promise<ApiResponse> {
  return request(`/api/wallet?userId=${encodeURIComponent(userId)}`);
}

export async function creditWallet(
  userId: string,
  amount: number,
  description: string = 'Wallet Top-Up',
  idempotencyKey?: string
): Promise<ApiResponse> {
  return request('/api/wallet', {
    method: 'POST',
    body: JSON.stringify({
      action: 'credit',
      userId,
      amount,
      description,
      idempotencyKey: idempotencyKey || `topup-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    }),
  });
}

export async function debitWallet(
  userId: string,
  amount: number,
  description: string,
  bookingId?: string
): Promise<ApiResponse> {
  return request('/api/wallet', {
    method: 'POST',
    body: JSON.stringify({
      action: 'debit',
      userId,
      amount,
      description,
      bookingId,
    }),
  });
}
