import { pgQuery } from '../src/database/postgres/connection.ts';
import crypto from 'crypto';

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
      const {
        bookingId,
        customerId,
        driverId,
        rating,
        drivingRating,
        cleanlinessRating,
        behaviourRating,
        safetyRating,
        comment,
        tags,
      } = body;

      if (!bookingId || !rating) {
        return sendJson(400, { success: false, error: 'bookingId and rating (1-5) are required' });
      }

      const id = `rev_${crypto.randomUUID()}`;
      await pgQuery(`
        INSERT INTO ride_ratings (
          id, booking_id, customer_id, driver_id, rating,
          driving_rating, cleanliness_rating, behaviour_rating, safety_rating, comment, tags
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
        ON CONFLICT (booking_id) DO UPDATE SET
          rating = EXCLUDED.rating,
          driving_rating = EXCLUDED.driving_rating,
          cleanliness_rating = EXCLUDED.cleanliness_rating,
          behaviour_rating = EXCLUDED.behaviour_rating,
          safety_rating = EXCLUDED.safety_rating,
          comment = EXCLUDED.comment;
      `, [
        id,
        bookingId,
        customerId || 'cust_guest',
        driverId || 'drv-demo-1',
        rating,
        drivingRating || rating,
        cleanlinessRating || rating,
        behaviourRating || rating,
        safetyRating || rating,
        comment || null,
        tags ? JSON.stringify(tags) : null,
      ]);

      // Update driver aggregate rating
      if (driverId) {
        await pgQuery(`
          UPDATE driver_profiles
          SET rating = (SELECT ROUND(AVG(rating), 2) FROM ride_ratings WHERE driver_id = $1)
          WHERE user_id = $1;
        `, [driverId]);
      }

      return sendJson(200, { success: true, message: 'Rating submitted successfully' });
    }

    if (method === 'GET') {
      const driverId = query.driverId;
      const bookingId = query.bookingId;

      if (bookingId) {
        const res = await pgQuery(`SELECT * FROM ride_ratings WHERE booking_id = $1 LIMIT 1;`, [bookingId]);
        return sendJson(200, { success: true, rating: res.rows[0] || null });
      }

      if (driverId) {
        const res = await pgQuery(`
          SELECT * FROM ride_ratings WHERE driver_id = $1 ORDER BY created_at DESC LIMIT 20;
        `, [driverId]);
        return sendJson(200, { success: true, ratings: res.rows });
      }

      const all = await pgQuery(`SELECT * FROM ride_ratings ORDER BY created_at DESC LIMIT 20;`);
      return sendJson(200, { success: true, ratings: all.rows });
    }

    return sendJson(405, { success: false, error: `Method ${method} not allowed` });
  } catch (err: any) {
    console.error('[DriverBee Ratings API] Error:', err);
    return sendJson(500, { success: false, error: err.message });
  }
}
