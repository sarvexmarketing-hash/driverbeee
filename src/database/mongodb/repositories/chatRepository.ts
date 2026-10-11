import { getMongoDb } from '../connection.ts';
import type { ConversationDoc, MessageDoc, MessageReceiptDoc } from '../models.ts';
import crypto from 'crypto';

export async function getOrCreateConversationForBooking(
  bookingId: string,
  participants: Array<{ user_id: string; role: 'customer' | 'driver' | 'admin'; name: string }>
): Promise<ConversationDoc> {
  const db = await getMongoDb();
  const convColl = db.collection<ConversationDoc>('conversations');

  let conv = await convColl.findOne({ booking_id: bookingId, conversation_type: 'booking' });
  if (conv) return conv;

  const newConv: ConversationDoc = {
    id: `conv_${crypto.randomUUID()}`,
    booking_id: bookingId,
    conversation_type: 'booking',
    participants,
    last_message: null,
    unread_counts: {},
    is_active: true,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };

  participants.forEach((p) => {
    newConv.unread_counts[p.user_id] = 0;
  });

  await convColl.insertOne(newConv as any);
  return newConv;
}

export async function getConversationsForUser(userId: string): Promise<ConversationDoc[]> {
  const db = await getMongoDb();
  const convColl = db.collection<ConversationDoc>('conversations');

  return convColl
    .find({ 'participants.user_id': userId, is_active: true })
    .sort({ updated_at: -1 })
    .toArray();
}

export async function sendMessage(data: {
  conversationId: string;
  bookingId?: string | null;
  senderId: string;
  recipientId?: string | null;
  messageType?: 'text' | 'image' | 'location' | 'system';
  content: string;
  attachments?: Array<{ file_name: string; file_url: string; mime_type: string; size: number }>;
}): Promise<MessageDoc> {
  const db = await getMongoDb();
  const msgColl = db.collection<MessageDoc>('messages');
  const convColl = db.collection<ConversationDoc>('conversations');

  const now = new Date().toISOString();
  const message: MessageDoc = {
    id: `msg_${crypto.randomUUID()}`,
    conversation_id: data.conversationId,
    booking_id: data.bookingId || null,
    sender_id: data.senderId,
    recipient_id: data.recipientId || null,
    message_type: data.messageType || 'text',
    content: data.content,
    attachments: data.attachments || [],
    status: 'sent',
    created_at: now,
  };

  await msgColl.insertOne(message as any);

  // Update conversation last_message and increment unread counts for recipients
  const conv = await convColl.findOne({ id: data.conversationId });
  const incUpdate: Record<string, number> = {};

  if (conv) {
    conv.participants.forEach((p) => {
      if (p.user_id !== data.senderId) {
        incUpdate[`unread_counts.${p.user_id}`] = 1;
      }
    });
  }

  await convColl.updateOne(
    { id: data.conversationId },
    {
      $set: {
        last_message: {
          id: message.id,
          sender_id: data.senderId,
          text: data.content.substring(0, 100),
          created_at: now,
        },
        updated_at: now,
      },
      ...(Object.keys(incUpdate).length > 0 ? { $inc: incUpdate } : {}),
    }
  );

  return message;
}

export async function getMessages(
  conversationId: string,
  options: { limit?: number; beforeCursor?: string } = {}
): Promise<{ messages: MessageDoc[]; nextCursor?: string }> {
  const db = await getMongoDb();
  const msgColl = db.collection<MessageDoc>('messages');
  const limit = options.limit || 50;

  const query: any = { conversation_id: conversationId };
  if (options.beforeCursor) {
    query.created_at = { $lt: options.beforeCursor };
  }

  const messages = await msgColl
    .find(query)
    .sort({ created_at: -1 })
    .limit(limit)
    .toArray();

  const ordered = messages.reverse();
  const nextCursor = messages.length === limit ? messages[0].created_at : undefined;

  return { messages: ordered, nextCursor };
}

export async function markMessagesAsRead(conversationId: string, userId: string): Promise<void> {
  const db = await getMongoDb();
  const msgColl = db.collection<MessageDoc>('messages');
  const convColl = db.collection<ConversationDoc>('conversations');

  // Update messages sent to this user as read
  await msgColl.updateMany(
    { conversation_id: conversationId, sender_id: { $ne: userId }, status: { $ne: 'read' } },
    { $set: { status: 'read' } }
  );

  // Reset unread count for this user
  await convColl.updateOne(
    { id: conversationId },
    { $set: { [`unread_counts.${userId}`]: 0, updated_at: new Date().toISOString() } }
  );
}

export async function setTypingStatus(conversationId: string, userId: string, isTyping: boolean): Promise<void> {
  const db = await getMongoDb();
  const typingColl = db.collection('typing_status');

  await typingColl.updateOne(
    { conversation_id: conversationId, user_id: userId },
    { $set: { is_typing: isTyping, updated_at: new Date().toISOString() } },
    { upsert: true }
  );
}
