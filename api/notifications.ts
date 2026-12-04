import { listNotificationsForUser, markNotificationRead, createInAppNotification } from '../src/services/notificationService.ts';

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

  try {
    const method = req.method || 'GET';
    const urlObj = new URL(req.url || '/', `http://${req.headers?.host || 'localhost'}`);
    const query = Object.fromEntries(urlObj.searchParams.entries());
    const body = req.body || {};

    if (method === 'GET') {
      const notifications = await listNotificationsForUser(query.userId, query.role);
      const unreadCount = notifications.filter((n: any) => !n.is_read).length;
      return sendJson(200, { success: true, notifications, unreadCount });
    }

    if (method === 'POST') {
      const created = await createInAppNotification({
        userId: body.userId || 'broadcast',
        role: body.role || 'customer',
        bookingId: body.bookingId,
        title: body.title || 'DriverBee Notification',
        message: body.message || '',
        eventType: body.eventType || 'INFO',
      });
      return sendJson(201, { success: true, notification: created });
    }

    if (method === 'PATCH') {
      const id = body.id || query.id;
      if (!id) return sendJson(400, { success: false, error: 'Notification ID required' });
      const ok = await markNotificationRead(id);
      return sendJson(200, { success: ok });
    }

    return sendJson(405, { success: false, error: `Method ${method} not allowed` });
  } catch (err: any) {
    console.error('[DriverBee Notifications API] Error:', err);
    return sendJson(500, { success: false, error: err.message });
  }
}
