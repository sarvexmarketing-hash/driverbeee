import React, { useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
} from 'react-native';
import { Car, Calendar, CheckCircle2, WifiOff, RefreshCw } from 'lucide-react-native';
import { useAuth } from '../context/AuthContext';
import { useDriver } from '../context/DriverContext';
import { DriverBooking } from '../types';
import { ActiveRideCard } from '../components/ActiveRideCard';
import {
  NearbyBookingCard,
  UpcomingBookingCard,
  RecentTripRow,
  BookingDetailModal,
} from '../components/BookingCards';

type FilterTab = 'nearby' | 'upcoming' | 'history';

export const DriverBookingsScreen: React.FC = () => {
  const { driverProfile } = useAuth();
  const {
    activeRide,
    nearbyRequests,
    upcomingTrips,
    completedTrips,
    isAccepting,
    isInitialLoading,
    isRefreshing,
    fetchError,
    isOffline,
    acceptBooking,
    declineBooking,
    completeRide,
    refreshDriverBookings,
  } = useDriver();

  const [filter, setFilter] = useState<FilterTab>('nearby');
  const [selectedBooking, setSelectedBooking] = useState<DriverBooking | null>(null);
  const isOnDuty = driverProfile?.isOnDuty ?? true;

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.headerTitle}>Bookings & Dispatch</Text>
          <Text style={styles.headerSub}>
            {isOnDuty ? 'Live nearby requests, assigned & past trips' : 'Currently Offline • Go online to claim rides'}
          </Text>
        </View>
        <TouchableOpacity
          style={styles.refreshIconBtn}
          onPress={() => refreshDriverBookings(true)}
          accessibilityLabel="Refresh bookings"
        >
          <RefreshCw size={17} color="#111827" />
        </TouchableOpacity>
      </View>

      {/* Filter Segmented Control */}
      <View style={styles.filterTrack}>
        {[
          { id: 'nearby' as FilterTab, label: `Nearby (${nearbyRequests.length})` },
          { id: 'upcoming' as FilterTab, label: `Upcoming (${upcomingTrips.length})` },
          { id: 'history' as FilterTab, label: `History (${completedTrips.length})` },
        ].map((tab) => {
          const active = filter === tab.id;
          return (
            <TouchableOpacity
              key={tab.id}
              style={[styles.filterPill, active && styles.filterPillActive]}
              onPress={() => setFilter(tab.id)}
              activeOpacity={0.85}
            >
              <Text style={[styles.filterText, active && styles.filterTextActive]}>
                {tab.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scroll}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={() => refreshDriverBookings(true)}
            colors={['#FBBF24']}
            tintColor="#FBBF24"
          />
        }
      >
        {(isOffline || fetchError) && (
          <View style={styles.statusBanner}>
            <WifiOff size={15} color="#92400E" />
            <Text style={styles.statusBannerText}>
              {fetchError || 'You appear offline. Pulling cached trips.'}
            </Text>
          </View>
        )}

        {activeRide && (
          <View style={styles.sectionBlock}>
            <Text style={styles.sectionLabel}>ACTIVE TRIP IN PROGRESS</Text>
            <ActiveRideCard booking={activeRide} onComplete={() => completeRide(activeRide.id)} />
          </View>
        )}

        {isInitialLoading ? (
          <View style={styles.centerState}>
            <ActivityIndicator size="large" color="#F59E0B" />
            <Text style={styles.emptyTitle}>Loading dispatch feed...</Text>
          </View>
        ) : filter === 'nearby' ? (
          <View style={styles.sectionBlock}>
            {!isOnDuty ? (
              <View style={styles.emptyCard}>
                <Car size={32} color="#9CA3AF" />
                <Text style={styles.emptyTitle}>You are currently Offline</Text>
                <Text style={styles.emptyDesc}>
                  Switch to Online from Home to start receiving nearby ride requests.
                </Text>
              </View>
            ) : nearbyRequests.length === 0 ? (
              <View style={styles.emptyCard}>
                <Car size={32} color="#D97706" />
                <Text style={styles.emptyTitle}>No Nearby Requests Right Now</Text>
                <Text style={styles.emptyDesc}>
                  Stay online — new ride requests in your service zone will ring automatically.
                </Text>
              </View>
            ) : (
              nearbyRequests.map((req) => (
                <NearbyBookingCard
                  key={req.id}
                  booking={req}
                  isAccepting={isAccepting}
                  onAccept={acceptBooking}
                  onDecline={declineBooking}
                />
              ))
            )}
          </View>
        ) : filter === 'upcoming' ? (
          <View style={styles.sectionBlock}>
            {upcomingTrips.length === 0 ? (
              <View style={styles.emptyCard}>
                <Calendar size={32} color="#9CA3AF" />
                <Text style={styles.emptyTitle}>No Upcoming Bookings</Text>
                <Text style={styles.emptyDesc}>
                  Scheduled and assigned rides awaiting pickup will show up here.
                </Text>
              </View>
            ) : (
              upcomingTrips.map((trip) => (
                <UpcomingBookingCard
                  key={trip.id}
                  trip={trip}
                  onViewDetails={setSelectedBooking}
                />
              ))
            )}
          </View>
        ) : (
          <View style={styles.sectionBlock}>
            {completedTrips.length === 0 ? (
              <View style={styles.emptyCard}>
                <CheckCircle2 size={32} color="#9CA3AF" />
                <Text style={styles.emptyTitle}>No Completed Rides Yet</Text>
                <Text style={styles.emptyDesc}>
                  Completed rides and payouts appear in your history right after drop-off.
                </Text>
              </View>
            ) : (
              completedTrips.map((trip) => (
                <RecentTripRow
                  key={trip.id}
                  trip={trip}
                  onPress={setSelectedBooking}
                />
              ))
            )}
          </View>
        )}
      </ScrollView>

      <BookingDetailModal
        booking={selectedBooking}
        onClose={() => setSelectedBooking(null)}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F7F7F5',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 14,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  headerTitle: {
    fontSize: 19,
    fontWeight: '900',
    color: '#0A0A0A',
  },
  headerSub: {
    fontSize: 12,
    color: '#6B7280',
    marginTop: 2,
  },
  refreshIconBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: '#F3F4F6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterTrack: {
    flexDirection: 'row',
    marginHorizontal: 16,
    marginTop: 14,
    marginBottom: 4,
    backgroundColor: '#ECECE8',
    borderRadius: 14,
    padding: 4,
    gap: 4,
  },
  filterPill: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 10,
    alignItems: 'center',
  },
  filterPillActive: {
    backgroundColor: '#0A0A0A',
  },
  filterText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#4B5563',
  },
  filterTextActive: {
    color: '#FBBF24',
    fontWeight: '800',
  },
  scroll: {
    padding: 16,
    paddingBottom: 32,
  },
  statusBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FFFBEB',
    borderWidth: 1,
    borderColor: '#FDE68A',
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
  },
  statusBannerText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
    color: '#78350F',
  },
  sectionBlock: {
    gap: 12,
  },
  sectionLabel: {
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 0.6,
    color: '#6B7280',
  },
  centerState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 48,
    gap: 12,
  },
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    padding: 28,
    alignItems: 'center',
    gap: 8,
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#111827',
    marginTop: 4,
  },
  emptyDesc: {
    fontSize: 12.5,
    color: '#6B7280',
    textAlign: 'center',
    lineHeight: 18,
  },
});
