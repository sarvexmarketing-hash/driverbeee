import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  Switch,
  Modal,
  Image,
  Animated,
  Easing,
  RefreshControl,
  ActivityIndicator,
  useWindowDimensions,
} from 'react-native';
import {
  Car,
  Star,
  Bell,
  X,
  CheckCircle2,
  MapPin,
  Wifi,
  WifiOff,
  ChevronRight,
  Calendar,
  Navigation,
  Wallet,
  ShieldCheck,
  AlertTriangle,
} from 'lucide-react-native';
import { useAuth } from '../context/AuthContext';
import { useDriver } from '../context/DriverContext';
import { DriverBeeLogo } from '../components/DriverBeeLogo';
import { ActiveRideCard } from '../components/ActiveRideCard';
import { IncomingJobModal } from '../components/IncomingJobModal';
import {
  NearbyBookingCard,
  UpcomingBookingCard,
  RecentTripRow,
  BookingDetailModal,
} from '../components/BookingCards';
import { DriverBooking, PartnerTab } from '../types';

interface DriverDashboardScreenProps {
  onNavigateTab?: (tab: PartnerTab) => void;
}

export const DriverDashboardScreen: React.FC<DriverDashboardScreenProps> = ({
  onNavigateTab,
}) => {
  const { width } = useWindowDimensions();
  const isCompact = width < 360;

  const { driverProfile, application, toggleDuty } = useAuth();
  const {
    activeRide,
    pendingRequest,
    nearbyRequests,
    isAccepting,
    isInitialLoading,
    isRefreshing,
    fetchError,
    isOffline,
    wsConnected,
    locationPermission,
    notifications,
    unreadNotificationsCount,
    upcomingTrips,
    completedTrips,
    earningsStats,
    acceptBooking,
    declineBooking,
    completeRide,
    refreshDriverBookings,
    requestLocationPermission,
  } = useDriver();

  const [isNotifOpen, setIsNotifOpen] = useState(false);
  const [selectedDetailTrip, setSelectedDetailTrip] = useState<DriverBooking | null>(null);

  const isOnDuty = driverProfile?.isOnDuty ?? true;

  // Lightweight online radar pulse + availability activation animation
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const cardScaleAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (!isOnDuty) {
      pulseAnim.setValue(1);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1.55,
          duration: 1200,
          easing: Easing.out(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 200,
          useNativeDriver: true,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [isOnDuty]);

  const handleToggleDuty = async (next: boolean) => {
    Animated.sequence([
      Animated.timing(cardScaleAnim, { toValue: 0.985, duration: 90, useNativeDriver: true }),
      Animated.spring(cardScaleAnim, { toValue: 1, tension: 85, friction: 8, useNativeDriver: true }),
    ]).start();
    await toggleDuty(next);
  };

  const initials = (driverProfile?.name || 'DB')
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <View style={styles.container}>
      {/* Premium Sticky Header */}
      <View style={styles.header}>
        <DriverBeeLogo height={27} />

        <View style={styles.headerRight}>
          {/* Unread Notifications Bell */}
          <TouchableOpacity
            onPress={() => setIsNotifOpen(true)}
            style={styles.iconBtn}
            accessibilityLabel="Open driver notifications"
          >
            <Bell size={19} color="#0A0A0A" />
            {unreadNotificationsCount > 0 && (
              <View style={styles.unreadBadge}>
                <Text style={styles.unreadBadgeText}>
                  {Math.min(9, unreadNotificationsCount)}
                </Text>
              </View>
            )}
          </TouchableOpacity>

          {/* Driver Avatar -> Profile Tab */}
          <TouchableOpacity
            onPress={() => onNavigateTab?.('profile')}
            style={styles.avatarBtn}
            accessibilityLabel="Open driver profile"
          >
            {driverProfile?.photoUrl ? (
              <Image source={{ uri: driverProfile.photoUrl }} style={styles.avatarImg} />
            ) : (
              <Text style={styles.avatarInitials}>{initials}</Text>
            )}
            <View
              style={[
                styles.avatarStatusDot,
                { backgroundColor: isOnDuty ? '#10B981' : '#9CA3AF' },
              ]}
            />
          </TouchableOpacity>

          {/* Prominent Online/Offline Switch */}
          <View style={[styles.switchPill, isOnDuty ? styles.switchPillOn : styles.switchPillOff]}>
            <Text style={[styles.switchLabel, isOnDuty ? styles.switchLabelOn : styles.switchLabelOff]}>
              {isOnDuty ? 'ONLINE' : 'OFFLINE'}
            </Text>
            <Switch
              value={isOnDuty}
              onValueChange={handleToggleDuty}
              trackColor={{ false: '#D1D5DB', true: '#A7F3D0' }}
              thumbColor={isOnDuty ? '#059669' : '#6B7280'}
            />
          </View>
        </View>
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
        {/* Offline / Backend Error Banner */}
        {(isOffline || fetchError) && (
          <View style={styles.errorBanner}>
            <AlertTriangle size={16} color="#92400E" />
            <Text style={styles.errorBannerText}>
              {fetchError || 'Network offline. Reconnecting to dispatch server...'}
            </Text>
            <TouchableOpacity onPress={() => refreshDriverBookings(true)} style={styles.retryLink}>
              <Text style={styles.retryLinkText}>Retry</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Driver Verification CTA Banner when Aadhaar / DL verification is not yet approved */}
        {application?.status !== 'APPROVED' && driverProfile?.verificationStatus !== 'APPROVED' && (
          <TouchableOpacity
            style={[styles.errorBanner, { backgroundColor: '#FEF3C7', borderColor: '#F59E0B' }]}
            onPress={() => onNavigateTab?.('profile')}
            activeOpacity={0.85}
          >
            <ShieldCheck size={18} color="#B45309" />
            <Text style={[styles.errorBannerText, { color: '#78350F', fontWeight: '800' }]}>
              {!application
                ? 'Verification required: Submit your Aadhaar Card & Driving License to get approved.'
                : `Verification ${application.status.replace(/_/g, ' ')}: View Aadhaar & Driving License status.`}
            </Text>
            <View style={styles.retryLink}>
              <Text style={styles.retryLinkText}>{!application ? 'Apply' : 'View'}</Text>
            </View>
          </TouchableOpacity>
        )}

        {/* Active Ride Card when in-progress */}
        {activeRide && (
          <View style={styles.section}>
            <ActiveRideCard booking={activeRide} onComplete={() => completeRide(activeRide.id)} />
          </View>
        )}

        {/* 1. Prominent Availability Status Card */}
        <Animated.View
          style={[
            styles.availabilityCard,
            isOnDuty ? styles.availabilityOn : styles.availabilityOff,
            { transform: [{ scale: cardScaleAnim }] },
          ]}
        >
          <View style={styles.availTopRow}>
            <View style={styles.pulseWrapper}>
              {isOnDuty && (
                <Animated.View
                  style={[
                    styles.pulseRing,
                    {
                      transform: [{ scale: pulseAnim }],
                      opacity: pulseAnim.interpolate({
                        inputRange: [1, 1.55],
                        outputRange: [0.55, 0],
                      }),
                    },
                  ]}
                />
              )}
              <View
                style={[
                  styles.statusCoreDot,
                  { backgroundColor: isOnDuty ? '#10B981' : '#9CA3AF' },
                ]}
              />
            </View>

            <View style={{ flex: 1 }}>
              <Text style={[styles.availTitle, !isOnDuty && { color: '#1F2937' }]}>
                {isOnDuty ? 'You are Online & Receiving Rides' : 'You are Offline'}
              </Text>
              <Text style={[styles.availSub, !isOnDuty && { color: '#6B7280' }]}>
                {isOnDuty
                  ? `Nearby alerts active • ${driverProfile?.area || 'Warangal & Telangana'}`
                  : 'Go Online above to receive nearby customer ride alerts'}
              </Text>
            </View>
          </View>

          {/* Telemetry Status Chips Row */}
          <View style={styles.telemetryChipsRow}>
            <View style={[styles.chipBadge, isOffline ? styles.chipWarn : styles.chipNeutral]}>
              {isOffline ? (
                <WifiOff size={12} color="#B45309" />
              ) : (
                <Wifi size={12} color={wsConnected ? '#059669' : '#4B5563'} />
              )}
              <Text style={[styles.chipText, wsConnected && !isOffline && { color: '#047857' }]}>
                {isOffline ? 'Offline' : wsConnected ? 'Realtime WS' : 'Live Sync'}
              </Text>
            </View>

            <TouchableOpacity
              style={[
                styles.chipBadge,
                locationPermission === 'granted' ? styles.chipNeutral : styles.chipWarn,
              ]}
              onPress={locationPermission !== 'granted' ? requestLocationPermission : undefined}
              activeOpacity={locationPermission !== 'granted' ? 0.75 : 1}
            >
              <Navigation
                size={12}
                color={locationPermission === 'granted' ? '#059669' : '#B45309'}
              />
              <Text
                style={[
                  styles.chipText,
                  locationPermission === 'granted' ? { color: '#047857' } : { color: '#92400E' },
                ]}
              >
                {locationPermission === 'granted' ? 'GPS Ready' : 'Enable GPS →'}
              </Text>
            </TouchableOpacity>

            <View style={styles.chipBadge}>
              <MapPin size={12} color="#374151" />
              <Text style={styles.chipText} numberOfLines={1}>
                {(driverProfile?.area || 'Telangana & AP').split('&')[0].trim()}
              </Text>
            </View>
          </View>
        </Animated.View>

        {/* 2. Nearby Booking Requests Section (Most Prominent Action Feed) */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <View style={styles.sectionTitleGroup}>
              <View style={[styles.yellowAccentBar]} />
              <Text style={styles.sectionTitle}>Nearby Ride Requests</Text>
              {nearbyRequests.length > 0 && (
                <View style={styles.countPill}>
                  <Text style={styles.countPillText}>{nearbyRequests.length}</Text>
                </View>
              )}
            </View>
            <TouchableOpacity onPress={() => onNavigateTab?.('bookings')}>
              <Text style={styles.linkAction}>View feed →</Text>
            </TouchableOpacity>
          </View>

          {isInitialLoading ? (
            <View style={styles.loadingCard}>
              <ActivityIndicator size="small" color="#F59E0B" />
              <Text style={styles.loadingText}>Checking nearby customer requests...</Text>
            </View>
          ) : !isOnDuty ? (
            <View style={styles.emptyNoticeCard}>
              <Text style={styles.emptyNoticeTitle}>Dispatch Alerts Paused</Text>
              <Text style={styles.emptyNoticeSub}>
                Switch to Online in the header to immediately receive nearby ride alerts.
              </Text>
            </View>
          ) : activeRide ? (
            <View style={styles.emptyNoticeCard}>
              <ShieldCheck size={20} color="#059669" />
              <Text style={styles.emptyNoticeTitle}>Busy on Active Ride #{activeRide.id}</Text>
              <Text style={styles.emptyNoticeSub}>
                New dispatch offers pause automatically until you complete the current trip.
              </Text>
            </View>
          ) : nearbyRequests.length === 0 ? (
            <View style={styles.emptyNoticeCard}>
              <Car size={24} color="#F59E0B" />
              <Text style={styles.emptyNoticeTitle}>Scanning Within Radius...</Text>
              <Text style={styles.emptyNoticeSub}>
                Listening for customer requests near you. New trips pop up automatically with payout and pickup distance.
              </Text>
            </View>
          ) : (
            <View style={{ gap: 12 }}>
              {nearbyRequests.map((req) => (
                <NearbyBookingCard
                  key={req.id}
                  booking={req}
                  isAccepting={isAccepting}
                  onAccept={acceptBooking}
                  onDecline={declineBooking}
                />
              ))}
            </View>
          )}
        </View>

        {/* 3. Premium Earnings Overview Card (100% Backend-Derived) */}
        <View style={styles.section}>
          <View style={styles.earningsCard}>
            <View style={styles.earningsTopRow}>
              <View>
                <Text style={styles.earningsLabel}>TODAY'S EARNINGS</Text>
                <Text style={styles.earningsHero}>
                  ₹{earningsStats.todayEarnings.toLocaleString('en-IN')}
                </Text>
              </View>
              <TouchableOpacity
                style={styles.historyBtn}
                onPress={() => onNavigateTab?.('earnings')}
                activeOpacity={0.85}
              >
                <Wallet size={14} color="#0A0A0A" />
                <Text style={styles.historyBtnText}>Earnings History</Text>
                <ChevronRight size={14} color="#0A0A0A" />
              </TouchableOpacity>
            </View>

            {/* 4-Metric Responsive Grid */}
            <View style={[styles.kpiGrid, isCompact && { gap: 8 }]}>
              <View style={styles.kpiItem}>
                <Text style={styles.kpiVal}>{earningsStats.completedTotalCount}</Text>
                <Text style={styles.kpiKey}>Completed Trips</Text>
              </View>
              <View style={styles.kpiDivider} />
              <View style={styles.kpiItem}>
                <Text style={styles.kpiVal}>{upcomingTrips.length}</Text>
                <Text style={styles.kpiKey}>Upcoming</Text>
              </View>
              <View style={styles.kpiDivider} />
              <View style={styles.kpiItem}>
                <View style={styles.ratingInline}>
                  <Star size={14} color="#FBBF24" fill="#FBBF24" />
                  <Text style={styles.kpiVal}>{Number(driverProfile?.rating || 4.95).toFixed(2)}</Text>
                </View>
                <Text style={styles.kpiKey}>Rating</Text>
              </View>
            </View>

            {/* Weekly Earnings Preview Strip */}
            <TouchableOpacity
              style={styles.weeklyStrip}
              onPress={() => onNavigateTab?.('earnings')}
              activeOpacity={0.85}
            >
              <Text style={styles.weeklyLabel}>This Week Payout</Text>
              <View style={styles.weeklyRight}>
                <Text style={styles.weeklyAmount}>
                  ₹{earningsStats.weeklyEarnings.toLocaleString('en-IN')}
                </Text>
                <ChevronRight size={15} color="#9CA3AF" />
              </View>
            </TouchableOpacity>
          </View>
        </View>

        {/* 4. Upcoming Bookings Section */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <View style={styles.sectionTitleGroup}>
              <View style={styles.yellowAccentBar} />
              <Text style={styles.sectionTitle}>Upcoming Bookings ({upcomingTrips.length})</Text>
            </View>
            {upcomingTrips.length > 0 && (
              <TouchableOpacity onPress={() => onNavigateTab?.('bookings')}>
                <Text style={styles.linkAction}>All →</Text>
              </TouchableOpacity>
            )}
          </View>

          {upcomingTrips.length === 0 ? (
            <View style={styles.emptyCard}>
              <Calendar size={26} color="#9CA3AF" />
              <Text style={styles.emptyCardTitle}>No upcoming scheduled rides</Text>
              <Text style={styles.emptyCardSub}>
                Accepted scheduled pickups will appear here with direct map navigation.
              </Text>
            </View>
          ) : (
            <View style={{ gap: 10 }}>
              {upcomingTrips.slice(0, 3).map((trip) => (
                <UpcomingBookingCard
                  key={trip.id}
                  trip={trip}
                  onViewDetails={setSelectedDetailTrip}
                />
              ))}
            </View>
          )}
        </View>

        {/* 5. Recent Trips Section */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <View style={styles.sectionTitleGroup}>
              <View style={styles.yellowAccentBar} />
              <Text style={styles.sectionTitle}>Recent Trips</Text>
            </View>
            {completedTrips.length > 0 && (
              <TouchableOpacity onPress={() => onNavigateTab?.('bookings')}>
                <Text style={styles.linkAction}>History →</Text>
              </TouchableOpacity>
            )}
          </View>

          {completedTrips.length === 0 ? (
            <View style={styles.emptyCard}>
              <CheckCircle2 size={26} color="#9CA3AF" />
              <Text style={styles.emptyCardTitle}>No completed rides yet</Text>
              <Text style={styles.emptyCardSub}>
                Your completed trips and 85% partner earnings will be listed here.
              </Text>
            </View>
          ) : (
            <View style={{ gap: 10 }}>
              {completedTrips.slice(0, 4).map((trip) => (
                <RecentTripRow
                  key={trip.id}
                  trip={trip}
                  onPress={setSelectedDetailTrip}
                />
              ))}
            </View>
          )}
        </View>
      </ScrollView>

      {/* Live Incoming Ride Request Alert Overlay */}
      <IncomingJobModal
        booking={pendingRequest}
        isAccepting={isAccepting}
        onAccept={() => pendingRequest && acceptBooking(pendingRequest.id)}
        onDecline={() => pendingRequest && declineBooking(pendingRequest.id)}
      />

      {/* Upcoming / Completed Trip Details Sheet */}
      <BookingDetailModal
        booking={selectedDetailTrip}
        onClose={() => setSelectedDetailTrip(null)}
      />

      {/* Unread Driver Notifications Modal */}
      <Modal
        visible={isNotifOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setIsNotifOpen(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.notifSheet}>
            <View style={styles.notifHeader}>
              <Text style={styles.notifTitle}>Partner Notifications</Text>
              <TouchableOpacity onPress={() => setIsNotifOpen(false)} style={styles.closeIconBtn}>
                <X size={20} color="#111827" />
              </TouchableOpacity>
            </View>
            <ScrollView contentContainerStyle={{ gap: 8, paddingBottom: 24 }}>
              {notifications.length === 0 ? (
                <Text style={styles.emptyNotifText}>No notifications right now.</Text>
              ) : (
                notifications.map((n) => (
                  <View key={n.id} style={styles.notifCard}>
                    <CheckCircle2 size={16} color="#D97706" />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.notifItemTitle}>{n.title}</Text>
                      <Text style={styles.notifItemBody}>{n.message}</Text>
                    </View>
                  </View>
                ))
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>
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
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 12,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: '#F3F4F6',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  unreadBadge: {
    position: 'absolute',
    top: 4,
    right: 4,
    minWidth: 15,
    height: 15,
    borderRadius: 8,
    backgroundColor: '#EF4444',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
  },
  unreadBadgeText: {
    color: '#FFFFFF',
    fontSize: 9,
    fontWeight: '900',
  },
  avatarBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#FBBF24',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  avatarImg: {
    width: 36,
    height: 36,
    borderRadius: 18,
  },
  avatarInitials: {
    fontSize: 13,
    fontWeight: '900',
    color: '#0A0A0A',
  },
  avatarStatusDot: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 10,
    height: 10,
    borderRadius: 5,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },
  switchPill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 9,
    paddingRight: 2,
    paddingVertical: 1,
    borderRadius: 999,
    borderWidth: 1,
    gap: 4,
  },
  switchPillOn: {
    backgroundColor: '#ECFDF5',
    borderColor: '#A7F3D0',
  },
  switchPillOff: {
    backgroundColor: '#F3F4F6',
    borderColor: '#E5E7EB',
  },
  switchLabel: {
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 0.4,
  },
  switchLabelOn: {
    color: '#047857',
  },
  switchLabelOff: {
    color: '#6B7280',
  },
  scroll: {
    paddingTop: 14,
    paddingBottom: 32,
  },
  errorBanner: {
    marginHorizontal: 16,
    marginBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FFFBEB',
    borderWidth: 1,
    borderColor: '#FDE68A',
    borderRadius: 14,
    padding: 12,
  },
  errorBannerText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
    color: '#78350F',
  },
  retryLink: {
    backgroundColor: '#FBBF24',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  retryLinkText: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#0A0A0A',
  },
  section: {
    paddingHorizontal: 16,
    marginBottom: 18,
  },
  availabilityCard: {
    marginHorizontal: 16,
    marginBottom: 18,
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 2,
  },
  availabilityOn: {
    backgroundColor: '#FFFFFF',
    borderColor: '#A7F3D0',
  },
  availabilityOff: {
    backgroundColor: '#FFFFFF',
    borderColor: '#E5E7EB',
  },
  availTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 12,
  },
  pulseWrapper: {
    width: 24,
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pulseRing: {
    position: 'absolute',
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#10B981',
  },
  statusCoreDot: {
    width: 11,
    height: 11,
    borderRadius: 6,
  },
  availTitle: {
    fontSize: 15,
    fontWeight: '900',
    color: '#065F46',
  },
  availSub: {
    fontSize: 12,
    color: '#047857',
    marginTop: 2,
  },
  telemetryChipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  chipBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: '#F3F4F6',
  },
  chipNeutral: {
    backgroundColor: '#F3F4F6',
  },
  chipWarn: {
    backgroundColor: '#FFFBEB',
    borderWidth: 1,
    borderColor: '#FDE68A',
  },
  chipText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#374151',
    maxWidth: 130,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  sectionTitleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  yellowAccentBar: {
    width: 4,
    height: 16,
    borderRadius: 2,
    backgroundColor: '#FBBF24',
  },
  sectionTitle: {
    fontSize: 15.5,
    fontWeight: '900',
    color: '#0A0A0A',
  },
  countPill: {
    backgroundColor: '#0A0A0A',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 999,
  },
  countPillText: {
    fontSize: 11,
    fontWeight: '900',
    color: '#FBBF24',
  },
  linkAction: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#B45309',
  },
  loadingCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  loadingText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#4B5563',
  },
  emptyNoticeCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    padding: 18,
    alignItems: 'center',
    gap: 6,
  },
  emptyNoticeTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#111827',
  },
  emptyNoticeSub: {
    fontSize: 12,
    color: '#6B7280',
    textAlign: 'center',
    lineHeight: 17,
  },
  earningsCard: {
    backgroundColor: '#0A0A0A',
    borderRadius: 22,
    padding: 18,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.16,
    shadowRadius: 16,
    elevation: 6,
  },
  earningsTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  earningsLabel: {
    fontSize: 10.5,
    fontWeight: '800',
    color: '#9CA3AF',
    letterSpacing: 0.7,
  },
  earningsHero: {
    fontSize: 30,
    fontWeight: '900',
    color: '#FBBF24',
    marginTop: 2,
  },
  historyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#FBBF24',
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: 12,
  },
  historyBtnText: {
    fontSize: 11.5,
    fontWeight: '900',
    color: '#0A0A0A',
  },
  kpiGrid: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#161B26',
    borderRadius: 14,
    paddingVertical: 12,
    paddingHorizontal: 8,
    marginBottom: 12,
  },
  kpiItem: {
    flex: 1,
    alignItems: 'center',
  },
  kpiDivider: {
    width: 1,
    height: 28,
    backgroundColor: '#2A3140',
  },
  kpiVal: {
    fontSize: 16,
    fontWeight: '900',
    color: '#FFFFFF',
  },
  kpiKey: {
    fontSize: 10.5,
    fontWeight: '600',
    color: '#9CA3AF',
    marginTop: 2,
  },
  ratingInline: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  weeklyStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#232936',
  },
  weeklyLabel: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#D1D5DB',
  },
  weeklyRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  weeklyAmount: {
    fontSize: 14,
    fontWeight: '900',
    color: '#FFFFFF',
  },
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    padding: 22,
    alignItems: 'center',
    gap: 6,
  },
  emptyCardTitle: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#1F2937',
  },
  emptyCardSub: {
    fontSize: 12,
    color: '#6B7280',
    textAlign: 'center',
    lineHeight: 17,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(10,10,10,0.6)',
    justifyContent: 'flex-end',
  },
  notifSheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: '72%',
    padding: 18,
  },
  notifHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  notifTitle: {
    fontSize: 16,
    fontWeight: '900',
    color: '#0A0A0A',
  },
  closeIconBtn: {
    padding: 6,
    borderRadius: 999,
    backgroundColor: '#F3F4F6',
  },
  emptyNotifText: {
    textAlign: 'center',
    color: '#6B7280',
    paddingVertical: 30,
  },
  notifCard: {
    flexDirection: 'row',
    gap: 10,
    padding: 12,
    borderRadius: 12,
    backgroundColor: '#FFFBEB',
    borderWidth: 1,
    borderColor: '#FDE68A',
  },
  notifItemTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0A0A0A',
  },
  notifItemBody: {
    fontSize: 12,
    color: '#4B5563',
    marginTop: 2,
  },
});
