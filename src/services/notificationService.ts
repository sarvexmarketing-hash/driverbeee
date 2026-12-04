import crypto from 'crypto';
import { pgQuery } from '../database/postgres/connection.ts';
import { emitRealtimeEvent } from './realtimeService.ts';

export async function createInAppNotification(params: {
  userId: string;
  role: 'customer' | 'driver' | 'admin';
  bookingId?: string;
  title: string;
  message: string;
  eventType: string;
}): Promise<any> {
  try {
    await getDbReady();
    const id = `notif_${crypto.randomUUID()}`;
    const res = await pgQuery(
      `INSERT INTO in_app_notifications (id, user_id, role, booking_id, title, message, event_type)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING *;`,
      [
        id,
        params.userId || 'broadcast',
        params.role || 'customer',
        params.bookingId || null,
        params.title,
        params.message,
        params.eventType,
      ]
    );
    const notif = res.rows[0];
    emitRealtimeEvent('notifications', { eventType: 'INSERT', new: notif, targetUserId: params.userId });
    return notif;
  } catch (err: any) {
    console.warn('[DriverBee Notification] Insert notice:', err.message);
    return null;
  }
}

/**
 * Sends a high-priority Push Notification via Firebase Cloud Messaging (FCM) when configured
 * and persists an in-app notification row for offline-resilient delivery.
 * Payload contains strictly minimal authoritative identifiers.
 */
export async function sendPushNotification(params: {
  userId: string;
  role: 'customer' | 'driver' | 'admin';
  bookingId?: string;
  requestId?: string;
  title: string;
  message: string;
  eventType: string;
  priority?: 'high' | 'normal';
}): Promise<{ deliveredViaFcm: boolean; notification: any }> {
  const notification = await createInAppNotification({
    userId: params.userId,
    role: params.role,
    bookingId: params.bookingId,
    title: params.title,
    message: params.message,
    eventType: params.eventType,
  });

  let deliveredViaFcm = false;
  const fcmKey = process.env.FCM_SERVER_KEY;

  if (fcmKey && params.userId) {
    try {
      await getDbReady();
      const tokenRes = await pgQuery(
        `SELECT push_token FROM driver_availability WHERE driver_id = $1 AND push_token IS NOT NULL LIMIT 1;`,
        [params.userId]
      ).catch(() => ({ rows: [] as any[] }));
      const deviceToken = tokenRes.rows[0]?.push_token;
      if (deviceToken) {
        const res = await fetch('https://fcm.googleapis.com/fcm/send', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `key=${fcmKey}`,
          },
          body: JSON.stringify({
            to: deviceToken,
            priority: params.priority || 'high',
            notification: {
              title: params.title,
              body: params.message,
              sound: 'default',
            },
            data: {
              type: params.eventType,
              rideId: params.bookingId || '',
              requestId: params.requestId || '',
            },
          }),
        });
        deliveredViaFcm = res.ok;
      }
    } catch {
      deliveredViaFcm = false;
    }
  }

  return { deliveredViaFcm, notification };
}

async function getDbReady() {
  const { getPostgresPool } = await import('../database/postgres/connection.ts');
  await getPostgresPool();
}

export async function listNotificationsForUser(userId?: string, role?: string, limit = 30): Promise<any[]> {
  await getDbReady();
  const res = await pgQuery(
    `SELECT * FROM in_app_notifications
     WHERE ($1::text IS NULL OR user_id = $1 OR user_id = 'broadcast')
       AND ($2::text IS NULL OR role = $2)
     ORDER BY created_at DESC
     LIMIT $3;`,
    [userId || null, role || null, limit]
  );
  return res.rows;
}

export async function markNotificationRead(id: string): Promise<boolean> {
  await getDbReady();
  const res = await pgQuery(
    `UPDATE in_app_notifications SET is_read = true WHERE id = $1 RETURNING id;`,
    [id]
  );
  return res.rows.length > 0;
}
