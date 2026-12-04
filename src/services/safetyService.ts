/**
 * DriverBee Safety Center & SOS Service
 * Provides emergency alert broadcasts, live trip sharing, and safety event logging.
 */

import crypto from 'crypto';
import { pgQuery } from '../database/postgres/connection.ts';
import { emitRealtimeEvent } from './realtimeService.ts';

export interface SosAlertRequest {
  bookingId?: string;
  userId: string;
  userRole?: string;
  latitude?: number;
  longitude?: number;
  notes?: string;
}

export async function triggerSosAlert(req: SosAlertRequest): Promise<{ eventId: string; status: string }> {
  const eventId = `sos_${crypto.randomUUID()}`;

  // Ensure user exists
  await pgQuery(`
    INSERT INTO users (id, full_name, phone, role)
    VALUES ($1, 'Safety User', '+91 98480 99887', $2)
    ON CONFLICT (id) DO NOTHING;
  `, [req.userId, req.userRole || 'customer']);

  // Log safety incident
  await pgQuery(`
    INSERT INTO safety_events (id, booking_id, user_id, user_role, event_type, latitude, longitude, status, emergency_contacts_alerted, admin_notes)
    VALUES ($1, $2, $3, $4, 'SOS_TRIGGERED', $5, $6, 'OPEN', true, $7);
  `, [
    eventId,
    req.bookingId || null,
    req.userId,
    req.userRole || 'customer',
    req.latitude || null,
    req.longitude || null,
    req.notes || 'Emergency SOS button triggered from mobile application',
  ]);

  // Broadcast real-time SOS event to all operations admins
  emitRealtimeEvent('safety', {
    eventType: 'SOS_ALERT',
    eventId,
    bookingId: req.bookingId,
    userId: req.userId,
    latitude: req.latitude,
    longitude: req.longitude,
    timestamp: new Date().toISOString(),
  });

  console.warn(`[DriverBee Safety Center] 🚨 SOS ALERT TRIGGERED! Event ID: ${eventId}, User: ${req.userId}`);

  return { eventId, status: 'OPEN' };
}

export async function createTripShareToken(bookingId: string, userId: string, hoursValid: number = 24): Promise<string> {
  const shareToken = crypto.randomBytes(16).toString('hex');
  const shareId = `share_${crypto.randomUUID()}`;
  const expiresAt = new Date(Date.now() + hoursValid * 3600 * 1000).toISOString();

  // Ensure user exists
  await pgQuery(`
    INSERT INTO users (id, full_name, phone, role)
    VALUES ($1, 'Passenger', '+91 98480 11223', 'customer')
    ON CONFLICT (id) DO NOTHING;
  `, [userId]);

  await pgQuery(`
    INSERT INTO trip_shares (id, booking_id, share_token, created_by_user_id, expires_at)
    VALUES ($1, $2, $3, $4, $5);
  `, [shareId, bookingId, shareToken, userId, expiresAt]);

  return shareToken;
}

export async function getSharedTripDetails(shareToken: string): Promise<any | null> {
  const res = await pgQuery(`
    SELECT 
      ts.share_token,
      ts.expires_at,
      b.id as booking_id,
      b.status,
      b.pickup_address,
      b.drop_address,
      b.pickup_lat,
      b.pickup_lng,
      b.drop_lat,
      b.drop_lng,
      b.car_type,
      b.estimated_fare,
      u_driver.full_name as driver_name,
      u_driver.phone as driver_phone,
      dp.rating as driver_rating,
      dp.trips_count as driver_trips
    FROM trip_shares ts
    JOIN bookings b ON b.id = ts.booking_id
    LEFT JOIN users u_driver ON u_driver.id = b.driver_id
    LEFT JOIN driver_profiles dp ON dp.user_id = b.driver_id
    WHERE ts.share_token = $1 AND ts.is_active = true
    LIMIT 1;
  `, [shareToken]);

  const row = res.rows[0];
  if (!row) return null;

  // Validate expiration in application layer for cross-database consistency
  if (row.expires_at && new Date(row.expires_at).getTime() < Date.now()) {
    return null;
  }

  return row;
}
