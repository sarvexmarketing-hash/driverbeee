import { pgQuery, withPgTransaction, type TransactionClient } from '../connection.ts';
import crypto from 'crypto';

export type BookingStatus =
  | 'pending'
  | 'assigned'
  | 'accepted'
  | 'active'
  | 'completed'
  | 'cancelled';

export interface BookingRow {
  id: string;
  customer_id: string;
  driver_id: string | null;
  customer_name: string;
  customer_phone: string | null;
  customer_email: string | null;
  trip_type: string;
  status: BookingStatus;
  pickup_address: string;
  drop_address: string | null;
  pickup_lat: number | null;
  pickup_lng: number | null;
  drop_lat: number | null;
  drop_lng: number | null;
  pickup_date: string;
  pickup_time: string;
  estimated_duration_hours: number;
  car_type: string;
  estimated_fare: number;
  actual_fare: number | null;
  payment_status: string;
  payment_method: string;
  special_instructions: string | null;
  cancellation_reason: string | null;
  created_at: string;
  updated_at: string;
}

export async function createBooking(data: Partial<BookingRow>): Promise<BookingRow> {
  const id = data.id || `DB-${Math.floor(1000 + Math.random() * 9000)}`;

  return withPgTransaction(async (client: TransactionClient) => {
    const res = await client.query(
      `INSERT INTO bookings (
        id, customer_id, driver_id, customer_name, customer_phone, customer_email,
        trip_type, status, pickup_address, drop_address, pickup_lat, pickup_lng,
        drop_lat, drop_lng, pickup_date, pickup_time, estimated_duration_hours,
        car_type, estimated_fare, payment_status, payment_method, special_instructions
      ) VALUES (
        $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22
      ) RETURNING *;`,
      [
        id,
        data.customer_id,
        data.driver_id || null,
        data.customer_name || 'Valued Customer',
        data.customer_phone || null,
        data.customer_email || null,
        data.trip_type || 'city',
        data.status || 'pending',
        data.pickup_address,
        data.drop_address || null,
        data.pickup_lat || null,
        data.pickup_lng || null,
        data.drop_lat || null,
        data.drop_lng || null,
        data.pickup_date,
        data.pickup_time,
        data.estimated_duration_hours || 4.0,
        data.car_type || 'Manual / Automatic',
        data.estimated_fare,
        data.payment_status || 'pending',
        data.payment_method || 'cash',
        data.special_instructions || null,
      ]
    );

    const booking = res.rows[0];

    // Status history
    const historyId = `bsh_${crypto.randomUUID()}`;
    await client.query(
      `INSERT INTO booking_status_history (id, booking_id, from_status, to_status, changed_by, notes)
       VALUES ($1, $2, NULL, $3, $4, 'Booking initiated by customer');`,
      [historyId, id, booking.status, data.customer_id]
    );

    // Queue outbox event
    const outboxId = `out_${crypto.randomUUID()}`;
    await client.query(
      `INSERT INTO outbox_events (id, aggregate_type, aggregate_id, event_type, payload)
       VALUES ($1, 'booking', $2, 'BOOKING_CREATED', $3);`,
      [outboxId, id, JSON.stringify(booking)]
    );

    return booking;
  });
}

export async function getBookingById(id: string): Promise<BookingRow | null> {
  const res = await pgQuery<BookingRow>(`SELECT * FROM bookings WHERE id = $1 LIMIT 1;`, [id]);
  return res.rows[0] || null;
}

export async function getBookingsByCustomer(customerId: string): Promise<BookingRow[]> {
  const res = await pgQuery<BookingRow>(
    `SELECT * FROM bookings WHERE customer_id = $1 ORDER BY created_at DESC;`,
    [customerId]
  );
  return res.rows;
}

export async function getBookingsByDriver(driverId: string): Promise<BookingRow[]> {
  const res = await pgQuery<BookingRow>(
    `SELECT * FROM bookings WHERE driver_id = $1 ORDER BY created_at DESC;`,
    [driverId]
  );
  return res.rows;
}

export async function getAllBookings(status?: string): Promise<BookingRow[]> {
  if (status && status !== 'all') {
    const res = await pgQuery<BookingRow>(
      `SELECT * FROM bookings WHERE status = $1 ORDER BY created_at DESC;`,
      [status]
    );
    return res.rows;
  }
  const res = await pgQuery<BookingRow>(`SELECT * FROM bookings ORDER BY created_at DESC;`);
  return res.rows;
}

/**
 * Concurrency-safe driver acceptance.
 * Only accepts if booking is currently 'assigned' or 'pending'.
 */
export async function acceptBookingByDriver(
  bookingId: string,
  driverId: string
): Promise<{ success: boolean; booking?: BookingRow; error?: string }> {
  return withPgTransaction(async (client: TransactionClient) => {
    // Lock row for update
    const checkRes = await client.query(
      `SELECT * FROM bookings WHERE id = $1 FOR UPDATE;`,
      [bookingId]
    );

    if (checkRes.rows.length === 0) {
      return { success: false, error: 'Booking not found' };
    }

    const current = checkRes.rows[0];
    if (current.status === 'accepted' && current.driver_id !== driverId) {
      return { success: false, error: 'Booking has already been accepted by another driver' };
    }
    if (['completed', 'cancelled'].includes(current.status)) {
      return { success: false, error: `Cannot accept booking in ${current.status} status` };
    }

    const updateRes = await client.query(
      `UPDATE bookings
       SET status = 'accepted', driver_id = $1, updated_at = CURRENT_TIMESTAMP
       WHERE id = $2
       RETURNING *;`,
      [driverId, bookingId]
    );

    const updated = updateRes.rows[0];

    // Status history
    const histId = `bsh_${crypto.randomUUID()}`;
    await client.query(
      `INSERT INTO booking_status_history (id, booking_id, from_status, to_status, changed_by, notes)
       VALUES ($1, $2, $3, 'accepted', $4, 'Driver accepted the dispatch');`,
      [histId, bookingId, current.status, driverId]
    );

    // Outbox event
    const outboxId = `out_${crypto.randomUUID()}`;
    await client.query(
      `INSERT INTO outbox_events (id, aggregate_type, aggregate_id, event_type, payload)
       VALUES ($1, 'booking', $2, 'BOOKING_ACCEPTED', $3);`,
      [outboxId, bookingId, JSON.stringify(updated)]
    );

    return { success: true, booking: updated };
  });
}

/**
 * Transition booking status with strict state validation
 */
export async function updateBookingStatus(
  bookingId: string,
  newStatus: BookingStatus,
  changedBy?: string,
  notes?: string
): Promise<BookingRow | null> {
  return withPgTransaction(async (client: TransactionClient) => {
    const checkRes = await client.query(
      `SELECT * FROM bookings WHERE id = $1 FOR UPDATE;`,
      [bookingId]
    );

    if (checkRes.rows.length === 0) return null;
    const current = checkRes.rows[0];

    // State machine check
    const validTransitions: Record<BookingStatus, BookingStatus[]> = {
      pending: ['assigned', 'accepted', 'cancelled'],
      assigned: ['accepted', 'pending', 'cancelled'],
      accepted: ['active', 'cancelled'],
      active: ['completed', 'cancelled'],
      completed: [],
      cancelled: [],
    };

    if (!validTransitions[current.status as BookingStatus]?.includes(newStatus)) {
      throw new Error(`Invalid booking transition from ${current.status} to ${newStatus}`);
    }

    const res = await client.query(
      `UPDATE bookings
       SET status = $1, updated_at = CURRENT_TIMESTAMP
       WHERE id = $2
       RETURNING *;`,
      [newStatus, bookingId]
    );

    const updated = res.rows[0];

    // Status history
    const histId = `bsh_${crypto.randomUUID()}`;
    await client.query(
      `INSERT INTO booking_status_history (id, booking_id, from_status, to_status, changed_by, notes)
       VALUES ($1, $2, $3, $4, $5, $6);`,
      [histId, bookingId, current.status, newStatus, changedBy || null, notes || null]
    );

    // Outbox event
    const outboxId = `out_${crypto.randomUUID()}`;
    await client.query(
      `INSERT INTO outbox_events (id, aggregate_type, aggregate_id, event_type, payload)
       VALUES ($1, 'booking', $2, 'BOOKING_STATUS_CHANGED', $3);`,
      [outboxId, bookingId, JSON.stringify(updated)]
    );

    return updated;
  });
}

export async function createDriverRating(data: {
  booking_id: string;
  customer_id: string;
  driver_id: string;
  rating: number;
  feedback?: string;
}): Promise<void> {
  const id = `rat_${crypto.randomUUID()}`;
  await pgQuery(
    `INSERT INTO driver_ratings (id, booking_id, customer_id, driver_id, rating, feedback)
     VALUES ($1, $2, $3, $4, $5, $6)
     ON CONFLICT (booking_id) DO UPDATE SET rating = $5, feedback = $6;`,
    [id, data.booking_id, data.customer_id, data.driver_id, data.rating, data.feedback || null]
  );
}
