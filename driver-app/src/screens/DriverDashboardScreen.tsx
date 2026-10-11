import React from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  Switch,
  Image,
} from 'react-native';
import {
  Car,
  Star,
  CheckCircle2,
  TrendingUp,
  Clock,
  MapPin,
  Sparkles,
  Radio,
  Plus,
} from 'lucide-react-native';
import { COLORS, SHADOWS } from '../constants/theme';
import { useAuth } from '../context/AuthContext';
import { useDriver } from '../context/DriverContext';
import { DriverBeeLogo } from '../components/DriverBeeLogo';
import { ActiveRideCard } from '../components/ActiveRideCard';
import { IncomingJobModal } from '../components/IncomingJobModal';
import { formatDisplayDate } from '../types';

export const DriverDashboardScreen: React.FC = () => {
  const { driverProfile, toggleDuty } = useAuth();
  const {
    activeRide,
    pendingRequest,
    upcomingTrips,
    completedTrips,
    acceptBooking,
    declineBooking,
    completeRide,
    simulateIncomingBooking,
  } = useDriver();

  const isOnDuty = driverProfile?.isOnDuty ?? true;

  return (
    <View style={styles.container}>
      {/* Top Header */}
      <View style={styles.header}>
        <DriverBeeLogo height={28} />

        {/* Duty Toggle */}
        <View style={styles.dutyContainer}>
          <Text style={[styles.dutyText, isOnDuty ? styles.dutyOnText : styles.dutyOffText]}>
            {isOnDuty ? 'ON DUTY' : 'OFF DUTY'}
          </Text>
          <Switch
            value={isOnDuty}
            onValueChange={toggleDuty}
            trackColor={{ false: COLORS.navy[200], true: '#A7F3D0' }}
            thumbColor={isOnDuty ? COLORS.status.success : COLORS.navy[400]}
          />
        </View>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll}>
        {/* Active Ride Card */}
        {activeRide && (
          <ActiveRideCard
            booking={activeRide}
            onComplete={() => completeRide(activeRide.id)}
          />
        )}

        {/* Duty Status Banner */}
        <View style={[styles.dutyBanner, isOnDuty ? styles.dutyBannerOn : styles.dutyBannerOff]}>
          <View style={[styles.dutyDot, { backgroundColor: isOnDuty ? COLORS.status.success : COLORS.navy[400] }]} />
          <View style={{ flex: 1 }}>
            <Text style={styles.dutyBannerTitle}>
              {isOnDuty ? 'You Are Online & Available' : 'You Are Offline'}
            </Text>
            <Text style={styles.dutyBannerSub}>
              {isOnDuty
                ? 'Ready to receive immediate and scheduled bookings in Warangal.'
                : 'Turn on duty to start receiving ride requests.'}
            </Text>
          </View>

          {/* Test Dispatch Simulator for verification */}
          {isOnDuty && !activeRide && (
            <TouchableOpacity
              style={styles.testDispatchBtn}
              onPress={simulateIncomingBooking}
              activeOpacity={0.8}
            >
              <Radio size={14} color={COLORS.bee[900]} />
              <Text style={styles.testDispatchText}>Simulate Job</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Performance KPI Summary Cards */}
        <View style={styles.statsSection}>
          <Text style={styles.sectionHeading}>TODAY'S PERFORMANCE</Text>
          <View style={styles.statsGrid}>
            <View style={styles.statCard}>
              <Text style={styles.statLabel}>Today's Earnings</Text>
              <Text style={styles.statValEarnings}>₹{driverProfile?.todayEarnings || 0}</Text>
              <Text style={styles.statSub}>100% Payout</Text>
            </View>

            <View style={styles.statCard}>
              <Text style={styles.statLabel}>Trips Completed</Text>
              <Text style={styles.statVal}>{completedTrips.length}</Text>
              <Text style={styles.statSub}>Total: {driverProfile?.tripsCount || 1420}</Text>
            </View>

            <View style={styles.statCard}>
              <Text style={styles.statLabel}>Chauffeur Rating</Text>
              <View style={styles.ratingRow}>
                <Star size={16} color="#F59E0B" fill="#F59E0B" />
                <Text style={styles.ratingText}>{driverProfile?.rating || '4.95'}</Text>
              </View>
              <Text style={styles.statSub}>Top 5% Partner</Text>
            </View>

            <View style={styles.statCard}>
              <Text style={styles.statLabel}>Acceptance Rate</Text>
              <Text style={styles.statVal}>{driverProfile?.acceptanceRate || 98}%</Text>
              <Text style={styles.statSub}>Super Chauffeur</Text>
            </View>
          </View>
        </View>

        {/* Assigned & Upcoming Trips */}
        <View style={styles.section}>
          <Text style={styles.sectionHeading}>UPCOMING ASSIGNED TRIPS ({upcomingTrips.length})</Text>
          {upcomingTrips.length === 0 ? (
            <View style={styles.emptyCard}>
              <Car size={32} color={COLORS.navy[300]} />
              <Text style={styles.emptyCardText}>No upcoming bookings assigned yet.</Text>
            </View>
          ) : (
            upcomingTrips.map((trip) => (
              <View key={trip.id} style={styles.tripCard}>
                <View style={styles.tripHeader}>
                  <Text style={styles.tripId}>{trip.id}</Text>
                  <Text style={styles.tripFare}>₹{trip.driverEarnings}</Text>
                </View>
                <View style={styles.tripDetails}>
                  <Text style={styles.tripMeta}>
                    {formatDisplayDate(trip.date)} at {trip.time} ({trip.duration}h)
                  </Text>
                  <Text style={styles.tripPickup} numberOfLines={1}>
                    Pickup: {trip.pickupAddress}
                  </Text>
                  <Text style={styles.tripVehicle}>
                    Car: {trip.carModel} ({trip.carPlate})
                  </Text>
                </View>
              </View>
            ))
          )}
        </View>

        {/* Completed Ride History */}
        <View style={styles.section}>
          <Text style={styles.sectionHeading}>RECENTLY COMPLETED RIDES</Text>
          {completedTrips.slice(0, 3).map((trip) => (
            <View key={trip.id} style={styles.completedCard}>
              <View style={{ flex: 1 }}>
                <View style={styles.completedTop}>
                  <Text style={styles.completedId}>{trip.id}</Text>
                  <View style={styles.completedBadge}>
                    <Text style={styles.completedBadgeText}>COMPLETED</Text>
                  </View>
                </View>
                <Text style={styles.completedMeta}>
                  {trip.customerName} • {trip.duration}h {trip.tripType}
                </Text>
              </View>
              <Text style={styles.completedFare}>+₹{trip.driverEarnings}</Text>
            </View>
          ))}
        </View>
      </ScrollView>

      {/* Incoming Job Modal */}
      <IncomingJobModal
        booking={pendingRequest}
        onAccept={() => pendingRequest && acceptBooking(pendingRequest.id)}
        onDecline={() => pendingRequest && declineBooking(pendingRequest.id)}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFD',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 12,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: COLORS.navy[100],
  },
  dutyContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  dutyText: {
    fontSize: 11,
    fontWeight: '900',
  },
  dutyOnText: {
    color: '#059669',
  },
  dutyOffText: {
    color: COLORS.navy[400],
  },
  scroll: {
    paddingBottom: 40,
    paddingTop: 14,
  },
  dutyBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 16,
    marginBottom: 16,
    padding: 14,
    borderRadius: 20,
    gap: 12,
  },
  dutyBannerOn: {
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
  },
  dutyBannerOff: {
    backgroundColor: COLORS.navy[100],
    borderWidth: 1,
    borderColor: COLORS.navy[200],
  },
  dutyDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  dutyBannerTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.navy[950],
  },
  dutyBannerSub: {
    fontSize: 11,
    color: COLORS.navy[600],
    marginTop: 1,
    lineHeight: 15,
  },
  testDispatchBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.bee[300],
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 8,
    gap: 4,
  },
  testDispatchText: {
    fontSize: 10,
    fontWeight: '800',
    color: COLORS.bee[900],
  },
  statsSection: {
    paddingHorizontal: 16,
    marginBottom: 16,
  },
  sectionHeading: {
    fontSize: 11,
    fontWeight: '900',
    color: COLORS.navy[400],
    letterSpacing: 0.8,
    marginBottom: 10,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  statCard: {
    width: '48.5%',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: COLORS.navy[200],
    borderRadius: 16,
    padding: 12,
  },
  statLabel: {
    fontSize: 10.5,
    fontWeight: '600',
    color: COLORS.navy[500],
  },
  statVal: {
    fontSize: 18,
    fontWeight: '900',
    color: COLORS.navy[950],
    marginTop: 2,
  },
  statValEarnings: {
    fontSize: 18,
    fontWeight: '900',
    color: COLORS.bee[700],
    marginTop: 2,
  },
  statSub: {
    fontSize: 10,
    color: COLORS.navy[400],
    marginTop: 2,
  },
  ratingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 2,
  },
  ratingText: {
    fontSize: 16,
    fontWeight: '900',
    color: COLORS.navy[950],
  },
  section: {
    paddingHorizontal: 16,
    marginBottom: 16,
  },
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: COLORS.navy[200],
    borderRadius: 16,
    padding: 24,
    alignItems: 'center',
    gap: 8,
  },
  emptyCardText: {
    fontSize: 12,
    color: COLORS.navy[400],
    fontWeight: '600',
  },
  tripCard: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: COLORS.navy[200],
    borderRadius: 16,
    padding: 14,
    marginBottom: 8,
  },
  tripHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  tripId: {
    fontSize: 13,
    fontWeight: '900',
    color: COLORS.navy[950],
  },
  tripFare: {
    fontSize: 14,
    fontWeight: '900',
    color: COLORS.bee[700],
  },
  tripDetails: {
    gap: 3,
  },
  tripMeta: {
    fontSize: 11,
    color: COLORS.navy[600],
    fontWeight: '600',
  },
  tripPickup: {
    fontSize: 11,
    color: COLORS.navy[800],
  },
  tripVehicle: {
    fontSize: 11,
    color: COLORS.navy[500],
  },
  completedCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: COLORS.navy[200],
    borderRadius: 14,
    padding: 12,
    marginBottom: 8,
  },
  completedTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  completedId: {
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.navy[950],
  },
  completedBadge: {
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: 4,
  },
  completedBadgeText: {
    fontSize: 8,
    fontWeight: '900',
    color: '#047857',
  },
  completedMeta: {
    fontSize: 11,
    color: COLORS.navy[500],
    marginTop: 2,
  },
  completedFare: {
    fontSize: 14,
    fontWeight: '900',
    color: '#047857',
  },
});
