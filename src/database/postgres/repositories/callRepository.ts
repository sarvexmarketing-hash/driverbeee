import crypto from 'crypto';
import { pgQuery, withPgTransaction, type TransactionClient } from '../connection.ts';

export interface CallSessionRow {
  id: string;
  booking_id: string | null;
  caller_id: string;
  receiver_id: string;
  call_type: 'voice' | 'video';
  status: 'initiating' | 'ringing' | 'connected' | 'ended' | 'rejected' | 'missed';
  duration_seconds: number;
  started_at: string;
  ended_at: string | null;
  end_reason: string | null;
  created_at: string;
}

export interface CallEventRow {
  id: string;
  session_id: string;
  event_type: string;
  payload: any;
  created_at: string;
}

/**
 * Initiate a new call session in PostgreSQL
 */
export async function initiateCallSession(params: {
  callerId: string;
  receiverId: string;
  bookingId?: string | null;
  callType?: 'voice' | 'video';
}): Promise<CallSessionRow> {
  const sessionId = `call_${crypto.randomUUID()}`;

  const res = await pgQuery<CallSessionRow>(
    `INSERT INTO call_sessions (
      id, caller_id, receiver_id, booking_id, call_type, status
    ) VALUES ($1, $2, $3, $4, $5, 'initiating')
    RETURNING *;`,
    [
      sessionId,
      params.callerId,
      params.receiverId,
      params.bookingId || null,
      params.callType || 'voice',
    ]
  );

  return res.rows[0];
}

/**
 * Update call session status and compute duration upon completion
 */
export async function updateCallStatus(
  sessionId: string,
  status: 'initiating' | 'ringing' | 'connected' | 'ended' | 'rejected' | 'missed',
  options?: { endReason?: string }
): Promise<CallSessionRow | null> {
  return withPgTransaction(async (client: TransactionClient) => {
    const existingRes = await client.query(
      `SELECT * FROM call_sessions WHERE id = $1 FOR UPDATE;`,
      [sessionId]
    );

    if (existingRes.rows.length === 0) return null;
    const session = existingRes.rows[0];

    let durationSeconds = session.duration_seconds || 0;
    let endedAt = session.ended_at;

    if (status === 'ended' || status === 'rejected' || status === 'missed') {
      endedAt = new Date().toISOString();
      if (session.started_at) {
        const diffMs = Date.now() - new Date(session.started_at).getTime();
        durationSeconds = Math.max(0, Math.floor(diffMs / 1000));
      }
    }

    const updateRes = await client.query(
      `UPDATE call_sessions
       SET status = $1, duration_seconds = $2, ended_at = $3, end_reason = $4
       WHERE id = $5
       RETURNING *;`,
      [
        status,
        durationSeconds,
        endedAt,
        options?.endReason || session.end_reason,
        sessionId,
      ]
    );

    return updateRes.rows[0];
  });
}

/**
 * Record a signaling event or WebRTC handshake event
 */
export async function recordCallEvent(
  sessionId: string,
  eventType: string,
  payload?: any
): Promise<CallEventRow> {
  const eventId = `cevt_${crypto.randomUUID()}`;

  const res = await pgQuery<CallEventRow>(
    `INSERT INTO call_events (id, session_id, event_type, payload)
     VALUES ($1, $2, $3, $4)
     RETURNING *;`,
    [eventId, sessionId, eventType, JSON.stringify(payload || {})]
  );

  return res.rows[0];
}

/**
 * Get call session by ID
 */
export async function getCallSessionById(sessionId: string): Promise<CallSessionRow | null> {
  const res = await pgQuery<CallSessionRow>(
    `SELECT * FROM call_sessions WHERE id = $1 LIMIT 1;`,
    [sessionId]
  );
  return res.rows[0] || null;
}

/**
 * Get call history for a booking
 */
export async function getCallSessionsForBooking(bookingId: string): Promise<CallSessionRow[]> {
  const res = await pgQuery<CallSessionRow>(
    `SELECT * FROM call_sessions WHERE booking_id = $1 ORDER BY created_at DESC;`,
    [bookingId]
  );
  return res.rows;
}
