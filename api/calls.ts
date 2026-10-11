import {
  initiateCallSession,
  updateCallStatus,
  recordCallEvent,
  getCallSessionById,
  getCallSessionsForBooking,
} from '../src/database/mongodb/repositories/callRepository.ts';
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
    // 1. GET /api/calls
    if (method === 'GET') {
      const { sessionId, bookingId } = query;

      if (sessionId) {
        const session = await getCallSessionById(sessionId);
        if (!session) return sendJson(404, { success: false, error: 'Call session not found' });
        return sendJson(200, { success: true, session });
      }

      if (bookingId) {
        const sessions = await getCallSessionsForBooking(bookingId);
        return sendJson(200, { success: true, sessions });
      }

      return sendJson(400, { success: false, error: 'Missing sessionId or bookingId' });
    }

    // 2. POST /api/calls (Initiate Call or Signal Event)
    if (method === 'POST') {
      const { action, callerId, receiverId, bookingId, callType, sessionId, eventType, payload } = body;

      if (action === 'signal' || eventType) {
        if (!sessionId || !eventType) {
          return sendJson(400, { success: false, error: 'Missing sessionId or eventType for signaling' });
        }
        const event = await recordCallEvent(sessionId, eventType, payload);

        emitRealtimeEvent('calls', {
          eventType: 'CALL_SIGNAL',
          sessionId,
          signal: event,
        });

        return sendJson(200, { success: true, event });
      }

      // Default: initiate call session
      if (!callerId || !receiverId) {
        return sendJson(400, { success: false, error: 'Missing callerId or receiverId' });
      }

      const session = await initiateCallSession({
        callerId,
        receiverId,
        bookingId,
        callType: callType || 'voice',
      });

      emitRealtimeEvent('calls', {
        eventType: 'INCOMING_CALL',
        session,
      });

      return sendJson(201, { success: true, session });
    }

    // 3. PATCH /api/calls (Update status: connect, end, reject)
    if (method === 'PATCH') {
      const { sessionId, status, endReason } = body;

      if (!sessionId || !status) {
        return sendJson(400, { success: false, error: 'Missing sessionId or status' });
      }

      const session = await updateCallStatus(sessionId, status, { endReason });
      if (!session) return sendJson(404, { success: false, error: 'Call session not found' });

      emitRealtimeEvent('calls', {
        eventType: 'CALL_STATUS_CHANGED',
        session,
      });

      return sendJson(200, { success: true, session });
    }

    return sendJson(405, { error: 'Method not allowed' });
  } catch (err: any) {
    console.error('[API Calls Error]:', err);
    return sendJson(500, { success: false, error: err.message });
  }
}
