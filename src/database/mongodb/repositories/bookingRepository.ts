import { getMongoDb } from '../connection.ts';
import type { BookingDoc, BookingStatus } from '../models.ts';
import { emitRealtimeEvent } from '../pubsub.ts';

export async function createBookingInDb(booking: BookingDoc): Promise<BookingDoc> {
  const db = await getMongoDb();
  const coll = db.collection<BookingDoc>('bookings');

  const now = new Date().toISOString();
  const record: BookingDoc = {
    ...booking,
    created_at: booking.created_at || now,
    updated_at: now,
  };

  await coll.updateOne(
    { id: record.id },
    { $set: record },
    { upsert: true }
  );

  emitRealtimeEvent('bookings', { eventType: 'INSERT', new: record });
  return record;
}

export async function getBookingByIdFromDb(id: string): Promise<BookingDoc | null> {
  const db = await getMongoDb();
  return db.collection<BookingDoc>('bookings').findOne({ id });
}

export async function getAllBookingsFromDb(filter: {
  customerId?: string;
  driverId?: string;
  status?: string;
} = {}): Promise<BookingDoc[]> {
  const db = await getMongoDb();
  const query: any = {};

  if (filter.customerId) query.customer_id = filter.customerId;
  if (filter.driverId) query.assigned_driver_id = filter.driverId;
  if (filter.status && filter.status !== 'ALL') query.status = filter.status;

  // Filter out removed test records
  query.$and = [
    { notes: { $not: { $regex: '\\[(REMOVED_TEST_DATA|TEST_DATA_REMOVED|DELETED)\\]' } } },
    { customer_phone: { $not: { $regex: '9845012345' } } },
  ];

  return db
    .collection<BookingDoc>('bookings')
    .find(query)
    .sort({ created_at: -1 })
    .toArray();
}

export async function updateBookingStatusInDb(
  bookingId: string,
  status: BookingStatus,
  extra?: {
    assigned_driver_id?: string | null;
    assigned_driver_name?: string | null;
    assigned_driver_phone?: string | null;
    completed_at?: string;
    accepted_at?: string;
    accepted_by?: string;
    rejected_at?: string;
    rejected_by?: string;
    rejection_reason?: string;
  }
): Promise<BookingDoc | null> {
  const db = await getMongoDb();
  const coll = db.collection<BookingDoc>('bookings');

  const now = new Date().toISOString();
  const updateFields: any = {
    status,
    updated_at: now,
  };

  if (status === 'completed') {
    updateFields.completed_at = extra?.completed_at || now;
  }
  if (extra) {
    if (extra.assigned_driver_id !== undefined) updateFields.assigned_driver_id = extra.assigned_driver_id;
    if (extra.assigned_driver_name !== undefined) updateFields.assigned_driver_name = extra.assigned_driver_name;
    if (extra.assigned_driver_phone !== undefined) updateFields.assigned_driver_phone = extra.assigned_driver_phone;
    if (extra.accepted_at !== undefined) updateFields.accepted_at = extra.accepted_at;
    if (extra.accepted_by !== undefined) updateFields.accepted_by = extra.accepted_by;
    if (extra.rejected_at !== undefined) updateFields.rejected_at = extra.rejected_at;
    if (extra.rejected_by !== undefined) updateFields.rejected_by = extra.rejected_by;
    if (extra.rejection_reason !== undefined) updateFields.rejection_reason = extra.rejection_reason;
  }

  const result = await coll.findOneAndUpdate(
    { id: bookingId },
    { $set: updateFields },
    { returnDocument: 'after' }
  );

  if (result) {
    emitRealtimeEvent('bookings', { eventType: 'UPDATE', new: result });
  }

  return result;
}

export async function updateBookingInDb(
  bookingId: string,
  updates: Partial<BookingDoc>
): Promise<BookingDoc | null> {
  const db = await getMongoDb();
  const coll = db.collection<BookingDoc>('bookings');

  const now = new Date().toISOString();
  const payload = {
    ...updates,
    updated_at: now,
  };

  const result = await coll.findOneAndUpdate(
    { id: bookingId },
    { $set: payload },
    { returnDocument: 'after' }
  );

  if (result) {
    emitRealtimeEvent('bookings', { eventType: 'UPDATE', new: result });
  }

  return result;
}

export async function deleteBookingInDb(bookingId: string): Promise<boolean> {
  const db = await getMongoDb();
  const coll = db.collection<BookingDoc>('bookings');

  // Soft-delete matching existing tombstone strategy
  const now = new Date().toISOString();
  const result = await coll.findOneAndUpdate(
    { id: bookingId },
    { $set: { status: 'cancelled', notes: '[DELETED]', updated_at: now } },
    { returnDocument: 'after' }
  );

  if (result) {
    emitRealtimeEvent('bookings', { eventType: 'UPDATE', new: result });
    return true;
  }
  return false;
}
