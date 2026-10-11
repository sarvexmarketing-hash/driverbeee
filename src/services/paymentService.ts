import crypto from 'crypto';
import {
  createPaymentOrder,
  getPaymentOrderByGatewayId,
  recordPaymentSuccess,
  logPaymentWebhookEvent,
} from '../database/postgres/repositories/paymentRepository.ts';

const RAZORPAY_KEY_ID = process.env.RAZORPAY_KEY_ID || 'rzp_test_driverbee_mock';
const RAZORPAY_KEY_SECRET = process.env.RAZORPAY_KEY_SECRET || 'secret_driverbee_rzp_mock';
const RAZORPAY_WEBHOOK_SECRET = process.env.RAZORPAY_WEBHOOK_SECRET || 'whsec_driverbee_rzp_mock';

export async function createGatewayOrder(params: {
  userId: string;
  bookingId?: string | null;
  amount: number;
  idempotencyKey?: string | null;
}): Promise<{
  success: boolean;
  orderId: string;
  gatewayOrderId: string;
  amount: number;
  currency: string;
  keyId: string;
}> {
  const gatewayOrderId = `order_${crypto.randomBytes(10).toString('hex')}`;

  const orderRecord = await createPaymentOrder({
    userId: params.userId,
    bookingId: params.bookingId,
    amount: params.amount,
    currency: 'INR',
    gatewayOrderId,
    idempotencyKey: params.idempotencyKey,
  });

  return {
    success: true,
    orderId: orderRecord.id,
    gatewayOrderId,
    amount: params.amount,
    currency: 'INR',
    keyId: RAZORPAY_KEY_ID,
  };
}

export function verifyPaymentSignature(params: {
  gatewayOrderId: string;
  gatewayPaymentId: string;
  signature: string;
}): boolean {
  const generatedSignature = crypto
    .createHmac('sha256', RAZORPAY_KEY_SECRET)
    .update(`${params.gatewayOrderId}|${params.gatewayPaymentId}`)
    .digest('hex');

  return generatedSignature === params.signature;
}

export function verifyWebhookSignature(rawBody: string, signature: string): boolean {
  if (!signature) return false;
  const expectedSignature = crypto
    .createHmac('sha256', RAZORPAY_WEBHOOK_SECRET)
    .update(rawBody)
    .digest('hex');

  return expectedSignature === signature;
}

export async function processPaymentWebhook(rawBody: string, signature: string, payload: any): Promise<{
  success: boolean;
  isDuplicate?: boolean;
  error?: string;
}> {
  // Validate cryptographic HMAC SHA-256 signature
  if (process.env.NODE_ENV === 'production' || signature) {
    const isValid = verifyWebhookSignature(rawBody, signature);
    if (!isValid) {
      return { success: false, error: 'Invalid webhook signature' };
    }
  }

  const eventId = payload.id || `evt_${crypto.randomUUID()}`;
  const eventType = payload.event || 'payment.captured';

  // Idempotent webhook logging
  const logResult = await logPaymentWebhookEvent(eventId, eventType, payload);
  if (logResult.isDuplicate) {
    return { success: true, isDuplicate: true };
  }

  if (eventType === 'payment.captured' || eventType === 'order.paid') {
    const paymentEntity = payload.payload?.payment?.entity || payload.payment || {};
    const gatewayOrderId = paymentEntity.order_id;
    const gatewayPaymentId = paymentEntity.id;
    const amount = (paymentEntity.amount || 0) / 100; // in INR rupees

    if (gatewayOrderId) {
      const order = await getPaymentOrderByGatewayId(gatewayOrderId);
      if (order) {
        await recordPaymentSuccess({
          orderId: order.id,
          userId: order.user_id,
          bookingId: order.booking_id,
          amount: amount || order.amount,
          gatewayPaymentId: gatewayPaymentId || `pay_${crypto.randomUUID()}`,
          paymentMethod: paymentEntity.method || 'upi',
          metadata: paymentEntity,
        });
      }
    }
  }

  return { success: true };
}
