import { createTripShareToken, getSharedTripDetails } from '../src/services/safetyService.ts';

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
    if (method === 'POST') {
      const { bookingId, userId, hoursValid } = body;
      if (!bookingId) {
        return sendJson(400, { success: false, error: 'bookingId is required' });
      }

      const token = await createTripShareToken(bookingId, userId || 'cust_guest', hoursValid || 24);
      const shareUrl = `/track/${token}`;

      return sendJson(200, {
        success: true,
        shareToken: token,
        shareUrl,
        expiresInHours: hoursValid || 24,
      });
    }

    if (method === 'GET') {
      const token = query.token || query.shareToken;
      if (!token) {
        return sendJson(400, { success: false, error: 'token parameter is required' });
      }

      const trip = await getSharedTripDetails(token);
      if (!trip) {
        return sendJson(404, { success: false, error: 'Shared trip not found or expired' });
      }

      return sendJson(200, { success: true, trip });
    }

    return sendJson(405, { success: false, error: `Method ${method} not allowed` });
  } catch (err: any) {
    console.error('[DriverBee Trip Share API] Error:', err);
    return sendJson(500, { success: false, error: err.message });
  }
}
