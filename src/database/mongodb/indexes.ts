import type { Db } from 'mongodb';

export async function ensureMongoIndexes(db: Db): Promise<void> {
  // 1. Users / Profiles
  const usersColl = db.collection('users');
  await usersColl.createIndex({ id: 1 }, { unique: true });
  await usersColl.createIndex({ firebase_uid: 1 }, { unique: true, sparse: true });
  await usersColl.createIndex({ phone: 1 });
  await usersColl.createIndex({ email: 1 }, { sparse: true });
  await usersColl.createIndex({ role: 1 });

  // 2. Drivers
  const driversColl = db.collection('drivers');
  await driversColl.createIndex({ id: 1 }, { unique: true });
  await driversColl.createIndex({ is_on_duty: 1 });
  await driversColl.createIndex({ current_location: '2dsphere' });

  // 3. Bookings
  const bookingsColl = db.collection('bookings');
  await bookingsColl.createIndex({ id: 1 }, { unique: true });
  await bookingsColl.createIndex({ customer_id: 1 });
  await bookingsColl.createIndex({ customer_phone: 1 });
  await bookingsColl.createIndex({ customer_email: 1 });
  await bookingsColl.createIndex({ assigned_driver_id: 1 });
  await bookingsColl.createIndex({ status: 1 });
  await bookingsColl.createIndex({ created_at: -1 });

  // 4. Family Members
  const familyColl = db.collection('family_members');
  await familyColl.createIndex({ id: 1 }, { unique: true });
  await familyColl.createIndex({ user_id: 1 });

  // 5. Wallet Transactions
  const walletColl = db.collection('wallet_transactions');
  await walletColl.createIndex({ id: 1 }, { unique: true });
  await walletColl.createIndex({ user_id: 1 });
  await walletColl.createIndex({ idempotency_key: 1 }, { unique: true, sparse: true });
  await walletColl.createIndex({ created_at: -1 });

  // 6. Driver Applications
  const appsColl = db.collection('driver_applications');
  await appsColl.createIndex({ id: 1 }, { unique: true });
  await appsColl.createIndex({ user_id: 1 });
  await appsColl.createIndex({ status: 1 });
  await appsColl.createIndex({ created_at: -1 });

  // 7. Driver Documents
  const docsColl = db.collection('driver_documents');
  await docsColl.createIndex({ id: 1 }, { unique: true });
  await docsColl.createIndex({ driver_application_id: 1 });
  await docsColl.createIndex({ document_type: 1 });

  // 8. Document Access Logs
  const logsColl = db.collection('document_access_logs');
  await logsColl.createIndex({ id: 1 }, { unique: true });
  await logsColl.createIndex({ document_id: 1 });
  await logsColl.createIndex({ accessed_at: -1 });

  // 9. WhatsApp Notifications
  const waColl = db.collection('whatsapp_notifications');
  await waColl.createIndex({ id: 1 }, { unique: true });
  await waColl.createIndex({ booking_id: 1 });
  await waColl.createIndex({ provider_message_id: 1 }, { sparse: true });
  await waColl.createIndex({ created_at: -1 });

  // 10. Chat Conversations & Messages
  const convColl = db.collection('conversations');
  await convColl.createIndex({ id: 1 }, { unique: true });
  await convColl.createIndex({ booking_id: 1 });
  await convColl.createIndex({ 'participants.user_id': 1 });
  await convColl.createIndex({ updated_at: -1 });

  const msgColl = db.collection('messages');
  await msgColl.createIndex({ id: 1 }, { unique: true });
  await msgColl.createIndex({ conversation_id: 1, created_at: -1 });
  await msgColl.createIndex({ booking_id: 1 });
  await msgColl.createIndex({ sender_id: 1 });

  const receiptsColl = db.collection('message_receipts');
  await receiptsColl.createIndex({ message_id: 1, user_id: 1 });
  await receiptsColl.createIndex({ conversation_id: 1 });

  const typingColl = db.collection('typing_status');
  await typingColl.createIndex({ conversation_id: 1, user_id: 1 });

  // 11. Calls System
  const callsColl = db.collection('call_sessions');
  await callsColl.createIndex({ id: 1 }, { unique: true });
  await callsColl.createIndex({ booking_id: 1 });
  await callsColl.createIndex({ caller_id: 1 });
  await callsColl.createIndex({ receiver_id: 1 });
  await callsColl.createIndex({ status: 1 });
  await callsColl.createIndex({ created_at: -1 });

  const callEventsColl = db.collection('call_events');
  await callEventsColl.createIndex({ call_session_id: 1, timestamp: 1 });

  // 12. Operational Collections
  const userActColl = db.collection('user_activity_events');
  await userActColl.createIndex({ user_id: 1, timestamp: -1 });

  const devTokensColl = db.collection('device_tokens');
  await devTokensColl.createIndex({ user_id: 1, push_token: 1 });

  const presenceColl = db.collection('realtime_presence');
  await presenceColl.createIndex({ user_id: 1 }, { unique: true });

  console.log('[DriverBee MongoDB] All collection indexes verified successfully.');
}
