import { calculateEstimatedFare } from '../src/services/pricingService.ts';
import { calculateFare } from '../src/services/fareEngine.ts';
import { pgQuery } from '../src/database/postgres/connection.ts';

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
    // GET or POST /api/pricing (Fare Breakdown or Pricing Configurations)
    if (method === 'GET' && query.config === 'true') {
      const configs = await pgQuery(`SELECT * FROM pricing_configurations WHERE is_active = true;`);
      return sendJson(200, { success: true, configs: configs.rows });
    }

    const serviceCategory = query.serviceCategory || body.serviceCategory || query.tripType || body.tripType || 'city';
    const distanceKm = parseFloat(query.distanceKm || body.distanceKm || query.estimatedKms || body.estimatedKms || '10');
    const durationMinutes = parseFloat(query.durationMinutes || body.durationMinutes || String(parseFloat(query.durationHours || body.durationHours || '1') * 60));
    const waitingMinutes = parseFloat(query.waitingMinutes || body.waitingMinutes || '0');
    const promoCode = query.promoCode || body.promoCode;
    const latitude = parseFloat(query.lat || body.latitude || '0') || undefined;
    const longitude = parseFloat(query.lng || body.longitude || '0') || undefined;

    const breakdown = await calculateFare({
      serviceCategory,
      distanceKm,
      durationMinutes,
      waitingMinutes,
      promoCode,
      latitude,
      longitude,
    });

    // Provide legacy shape for backward compatibility
    const legacyPricing = calculateEstimatedFare({
      tripType: serviceCategory as any,
      durationHours: durationMinutes / 60,
      estimatedKms: distanceKm,
      pickupTime: query.pickupTime || body.pickupTime || '',
    });

    return sendJson(200, {
      success: true,
      breakdown,
      pricing: {
        ...legacyPricing,
        estimatedFare: breakdown.finalFare,
        finalFare: breakdown.finalFare,
      },
    });
  } catch (err: any) {
    console.error('[DriverBee Pricing API] Error:', err);
    return sendJson(500, { success: false, error: err.message });
  }
}
