import { calculateEstimatedFare } from '../src/services/pricingService.ts';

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

  const urlObj = new URL(req.url || '/', `http://${req.headers?.host || 'localhost'}`);
  const query = Object.fromEntries(urlObj.searchParams.entries());
  const body = req.body || {};

  const tripType = (query.tripType || body.tripType || 'city') as any;
  const durationHours = parseFloat(query.durationHours || body.durationHours || '2');
  const estimatedKms = parseFloat(query.estimatedKms || body.estimatedKms || '0');
  const pickupTime = query.pickupTime || body.pickupTime || '';

  try {
    const result = calculateEstimatedFare({
      tripType,
      durationHours,
      estimatedKms,
      pickupTime,
    });

    return sendJson(200, {
      success: true,
      pricing: result,
    });
  } catch (err: any) {
    return sendJson(500, { success: false, error: err.message });
  }
}
