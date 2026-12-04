import { subscribeToRealtime } from '../src/services/realtimeService.ts';

export default async function handler(req: any, res: any) {
  if (req.method !== 'GET') {
    if (typeof res.status === 'function') res.status(405);
    else res.statusCode = 405;
    res.end('Method not allowed');
    return;
  }

  // Set SSE Headers
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache, no-transform',
    'Connection': 'keep-alive',
    'Access-Control-Allow-Origin': '*',
    'X-Accel-Buffering': 'no',
  });

  // Flush connection ready signal
  res.write(`data: ${JSON.stringify({ type: 'CONNECTED', timestamp: Date.now() })}\n\n`);

  // Subscriptions to MongoDB real-time events
  const unsubs: (() => void)[] = [];

  const tables = ['bookings', 'dispatch', 'drivers', 'driver_profiles', 'driver_applications', 'notifications', 'locations'];
  for (const table of tables) {
    const unsub = subscribeToRealtime(table, (payload) => {
      try {
        res.write(`data: ${JSON.stringify({ table, ...payload })}\n\n`);
      } catch (err) {
        console.warn(`[DriverBee Realtime SSE] Failed to write to client for ${table}:`, err);
      }
    });
    unsubs.push(unsub);
  }

  // 15-second heartbeat ping
  const pingInterval = setInterval(() => {
    try {
      res.write(': ping\n\n');
    } catch {
      clearInterval(pingInterval);
    }
  }, 15000);

  // Clean up on disconnect
  req.on('close', () => {
    clearInterval(pingInterval);
    unsubs.forEach((unsub) => unsub());
    res.end();
  });
}
