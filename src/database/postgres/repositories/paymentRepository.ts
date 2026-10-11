import { pgQuery, withPgTransaction, type TransactionClient } from '../connection.ts';
import crypto from 'crypto';

export interface PaymentOrderRow {
  id: string;
  user_id: string;
  booking_id: string | null;
  amount: number;
  currency: string;
  status: string;
  gateway_order_id: string | null;
  idempotency_key: string | null;
  metadata: any;
  created_at: string;
}

export async function createPaymentOrder(data: {
  userId: string;
  bookingId?: string | null;
  amount: number;
  currency?: string;
  gatewayOrderId?: string | null;
  idempotencyKey?: string | null;
  metadata?: any;
}): Promise<PaymentOrderRow> {
  const id = `ord_${crypto.randomUUID()}`;
  const res = await pgQuery<PaymentOrderRow>(
    `INSERT INTO payment_orders (
      id, user_id, booking_id, amount, currency, status, gateway_order_id, idempotency_key, metadata
    ) VALUES ($1, $2, $3, $4, $5, 'created', $6, $7, $8)
    RETURNING *;`,
    [
      id,
      data.userId,
      data.bookingId || null,
      data.amount,
      data.currency || 'INR',
      data.gatewayOrderId || null,
      data.idempotencyKey || null,
      JSON.stringify(data.metadata || {}),
    ]
  );
  return res.rows[0];
}

export async function getPaymentOrderById(id: string): Promise<PaymentOrderRow | null> {
  const res = await pgQuery<PaymentOrderRow>(`SELECT * FROM payment_orders WHERE id = $1 LIMIT 1;`, [id]);
  return res.rows[0] || null;
}

export async function getPaymentOrderByGatewayId(gatewayOrderId: string): Promise<PaymentOrderRow | null> {
  const res = await pgQuery<PaymentOrderRow>(
    `SELECT * FROM payment_orders WHERE gateway_order_id = $1 LIMIT 1;`,
    [gatewayOrderId]
  );
  return res.rows[0] || null;
}

export async function recordPaymentSuccess(data: {
  orderId: string;
  userId: string;
  bookingId?: string | null;
  amount: number;
  gatewayPaymentId: string;
  paymentMethod: string;
  gatewaySignature?: string;
  metadata?: any;
}): Promise<any> {
  return withPgTransaction(async (client: TransactionClient) => {
    // 1. Update order status
    await client.query(
      `UPDATE payment_orders SET status = 'paid', updated_at = CURRENT_TIMESTAMP WHERE id = $1;`,
      [data.orderId]
    );

    // 2. Insert payment record
    const paymentId = `pay_${crypto.randomUUID()}`;
    const payRes = await client.query(
      `INSERT INTO payments (
        id, order_id, booking_id, user_id, amount, currency, status,
        gateway_payment_id, payment_method, gateway_signature, metadata
      ) VALUES ($1, $2, $3, $4, $5, 'INR', 'success', $6, $7, $8, $9)
      ON CONFLICT (gateway_payment_id) DO UPDATE SET status = 'success'
      RETURNING *;`,
      [
        paymentId,
        data.orderId,
        data.bookingId || null,
        data.userId,
        data.amount,
        data.gatewayPaymentId,
        data.paymentMethod,
        data.gatewaySignature || null,
        JSON.stringify(data.metadata || {}),
      ]
    );

    // 3. If tied to booking, mark booking payment_status = 'paid'
    if (data.bookingId) {
      await client.query(
        `UPDATE bookings
         SET payment_status = 'paid', payment_method = $1, updated_at = CURRENT_TIMESTAMP
         WHERE id = $2;`,
        [data.paymentMethod, data.bookingId]
      );
    }

    return payRes.rows[0];
  });
}

export async function logPaymentWebhookEvent(eventId: string, eventType: string, payload: any): Promise<{ isDuplicate: boolean }> {
  try {
    const id = `ev_${crypto.randomUUID()}`;
    await pgQuery(
      `INSERT INTO payment_webhook_events (id, event_id, event_type, payload, status)
       VALUES ($1, $2, $3, $4, 'received');`,
      [id, eventId, eventType, JSON.stringify(payload)]
    );
    return { isDuplicate: false };
  } catch (err: any) {
    if (err.message?.includes('unique') || err.message?.includes('duplicate')) {
      return { isDuplicate: true };
    }
    throw err;
  }
}

/**
 * Process a refund with strict invariant checks:
 * 1. Payment must exist and be successful
 * 2. Cumulative refunds cannot exceed original payment amount
 * 3. Enforces idempotency key
 * 4. Updates payment and booking records atomically
 */
export async function processPaymentRefund(data: {
  paymentId: string;
  amount: number;
  reason: string;
  idempotencyKey?: string;
  gatewayRefundId?: string;
}): Promise<{ success: boolean; refundId?: string; error?: string }> {
  if (data.amount <= 0) {
    return { success: false, error: 'Refund amount must be strictly greater than zero' };
  }

  return withPgTransaction(async (client: TransactionClient) => {
    // 1. Check idempotency
    if (data.idempotencyKey) {
      const existing = await client.query(
        `SELECT * FROM refunds WHERE idempotency_key = $1 LIMIT 1;`,
        [data.idempotencyKey]
      );
      if (existing.rows.length > 0) {
        return { success: true, refundId: existing.rows[0].id };
      }
    }

    // 2. Lock payment row
    const payRes = await client.query(
      `SELECT * FROM payments WHERE id = $1 FOR UPDATE;`,
      [data.paymentId]
    );

    if (payRes.rows.length === 0) {
      return { success: false, error: 'Payment not found' };
    }

    const payment = payRes.rows[0];
    if (payment.status !== 'success' && payment.status !== 'partially_refunded') {
      return { success: false, error: `Cannot refund payment in status '${payment.status}'` };
    }

    // 3. Check cumulative refunded amount
    const sumRes = await client.query(
      `SELECT COALESCE(SUM(amount), 0) as total_refunded FROM refunds WHERE payment_id = $1 AND status = 'processed';`,
      [data.paymentId]
    );
    const totalRefunded = Number(sumRes.rows[0].total_refunded);
    const remainingRefundable = Number(payment.amount) - totalRefunded;

    if (data.amount > remainingRefundable) {
      return {
        success: false,
        error: `Refund exceeds refundable limit. Max available: ₹${remainingRefundable.toFixed(2)}, Requested: ₹${data.amount.toFixed(2)}`,
      };
    }

    // 4. Insert refund record
    const refundId = `ref_${crypto.randomUUID()}`;
    const newTotalRefunded = totalRefunded + data.amount;
    const isFullRefund = newTotalRefunded >= Number(payment.amount);

    await client.query(
      `INSERT INTO refunds (id, payment_id, booking_id, amount, reason, status, gateway_refund_id, idempotency_key)
       VALUES ($1, $2, $3, $4, $5, 'processed', $6, $7);`,
      [
        refundId,
        data.paymentId,
        payment.booking_id || null,
        data.amount,
        data.reason,
        data.gatewayRefundId || null,
        data.idempotencyKey || null,
      ]
    );

    // 5. Update payment status
    const newPayStatus = isFullRefund ? 'refunded' : 'partially_refunded';
    await client.query(
      `UPDATE payments SET status = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2;`,
      [newPayStatus, data.paymentId]
    );

    // 6. Update booking payment_status if full refund
    if (payment.booking_id && isFullRefund) {
      await client.query(
        `UPDATE bookings SET payment_status = 'refunded', updated_at = CURRENT_TIMESTAMP WHERE id = $1;`,
        [payment.booking_id]
      );
    }

    return { success: true, refundId };
  });
}
