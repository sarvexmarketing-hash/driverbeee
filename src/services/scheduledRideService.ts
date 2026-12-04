/**
 * DriverBee Scheduled Rides Service
 * Schedules future rides, monitors advance dispatch windows, and triggers matching.
 */

import crypto from 'crypto';
import { pgQuery } from '../database/postgres/connection.ts';
import { emitRealtimeEvent } from './realtimeService.ts';

export interface ScheduleRideInput {
  bookingId: string;
  customerId: string;
  scheduledFor: string; // ISO date string
  advanceNoticeMinutes?: number;
}

export async function scheduleFutureRide(input: ScheduleRideInput): Promise<any> {
  const id = `sched_${crypto.randomUUID()}`;
  const noticeMinutes = input.advanceNoticeMinutes || 30;

  const res = await pgQuery(`
    INSERT INTO scheduled_rides (id, booking_id, customer_id, scheduled_for, advance_notice_minutes, status)
    VALUES ($1, $2, $3, $4, $5, 'SCHEDULED')
    RETURNING *;
  `, [id, input.bookingId, input.customerId, input.scheduledFor, noticeMinutes]);

  emitRealtimeEvent('bookings', {
    eventType: 'SCHEDULED_RIDE_CREATED',
    scheduledRide: res.rows[0],
  });

  return res.rows[0];
}

export async function getUpcomingScheduledRides(customerId?: string): Promise<any[]> {
  if (customerId) {
    const res = await pgQuery(`
      SELECT sr.*, b.pickup_address, b.drop_address, b.estimated_fare, b.car_type
      FROM scheduled_rides sr
      JOIN bookings b ON b.id = sr.booking_id
      WHERE sr.customer_id = $1 AND sr.status = 'SCHEDULED'
      ORDER BY sr.scheduled_for ASC;
    `, [customerId]);
    return res.rows;
  }

  const res = await pgQuery(`
    SELECT sr.*, b.pickup_address, b.drop_address, b.estimated_fare, b.car_type
    FROM scheduled_rides sr
    JOIN bookings b ON b.id = sr.booking_id
    WHERE sr.status = 'SCHEDULED' AND sr.scheduled_for <= CURRENT_TIMESTAMP + INTERVAL '30 minutes'
    ORDER BY sr.scheduled_for ASC;
  `);
  return res.rows;
}
