import {
  getOrCreateConversation,
  getConversationsForUser,
  saveChatMessage,
  getChatMessages,
  markChatMessagesAsRead,
} from '../src/database/postgres/repositories/chatRepository.ts';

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
        const messages = await getChatMessages({
          conversationId,
          beforeCreatedAt: beforeCursor,
          limit: limit ? parseInt(limit, 10) : 50,
        });
        return sendJson(200, { success: true, messages });
      }

      if (userId) {
        const conversations = await getConversationsForUser(userId);
        return sendJson(200, { success: true, conversations });
      }

      if (bookingId) {
        const conv = await getOrCreateConversation({
          bookingId,
          creatorId: query.customerId || 'cust_guest',
          participantIds: [query.driverId || 'driver_guest'],
          title: `Booking #${bookingId}`,
        });
        const messages = await getChatMessages({ conversationId: conv.id });
        return sendJson(200, { success: true, conversation: conv, messages });
      }

      return sendJson(400, { success: false, error: 'Missing required query params (conversationId, userId, or bookingId)' });
    }

    // 2. POST /api/chat (Send Message or Start Conversation)
    if (method === 'POST') {
      const { conversationId, bookingId, senderId, recipientId, content, participants, messageType, attachmentId } = body;

      if (!content || !senderId) {
        return sendJson(400, { success: false, error: 'Missing required fields (senderId, content)' });
      }

      let targetConvId = conversationId;
      if (!targetConvId && bookingId) {
        const participantList = participants
          ? participants.map((p: any) => (typeof p === 'string' ? p : p.user_id))
          : [senderId, recipientId || 'receiver'];

        const conv = await getOrCreateConversation({
          bookingId,
          creatorId: senderId,
          participantIds: participantList,
          title: `Booking #${bookingId}`,
        });
        targetConvId = conv.id;
      }

      if (!targetConvId) {
        return sendJson(400, { success: false, error: 'Could not determine conversationId' });
      }

      const message = await saveChatMessage({
        conversationId: targetConvId,
        senderId,
        recipientId,
        content,
        messageType: messageType || 'text',
        attachmentId,
      });

      return sendJson(201, { success: true, message, conversationId: targetConvId });
    }

    // 3. PATCH /api/chat (Mark Read)
    if (method === 'PATCH') {
      const { conversationId, userId } = body;

      if (!conversationId || !userId) {
        return sendJson(400, { success: false, error: 'Missing required fields (conversationId, userId)' });
      }

      const readCount = await markChatMessagesAsRead(conversationId, userId);
      return sendJson(200, { success: true, message: 'Messages marked as read', readCount });
    }

    return sendJson(405, { error: 'Method not allowed' });
  } catch (err: any) {
    console.error('[API Chat Error]:', err);
    return sendJson(500, { success: false, error: err.message });
  }
}
