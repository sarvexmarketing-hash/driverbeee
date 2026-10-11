import { EventEmitter } from 'node:events';

export const realtimeEmitter = new EventEmitter();
realtimeEmitter.setMaxListeners(100);

export interface RealtimeEventPayload {
  channel: string;
  payload: {
    eventType: 'INSERT' | 'UPDATE' | 'DELETE';
    new?: any;
    old?: any;
  };
}

export function emitRealtimeEvent(
  channel: 'bookings' | 'driver_profiles' | 'driver_applications',
  payload: { eventType: 'INSERT' | 'UPDATE' | 'DELETE'; new?: any; old?: any }
) {
  realtimeEmitter.emit('realtime_change', { channel, payload });
  realtimeEmitter.emit(`channel:${channel}`, payload);
}

export function subscribeToRealtimeChannel(
  channel: 'bookings' | 'driver_profiles' | 'driver_applications',
  listener: (payload: { eventType: 'INSERT' | 'UPDATE' | 'DELETE'; new?: any; old?: any }) => void
): () => void {
  const eventName = `channel:${channel}`;
  realtimeEmitter.on(eventName, listener);
  return () => {
    realtimeEmitter.off(eventName, listener);
  };
}

export const subscribeToRealtime = subscribeToRealtimeChannel;


