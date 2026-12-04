import { getPostgresPool, pgQuery } from '../../src/database/postgres/connection.ts';
import { DriverProviderRegistry } from '../../src/services/driverProvider.ts';
import { RideDispatchService } from '../../src/services/rideDispatchService.ts';
import { enforceRole } from '../../src/services/authMiddleware.ts';

export default async function handler(req: any, res: any) {
  const auth = enforceRole(req, res, ['admin']);
  if (!auth.authorized) return;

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

  if (req.method && req.method !== 'GET') {
    return sendJson(405, { success: false, error: 'Method not allowed' });
  }

  try {
    await getPostgresPool();

    const [
      bookingsRes,
      customersRes,
      driversRes,
      paymentsRes,
      categoriesRes,
      bannersRes,
      referralsRes,
      dispatchTelemetry,
    ] = await Promise.all([
      pgQuery(`
        SELECT b.*, u_drv.full_name as driver_name, u_drv.phone as driver_phone
        FROM bookings b
        LEFT JOIN users u_drv ON u_drv.id = b.driver_id
        ORDER BY b.created_at DESC
        LIMIT 200;
      `),
      pgQuery(`
        SELECT u.id, u.full_name, u.phone, u.email, u.referral_code, u.is_verified, u.created_at,
               COALESCE(w.balance, 0) as wallet_balance
        FROM users u
        LEFT JOIN wallets w ON w.user_id = u.id
        WHERE u.role = 'customer'
        ORDER BY u.created_at DESC
        LIMIT 100;
      `),
      pgQuery(`
        SELECT u.id, u.full_name, u.phone, dp.badge, dp.rating, dp.trips_count, dp.is_on_duty, dp.area,
               dp.today_earnings, dp.lifetime_earnings, da.last_location_lat, da.last_location_lng,
               app.status as kyc_status
        FROM users u
        LEFT JOIN driver_profiles dp ON dp.user_id = u.id
        LEFT JOIN driver_availability da ON da.driver_id = u.id
        LEFT JOIN driver_applications app ON app.user_id = u.id
        WHERE u.role = 'driver'
        ORDER BY dp.is_on_duty DESC NULLS LAST, u.created_at DESC;
      `),
      pgQuery(`
        SELECT * FROM authoritative_ledger
        ORDER BY created_at DESC LIMIT 100;
      `),
      pgQuery(`SELECT * FROM vehicle_categories ORDER BY sort_order ASC;`),
      pgQuery(`SELECT * FROM promotional_banners ORDER BY sort_order ASC;`),
      pgQuery(`SELECT * FROM referrals ORDER BY created_at DESC LIMIT 50;`),
      RideDispatchService.getAdminDispatchTelemetry(30).catch(() => []),
    ]);

    const bookings = bookingsRes.rows;
    const activeStatuses = new Set([
      'pending', 'assigned', 'accepted', 'active',
      'REQUESTED', 'SEARCHING_DRIVER', 'DRIVER_ASSIGNED', 'DRIVER_ACCEPTED',
      'DRIVER_ARRIVING', 'DRIVER_ARRIVED', 'DRIVER_AT_PICKUP', 'OTP_VERIFIED', 'RIDE_STARTED', 'RIDE_IN_PROGRESS',
    ]);
    const completedStatuses = new Set(['completed', 'RIDE_COMPLETED', 'PAYMENT_COMPLETED', 'RATED']);
    const cancelledStatuses = new Set(['cancelled', 'CANCELLED_BY_CUSTOMER', 'CANCELLED_BY_DRIVER', 'EXPIRED', 'NO_DRIVER_FOUND', 'NO_DRIVER_AVAILABLE']);

    const driverActiveRidesMap = new Map<string, number>();
    for (const b of bookings) {
      if (b.driver_id && activeStatuses.has(b.status)) {
        driverActiveRidesMap.set(b.driver_id, (driverActiveRidesMap.get(b.driver_id) || 0) + 1);
      }
    }
    const driversWithCounts = driversRes.rows.map((d: any) => ({
      ...d,
      active_rides_count: driverActiveRidesMap.get(d.id) || 0,
    }));

    return sendJson(200, {
      success: true,
      summary: {
        totalBookings: bookings.length,
        activeRides: bookings.filter((b: any) => activeStatuses.has(b.status)).length,
        completedRides: bookings.filter((b: any) => completedStatuses.has(b.status)).length,
        cancelledRides: bookings.filter((b: any) => cancelledStatuses.has(b.status)).length,
        availableDrivers: driversWithCounts.filter((d: any) => d.is_on_duty && d.active_rides_count === 0).length,
        busyDrivers: driversWithCounts.filter((d: any) => d.active_rides_count > 0).length,
        totalCustomers: customersRes.rows.length,
        totalGmv: bookings
          .filter((b: any) => completedStatuses.has(b.status))
          .reduce((s: number, b: any) => s + Number(b.actual_fare || b.estimated_fare || 0), 0),
      },
      bookings,
      customers: customersRes.rows,
      drivers: driversWithCounts,
      ledgerEntries: paymentsRes.rows,
      vehicleCategories: categoriesRes.rows,
      banners: bannersRes.rows,
      referrals: referralsRes.rows,
      dispatchTelemetry,
      providers: DriverProviderRegistry.listProviders(),
    });
  } catch (err: any) {
    console.error('[DriverBee Admin Overview API] Error:', err);
    return sendJson(500, { success: false, error: err.message });
  }
}
