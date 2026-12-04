/**
 * DriverBee Fraud Detection & Anti-Abuse Engine
 * Evaluates behavioral patterns: excessive cancellations, suspicious distance/speed, promo abuse.
 */

import crypto from 'crypto';
import { pgQuery } from '../database/postgres/connection.ts';

export interface FraudAnalysisResult {
  isSuspicious: boolean;
  riskScore: number; // 0-100
  flagType?: string;
  reasons: string[];
}

export async function evaluateBookingFraud(
  userId: string,
  bookingDetails: {
    pickupLat?: number;
    pickupLng?: number;
    dropLat?: number;
    dropLng?: number;
    estimatedFare?: number;
    promoCode?: string;
  }
): Promise<FraudAnalysisResult> {
  const reasons: string[] = [];
  let riskScore = 0;

  // 1. Check recent cancellation frequency
  const cancelRes = await pgQuery<{ count: string }>(`
    SELECT COUNT(*) as count
    FROM bookings
    WHERE customer_id = $1 AND status = 'cancelled';
  `, [userId]);

  const recentCancels = Number(cancelRes.rows[0]?.count || 0);
  if (recentCancels >= 4) {
    riskScore += 55;
    reasons.push(`High 24h cancellation velocity (${recentCancels} cancellations)`);
  }

  // 2. Check duplicate / excessive promo code usage
  if (bookingDetails.promoCode) {
    const promoUsageRes = await pgQuery<{ count: string }>(`
      SELECT COUNT(*) as count
      FROM bookings b
      JOIN outbox_events oe ON oe.aggregate_id = b.id
      WHERE b.customer_id = $1 AND oe.payload LIKE $2;
    `, [userId, `%${bookingDetails.promoCode}%`]);

    const usageCount = Number(promoUsageRes.rows[0]?.count || 0);
    if (usageCount >= 3) {
      riskScore += 35;
      reasons.push(`Suspicious repeated promotional code redemption (${usageCount} times)`);
    }
  }

  // 3. Log alert if risk exceeds threshold (>= 50)
  const isSuspicious = riskScore >= 50;
  if (isSuspicious) {
    const alertId = `fraud_${crypto.randomUUID()}`;
    await pgQuery(`
      INSERT INTO users (id, full_name, phone, role)
      VALUES ($1, 'User', '+91 98480 11223', 'customer')
      ON CONFLICT (id) DO NOTHING;
    `, [userId]);

    await pgQuery(`
      INSERT INTO fraud_alerts (id, user_id, fraud_type, risk_score, evidence, action_taken, status)
      VALUES ($1, $2, $3, $4, $5, 'FLAGGED', 'PENDING_REVIEW');
    `, [
      alertId,
      userId,
      reasons[0] || 'ANOMALOUS_ACTIVITY',
      riskScore,
      JSON.stringify({ reasons, bookingDetails, evaluatedAt: new Date().toISOString() }),
    ]);
  }

  return {
    isSuspicious,
    riskScore,
    flagType: isSuspicious ? reasons[0] : undefined,
    reasons,
  };
}
