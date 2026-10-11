import {
  getAllBookingsFromDb,
  getBookingByIdFromDb,
  getBookingsByCustomerFromDb,
  getBookingsByDriverFromDb,
  createBookingInDb,
  updateBookingInDb,
  deleteBookingInDb,
} from '../src/database/mongodb/repositories/bookingRepository.ts';
import {
  createBooking as createPgBooking,
  getBookingById as getPgBookingById,
  acceptBookingByDriver as acceptPgBookingByDriver,
  updateBookingStatus as updatePgBookingStatus,
} from '../src/database/postgres/repositories/bookingRepository.ts';
import { settleTripFareAndCommission } from '../src/database/postgres/repositories/walletRepository.ts';
import type { BookingDoc } from '../src/database/mongodb/models.ts';
import { processNotifyBooking } from './notify-booking.ts';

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

  const urlObj = new URL(req.url || '/', `http://${req.headers?.host || 'localhost'}`);
  const query = Object.fromEntries(urlObj.searchParams.entries());

  try {
    // ───────────────────────────────────────────────────────────────────────────
    // GET /api/bookings
    // ───────────────────────────────────────────────────────────────────────────
    if (method === 'GET') {
      const { id, userId, driverId, status } = query;

      if (id) {
        const booking = (await getBookingByIdFromDb(id)) || (await getPgBookingById(id));
        if (!booking) return sendJson(404, { success: false, error: 'Booking not found' });
        return sendJson(200, { success: true, booking });
      }

      if (userId) {
        const bookings = await getBookingsByCustomerFromDb(userId);
        return sendJson(200, { success: true, bookings });
      }

      if (driverId) {
        const bookings = await getBookingsByDriverFromDb(driverId);
        return sendJson(200, { success: true, bookings });
      }

      const bookings = await getAllBookingsFromDb(status as any);
      return sendJson(200, { success: true, bookings });
    }

    // ───────────────────────────────────────────────────────────────────────────
    // POST /api/bookings (Create Booking)
    // ───────────────────────────────────────────────────────────────────────────
    if (method === 'POST') {
      const payload = req.body || {};

      if (!payload.customer_name || !payload.estimated_fare) {
        return sendJson(400, {
          success: false,
          error: 'Missing required booking fields (customer_name, estimated_fare)',
        });
      }

      const id = payload.id || `DB-${Math.floor(100000 + Math.random() * 900000)}`;
      const bookingData: BookingDoc = {
        ...payload,
        id,
        status: payload.status || 'pending',
      };

      // 1. Authoritative creation in PostgreSQL
      try {
        await createPgBooking({
          id,
          customer_id: payload.customer_id || payload.userId || 'cust_guest',
          customer_name: payload.customer_name,
          customer_phone: payload.customer_phone,
          customer_email: payload.customer_email,
          trip_type: payload.trip_type || 'city',
          status: payload.status || 'pending',
          pickup_address: payload.pickup_address || 'Warangal',
          drop_address: payload.drop_address,
          pickup_date: payload.scheduled_date || new Date().toISOString().split('T')[0],
          pickup_time: payload.scheduled_time || '09:00 AM',
          estimated_duration_hours: payload.duration || 4.0,
          car_type: payload.car_model || 'Manual / Automatic',
          estimated_fare: Number(payload.estimated_fare),
          payment_method: payload.payment_method || 'cash',
        });
      } catch (pgErr: any) {
        console.warn('[DriverBee Bookings API] PostgreSQL mirror notice:', pgErr.message);
      }

      // 2. Operational document in MongoDB
      const created = await createBookingInDb(bookingData);

      // 3. Async WhatsApp / Email notification dispatch
      processNotifyBooking(created.id, created as any).catch((err) => {
        console.warn('[DriverBee Bookings API] Notification notice:', err);
      });

      return sendJson(201, { success: true, booking: created });
    }

    // ───────────────────────────────────────────────────────────────────────────
    // PATCH /api/bookings (Update Booking)
    // ───────────────────────────────────────────────────────────────────────────
    if (method === 'PATCH' || method === 'PUT') {
      const payload = req.body || {};
      const bookingId = payload.id || query.id;

      if (!bookingId) {
        return sendJson(400, { success: false, error: 'Missing booking ID' });
      }

      const updates: Partial<BookingDoc> = { ...payload };
      delete (updates as any).id;

      if (updates.status === 'completed' && !updates.completed_at) {
        updates.completed_at = new Date().toISOString();
      }

      // Check if driver accepted
      if (updates.status === 'accepted' && (updates.assigned_driver_id || payload.driverId)) {
        const driverId = updates.assigned_driver_id || payload.driverId;
        try {
          await acceptPgBookingByDriver(bookingId, driverId);
        } catch (acceptErr: any) {
          console.warn('[DriverBee Bookings API] PostgreSQL driver acceptance notice:', acceptErr.message);
        }
      } else if (updates.status) {
        try {
          await updatePgBookingStatus(bookingId, updates.status as any, payload.driverId || payload.userId);
        } catch (statusErr: any) {
          console.warn('[DriverBee Bookings API] PostgreSQL status transition notice:', statusErr.message);
        }
      }

      // If completing trip, trigger authoritative 85/15 financial settlement in PostgreSQL
      if (updates.status === 'completed') {
        const currentBooking = (await getBookingByIdFromDb(bookingId)) || (await getPgBookingById(bookingId));
        const driverId = currentBooking?.assigned_driver_id || (currentBooking as any)?.driver_id;
        const totalFare = Number(currentBooking?.estimated_fare || (currentBooking as any)?.actual_fare || 0);

        if (driverId && totalFare > 0) {
          try {
            await settleTripFareAndCommission({
              bookingId,
              driverId,
              totalFare,
            });
            console.log(`[DriverBee Bookings API] Settled 85/15 commission for booking #${bookingId}`);
          } catch (settleErr: any) {
            console.error('[DriverBee Bookings API] Commission settlement error:', settleErr);
          }
        }
      }

      const updated = await updateBookingInDb(bookingId, updates);
      if (!updated) {
        return sendJson(404, { success: false, error: 'Booking not found' });
      }

      return sendJson(200, { success: true, booking: updated });
    }

    // ───────────────────────────────────────────────────────────────────────────
    // DELETE /api/bookings (Soft delete)
    // ───────────────────────────────────────────────────────────────────────────
    if (method === 'DELETE') {
      const bookingId = query.id || req.body?.id;
      if (!bookingId) {
        return sendJson(400, { success: false, error: 'Missing booking ID' });
      }

      const ok = await deleteBookingInDb(bookingId);
      return sendJson(200, { success: ok });
    }

    return sendJson(405, { success: false, error: `Method ${method} not allowed` });
  } catch (err: any) {
    console.error('[DriverBee Bookings API] Error:', err);
    return sendJson(500, {
      success: false,
      error: { code: 'INTERNAL_ERROR', message: err.message || 'Internal server error' },
    });
  }
}
