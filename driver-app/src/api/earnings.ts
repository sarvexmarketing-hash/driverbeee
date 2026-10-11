import { fetchDriverBookings } from './bookings';

export interface EarningsSummary {
  todayEarnings: number;
  completedTripsToday: number;
  weeklyEarnings: number;
  totalEarnings: number;
  totalTrips: number;
  commissionPaid: number;
}

export async function calculateDriverEarnings(driverId: string): Promise<EarningsSummary> {
  const res = await fetchDriverBookings(driverId, 'completed');
  const completedList = (res.success && res.bookings) ? res.bookings : [];

  const todayStr = new Date().toISOString().split('T')[0];
  const oneWeekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;

  let todayEarnings = 0;
  let completedTripsToday = 0;
  let weeklyEarnings = 0;
  let totalEarnings = 0;
  let commissionPaid = 0;

  completedList.forEach((b: any) => {
    const fare = Number(b.estimated_fare) || 0;
    const driverCut = Math.round(fare * 0.85);
    const platformFee = fare - driverCut;

    totalEarnings += driverCut;
    commissionPaid += platformFee;

    const completedAt = b.completed_at || b.updated_at || b.created_at;
    if (completedAt) {
      if (completedAt.startsWith(todayStr)) {
        todayEarnings += driverCut;
        completedTripsToday += 1;
      }
      const timeMs = new Date(completedAt).getTime();
      if (timeMs >= oneWeekAgo) {
        weeklyEarnings += driverCut;
      }
    }
  });

  return {
    todayEarnings,
    completedTripsToday,
    weeklyEarnings,
    totalEarnings,
    totalTrips: completedList.length,
    commissionPaid,
  };
}
