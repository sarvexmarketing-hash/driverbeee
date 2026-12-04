import { scheduleFutureRide, getUpcomingScheduledRides } from '../src/services/scheduledRideService.ts';

export default async function handler(req: any, res: any) {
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

  const method = req.method || 'GET';
  const urlObj = new URL(req.url || '/', `http://${req.headers?.host || 'localhost'}`);
  const query = Object.fromEntries(urlObj.searchParams.entries());
  const body = req.body || {};

  try {
    if (method === 'GET') {
      const customerId = query.customerId || query.userId;
      const scheduled = await getUpcomingScheduledRides(customerId);
      return sendJson(200, { success: true, scheduledRides: scheduled });
    }

    if (method === 'POST') {
      if (!body.bookingId || !body.scheduledFor) {
        return sendJson(400, { success: false, error: 'bookingId and scheduledFor are required' });
      }

      const scheduled = await scheduleFutureRide({
        bookingId: body.bookingId,
        customerId: body.customerId || body.userId || 'cust_guest',
        scheduledFor: body.scheduledFor,
        advanceNoticeMinutes: body.advanceNoticeMinutes || 30,
      });

      return sendJson(201, { success: true, scheduledRide: scheduled });
    }

    return sendJson(405, { success: false, error: `Method ${method} not allowed` });
  } catch (err: any) {
    console.error('[DriverBee Scheduled Rides API] Error:', err);
    return sendJson(500, { success: false, error: err.message });
  }
}
