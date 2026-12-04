import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  AppState,
  Animated,
  Easing,
  Linking,
} from 'react-native';
import {
  Navigation,
  Car,
  Compass,
  ArrowRight,
} from 'lucide-react-native';
import Svg, { Circle } from 'react-native-svg';
import { Header } from '../components/Header';
import { BookingCard } from '../components/BookingCard';
import { HowDriverBeeWorks } from '../components/HowDriverBeeWorks';
import { FoundersSection } from '../components/FoundersSection';
import { FaqSection } from '../components/FaqSection';
import { FooterSection } from '../components/FooterSection';
import { BookingModal } from '../components/BookingModal';
import { MyBookingsDrawer } from '../components/MyBookingsDrawer';
import { LocationModal } from '../components/LocationModal';
import { LocationPickerModal } from '../components/LocationPickerModal';
import { ComingSoonModal } from '../components/ComingSoonModal';
import { EmailReceiptModal } from '../components/EmailReceiptModal';
import { AuthModal } from '../components/AuthModal';
import { NotificationsModal } from '../components/NotificationsModal';
import { BookingState } from '../types';
import { detectAccurateLocation, isWarangalLocation, isWithinAndhraOrTelangana } from '../utils/location';
import { useAuth } from '../context/AuthContext';
import { useBookings } from '../context/BookingContext';
import { apiRequest } from '../services/apiClient';

interface HomeScreenProps {
  onNavigateBookings?: () => void;
}

const POPULAR_SERVICES = [
  {
    id: 'city',
    title: 'Local Ride',
    sub: 'From ₹199 • City & Hourly',
    icon: Car,
    bg: '#FEF3C7',
    color: '#B45309',
  },
  {
    id: 'outside',
    title: 'Outstation Ride',
    sub: 'TS & AP Intercity Trips',
    icon: Compass,
    bg: '#EFF6FF',
    color: '#1D4ED8',
  },
];

export const HomeScreen: React.FC<HomeScreenProps> = ({ onNavigateBookings }) => {
  const { user, profile } = useAuth();
  const { bookings } = useBookings();

  const [selectedCity, setSelectedCity] = useState('Warangal, Telangana');
  const tomorrow = new Date(Date.now() + 86400000).toISOString().split('T')[0];

  const [bookingState, setBookingState] = useState<BookingState>({
    tripType: 'city',
    duration: 2,
    scheduleType: 'later',
    date: tomorrow,
    time: '10:30 AM',
    carType: 'sedan',
    vehicleCategory: 'sedan',
    transmission: 'automatic',
    passengerType: 'self',
    pickupAddress: 'Warangal, Telangana',
    pickupLat: 17.9689,
    pickupLng: 79.5941,
    dropAddress: '',
    dropLat: 17.9985,
    dropLng: 79.5612,
  });

  const updateBookingState = (updates: Partial<BookingState>) => {
    setBookingState((prev) => ({ ...prev, ...updates }));
  };

  // Modals
  const [isBookingModalOpen, setIsBookingModalOpen] = useState(false);
  const [isBookingsDrawerOpen, setIsBookingsDrawerOpen] = useState(false);
  const [isLocationModalOpen, setIsLocationModalOpen] = useState(false);
  const [isLocationPickerOpen, setIsLocationPickerOpen] = useState(false);
  const [locationPickerFocus, setLocationPickerFocus] = useState<'pickup' | 'drop'>('drop');
  const [isComingSoonModalOpen, setIsComingSoonModalOpen] = useState(false);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const [unreadNotifications, setUnreadNotifications] = useState(0);
  const [selectedReceiptId, setSelectedReceiptId] = useState<string | null>(null);
  const [isReceiptModalOpen, setIsReceiptModalOpen] = useState(false);
  const [isAutoPinpointing, setIsAutoPinpointing] = useState(true);
  const [gpsMeta, setGpsMeta] = useState<{ lat: number; lon: number; accuracy?: number | null } | null>(null);

  // Smooth 60fps staggered entrance & ambient floating animations on app launch
  const ambientPulse = useRef(new Animated.Value(1)).current;
  const headerAnim = useRef(new Animated.Value(0)).current;
  const heroAnim = useRef(new Animated.Value(0)).current;
  const cardAnim = useRef(new Animated.Value(0)).current;
  const servicesAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(ambientPulse, {
          toValue: 1.07,
          duration: 3200,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(ambientPulse, {
          toValue: 1,
          duration: 3200,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ])
    ).start();

    Animated.sequence([
      Animated.delay(350),
      Animated.stagger(110, [
        Animated.timing(headerAnim, {
          toValue: 1,
          duration: 420,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(heroAnim, {
          toValue: 1,
          duration: 460,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.spring(cardAnim, {
          toValue: 1,
          tension: 62,
          friction: 9,
          useNativeDriver: true,
        }),
        Animated.timing(servicesAnim, {
          toValue: 1,
          duration: 460,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      ]),
    ]).start();
  }, []);

  const pinpointCurrentLocation = async () => {
    setIsAutoPinpointing(true);
    try {
      const gps = await detectAccurateLocation();
      if (!gps.gpsFixed) return;
      if (gps.cityName) setSelectedCity(gps.cityName);
      setGpsMeta(gps.coords);
      setBookingState((prev) => ({
        ...prev,
        pickupAddress: gps.formattedAddress || gps.cityName,
        pickupLat: gps.coords.lat,
        pickupLng: gps.coords.lon,
      }));
    } finally {
      setIsAutoPinpointing(false);
    }
  };

  // Auto-pinpoint customer's exact current GPS location on launch & when returning from Settings
  useEffect(() => {
    pinpointCurrentLocation();
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        pinpointCurrentLocation();
      }
    });
    return () => {
      sub.remove();
    };
  }, []);

  useEffect(() => {
    const loadNotifs = async () => {
      try {
        const uId = profile?.id || 'cust-demo-1';
        const { ok, data } = await apiRequest(`/api/notifications?userId=${encodeURIComponent(uId)}&role=customer`);
        if (ok && data?.success) setUnreadNotifications(data.unreadCount || 0);
      } catch {}
    };
    loadNotifs();
    const t = setInterval(loadNotifs, 8000);
    return () => clearInterval(t);
  }, [profile?.id]);

  const activeBooking = bookings.find((b) =>
    [
      'pending',
      'REQUESTED',
      'SEARCHING_DRIVER',
      'assigned',
      'DRIVER_ASSIGNED',
      'accepted',
      'DRIVER_ACCEPTED',
      'DRIVER_ARRIVING',
      'DRIVER_ARRIVED',
      'DRIVER_AT_PICKUP',
      'OTP_VERIFIED',
      'RIDE_STARTED',
      'RIDE_IN_PROGRESS',
      'active',
    ].includes(b.status)
  );

  const handleBookNow = () => {
    if (!user) {
      setIsAuthModalOpen(true);
      return;
    }
    const inServiceArea =
      isWarangalLocation(selectedCity) ||
      isWarangalLocation(bookingState.pickupAddress || '') ||
      isWithinAndhraOrTelangana(bookingState.pickupLat, bookingState.pickupLng);
    if (!inServiceArea) {
      setIsComingSoonModalOpen(true);
      return;
    }
    setIsBookingModalOpen(true);
  };

  const handleOpenReceipt = (id: string) => {
    setSelectedReceiptId(id);
    setIsReceiptModalOpen(true);
  };

  const handleSwitchToWarangal = () => {
    setSelectedCity('Warangal, Telangana');
    updateBookingState({
      pickupAddress: 'Warangal, Telangana',
      pickupLat: 17.9689,
      pickupLng: 79.5941,
    });
    setIsComingSoonModalOpen(false);
  };

  const handlePopularServicePress = (serviceId: string) => {
    if (serviceId === 'outside') {
      updateBookingState({ tripType: 'outside', duration: 8, outstationDays: 1, outstationPrice: 1500 });
    } else {
      updateBookingState({ tripType: 'city' });
    }
    handleBookNow();
  };

  return (
    <View style={styles.container}>
      {/* Soft ambient warm circular background accent matching driverbee.in */}
      <Animated.View
        style={[styles.ambientRings, { transform: [{ scale: ambientPulse }] }]}
        pointerEvents="none"
      >
        <Svg width={280} height={280} viewBox="0 0 280 280" fill="none">
          <Circle cx="200" cy="110" r="110" stroke="#FEF3C7" strokeWidth="26" opacity={0.75} />
          <Circle cx="200" cy="110" r="64" stroke="#FEF9C3" strokeWidth="18" opacity={0.65} />
        </Svg>
      </Animated.View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll}>
        {/* Minimal Clean Top Header */}
        <Animated.View
          style={{
            opacity: headerAnim,
            transform: [
              {
                translateY: headerAnim.interpolate({
                  inputRange: [0, 1],
                  outputRange: [-14, 0],
                }),
              },
            ],
          }}
        >
          <Header
            selectedCity={selectedCity}
            onOpenLocationModal={() => setIsLocationModalOpen(true)}
            onOpenAuth={() => setIsAuthModalOpen(true)}
            onOpenProfile={() => setIsAuthModalOpen(true)}
            onOpenNotifications={() => setIsNotificationsOpen(true)}
            unreadNotificationsCount={unreadNotifications}
          />
        </Animated.View>

        {/* Hero Heading & Tagline matching driverbee.in screenshot */}
        <Animated.View
          style={[
            styles.heroTitleBlock,
            {
              opacity: heroAnim,
              transform: [
                {
                  translateY: heroAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: [18, 0],
                  }),
                },
              ],
            },
          ]}
        >
          <Text style={styles.heroMainTitle}>Book Your Driver</Text>
          <Text style={styles.heroSubtitle}>Your car. Your route. Your driver.</Text>
        </Animated.View>

        {/* Active Ride Quick Banner */}
        {activeBooking && (
          <TouchableOpacity
            style={styles.activeRideBanner}
            onPress={() => onNavigateBookings?.()}
            activeOpacity={0.88}
          >
            <View style={styles.activeRideDot} />
            <View style={{ flex: 1 }}>
              <Text style={styles.activeRideTitle}>
                Active Ride #{activeBooking.id} • {activeBooking.status.replace(/_/g, ' ')}
              </Text>
              <Text style={styles.activeRideSub} numberOfLines={1}>
                {activeBooking.rideOtp ? `Ride PIN: ${activeBooking.rideOtp} • ` : ''}
                Tap to track live driver & ETA
              </Text>
            </View>
            <Navigation size={16} color="#FFFFFF" />
          </TouchableOpacity>
        )}

        {/* Main Floating Booking Card */}
        <Animated.View
          style={{
            opacity: cardAnim,
            transform: [
              {
                translateY: cardAnim.interpolate({
                  inputRange: [0, 1],
                  outputRange: [26, 0],
                }),
              },
              {
                scale: cardAnim.interpolate({
                  inputRange: [0, 1],
                  outputRange: [0.97, 1],
                }),
              },
            ],
          }}
        >
          <BookingCard
            bookingState={bookingState}
            updateBookingState={updateBookingState}
            onBookNow={handleBookNow}
            selectedCity={selectedCity}
            onSwitchToWarangal={handleSwitchToWarangal}
            onOpenLocationPicker={(focus) => {
              setLocationPickerFocus(focus);
              setIsLocationPickerOpen(true);
            }}
            isAutoPinpointing={isAutoPinpointing}
            initialGpsMeta={gpsMeta}
          />
        </Animated.View>

        {/* Popular Services section below card */}
        <Animated.View
          style={[
            styles.popularSection,
            {
              opacity: servicesAnim,
              transform: [
                {
                  translateY: servicesAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: [22, 0],
                  }),
                },
              ],
            },
          ]}
        >
          <Text style={styles.popularHeading}>Popular Services</Text>
          <View style={styles.popularGrid}>
            {POPULAR_SERVICES.map((svc) => {
              const Icon = svc.icon;
              return (
                <TouchableOpacity
                  key={svc.id}
                  style={styles.popularCard}
                  onPress={() => handlePopularServicePress(svc.id)}
                  activeOpacity={0.85}
                >
                  <View style={[styles.popularIconBox, { backgroundColor: svc.bg }]}>
                    <Icon size={18} color={svc.color} />
                  </View>
                  <Text style={styles.popularCardTitle}>{svc.title}</Text>
                  <View style={styles.popularFooterRow}>
                    <Text style={styles.popularCardSub} numberOfLines={1}>{svc.sub}</Text>
                    <ArrowRight size={13} color="#737373" />
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>
        </Animated.View>

        {/* Informational Sections below Popular Services */}
        <HowDriverBeeWorks onBookClick={handleBookNow} />
        <FoundersSection
          onJoinDriver={() => {
            Linking.openURL('https://driverbee.in/join-as-driver').catch(() => {});
          }}
        />
        <FaqSection />
        <FooterSection />
      </ScrollView>

      {/* Modals */}
      <BookingModal
        isOpen={isBookingModalOpen}
        onClose={() => setIsBookingModalOpen(false)}
        bookingState={bookingState}
        selectedCity={selectedCity}
        onConfirmSuccess={() => {}}
        onOpenReceipt={handleOpenReceipt}
      />

      <MyBookingsDrawer
        isOpen={isBookingsDrawerOpen}
        onClose={() => setIsBookingsDrawerOpen(false)}
        onOpenReceipt={handleOpenReceipt}
      />

      <LocationPickerModal
        isOpen={isLocationPickerOpen}
        initialFocus={locationPickerFocus}
        userId={profile?.id}
        pickupAddress={bookingState.pickupAddress || selectedCity}
        pickupCoords={{
          lat: bookingState.pickupLat ?? 17.9689,
          lng: bookingState.pickupLng ?? 79.5941,
        }}
        dropAddress={bookingState.dropAddress || ''}
        dropCoords={{
          lat: bookingState.dropLat ?? 17.9985,
          lng: bookingState.dropLng ?? 79.5612,
        }}
        onConfirmLocations={(res) => {
          updateBookingState({
            pickupAddress: res.pickupAddress,
            pickupLat: res.pickupLat,
            pickupLng: res.pickupLng,
            dropAddress: res.dropAddress,
            dropLat: res.dropLat,
            dropLng: res.dropLng,
          });
        }}
        onClose={() => setIsLocationPickerOpen(false)}
      />

      <LocationModal
        isOpen={isLocationModalOpen}
        onClose={() => setIsLocationModalOpen(false)}
        selectedCity={selectedCity}
        onSelectCity={(city) => {
          setSelectedCity(city);
          updateBookingState({ pickupAddress: city });
        }}
        onDetectLocation={() => {
          pinpointCurrentLocation();
        }}
      />

      <ComingSoonModal
        isOpen={isComingSoonModalOpen}
        onClose={() => setIsComingSoonModalOpen(false)}
        selectedCity={selectedCity}
        onSwitchToWarangal={handleSwitchToWarangal}
      />

      <EmailReceiptModal
        isOpen={isReceiptModalOpen}
        onClose={() => setIsReceiptModalOpen(false)}
        bookingId={selectedReceiptId}
      />

      <AuthModal isOpen={isAuthModalOpen} onClose={() => setIsAuthModalOpen(false)} />
      <NotificationsModal
        isOpen={isNotificationsOpen}
        onClose={() => setIsNotificationsOpen(false)}
        userId={profile?.id}
        role="customer"
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FAFAFA',
    position: 'relative',
  },
  ambientRings: {
    position: 'absolute',
    top: -10,
    right: -30,
    zIndex: 0,
  },
  scroll: {
    paddingBottom: 24,
  },
  heroTitleBlock: {
    paddingHorizontal: 18,
    paddingTop: 6,
    paddingBottom: 4,
  },
  heroMainTitle: {
    fontSize: 30,
    fontWeight: '900',
    color: '#0A0A0A',
    letterSpacing: -0.9,
    lineHeight: 35,
  },
  heroSubtitle: {
    fontSize: 14,
    fontWeight: '500',
    color: '#525252',
    marginTop: 4,
    letterSpacing: -0.2,
  },
  activeRideBanner: {
    marginHorizontal: 16,
    marginTop: 10,
    backgroundColor: '#059669',
    borderRadius: 16,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  activeRideDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#FDE047',
  },
  activeRideTitle: {
    fontSize: 12.5,
    fontWeight: '900',
    color: '#FFFFFF',
  },
  activeRideSub: {
    fontSize: 11,
    color: '#D1FAE5',
    marginTop: 1,
  },
  popularSection: {
    paddingHorizontal: 16,
    marginTop: 22,
    marginBottom: 8,
  },
  popularHeading: {
    fontSize: 16.5,
    fontWeight: '800',
    color: '#171717',
    textAlign: 'center',
    marginBottom: 14,
  },
  popularGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  popularCard: {
    width: '48.4%',
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#E5E5E5',
    padding: 13,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 8,
    elevation: 1,
  },
  popularIconBox: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  popularCardTitle: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#171717',
  },
  popularFooterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 3,
    gap: 4,
  },
  popularCardSub: {
    fontSize: 11,
    color: '#737373',
    flex: 1,
  },
});
