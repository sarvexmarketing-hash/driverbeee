import crypto from 'crypto';
import { pgQuery, withPgTransaction, type TransactionClient } from '../connection.ts';

export interface ConversationRow {
  id: string;
  booking_id: string | null;
  created_by: string;
  title: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  participants?: string[];
  last_message?: any;
}

export interface ChatMessageRow {
  id: string;
  conversation_id: string;
  sender_id: string;
  recipient_id: string | null;
  content: string;
  message_type: 'text' | 'image' | 'system';
  attachment_id: string | null;
  is_delivered: boolean;
  is_read: boolean;
  read_at: string | null;
  created_at: string;
}

/**
 * Create or retrieve an existing conversation for a booking or pair of participants
 */
export async function getOrCreateConversation(params: {
  bookingId?: string | null;
  creatorId: string;
  participantIds: string[];
  title?: string;
}): Promise<ConversationRow> {
  // If tied to booking, check if one already exists
  if (params.bookingId) {
    const existing = await pgQuery<ConversationRow>(
      `SELECT * FROM conversations WHERE booking_id = $1 LIMIT 1;`,
      [params.bookingId]
    );
    if (existing.rows[0]) {
      return existing.rows[0];
    }
  }

  const convId = `conv_${crypto.randomUUID()}`;

  return withPgTransaction(async (client: TransactionClient) => {
    const convRes = await client.query(
      `INSERT INTO conversations (id, booking_id, created_by, title)
       VALUES ($1, $2, $3, $4)
       RETURNING *;`,
      [convId, params.bookingId || null, params.creatorId, params.title || null]
    );

    const conv = convRes.rows[0];
    const uniqueParticipants = Array.from(new Set([params.creatorId, ...params.participantIds]));

    for (const pId of uniqueParticipants) {
      await client.query(
        `INSERT INTO conversation_participants (conversation_id, user_id, role)
         VALUES ($1, $2, 'participant')
         ON CONFLICT (conversation_id, user_id) DO NOTHING;`,
        [convId, pId]
      );
    }

    return { ...conv, participants: uniqueParticipants };
  });
}

/**
 * Get all conversations for a given user
 */
export async function getConversationsForUser(userId: string): Promise<ConversationRow[]> {
  const res = await pgQuery<ConversationRow>(
    `SELECT c.*,
            (SELECT json_agg(cp.user_id) FROM conversation_participants cp WHERE cp.conversation_id = c.id) as participants,
            (SELECT row_to_json(m) FROM (
               SELECT * FROM chat_messages WHERE conversation_id = c.id ORDER BY created_at DESC LIMIT 1
             ) m) as last_message
     FROM conversations c
     JOIN conversation_participants p ON p.conversation_id = c.id
     WHERE p.user_id = $1 AND c.is_active = TRUE
     ORDER BY c.updated_at DESC;`,
    [userId]
  );
  return res.rows;
}

/**
 * Save chat message into PostgreSQL
 */
export async function saveChatMessage(params: {
  conversationId: string;
  senderId: string;
  content: string;
  recipientId?: string | null;
  messageType?: 'text' | 'image' | 'system';
  attachmentId?: string | null;
}): Promise<ChatMessageRow> {
  const msgId = `msg_${crypto.randomUUID()}`;

  return withPgTransaction(async (client: TransactionClient) => {
    const res = await client.query(
      `INSERT INTO chat_messages (
        id, conversation_id, sender_id, recipient_id, content,
        message_type, attachment_id, is_delivered, is_read
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, FALSE, FALSE)
      RETURNING *;`,
      [
        msgId,
        params.conversationId,
        params.senderId,
        params.recipientId || null,
        params.content,
        params.messageType || 'text',
        params.attachmentId || null,
      ]
    );

    // Update conversation updated_at
    await client.query(
      `UPDATE conversations SET updated_at = CURRENT_TIMESTAMP WHERE id = $1;`,
      [params.conversationId]
    );

    return res.rows[0];
  });
}

/**
 * Get message history for conversation with cursor pagination
 */
export async function getChatMessages(params: {
  conversationId: string;
  limit?: number;
  beforeCreatedAt?: string;
}): Promise<ChatMessageRow[]> {
  const limit = Math.min(params.limit || 50, 100);
  let query = `SELECT * FROM chat_messages WHERE conversation_id = $1`;
  const values: any[] = [params.conversationId];

  if (params.beforeCreatedAt) {
    query += ` AND created_at < $2`;
    values.push(params.beforeCreatedAt);
  }

  query += ` ORDER BY created_at DESC LIMIT $${values.length + 1};`;
  values.push(limit);

  const res = await pgQuery<ChatMessageRow>(query, values);
  return res.rows.reverse(); // Return in chronological order
}

/**
 * Mark messages as read by recipient
 */
export async function markChatMessagesAsRead(conversationId: string, userId: string): Promise<number> {
  const res = await pgQuery(
    `UPDATE chat_messages
     SET is_read = TRUE, read_at = CURRENT_TIMESTAMP
     WHERE conversation_id = $1 AND sender_id != $2 AND is_read = FALSE;`,
    [conversationId, userId]
  );
  return res.rowCount ?? 0;
}
