import {
  getOrCreateConversationForBooking,
  getConversationsForUser,
  sendMessage,
  getMessages,
  markMessagesAsRead,
  setTypingStatus,
} from '../src/database/mongodb/repositories/chatRepository.ts';
import { emitRealtimeEvent } from '../src/database/mongodb/pubsub.ts';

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
  const body = req.body || {};

  try {
    // 1. GET /api/chat
    if (method === 'GET') {
      const { conversationId, userId, bookingId, beforeCursor, limit } = query;

      if (conversationId) {
        const result = await getMessages(conversationId, {
          beforeCursor,
          limit: limit ? parseInt(limit, 10) : 50,
        });
        return sendJson(200, { success: true, ...result });
      }

      if (userId) {
        const conversations = await getConversationsForUser(userId);
        return sendJson(200, { success: true, conversations });
      }

      if (bookingId) {
        const conv = await getOrCreateConversationForBooking(bookingId, [
          { user_id: query.customerId || 'customer', role: 'customer', name: query.customerName || 'Customer' },
          { user_id: query.driverId || 'driver', role: 'driver', name: query.driverName || 'Driver' },
        ]);
        const result = await getMessages(conv.id);
        return sendJson(200, { success: true, conversation: conv, ...result });
      }

      return sendJson(400, { success: false, error: 'Missing required query params (conversationId, userId, or bookingId)' });
    }

    // 2. POST /api/chat (Send Message or Start Conversation)
    if (method === 'POST') {
      const { conversationId, bookingId, senderId, recipientId, content, participants, messageType, attachments } = body;

      if (!content || !senderId) {
        return sendJson(400, { success: false, error: 'Missing required fields (senderId, content)' });
      }

      let targetConvId = conversationId;
      if (!targetConvId && bookingId) {
        const conv = await getOrCreateConversationForBooking(
          bookingId,
          participants || [
            { user_id: senderId, role: 'customer', name: 'Sender' },
            { user_id: recipientId || 'receiver', role: 'driver', name: 'Receiver' },
          ]
        );
        targetConvId = conv.id;
      }

      if (!targetConvId) {
        return sendJson(400, { success: false, error: 'Could not determine conversationId' });
      }

      const message = await sendMessage({
        conversationId: targetConvId,
        bookingId,
        senderId,
        recipientId,
        content,
        messageType,
        attachments,
      });

      // Emit real-time message event
      emitRealtimeEvent('chat', {
        eventType: 'NEW_MESSAGE',
        conversationId: targetConvId,
        message,
      });

      return sendJson(201, { success: true, message, conversationId: targetConvId });
    }

    // 3. PATCH /api/chat (Mark Read or Typing Status)
    if (method === 'PATCH') {
      const { conversationId, userId, action, isTyping } = body;

      if (!conversationId || !userId) {
        return sendJson(400, { success: false, error: 'Missing required fields (conversationId, userId)' });
      }

      if (action === 'typing') {
        await setTypingStatus(conversationId, userId, Boolean(isTyping));
        return sendJson(200, { success: true });
      }

      // Default: mark as read
      await markMessagesAsRead(conversationId, userId);
      return sendJson(200, { success: true, message: 'Messages marked as read' });
    }

    return sendJson(405, { error: 'Method not allowed' });
  } catch (err: any) {
    console.error('[API Chat Error]:', err);
    return sendJson(500, { success: false, error: err.message });
  }
}
