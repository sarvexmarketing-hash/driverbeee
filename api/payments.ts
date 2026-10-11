import {
  createGatewayOrder,
  verifyPaymentSignature,
  processPaymentWebhook,
} from '../src/services/paymentService.ts';
import { recordPaymentSuccess } from '../src/database/postgres/repositories/paymentRepository.ts';

export default async function handler(req: any, res: any) {
  const method = req.method || 'GET';

  const sendJson = (status: number, data: any) => {
    if (typeof res.status === 'function') res.status(status);
    else res.statusCode = status;
    if (typeof res.json === 'function') res.json(data);
    else {
      if (!res.getHeader || !res.getHeader('Content-Type')) {
        res.setHeader('Content-Type', 'application/json');
      }
      res.end(JSON.stringify(data));
    }
  };

  const url = req.url || '';
  const body = req.body || {};

  try {
    // 1. Webhook endpoint
    if (url.includes('/webhook')) {
      const signature = (req.headers && req.headers['x-razorpay-signature']) || '';
      const rawBody = req.rawBody || JSON.stringify(body);
      const result = await processPaymentWebhook(rawBody, signature, body);
      return sendJson(200, result);
    }

    // 2. Verify payment endpoint
    if (url.includes('/verify') || body.action === 'verify') {
      const { gatewayOrderId, gatewayPaymentId, signature, userId, bookingId, amount, paymentMethod } = body;
      if (!gatewayOrderId || !gatewayPaymentId) {
        return sendJson(400, { success: false, error: 'Missing gateway payment credentials' });
      }

      // Check signature if in production
      if (process.env.NODE_ENV === 'production' && signature) {
        const isValid = verifyPaymentSignature({ gatewayOrderId, gatewayPaymentId, signature });
        if (!isValid) {
          return sendJson(400, { success: false, error: 'Payment signature verification failed' });
        }
      }

      const payment = await recordPaymentSuccess({
        orderId: body.orderId || gatewayOrderId,
        userId: userId || 'cust_demo',
        bookingId: bookingId || null,
        amount: Number(amount) || 0,
        gatewayPaymentId,
        paymentMethod: paymentMethod || 'upi',
        gatewaySignature: signature,
        metadata: body,
      });

      return sendJson(200, { success: true, payment });
    }

    // 2b. Refund endpoint
    if (url.includes('/refund') || body.action === 'refund') {
      const { paymentId, amount, reason, idempotencyKey, gatewayRefundId } = body;
      if (!paymentId || !amount || !reason) {
        return sendJson(400, { success: false, error: 'paymentId, amount, and reason are required' });
      }
      const { processPaymentRefund } = await import('../src/database/postgres/repositories/paymentRepository.ts');
      const refundResult = await processPaymentRefund({
        paymentId,
        amount: Number(amount),
        reason,
        idempotencyKey,
        gatewayRefundId,
      });
      return sendJson(refundResult.success ? 200 : 400, refundResult);
    }

    // 3. Create order endpoint
    if (method === 'POST') {
      const { userId, bookingId, amount, idempotencyKey } = body;
      if (!userId || !amount) {
        return sendJson(400, { success: false, error: 'Missing required fields (userId, amount)' });
      }

      const order = await createGatewayOrder({
        userId,
        bookingId,
        amount: Number(amount),
        idempotencyKey,
      });

      return sendJson(200, order);
    }

    return sendJson(405, { error: 'Method not allowed' });
  } catch (err: any) {
    console.error('[API Payments Error]:', err);
    return sendJson(500, { success: false, error: err.message });
  }
}
