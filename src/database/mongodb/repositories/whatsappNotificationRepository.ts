import { getMongoDb } from '../connection.ts';
import type { WhatsAppNotificationDoc } from '../models.ts';

export async function logWhatsAppNotificationInDb(
  notif: Omit<WhatsAppNotificationDoc, 'id' | 'created_at' | 'updated_at'>
): Promise<WhatsAppNotificationDoc> {
  const db = await getMongoDb();
  const coll = db.collection<WhatsAppNotificationDoc>('whatsapp_notifications');

  const now = new Date().toISOString();
  const id = typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : 'wa-' + Date.now();
  const record: WhatsAppNotificationDoc = {
    ...notif,
    id,
    created_at: now,
    updated_at: now,
  };

  await coll.insertOne(record as any);
  return record;
}

export async function getWhatsAppNotificationByProviderId(
  providerMessageId: string
): Promise<WhatsAppNotificationDoc | null> {
  const db = await getMongoDb();
  return db.collection<WhatsAppNotificationDoc>('whatsapp_notifications').findOne({
    provider_message_id: providerMessageId,
  });
}
