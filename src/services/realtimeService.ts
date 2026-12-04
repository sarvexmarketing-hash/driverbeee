import { EventEmitter } from 'node:events';
import type { IncomingMessage } from 'node:http';
import type { Duplex } from 'node:stream';

export const realtimeEmitter = new EventEmitter();
realtimeEmitter.setMaxListeners(300);

export interface RealtimeEventPayload {
  channel: string;
  payload: {
    eventType: 'INSERT' | 'UPDATE' | 'DELETE' | string;
    new?: any;
    old?: any;
    [key: string]: any;
  };
}

interface WsClientRecord {
  socket: any;
  role: 'driver' | 'customer' | 'admin';
  userId: string;
  connectedAt: number;
}

const wsClients = new Set<WsClientRecord>();
let attachedServerRef: any = null;

export function emitRealtimeEvent(channel: string, payload: any) {
  realtimeEmitter.emit('realtime_change', { channel, payload });
  realtimeEmitter.emit(`channel:${channel}`, payload);

  // Fan out to matching WebSocket clients cleanly
  const serialized = JSON.stringify({ channel, ...payload });
  for (const client of wsClients) {
    try {
      if (client.socket?.readyState !== 1) continue;
      const targetUserId = payload?.targetUserId || payload?.driverId || payload?.customerId;
      const targetRole = payload?.targetRole;
      if (targetUserId && client.userId !== targetUserId && client.role !== 'admin') continue;
      if (targetRole && client.role !== targetRole && client.role !== 'admin') continue;
      client.socket.send(serialized);
    } catch {
      // Ignore closed/broken sockets; cleaned on close event
    }
  }
}

export function isDriverWsConnected(driverId: string): boolean {
  for (const client of wsClients) {
    if (client.role === 'driver' && client.userId === driverId && client.socket?.readyState === 1) {
      return true;
    }
  }
  return false;
}

export function sendToDriverWs(driverId: string, eventType: string, data: Record<string, any>): boolean {
  let delivered = false;
  const msg = JSON.stringify({ channel: 'dispatch', eventType, ...data });
  for (const client of wsClients) {
    if (client.role === 'driver' && client.userId === driverId && client.socket?.readyState === 1) {
      try {
        client.socket.send(msg);
        delivered = true;
      } catch {}
    }
  }
  return delivered;
}

export function sendToCustomerWs(customerId: string, eventType: string, data: Record<string, any>): boolean {
  let delivered = false;
  const msg = JSON.stringify({ channel: 'bookings', eventType, ...data });
  for (const client of wsClients) {
    if (client.role === 'customer' && client.userId === customerId && client.socket?.readyState === 1) {
      try {
        client.socket.send(msg);
        delivered = true;
      } catch {}
    }
  }
  return delivered;
}

export async function attachRealtimeWebSocketServer(httpServer: any): Promise<void> {
  if (!httpServer || attachedServerRef === httpServer) return;
  attachedServerRef = httpServer;

  try {
    const wsMod = await import('ws');
    const WebSocketServer = wsMod.WebSocketServer || (wsMod as any).default?.Server;
    if (!WebSocketServer) return;

    const wss = new WebSocketServer({ noServer: true });

    httpServer.on('upgrade', (req: IncomingMessage, socket: Duplex, head: Buffer) => {
      const reqUrl = req.url || '/';
      if (!reqUrl.startsWith('/ws') && !reqUrl.startsWith('/api/ws')) {
        return;
      }
      wss.handleUpgrade(req, socket, head, (ws: any) => {
        wss.emit('connection', ws, req);
      });
    });

    wss.on('connection', (ws: any, req: IncomingMessage) => {
      const urlObj = new URL(req.url || '/ws', 'http://localhost');
      const roleParam = urlObj.searchParams.get('role');
      const role: 'driver' | 'customer' | 'admin' =
        roleParam === 'driver' ? 'driver' : roleParam === 'admin' ? 'admin' : 'customer';
      const userId = urlObj.searchParams.get('userId') || 'guest';

      const record: WsClientRecord = {
        socket: ws,
        role,
        userId,
        connectedAt: Date.now(),
      };
      wsClients.add(record);

      ws.send(JSON.stringify({ eventType: 'WS_CONNECTED', role, userId, timestamp: Date.now() }));

      ws.on('close', () => {
        wsClients.delete(record);
      });
      ws.on('error', () => {
        wsClients.delete(record);
      });
    });
  } catch (err: any) {
    console.warn('[DriverBee Realtime WS] Initialization notice:', err?.message);
  }
}

export function subscribeToRealtimeChannel(
  channel: string,
  listener: (payload: any) => void
): () => void {
  const eventName = `channel:${channel}`;
  realtimeEmitter.on(eventName, listener);
  return () => {
    realtimeEmitter.off(eventName, listener);
  };
}

export const subscribeToRealtime = subscribeToRealtimeChannel;
