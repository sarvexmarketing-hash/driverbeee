import {
  findEligibleDispatchCandidates,
  createDispatchOffer,
  handleOfferTimeoutOrReject,
  getDispatchHistory,
  calculateZoneDemandSupplyMetrics,
  forecastZoneDemand,
  getDispatchAnalytics,
  getActiveDispatchConfig,
  updateDispatchConfig,
} from '../src/services/advancedDispatchService.ts';
import {
  calculateDriverEconomics,
  forecastDriverEarnings,
} from '../src/services/driverEconomicsService.ts';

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
  const action = query.action || body.action;

  try {
    if (method === 'GET') {
      if (action === 'analytics') {
        const analytics = await getDispatchAnalytics();
        return sendJson(200, { success: true, analytics });
      }

      if (action === 'history' && query.bookingId) {
        const history = await getDispatchHistory(query.bookingId);
        return sendJson(200, { success: true, history });
      }

      if (action === 'zone-metrics') {
        const zoneId = query.zoneId || 'zone_wgl_01';
        const metrics = await calculateZoneDemandSupplyMetrics(zoneId);
        return sendJson(200, { success: true, metrics });
      }

      if (action === 'forecast') {
        const zoneId = query.zoneId || 'zone_wgl_01';
        const tf = (query.timeframe as any) || '1h';
        const forecast = await forecastZoneDemand(zoneId, tf);
        return sendJson(200, { success: true, forecast });
      }

      if (action === 'driver-economics' && query.driverId) {
        const period = (query.period as any) || 'today';
        const econ = await calculateDriverEconomics(query.driverId, period);
        return sendJson(200, { success: true, economics: econ });
      }

      if (action === 'driver-forecast' && query.driverId) {
        const fc = await forecastDriverEarnings(query.driverId);
        return sendJson(200, { success: true, forecast: fc });
      }

      if (action === 'config') {
        const config = await getActiveDispatchConfig();
        return sendJson(200, { success: true, config });
      }

      const analytics = await getDispatchAnalytics();
      return sendJson(200, { success: true, analytics });
    }

    if (method === 'POST') {
      if (action === 'find-candidates') {
        const lat = parseFloat(body.latitude || '17.9689');
        const lng = parseFloat(body.longitude || '79.5941');
        const cat = body.category || 'city';
        const candidates = await findEligibleDispatchCandidates(lat, lng, cat);
        return sendJson(200, { success: true, candidates });
      }

      if (action === 'create-offer') {
        const { bookingId, candidate, rank } = body;
        if (!bookingId || !candidate) {
          return sendJson(400, { success: false, error: 'bookingId and candidate required' });
        }
        const offer = await createDispatchOffer(bookingId, candidate, rank || 1);
        return sendJson(201, { success: true, offer });
      }

      if (action === 'timeout-or-reject') {
        const { offerId, outcome } = body;
        if (!offerId || !outcome) {
          return sendJson(400, { success: false, error: 'offerId and outcome (TIMED_OUT | REJECTED) required' });
        }
        const result = await handleOfferTimeoutOrReject(offerId, outcome);
        return sendJson(200, { success: true, ...result });
      }

      if (action === 'update-config') {
        const updated = await updateDispatchConfig(body.weights || body);
        return sendJson(200, { success: true, config: updated });
      }

      return sendJson(400, { success: false, error: `Unknown dispatch action: ${action}` });
    }

    return sendJson(405, { success: false, error: `Method ${method} not allowed` });
  } catch (err: any) {
    console.error('[DriverBee Dispatch API] Error:', err);
    return sendJson(500, { success: false, error: err.message });
  }
}
