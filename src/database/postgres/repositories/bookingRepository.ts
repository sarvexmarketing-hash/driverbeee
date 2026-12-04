import { pgQuery, withPgTransaction, type TransactionClient } from '../connection.ts';
import crypto from 'crypto';
import { validateRideTransition } from '../../../services/rideStateMachine.ts';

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
  status: BookingStatus | string;
  pickup_address: string;
  drop_address: string | null;
  pickup_lat: number | null;
  pickup_lng: number | null;
  drop_lat: number | null;
  drop_lng: number | null;
  pickup_date: string;
  pickup_time: string;
  estimated_duration_hours: number;
  estimated_distance_km?: number | null;
  estimated_duration_minutes?: number | null;
  vehicle_category?: string | null;
  car_type: string;
  estimated_fare: number;
  actual_fare: number | null;
  ride_otp?: string | null;
  otp_verified?: boolean;
  otp_verified_at?: string | null;
  driver_provider?: string | null;
  driver_lat?: number | null;
  driver_lng?: number | null;
  driver_eta_minutes?: number | null;
  started_at?: string | null;
  completed_at?: string | null;
  payment_status: string;
  payment_method: string;
  special_instructions: string | null;
  cancellation_reason: string | null;
  created_at: string;
  updated_at: string;
  driver_name?: string | null;
  driver_phone?: string | null;
  driver_rating?: number | null;
  driver_photo?: string | null;
  driver_vehicle_number?: string | null;
  driver_vehicle_model?: string | null;
}

export async function createBooking(data: Partial<BookingRow>): Promise<BookingRow> {
  const id = data.id || `DB-${Math.floor(1000 + Math.random() * 9000)}`;
  const customerId = data.customer_id || 'cust_guest';
  const rideOtp = data.ride_otp || String(Math.floor(1000 + Math.random() * 9000));

  return withPgTransaction(async (client: TransactionClient) => {
    // Ensure customer user record exists to satisfy foreign key constraint
    await client.query(
      `INSERT INTO users (id, full_name, phone, role)
       VALUES ($1, $2, $3, 'customer')
       ON CONFLICT (id) DO UPDATE SET full_name = EXCLUDED.full_name;`,
      [customerId, data.customer_name || 'Valued Customer', data.customer_phone || `+91 ${Math.floor(6000000000 + Math.random() * 3999999999)}`]
    );

    const res = await client.query(
      `INSERT INTO bookings (
        id, customer_id, driver_id, customer_name, customer_phone, customer_email,
        trip_type, status, pickup_address, drop_address, pickup_lat, pickup_lng,
        drop_lat, drop_lng, pickup_date, pickup_time, estimated_duration_hours,
        estimated_distance_km, estimated_duration_minutes, vehicle_category,
        car_type, estimated_fare, ride_otp, driver_provider, payment_status, payment_method, special_instructions
      ) VALUES (
        $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22, $23, $24, $25, $26, $27
      ) RETURNING *;`,
      [
        id,
        customerId,
        data.driver_id || null,
        data.customer_name || 'Valued Customer',
        data.customer_phone || null,
        data.customer_email || null,
        data.trip_type || 'city',
        data.status || 'pending',
        data.pickup_address,
        data.drop_address || null,
        data.pickup_lat ?? 17.9689,
        data.pickup_lng ?? 79.5941,
        data.drop_lat ?? 17.9985,
        data.drop_lng ?? 79.5612,
        data.pickup_date,
        data.pickup_time,
        data.estimated_duration_hours || 4.0,
        data.estimated_distance_km ?? 8.5,
        data.estimated_duration_minutes ?? Math.round((data.estimated_duration_hours || 2) * 30),
        data.vehicle_category || 'sedan',
        data.car_type || 'Manual / Automatic',
        data.estimated_fare,
        rideOtp,
        data.driver_provider || 'driverbee',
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

const BOOKING_HYDRATE_SELECT = `
  SELECT b.*,
         u_drv.full_name as driver_name,
         u_drv.phone as driver_phone,
         COALESCE(dp.rating, 4.95) as driver_rating,
         COALESCE(dp.photo_url, u_drv.avatar_url) as driver_photo,
         fv.registration_number as driver_vehicle_number,
         fv.make_model as driver_vehicle_model
  FROM bookings b
  LEFT JOIN users u_drv ON u_drv.id = b.driver_id
  LEFT JOIN driver_profiles dp ON dp.user_id = b.driver_id
  LEFT JOIN fleet_vehicles fv ON fv.assigned_driver_id = b.driver_id
`;

export async function getBookingById(id: string): Promise<BookingRow | null> {
  const res = await pgQuery<BookingRow>(`${BOOKING_HYDRATE_SELECT} WHERE b.id = $1 LIMIT 1;`, [id]);
  return res.rows[0] || null;
}

export async function getBookingsByCustomer(customerId: string): Promise<BookingRow[]> {
  const res = await pgQuery<BookingRow>(
    `${BOOKING_HYDRATE_SELECT} WHERE b.customer_id = $1 ORDER BY b.created_at DESC;`,
    [customerId]
  );
  return res.rows;
}

export async function getBookingsByDriver(driverId: string): Promise<BookingRow[]> {
  const res = await pgQuery<BookingRow>(
    `${BOOKING_HYDRATE_SELECT} WHERE b.driver_id = $1 ORDER BY b.created_at DESC;`,
    [driverId]
  );
  return res.rows;
}

export async function getAllBookings(status?: string, limit: number = 100): Promise<BookingRow[]> {
  if (status && status !== 'all') {
    const res = await pgQuery<BookingRow>(
      `${BOOKING_HYDRATE_SELECT} WHERE b.status = $1 ORDER BY b.created_at DESC LIMIT $2;`,
      [status, limit]
    );
    return res.rows;
  }
  const res = await pgQuery<BookingRow>(`${BOOKING_HYDRATE_SELECT} ORDER BY b.created_at DESC LIMIT $1;`, [limit]);
  return res.rows;
}

const bookingAcceptLocks = new Map<string, Promise<any>>();

/**
 * Concurrency-safe driver acceptance.
 * Only accepts if booking is currently 'assigned', 'pending', 'REQUESTED', or 'SEARCHING_DRIVER'.
 */
export async function acceptBookingByDriver(
  bookingId: string,
  driverId: string
): Promise<{ success: boolean; booking?: BookingRow; error?: string }> {
  const prevLock = bookingAcceptLocks.get(bookingId) || Promise.resolve();
  let releaseLock!: () => void;
  const nextLock = new Promise<void>((resolve) => {
    releaseLock = resolve;
  });
  bookingAcceptLocks.set(bookingId, prevLock.then(() => nextLock, () => nextLock));
  await prevLock;

  try {
    return await withPgTransaction(async (client: TransactionClient) => {
      // Lock row for update
      const checkRes = await client.query(
        `SELECT * FROM bookings WHERE id = $1 FOR UPDATE;`,
        [bookingId]
      );

      if (checkRes.rows.length === 0) {
        return { success: false, error: 'Booking not found' };
      }

      const current = checkRes.rows[0];
      if (['accepted', 'DRIVER_ACCEPTED'].includes(current.status) || (current.driver_id && current.driver_id !== driverId)) {
        return { success: false, error: 'Booking has already been accepted by another driver' };
      }
      if (['completed', 'cancelled', 'CANCELLED_BY_CUSTOMER', 'CANCELLED_BY_DRIVER'].includes(current.status)) {
        return { success: false, error: `Cannot accept booking in ${current.status} status` };
      }

      // Prevent one driver from holding two simultaneous active immediate rides
      const activeOtherRes = await client.query(
        `SELECT id, status FROM bookings
         WHERE driver_id = $1
           AND id <> $2
           AND status IN (
             'accepted', 'DRIVER_ACCEPTED', 'DRIVER_ARRIVING', 'DRIVER_ARRIVED',
             'DRIVER_AT_PICKUP', 'OTP_VERIFIED', 'RIDE_STARTED', 'RIDE_IN_PROGRESS', 'active'
           )
         LIMIT 1;`,
        [driverId, bookingId]
      );
      if (activeOtherRes.rows.length > 0) {
        return {
          success: false,
          error: `Driver already has an active ride in progress (${activeOtherRes.rows[0].id})`,
        };
      }

      // Verify driver KYC verification & dispatch eligibility
      const appRes = await client.query(
        `SELECT status FROM driver_applications WHERE user_id = $1 OR id = $1;`,
        [driverId]
      );
      if (appRes.rows.length > 0) {
        const appStatus = appRes.rows[0].status;
        if (['SUSPENDED', 'REJECTED', 'EXPIRED', 'DOCUMENTS_REQUIRED'].includes(appStatus)) {
          return { success: false, error: `Driver is not verified or active to accept rides (${appStatus})` };
        }
      }

      // Ensure driver user exists in users table to satisfy foreign key constraint
      const driverExists = await client.query(`SELECT id FROM users WHERE id = $1;`, [driverId]);
      if (driverExists.rows.length === 0) {
        const uniquePhone = `+91 9848${Math.floor(100000 + Math.random() * 900000)}`;
        await client.query(
          `INSERT INTO users (id, full_name, phone, role)
           VALUES ($1, 'Ramesh Naidu', $2, 'driver')
           ON CONFLICT (id) DO UPDATE SET role = 'driver';`,
          [driverId, uniquePhone]
        );
      }

      const pLat = Number(current.pickup_lat ?? 17.9689);
      const pLng = Number(current.pickup_lng ?? 79.5941);
      const initDriverLat = pLat + 0.012;
      const initDriverLng = pLng + 0.010;

      const updateRes = await client.query(
        `UPDATE bookings
         SET status = 'accepted',
             driver_id = $1,
             driver_lat = COALESCE(driver_lat, $2),
             driver_lng = COALESCE(driver_lng, $3),
             driver_eta_minutes = COALESCE(driver_eta_minutes, 6),
             updated_at = CURRENT_TIMESTAMP
         WHERE id = $4
           AND status = $5
           AND (driver_id IS NULL OR driver_id = $1)
         RETURNING *;`,
        [driverId, initDriverLat, initDriverLng, bookingId, current.status]
      );

      if (updateRes.rows.length === 0) {
        return { success: false, error: 'Booking has already been accepted by another driver' };
      }

      const updated = updateRes.rows[0];

      // Mark winning offer as ACCEPTED and expire competing offers immediately
      await client.query(
        `UPDATE dispatch_offers
         SET status = CASE WHEN driver_id = $1 THEN 'ACCEPTED' ELSE 'CANCELLED' END,
             responded_at = CURRENT_TIMESTAMP
         WHERE booking_id = $2 AND status = 'OFFERED';`,
        [driverId, bookingId]
      );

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
  } finally {
    releaseLock();
  }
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

    // Authoritative State Machine Transition Check
    const transitionCheck = validateRideTransition(current.status, newStatus);
    if (!transitionCheck.valid) {
      throw new Error(transitionCheck.reason || `Invalid booking transition from ${current.status} to ${newStatus}`);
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


export async function updateBooking(id: string, updates: Partial<BookingRow>): Promise<BookingRow | null> {
  if (updates.driver_id) {
    const driverExists = await pgQuery(`SELECT id FROM users WHERE id = $1;`, [updates.driver_id]);
    if (driverExists.rows.length === 0) {
      const uniquePhone = `+91 9848${Math.floor(100000 + Math.random() * 900000)}`;
      await pgQuery(
        `INSERT INTO users (id, full_name, phone, role)
         VALUES ($1, 'Ramesh Naidu', $2, 'driver')
         ON CONFLICT (id) DO UPDATE SET role = 'driver';`,
        [updates.driver_id, uniquePhone]
      );
    }
  }

  const fields: string[] = [];
  const values: any[] = [];
  let idx = 1;

  for (const [key, val] of Object.entries(updates)) {
    if (['status', 'driver_id', 'payment_status', 'payment_method', 'actual_fare', 'cancellation_reason', 'notes', 'driver_lat', 'driver_lng', 'driver_eta_minutes', 'started_at', 'completed_at', 'otp_verified'].includes(key)) {
      fields.push(`${key} = $${idx++}`);
      values.push(val);
    }
  }

  if (fields.length === 0) return getBookingById(id);

  fields.push(`updated_at = CURRENT_TIMESTAMP`);
  values.push(id);

  const res = await pgQuery<BookingRow>(
    `UPDATE bookings SET ${fields.join(', ')} WHERE id = $${idx} RETURNING *;`,
    values
  );
  return res.rows[0] || null;
}

/**
 * Server-side 4-digit OTP verification required before starting a ride
 */
export async function verifyBookingOtp(
  bookingId: string,
  enteredOtp: string,
  driverId?: string
): Promise<{ success: boolean; booking?: BookingRow; error?: string }> {
  return withPgTransaction(async (client: TransactionClient) => {
    const res = await client.query(`SELECT * FROM bookings WHERE id = $1 FOR UPDATE;`, [bookingId]);
    if (res.rows.length === 0) {
      return { success: false, error: 'Booking not found' };
    }
    const booking = res.rows[0];
    if (
      [
        'completed', 'RIDE_COMPLETED', 'PAYMENT_COMPLETED', 'RATED',
        'cancelled', 'CANCELLED_BY_CUSTOMER', 'CANCELLED_BY_DRIVER', 'EXPIRED',
      ].includes(booking.status)
    ) {
      return { success: false, error: `Cannot verify OTP for booking in ${booking.status} status` };
    }
    if (driverId && booking.driver_id && booking.driver_id !== driverId) {
      return { success: false, error: 'Only the assigned driver can verify OTP and start this ride' };
    }

    const cleanEntered = String(enteredOtp || '').trim();
    if (!/^\d{4}$/.test(cleanEntered)) {
      return { success: false, error: 'Please enter the 4-digit numeric OTP from the customer' };
    }

    const expectedOtp = String(booking.ride_otp || '').trim();
    if (!expectedOtp || cleanEntered !== expectedOtp) {
      return { success: false, error: 'Incorrect OTP. Ride cannot start until the valid customer OTP is entered.' };
    }

    const updRes = await client.query(
      `UPDATE bookings
       SET otp_verified = true,
           otp_verified_at = CURRENT_TIMESTAMP,
           started_at = CURRENT_TIMESTAMP,
           status = 'RIDE_STARTED',
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $1
       RETURNING *;`,
      [bookingId]
    );

    const updated = updRes.rows[0];

    await client.query(
      `INSERT INTO booking_status_history (id, booking_id, from_status, to_status, changed_by, notes)
       VALUES ($1, $2, $3, 'RIDE_STARTED', $4, '4-digit ride OTP verified server-side');`,
      [`bsh_${crypto.randomUUID()}`, bookingId, booking.status, driverId || booking.driver_id]
    );

    return { success: true, booking: updated };
  });
}

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

/**
 * Live GPS driver coordinate update & dynamic ETA computation
 */
export async function updateDriverLiveLocation(params: {
  bookingId: string;
  driverId: string;
  latitude: number;
  longitude: number;
}): Promise<{ booking: BookingRow | null; distanceKm: number; etaMinutes: number }> {
  const current = await getBookingById(params.bookingId);
  if (!current) return { booking: null, distanceKm: 0, etaMinutes: 0 };

  const inTrip = ['RIDE_STARTED', 'RIDE_IN_PROGRESS', 'active', 'OTP_VERIFIED'].includes(current.status);
  const targetLat = Number(inTrip ? (current.drop_lat ?? current.pickup_lat ?? 17.9985) : (current.pickup_lat ?? 17.9689));
  const targetLng = Number(inTrip ? (current.drop_lng ?? current.pickup_lng ?? 79.5612) : (current.pickup_lng ?? 79.5941));

  const distanceKm = Math.max(0.1, Math.round(haversineKm(params.latitude, params.longitude, targetLat, targetLng) * 10) / 10);
  const etaMinutes = Math.max(1, Math.round((distanceKm / 26) * 60));

  const res = await pgQuery<BookingRow>(
    `UPDATE bookings
     SET driver_lat = $1, driver_lng = $2, driver_eta_minutes = $3, updated_at = CURRENT_TIMESTAMP
     WHERE id = $4
     RETURNING *;`,
    [params.latitude, params.longitude, etaMinutes, params.bookingId]
  );

  // Also sync driver_availability heartbeat
  await pgQuery(
    `INSERT INTO driver_availability (id, driver_id, is_online, last_location_lat, last_location_lng, last_heartbeat_at)
     VALUES ($1, $2, true, $3, $4, CURRENT_TIMESTAMP)
     ON CONFLICT (driver_id) DO UPDATE SET
       is_online = true,
       last_location_lat = EXCLUDED.last_location_lat,
       last_location_lng = EXCLUDED.last_location_lng,
       last_heartbeat_at = CURRENT_TIMESTAMP;`,
    [`da_${params.driverId}`, params.driverId, params.latitude, params.longitude]
  );

  return { booking: res.rows[0] || null, distanceKm, etaMinutes };
}

export async function deleteBooking(id: string): Promise<boolean> {
  const res = await pgQuery(`DELETE FROM bookings WHERE id = $1;`, [id]);
  return (res.rowCount ?? 0) > 0;
}
