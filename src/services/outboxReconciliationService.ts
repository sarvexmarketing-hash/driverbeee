import {
  getPendingOutboxEvents,
  markOutboxEventPublished,
  markOutboxEventFailed,
} from '../database/postgres/repositories/outboxRepository.ts';
import { getMongoDb } from '../database/mongodb/connection.ts';
import { emitRealtimeEvent } from '../database/mongodb/pubsub.ts';

export async function processOutboxBatch(): Promise<{ processedCount: number; errorsCount: number }> {
  const pendingEvents = await getPendingOutboxEvents(25);
  let processedCount = 0;
  let errorsCount = 0;

  if (pendingEvents.length === 0) {
    return { processedCount: 0, errorsCount: 0 };
  }

  const mongoDb = await getMongoDb();

  for (const event of pendingEvents) {
    try {
      const payload = typeof event.payload === 'string' ? JSON.parse(event.payload) : event.payload;

      // 1. Mirror authoritative PostgreSQL changes into MongoDB operational cache/collections
      if (event.aggregate_type === 'booking') {
        const bookingsColl = mongoDb.collection('bookings');
        await bookingsColl.updateOne(
          { id: event.aggregate_id },
          { $set: { ...payload, updated_at: new Date().toISOString() } },
          { upsert: true }
        );

        // Emit real-time notification to active WebSockets & SSE subscribers
        emitRealtimeEvent('bookings', {
          eventType: 'UPDATE',
          new: payload,
        });
      } else if (event.aggregate_type === 'wallet') {
        const txColl = mongoDb.collection('wallet_transactions');
        await txColl.updateOne(
          { id: event.aggregate_id },
          { $set: { ...payload, synced_at: new Date().toISOString() } },
          { upsert: true }
        );
      } else if (event.aggregate_type === 'driver_application') {
        const appsColl = mongoDb.collection('driver_applications');
        await appsColl.updateOne(
          { user_id: payload.driverId || event.aggregate_id },
          { $set: { status: 'APPROVED', updated_at: new Date().toISOString() } }
        );
      }

      // 2. Mark event published in PostgreSQL
      await markOutboxEventPublished(event.id);
      processedCount++;
    } catch (err: any) {
      console.error(`[Outbox Worker] Failed processing event #${event.id}:`, err);
      await markOutboxEventFailed(event.id, err.message || 'Unknown processing error');
      errorsCount++;
    }
  }

  return { processedCount, errorsCount };
}
