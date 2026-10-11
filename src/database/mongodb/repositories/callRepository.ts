import { getMongoDb } from '../connection.ts';
import type { CallSessionDoc, CallEventDoc, CallStatus } from '../models.ts';
import crypto from 'crypto';

export async function initiateCallSession(data: {
  bookingId?: string | null;
  callerId: string;
  receiverId: string;
  callType: 'voice' | 'video';
  providerCallId?: string | null;
}): Promise<CallSessionDoc> {
  const db = await getMongoDb();
  const callsColl = db.collection<CallSessionDoc>('call_sessions');

  const now = new Date().toISOString();
  const session: CallSessionDoc = {
    id: `call_${crypto.randomUUID()}`,
    booking_id: data.bookingId || null,
    caller_id: data.callerId,
    receiver_id: data.receiverId,
    call_type: data.callType,
    status: 'ringing',
    started_at: now,
    connected_at: null,
    ended_at: null,
    duration_seconds: 0,
    provider_call_id: data.providerCallId || null,
    end_reason: null,
    created_at: now,
    updated_at: now,
  };

  await callsColl.insertOne(session as any);
  return session;
}

export async function updateCallStatus(
  callSessionId: string,
  status: CallStatus,
  options: { endReason?: string } = {}
): Promise<CallSessionDoc | null> {
  const db = await getMongoDb();
  const callsColl = db.collection<CallSessionDoc>('call_sessions');

  const session = await callsColl.findOne({ id: callSessionId });
  if (!session) return null;

  const now = new Date().toISOString();
  const updateData: Partial<CallSessionDoc> = {
    status,
    updated_at: now,
  };

  if (status === 'connected' && !session.connected_at) {
    updateData.connected_at = now;
  }

  if (['ended', 'missed', 'rejected', 'failed'].includes(status)) {
    updateData.ended_at = now;
    if (options.endReason) updateData.end_reason = options.endReason;

    // Calculate duration in seconds
    const startTimestamp = session.connected_at ? new Date(session.connected_at).getTime() : new Date(session.started_at).getTime();
    if (status === 'ended') {
      updateData.duration_seconds = Math.max(0, Math.round((new Date(now).getTime() - startTimestamp) / 1000));
    }
  }

  await callsColl.updateOne({ id: callSessionId }, { $set: updateData });
  return callsColl.findOne({ id: callSessionId });
}

export async function recordCallEvent(
  callSessionId: string,
  eventType: 'offer' | 'answer' | 'ice_candidate' | 'state_change',
  payload: any
): Promise<CallEventDoc> {
  const db = await getMongoDb();
  const eventsColl = db.collection<CallEventDoc>('call_events');

  const event: CallEventDoc = {
    id: `cev_${crypto.randomUUID()}`,
    call_session_id: callSessionId,
    event_type: eventType,
    payload,
    timestamp: new Date().toISOString(),
  };

  await eventsColl.insertOne(event as any);
  return event;
}

export async function getCallSessionById(callSessionId: string): Promise<CallSessionDoc | null> {
  const db = await getMongoDb();
  const callsColl = db.collection<CallSessionDoc>('call_sessions');
  return callsColl.findOne({ id: callSessionId });
}

export async function getCallSessionsForBooking(bookingId: string): Promise<CallSessionDoc[]> {
  const db = await getMongoDb();
  const callsColl = db.collection<CallSessionDoc>('call_sessions');
  return callsColl.find({ booking_id: bookingId }).sort({ created_at: -1 }).toArray();
}
