import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  Modal,
  TouchableOpacity,
  TextInput,
  StyleSheet,
  ScrollView,
  Image,
  Linking,
  ActivityIndicator,
  Alert,
  Platform,
} from 'react-native';
import {
  X,
  MapPin,
  Car,
  Clock,
  Navigation,
  CheckCircle2,
  Phone,
  ShieldCheck,
  User,
  AlertCircle,
  FileText,
  Share2,
  ShieldAlert,
  Star,
  Plus,
  Trash2,
  Tag,
  Check,
  MessageCircle,
  KeyRound,
  RefreshCw,
} from 'lucide-react-native';
import { BookingState, BookingRecord, formatDisplayDate, Driver } from '../types';
import { COLORS, SHADOWS } from '../constants/theme';
import { useAuth } from '../context/AuthContext';
import { useBookings } from '../context/BookingContext';
import { apiRequest, getBaseUrl } from '../services/apiClient';
import { RadarSearchVisual } from './RadarSearchVisual';
import { RouteMapPreview } from './RouteMapPreview';
import { RideChatModal } from './RideChatModal';
import { detectAccurateLocation } from '../utils/location';

interface BookingModalProps {
  isOpen: boolean;
  onClose: () => void;
  bookingState: BookingState;
  selectedCity?: string;
  onConfirmSuccess: (bookingId: string) => void;
  onOpenReceipt?: (bookingId: string) => void;
}

const getCityLandmarks = (city?: string): string[] => {
  const c = (city || '').toLowerCase();
  if (c.includes('hyderabad') || c.includes('secunderabad')) {
    return [
      'Gachibowli, Hyderabad',
      'Hitec City, Hyderabad',
      'Secunderabad Railway Station',
      'Banjara Hills, Hyderabad',
      'Jubilee Hills, Hyderabad',
      'Shamshabad Airport Terminal',
    ];
  }
  if (c.includes('vijayawada')) {
    return [
      'Benz Circle, Vijayawada',
      'Vijayawada Railway Station',
      'MG Road, Vijayawada',
      'Gannavaram Airport Road',
      'Auto Nagar, Vijayawada',
    ];
  }
  if (c.includes('visakhapatnam') || c.includes('vizag')) {
    return [
      'Siripuram Junction, Vizag',
      'RTC Complex, Visakhapatnam',
      'Beach Road, Visakhapatnam',
      'MVP Colony, Visakhapatnam',
      'Gajuwaka Junction, Vizag',
    ];
  }
  if (c.includes('guntur')) {
    return [
      'Lodge Center, Guntur',
      'Guntur Railway Station',
      'Lakshmipuram, Guntur',
      'Arundelpet, Guntur',
    ];
  }
  if (c.includes('tirupati')) {
    return [
      'Alipiri Toll Gate, Tirupati',
      'Tirupati Central Bus Station',
      'Tirupati Railway Station',
    ];
  }
  return [
    'Hanamkonda Bus Station, Warangal',
    'Kazipet Railway Junction, Warangal',
    'Kakatiya University Gate, Hanamkonda',
    'Nakkalagutta Circle, Hanamkonda',
    'Subedari, Hanamkonda',
  ];
};

export const BookingModal: React.FC<BookingModalProps> = ({
  isOpen,
  onClose,
  bookingState,
  selectedCity = 'Warangal, Telangana',
  onConfirmSuccess,
  onOpenReceipt,
}) => {
  const { profile, familyMembers } = useAuth();
  const { createBooking, cancelBooking, drivers } = useBookings();

  const [pickupAddress, setPickupAddress] = useState(bookingState.pickupAddress || selectedCity || 'Warangal, Telangana');
  const [dropAddress, setDropAddress] = useState(
    bookingState.dropAddress ||
      (bookingState.tripType === 'outside' && bookingState.outstationDestinationName
        ? `${bookingState.outstationDestinationName}, ${bookingState.outstationDistrict || ''}`
        : 'City Center, Warangal')
  );
  const [passengerType, setPassengerType] = useState<'self' | 'family'>('self');
  const [selectedFamilyMember, setSelectedFamilyMember] = useState<string>(
    familyMembers.length > 0 ? familyMembers[0].name : ''
  );
  const [carModel, setCarModel] = useState('Honda City / Luxury Sedan');
  const [carPlate, setCarPlate] = useState('TS-03-MJ-4412');
  const [paymentMethod, setPaymentMethod] = useState<'cash' | 'upi' | 'wallet'>('upi');
  const [notes, setNotes] = useState('');
  const [isLocating, setIsLocating] = useState(false);
  const [gpsPickupLat, setGpsPickupLat] = useState<number | undefined>(bookingState.pickupLat);
  const [gpsPickupLng, setGpsPickupLng] = useState<number | undefined>(bookingState.pickupLng);

  // Flow states: 'form' | 'searching' | 'no_driver' | 'confirmed'
  const [step, setStep] = useState<'form' | 'searching' | 'no_driver' | 'confirmed'>('form');
  const [confirmedBookingId, setConfirmedBookingId] = useState<string | null>(null);
  const [liveBooking, setLiveBooking] = useState<Partial<BookingRecord> | null>(null);
  const [assignedDriver, setAssignedDriver] = useState<Driver | null>(null);
  const [liveRideStatus, setLiveRideStatus] = useState<string>('SEARCHING_DRIVER');
  const [rideOtp, setRideOtp] = useState<string | null>(null);
  const [driverEta, setDriverEta] = useState<number>(6);
  const [driverCoords, setDriverCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [isChatOpen, setIsChatOpen] = useState(false);

  // Multi-stop state
  const [stops, setStops] = useState<string[]>([]);
  const [newStopInput, setNewStopInput] = useState('');
  const [showAddStop, setShowAddStop] = useState(false);

  // Promo coupon state
  const [promoCode, setPromoCode] = useState(bookingState.promoCode || '');
  const [appliedPromo, setAppliedPromo] = useState<string | null>(bookingState.promoCode || null);
  const [discountAmount, setDiscountAmount] = useState(bookingState.promoCode ? 50 : 0);

  // 5-Star Categorized Rating State
  const [showRatingModal, setShowRatingModal] = useState(false);
  const [ratingScores, setRatingScores] = useState({
    overall: 5,
    driving: 5,
    cleanliness: 5,
    behaviour: 5,
    safety: 5,
    comment: '',
  });

  const handleApplyPromo = () => {
    const clean = promoCode.trim().toUpperCase();
    if (clean === 'BEESAVE50' || clean === 'WELCOME50' || clean === 'WARANGAL') {
      const disc = 50;
      setDiscountAmount(disc);
      setAppliedPromo(clean);
      Alert.alert('Promo Applied!', `₹${disc} discount has been applied to your fare.`);
    } else {
      Alert.alert('Invalid Promo', 'Please enter a valid coupon code (e.g. BEESAVE50).');
    }
  };

  const handleAddStop = () => {
    if (newStopInput.trim()) {
      setStops((prev) => [...prev, newStopInput.trim()]);
      setNewStopInput('');
      setShowAddStop(false);
    }
  };

  const handleRemoveStop = (idx: number) => {
    setStops((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleTriggerSos = () => {
    Alert.alert(
      'Emergency SOS',
      'Are you in danger or do you require immediate emergency assistance? This will broadcast your live coordinates to the DriverBee Safety Hub.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'TRIGGER SOS',
          style: 'destructive',
          onPress: async () => {
            try {
              await fetch(`${getBaseUrl()}/api/safety`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  bookingId: confirmedBookingId,
                  userId: profile?.id || 'cust_guest',
                  userRole: 'customer',
                  notes: 'Customer SOS Emergency Triggered',
                }),
              });
              Alert.alert('SOS Broadcasted', 'DriverBee Safety Center and emergency units have been alerted.');
            } catch {}
          },
        },
      ]
    );
  };

  const handleShareTrip = async () => {
    try {
      const res = await fetch(`${getBaseUrl()}/api/trip-shares`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          bookingId: confirmedBookingId,
          userId: profile?.id || 'cust_guest',
        }),
      });
      const json = await res.json();
      if (json.success && json.shareUrl) {
        Alert.alert(
          'Live Trip Tracking Link',
          `Share this private tracking link with family:\n\n${json.shareUrl}\n\n(Live GPS tracking enabled for 24h)`,
          [{ text: 'OK' }]
        );
      }
    } catch {
      Alert.alert('Share Link', `Live trip tracking link active for booking #${confirmedBookingId}`);
    }
  };

  const handleSubmitRating = async () => {
    try {
      await fetch(`${getBaseUrl()}/api/ratings`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          bookingId: confirmedBookingId,
          customerId: profile?.id || 'cust_guest',
          driverId: assignedDriver?.id || 'drv-1',
          rating: ratingScores.overall,
          drivingRating: ratingScores.driving,
          cleanlinessRating: ratingScores.cleanliness,
          behaviourRating: ratingScores.behaviour,
          safetyRating: ratingScores.safety,
          comment: ratingScores.comment,
        }),
      });
      setShowRatingModal(false);
      Alert.alert('Thank You!', 'Your 5-star rating has been recorded for your chauffeur.');
    } catch {}
  };

  // Price Calculation
  const calculatePrice = (): number => {
    if (bookingState.tripType === 'outside') {
      return (bookingState.outstationPrice || 1500) * (bookingState.outstationDays || 1);
    }
    switch (bookingState.duration) {
      case 1:
        return 349;
      case 2:
        return 549;
      case 4:
        return 849;
      case 6:
        return 1199;
      case 8:
        return 1499;
      default:
        return 549;
    }
  };

  const fareAmount = Math.max(199, calculatePrice() - discountAmount);

  useEffect(() => {
    if (isOpen) {
      setStep('form');
      setConfirmedBookingId(null);
      setLiveBooking(null);
      setAssignedDriver(null);
      setLiveRideStatus('SEARCHING_DRIVER');
      setRideOtp(null);
      setDriverCoords(null);
      setStops([]);
      setAppliedPromo(bookingState.promoCode || null);
      setPromoCode(bookingState.promoCode || '');
      setDiscountAmount(bookingState.promoCode ? 50 : 0);
      setShowRatingModal(false);
      setPickupAddress(bookingState.pickupAddress || selectedCity || 'Warangal, Telangana');
      setGpsPickupLat(bookingState.pickupLat);
      setGpsPickupLng(bookingState.pickupLng);
      if (bookingState.dropAddress) {
        setDropAddress(bookingState.dropAddress);
      } else if (bookingState.tripType === 'outside' && bookingState.outstationDestinationName) {
        setDropAddress(`${bookingState.outstationDestinationName}, ${bookingState.outstationDistrict || ''}`);
      } else {
        setDropAddress('City Center, Warangal');
      }
    }
  }, [isOpen, bookingState, selectedCity]);

  // Real-time booking status, OTP, driver details & live GPS polling while modal is open
  useEffect(() => {
    if (!isOpen || !confirmedBookingId) return;

    const pollBooking = async () => {
      try {
        const { ok, data } = await apiRequest(`/api/bookings?id=${encodeURIComponent(confirmedBookingId)}`);
        const b = ok && data?.booking ? data.booking : null;
        if (!b) return;

        setLiveRideStatus(b.status);
        if (b.ride_otp) setRideOtp(String(b.ride_otp));
        if (b.driver_eta_minutes) setDriverEta(Number(b.driver_eta_minutes));
        if (b.driver_lat && b.driver_lng) {
          setDriverCoords({ lat: Number(b.driver_lat), lng: Number(b.driver_lng) });
        }
        setLiveBooking(b);

        if (b.status === 'NO_DRIVER_FOUND' || b.status === 'NO_DRIVER_AVAILABLE' || b.status === 'EXPIRED') {
          setStep('no_driver');
          return;
        }

        if (b.driver_id || ['accepted', 'DRIVER_ACCEPTED', 'DRIVER_ARRIVING', 'DRIVER_ARRIVED', 'DRIVER_AT_PICKUP', 'OTP_VERIFIED', 'RIDE_STARTED', 'RIDE_IN_PROGRESS', 'active', 'completed', 'RIDE_COMPLETED', 'PAYMENT_COMPLETED'].includes(b.status)) {
          const matchedDriver: Driver = {
            id: b.driver_id || 'drv-demo-1',
            name: b.driver_name || drivers[0]?.name || 'Ramesh Naidu',
            phone: b.driver_phone || drivers[0]?.phone || '+91 98491 11223',
            rating: Number(b.driver_rating || 4.95),
            tripsCount: 1420,
            experienceYears: 8,
            languages: ['Telugu', 'Hindi', 'English'],
            photo: b.driver_photo || drivers[0]?.photo || 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=200&auto=format&fit=crop&q=80',
            badge: 'Verified Chauffeur',
            verified: true,
            carSpecialty: b.vehicle_category || 'Sedan',
            vehicleModel: b.driver_vehicle_model || carModel,
            vehicleNumber: b.driver_vehicle_number || carPlate,
          };
          setAssignedDriver(matchedDriver);
          setStep('confirmed');
          onConfirmSuccess(confirmedBookingId);
        }

        if (b.status === 'completed' || b.status === 'RIDE_COMPLETED' || b.status === 'PAYMENT_COMPLETED') {
          setShowRatingModal(true);
        }
      } catch {}
    };

    pollBooking();
    const timer = setInterval(pollBooking, 1500);

    let ws: WebSocket | null = null;
    try {
      const wsBase = getBaseUrl().replace(/^http/i, 'ws');
      const customerId = profile?.id || 'cust-demo-1';
      ws = new WebSocket(`${wsBase}/ws?role=customer&userId=${encodeURIComponent(customerId)}`);
      ws.onmessage = (evt) => {
        try {
          const msg = JSON.parse(evt.data);
          const ev = msg?.event;
          const p = msg?.payload || {};
          const eventRideId = p.ride_id || p.booking?.id;
          if (eventRideId && eventRideId !== confirmedBookingId) return;
          if (
            ev === 'DRIVER_ASSIGNED' ||
            ev === 'DISPATCH_ROUND_EXPANDED' ||
            ev === 'NO_DRIVER_AVAILABLE' ||
            ev === 'RIDE_CANCELLED'
          ) {
            pollBooking();
          }
        } catch {}
      };
    } catch {}

    return () => {
      clearInterval(timer);
      try {
        ws?.close();
      } catch {}
    };
  }, [isOpen, confirmedBookingId, profile?.id]);

  const handleRetryDispatch = async () => {
    if (!confirmedBookingId) {
      await handleStartBooking();
      return;
    }
    setStep('searching');
    try {
      const { ok } = await apiRequest(`/api/rides/${encodeURIComponent(confirmedBookingId)}/retry`, {
        method: 'POST',
      });
      if (!ok) {
        await handleStartBooking();
      }
    } catch {
      await handleStartBooking();
    }
  };

  const handleGpsPickup = async () => {
    setIsLocating(true);
    try {
      const res = await detectAccurateLocation();
      if (res.formattedAddress) {
        setPickupAddress(res.formattedAddress);
      }
      if (res.gpsFixed) {
        setGpsPickupLat(res.coords.lat);
        setGpsPickupLng(res.coords.lon);
      }
    } catch (e) {
      console.warn('GPS pick error:', e);
    } finally {
      setIsLocating(false);
    }
  };

  const handleStartBooking = async () => {
    if (!pickupAddress.trim()) {
      Alert.alert('Pickup Required', 'Please enter a pickup location.');
      return;
    }

    setStep('searching');

    const created = await createBooking({
      bookingState: {
        ...bookingState,
        promoCode: appliedPromo || undefined,
      },
      customerName: profile?.full_name || 'Customer',
      customerPhone: profile?.phone || '+91 98480 22334',
      pickupAddress,
      dropAddress: dropAddress || 'City Center',
      pickupLat: gpsPickupLat ?? bookingState.pickupLat,
      pickupLng: gpsPickupLng ?? bookingState.pickupLng,
      dropLat: bookingState.dropLat,
      dropLng: bookingState.dropLng,
      carModel,
      carPlate,
      notes: stops.length > 0 ? `Stops: ${stops.join(' ➔ ')}. ${notes}` : notes,
      amount: fareAmount,
      stops,
      promoCode: appliedPromo || undefined,
      paymentMethod,
    });

    if (!created) {
      setStep('no_driver');
      return;
    }

    setConfirmedBookingId(created.id);
    if (created.rideOtp) setRideOtp(created.rideOtp);
    setLiveRideStatus(created.status || 'SEARCHING_DRIVER');
  };

  const handleCallDriver = () => {
    if (assignedDriver?.phone) {
      Linking.openURL(`tel:${assignedDriver.phone}`);
    }
  };

  return (
    <Modal visible={isOpen} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={styles.modalContent}>
          {/* Modal Header */}
          <View style={styles.modalHeader}>
            <View>
              <Text style={styles.modalTitle}>
                {step === 'form' && 'Ride Estimate & Confirmation'}
                {step === 'searching' && 'Finding Your Driver'}
                {step === 'no_driver' && 'No Driver Available'}
                {step === 'confirmed' && 'Your Driver'}
              </Text>
              <Text style={styles.modalSubtitle}>
                {step === 'form' && `${bookingState.estimatedDistanceKm || 8.5} km • ~${bookingState.estimatedDurationMinutes || 25} min`}
                {step === 'searching' && `Booking #${confirmedBookingId || '...'} • Alerting nearby verified drivers`}
                {step === 'no_driver' && 'All nearby drivers are currently busy'}
                {step === 'confirmed' && `Booking ID: ${confirmedBookingId}`}
              </Text>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <X size={20} color={COLORS.navy[700]} />
            </TouchableOpacity>
          </View>

          {/* STEP 1: FORM */}
          {step === 'form' && (
            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollForm}>
              {/* Summary Pill */}
              <View style={styles.summaryPill}>
                <View style={styles.pillItem}>
                  <Car size={13} color={COLORS.bee[700]} />
                  <Text style={styles.pillText}>
                    {bookingState.tripType === 'airport'
                      ? 'Airport Transfer'
                      : bookingState.tripType === 'outside'
                      ? 'Outstation Journey'
                      : bookingState.tripType === 'oneway'
                      ? 'Inter-City (1-way)'
                      : `${bookingState.duration}h In-City Ride`}
                  </Text>
                </View>
                <View style={styles.pillItem}>
                  <Clock size={13} color={COLORS.navy[500]} />
                  <Text style={styles.pillText}>
                    {bookingState.scheduleType === 'now' ? 'Immediate' : `${formatDisplayDate(bookingState.date)} • ${bookingState.time}`}
                  </Text>
                </View>
              </View>

              {/* Pickup Address */}
              <View style={styles.fieldSection}>
                <View style={styles.fieldLabelRow}>
                  <Text style={styles.fieldLabel}>
                    PICKUP LOCATION IN {selectedCity ? selectedCity.split(',')[0].toUpperCase() : 'YOUR CITY'}
                  </Text>
                  <TouchableOpacity onPress={handleGpsPickup} style={styles.gpsPickupBtn}>
                    {isLocating ? (
                      <ActivityIndicator size="small" color={COLORS.bee[700]} />
                    ) : (
                      <>
                        <Navigation size={12} color={COLORS.bee[700]} />
                        <Text style={styles.gpsPickupText}>Current Location</Text>
                      </>
                    )}
                  </TouchableOpacity>
                </View>
                <View style={styles.inputBox}>
                  <MapPin size={16} color={COLORS.bee[600]} />
                  <TextInput
                    style={styles.textInput}
                    value={pickupAddress}
                    onChangeText={setPickupAddress}
                    placeholder="Enter pickup address, house or landmark"
                    placeholderTextColor={COLORS.navy[400]}
                  />
                </View>

                {/* Quick Warangal Landmarks */}
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.landmarkScroll}>
                  {getCityLandmarks(selectedCity).slice(0, 5).map((landmark) => (
                    <TouchableOpacity
                      key={landmark}
                      style={styles.landmarkChip}
                      onPress={() => setPickupAddress(landmark)}
                    >
                      <Text style={styles.landmarkText}>{landmark.split(',')[0]}</Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </View>

              {/* Destination Address (for Outstation) */}
              {bookingState.tripType === 'outside' && (
                <View style={styles.fieldSection}>
                  <Text style={styles.fieldLabel}>DESTINATION ADDRESS</Text>
                  <View style={styles.inputBox}>
                    <MapPin size={16} color={COLORS.status.purple} />
                    <TextInput
                      style={styles.textInput}
                      value={dropAddress}
                      onChangeText={setDropAddress}
                      placeholder="Destination city, hotel, or address"
                      placeholderTextColor={COLORS.navy[400]}
                    />
                  </View>
                </View>
              )}

              {/* Multi-Stop Routing */}
              <View style={styles.fieldSection}>
                <View style={styles.fieldLabelRow}>
                  <Text style={styles.fieldLabel}>INTERMEDIATE STOPS (OPTIONAL)</Text>
                  {!showAddStop && (
                    <TouchableOpacity onPress={() => setShowAddStop(true)} style={styles.addStopBtn}>
                      <Plus size={12} color={COLORS.bee[700]} />
                      <Text style={styles.addStopText}>Add Stop</Text>
                    </TouchableOpacity>
                  )}
                </View>

                {stops.map((stop, sIdx) => (
                  <View key={sIdx} style={[styles.inputBox, { marginBottom: 6 }]}>
                    <Text style={styles.stopBadge}>Stop {sIdx + 1}</Text>
                    <Text style={[styles.textInput, { fontSize: 12 }]} numberOfLines={1}>{stop}</Text>
                    <TouchableOpacity onPress={() => handleRemoveStop(sIdx)}>
                      <Trash2 size={14} color="#EF4444" />
                    </TouchableOpacity>
                  </View>
                ))}

                {showAddStop && (
                  <View style={[styles.inputBox, { borderColor: COLORS.bee[400], marginBottom: 6 }]}>
                    <MapPin size={16} color={COLORS.bee[600]} />
                    <TextInput
                      style={styles.textInput}
                      value={newStopInput}
                      onChangeText={setNewStopInput}
                      placeholder="Enter intermediate stop address"
                      placeholderTextColor={COLORS.navy[400]}
                      autoFocus
                    />
                    <TouchableOpacity onPress={handleAddStop} style={styles.saveStopBtn}>
                      <Check size={14} color="#FFFFFF" />
                    </TouchableOpacity>
                  </View>
                )}
              </View>

              {/* Passenger Selector */}
              <View style={styles.fieldSection}>
                <Text style={styles.fieldLabel}>RIDE PASSENGER</Text>
                <View style={styles.segmentedRow}>
                  <TouchableOpacity
                    style={[styles.segmentBtn, passengerType === 'self' && styles.segmentBtnActive]}
                    onPress={() => setPassengerType('self')}
                  >
                    <Text style={[styles.segmentText, passengerType === 'self' && styles.segmentTextActive]}>
                      For Myself ({profile?.full_name?.split(' ')[0] || 'Me'})
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.segmentBtn, passengerType === 'family' && styles.segmentBtnActive]}
                    onPress={() => setPassengerType('family')}
                  >
                    <Text style={[styles.segmentText, passengerType === 'family' && styles.segmentTextActive]}>
                      For Family Member
                    </Text>
                  </TouchableOpacity>
                </View>

                {passengerType === 'family' && familyMembers.length > 0 && (
                  <View style={styles.familyMembersRow}>
                    {familyMembers.map((fam) => (
                      <TouchableOpacity
                        key={fam.id}
                        style={[
                          styles.famChip,
                          selectedFamilyMember === fam.name && styles.famChipSelected,
                        ]}
                        onPress={() => setSelectedFamilyMember(fam.name)}
                      >
                        <User size={13} color={selectedFamilyMember === fam.name ? '#FFFFFF' : COLORS.navy[600]} />
                        <Text style={[styles.famChipText, selectedFamilyMember === fam.name && styles.famChipTextSelected]}>
                          {fam.name} ({fam.relation})
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                )}
              </View>

              {/* Vehicle Info */}
              <View style={styles.fieldSection}>
                <Text style={styles.fieldLabel}>VEHICLE DETAILS</Text>
                <View style={styles.inputBox}>
                  <Car size={16} color={COLORS.navy[600]} />
                  <TextInput
                    style={styles.textInput}
                    value={carModel}
                    onChangeText={setCarModel}
                    placeholder="Car Model (e.g. Honda City, Innova, Swift)"
                    placeholderTextColor={COLORS.navy[400]}
                  />
                </View>
                <View style={[styles.inputBox, { marginTop: 8 }]}>
                  <Text style={styles.plateIcon}>#</Text>
                  <TextInput
                    style={styles.textInput}
                    value={carPlate}
                    onChangeText={setCarPlate}
                    placeholder="Vehicle Plate Number (e.g. TS-03-MJ-4412)"
                    placeholderTextColor={COLORS.navy[400]}
                    autoCapitalize="characters"
                  />
                </View>
              </View>

              {/* Special Instructions */}
              <View style={styles.fieldSection}>
                <Text style={styles.fieldLabel}>SPECIAL TRIP INSTRUCTIONS (OPTIONAL)</Text>
                <TextInput
                  style={[styles.textInputArea]}
                  value={notes}
                  onChangeText={setNotes}
                  placeholder="e.g. Please arrive 10 minutes early; airport luggage assistance needed."
                  placeholderTextColor={COLORS.navy[400]}
                  multiline
                  numberOfLines={2}
                />
              </View>

              {/* Promo Coupon Code */}
              <View style={styles.fieldSection}>
                <Text style={styles.fieldLabel}>PROMO / COUPON CODE</Text>
                <View style={styles.promoInputRow}>
                  <View style={[styles.inputBox, { flex: 1 }]}>
                    <Tag size={15} color={COLORS.bee[600]} />
                    <TextInput
                      style={styles.textInput}
                      value={promoCode}
                      onChangeText={setPromoCode}
                      placeholder="Enter coupon (e.g. BEESAVE50)"
                      placeholderTextColor={COLORS.navy[400]}
                      autoCapitalize="characters"
                    />
                  </View>
                  <TouchableOpacity style={styles.applyBtn} onPress={handleApplyPromo} activeOpacity={0.8}>
                    <Text style={styles.applyBtnText}>Apply</Text>
                  </TouchableOpacity>
                </View>
                {appliedPromo && (
                  <Text style={styles.promoAppliedText}>✓ {appliedPromo} applied (₹{discountAmount} saved)</Text>
                )}
              </View>

              {/* Fare Breakdown */}
              <View style={styles.fareBox}>
                <View style={styles.fareRow}>
                  <Text style={styles.fareLabel}>Base Chauffeur Package</Text>
                  <Text style={styles.fareVal}>₹{calculatePrice()}</Text>
                </View>
                {discountAmount > 0 && (
                  <View style={styles.fareRow}>
                    <Text style={[styles.fareLabel, { color: '#059669', fontWeight: '800' }]}>Promo Discount</Text>
                    <Text style={[styles.fareVal, { color: '#059669', fontWeight: '800' }]}>-₹{discountAmount}</Text>
                  </View>
                )}
                <View style={styles.fareRow}>
                  <Text style={styles.fareLabel}>Safety & Support Fee</Text>
                  <Text style={styles.fareFree}>FREE</Text>
                </View>
                <View style={[styles.fareRow, styles.fareTotalRow]}>
                  <Text style={styles.fareTotalLabel}>Total Amount Payable</Text>
                  <Text style={styles.fareTotalVal}>₹{fareAmount}</Text>
                </View>
              </View>

              {/* Submit CTA */}
              <TouchableOpacity
                style={styles.confirmCta}
                onPress={handleStartBooking}
                activeOpacity={0.85}
              >
                <Text style={styles.confirmCtaText}>Confirm & Find Driver</Text>
                <Text style={styles.confirmCtaPrice}>₹{fareAmount}</Text>
              </TouchableOpacity>
            </ScrollView>
          )}

          {/* STEP 2: RADAR SEARCH */}
          {step === 'searching' && (
            <View style={styles.searchingContainer}>
              <RadarSearchVisual />
              <View style={styles.searchStatusBox}>
                <Text style={styles.searchTitle}>
                  {(liveBooking?.dispatch_round || 1) > 1
                    ? `Expanding search radius (${liveBooking?.search_radius_km || 4} km)...`
                    : 'Finding nearby driver...'}
                </Text>
                <Text style={styles.searchDesc}>
                  Broadcasting {pickupAddress.split(',')[0]} → {(dropAddress || 'Destination').split(',')[0]} to verified drivers nearby (Round {liveBooking?.dispatch_round || 1} • {liveBooking?.search_radius_km || 2} km).
                </Text>
                {rideOtp && (
                  <View style={styles.otpPreviewPill}>
                    <KeyRound size={13} color="#92400E" />
                    <Text style={styles.otpPreviewText}>Your Ride Start OTP: {rideOtp}</Text>
                  </View>
                )}
                <View style={styles.driverSearchingPill}>
                  <ShieldCheck size={14} color={COLORS.status.success} />
                  <Text style={styles.driverSearchingText}>Waiting for driver acceptance (Live Dispatch)</Text>
                </View>

                <TouchableOpacity
                  style={styles.cancelSearchBtn}
                  onPress={async () => {
                    if (confirmedBookingId) await cancelBooking(confirmedBookingId);
                    onClose();
                  }}
                >
                  <Text style={styles.cancelSearchText}>Cancel Search</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}

          {/* STEP 2B: NO DRIVER AVAILABLE */}
          {step === 'no_driver' && (
            <View style={styles.searchingContainer}>
              <AlertCircle size={44} color="#D97706" />
              <View style={styles.searchStatusBox}>
                <Text style={styles.searchTitle}>No Drivers Available Nearby</Text>
                <Text style={styles.searchDesc}>
                  No drivers are currently available nearby. You can retry searching or cancel this request.
                </Text>
                <TouchableOpacity style={styles.retryBtn} onPress={handleRetryDispatch}>
                  <RefreshCw size={15} color="#FFFFFF" />
                  <Text style={styles.retryBtnText}>Retry Search</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.cancelSearchBtn}
                  onPress={async () => {
                    if (confirmedBookingId) await cancelBooking(confirmedBookingId);
                    onClose();
                  }}
                >
                  <Text style={styles.cancelSearchText}>Cancel</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}

          {/* STEP 3: DRIVER ASSIGNED, LIVE TRACKING, OTP, CALL & CHAT */}
          {step === 'confirmed' && assignedDriver && (
            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.confirmedContainer}>
              {/* Live Lifecycle State Badge */}
              <View style={styles.statusPill}>
                <View style={styles.statusDot} />
                <Text style={styles.statusPillText}>
                  {liveRideStatus === 'DRIVER_ARRIVING' ? `ARRIVING IN ${driverEta} MIN` :
                   liveRideStatus === 'DRIVER_ARRIVED' || liveRideStatus === 'DRIVER_AT_PICKUP' ? 'DRIVER AT PICKUP • SHARE OTP' :
                   liveRideStatus === 'RIDE_STARTED' || liveRideStatus === 'RIDE_IN_PROGRESS' || liveRideStatus === 'active' ? `RIDE IN PROGRESS • ${driverEta} MIN LEFT` :
                   liveRideStatus === 'completed' || liveRideStatus === 'RIDE_COMPLETED' || liveRideStatus === 'PAYMENT_COMPLETED' ? 'RIDE COMPLETED' : `DRIVER ACCEPTED • ETA ${driverEta} MIN`}
                </Text>
              </View>

              {/* Prominent 4-Digit Ride Start OTP Card */}
              {rideOtp && !['RIDE_STARTED', 'RIDE_IN_PROGRESS', 'active', 'completed', 'RIDE_COMPLETED', 'PAYMENT_COMPLETED'].includes(liveRideStatus) && (
                <View style={styles.otpBannerCard}>
                  <View style={styles.otpIconWrap}>
                    <KeyRound size={20} color="#B45309" />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.otpBannerLabel}>SHARE THIS OTP TO START RIDE</Text>
                    <Text style={styles.otpBannerSub}>Give this 4-digit PIN only after the driver reaches you</Text>
                  </View>
                  <View style={styles.otpCodeBox}>
                    <Text style={styles.otpCodeDigits}>{rideOtp}</Text>
                  </View>
                </View>
              )}

              {/* Live Animated Driver Tracking Map */}
              <View style={{ width: '100%', marginTop: 10 }}>
                <RouteMapPreview
                  pickupLabel={pickupAddress}
                  dropLabel={dropAddress}
                  pickupLat={bookingState.pickupLat}
                  pickupLng={bookingState.pickupLng}
                  dropLat={bookingState.dropLat}
                  dropLng={bookingState.dropLng}
                  driverLat={driverCoords?.lat}
                  driverLng={driverCoords?.lng}
                  etaMinutes={driverEta}
                  distanceKm={bookingState.estimatedDistanceKm}
                  height={165}
                />
              </View>

              {/* Driver Profile Card matching Section 9 */}
              <View style={styles.driverCard}>
                <Image source={{ uri: assignedDriver.photo }} style={styles.driverPhoto} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.driverName}>{assignedDriver.name}</Text>
                  <View style={styles.driverMetaRow}>
                    <Text style={styles.driverRating}>★★★★★ {assignedDriver.rating}</Text>
                  </View>
                  <Text style={styles.driverVehicleInfo}>
                    Vehicle: {(bookingState.vehicleCategory || 'Sedan').toUpperCase()} • {assignedDriver.vehicleModel}
                  </Text>
                  <Text style={styles.driverPlateInfo}>
                    Number: {assignedDriver.vehicleNumber || carPlate}
                  </Text>
                </View>

                <View style={styles.driverActionCol}>
                  <TouchableOpacity style={styles.callDriverBtn} onPress={handleCallDriver} activeOpacity={0.8}>
                    <Phone size={16} color="#FFFFFF" />
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.chatDriverBtn} onPress={() => setIsChatOpen(true)} activeOpacity={0.8}>
                    <MessageCircle size={16} color="#FFFFFF" />
                  </TouchableOpacity>
                </View>
              </View>

              {/* Trip Summary Details */}
              <View style={styles.tripDetailsBox}>
                <View style={styles.detailRow}>
                  <Text style={styles.detailLabel}>Pickup:</Text>
                  <Text style={styles.detailVal} numberOfLines={1}>{pickupAddress}</Text>
                </View>
                <View style={styles.detailRow}>
                  <Text style={styles.detailLabel}>Destination:</Text>
                  <Text style={styles.detailVal} numberOfLines={1}>{dropAddress}</Text>
                </View>
                <View style={styles.detailRow}>
                  <Text style={styles.detailLabel}>Total Fare:</Text>
                  <Text style={styles.detailValBold}>₹{(liveBooking as any)?.actual_fare || fareAmount} ({paymentMethod.toUpperCase()})</Text>
                </View>
              </View>

              {/* Quick Safety & Sharing Controls */}
              <View style={styles.safetyActionRow}>
                <TouchableOpacity style={styles.shareBtn} onPress={handleShareTrip} activeOpacity={0.8}>
                  <Share2 size={14} color="#047857" />
                  <Text style={styles.shareBtnText}>Share Live Trip</Text>
                </TouchableOpacity>

                <TouchableOpacity style={styles.sosButton} onPress={handleTriggerSos} activeOpacity={0.8}>
                  <ShieldAlert size={14} color="#FFFFFF" />
                  <Text style={styles.sosButtonText}>SOS Safety</Text>
                </TouchableOpacity>
              </View>

              {/* Action Buttons */}
              <View style={styles.confirmedActions}>
                {(liveRideStatus === 'completed' || liveRideStatus === 'RIDE_COMPLETED' || liveRideStatus === 'PAYMENT_COMPLETED') && (
                  <TouchableOpacity
                    style={[styles.receiptBtn, { backgroundColor: '#FEF3C7', borderColor: '#FDE68A' }]}
                    onPress={() => setShowRatingModal(true)}
                    activeOpacity={0.8}
                  >
                    <Star size={16} color="#D97706" />
                    <Text style={[styles.receiptBtnText, { color: '#92400E' }]}>Rate Driver</Text>
                  </TouchableOpacity>
                )}

                {onOpenReceipt && confirmedBookingId && (
                  <TouchableOpacity
                    style={styles.receiptBtn}
                    onPress={() => onOpenReceipt(confirmedBookingId)}
                    activeOpacity={0.8}
                  >
                    <FileText size={16} color={COLORS.navy[800]} />
                    <Text style={styles.receiptBtnText}>Receipt</Text>
                  </TouchableOpacity>
                )}

                <TouchableOpacity style={styles.doneBtn} onPress={onClose} activeOpacity={0.85}>
                  <Text style={styles.doneBtnText}>Back to Home</Text>
                </TouchableOpacity>
              </View>
            </ScrollView>
          )}
        </View>
      </View>

      {/* In-App Driver Chat Modal */}
      {confirmedBookingId && assignedDriver && (
        <RideChatModal
          isOpen={isChatOpen}
          onClose={() => setIsChatOpen(false)}
          bookingId={confirmedBookingId}
          currentUserId={profile?.id || 'cust-demo-1'}
          peerUserId={assignedDriver.id}
          peerName={assignedDriver.name}
        />
      )}

      {/* 5-Star Categorized Rating Modal */}
      <Modal visible={showRatingModal} transparent animationType="fade">
        <View style={styles.ratingOverlay}>
          <View style={styles.ratingBox}>
            <Text style={styles.ratingTitle}>Rate Your Chauffeur</Text>
            <Text style={styles.ratingSub}>How was your trip with {assignedDriver?.name || 'your chauffeur'}?</Text>

            <View style={styles.starsRow}>
              {[1, 2, 3, 4, 5].map((s) => (
                <TouchableOpacity key={s} onPress={() => setRatingScores((p) => ({ ...p, overall: s }))}>
                  <Star
                    size={30}
                    color="#D97706"
                    fill={s <= ratingScores.overall ? '#F59E0B' : 'transparent'}
                  />
                </TouchableOpacity>
              ))}
            </View>

            <TextInput
              style={styles.ratingInput}
              value={ratingScores.comment}
              onChangeText={(t) => setRatingScores((p) => ({ ...p, comment: t }))}
              placeholder="Leave optional feedback on driving, cleanliness, or safety..."
              placeholderTextColor={COLORS.navy[400]}
              multiline
              numberOfLines={3}
            />

            <TouchableOpacity style={styles.submitRatingBtn} onPress={handleSubmitRating} activeOpacity={0.85}>
              <Text style={styles.submitRatingText}>Submit 5-Star Feedback</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(7, 11, 20, 0.65)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    maxHeight: '92%',
    paddingBottom: 24,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.navy[100],
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.navy[950],
  },
  modalSubtitle: {
    fontSize: 11,
    color: COLORS.navy[500],
    marginTop: 2,
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: COLORS.navy[100],
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollForm: {
    paddingHorizontal: 20,
    paddingTop: 14,
  },
  summaryPill: {
    flexDirection: 'row',
    backgroundColor: COLORS.bee[50],
    borderWidth: 1,
    borderColor: COLORS.bee[200],
    borderRadius: 12,
    padding: 10,
    justifyContent: 'space-around',
    marginBottom: 14,
  },
  pillItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  pillText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.navy[900],
  },
  fieldSection: {
    marginBottom: 14,
  },
  fieldLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  fieldLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: COLORS.navy[400],
    letterSpacing: 0.8,
    marginBottom: 6,
  },
  gpsPickupBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  gpsPickupText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.bee[700],
  },
  inputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.navy[50],
    borderWidth: 1,
    borderColor: COLORS.navy[200],
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 44,
    gap: 8,
  },
  textInput: {
    flex: 1,
    fontSize: 13,
    color: COLORS.navy[950],
  },
  plateIcon: {
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.navy[400],
  },
  landmarkScroll: {
    marginTop: 6,
  },
  landmarkChip: {
    backgroundColor: COLORS.navy[100],
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 5,
    marginRight: 6,
  },
  landmarkText: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.navy[700],
  },
  segmentedRow: {
    flexDirection: 'row',
    backgroundColor: COLORS.navy[100],
    borderRadius: 10,
    padding: 2,
    gap: 4,
  },
  segmentBtn: {
    flex: 1,
    paddingVertical: 8,
    alignItems: 'center',
    borderRadius: 8,
  },
  segmentBtnActive: {
    backgroundColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 2,
    elevation: 2,
  },
  segmentText: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.navy[600],
  },
  segmentTextActive: {
    fontWeight: '800',
    color: COLORS.navy[950],
  },
  familyMembersRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 8,
  },
  famChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.navy[100],
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    gap: 4,
  },
  famChipSelected: {
    backgroundColor: COLORS.bee[600],
  },
  famChipText: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.navy[800],
  },
  famChipTextSelected: {
    color: '#FFFFFF',
    fontWeight: '800',
  },
  textInputArea: {
    backgroundColor: COLORS.navy[50],
    borderWidth: 1,
    borderColor: COLORS.navy[200],
    borderRadius: 12,
    padding: 10,
    fontSize: 12,
    color: COLORS.navy[950],
    height: 60,
    textAlignVertical: 'top',
  },
  fareBox: {
    backgroundColor: COLORS.navy[50],
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.navy[200],
    padding: 12,
    marginBottom: 14,
  },
  fareRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 3,
  },
  fareLabel: {
    fontSize: 12,
    color: COLORS.navy[600],
  },
  fareVal: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.navy[900],
  },
  fareFree: {
    fontSize: 11,
    fontWeight: '800',
    color: COLORS.status.success,
  },
  fareTotalRow: {
    borderTopWidth: 1,
    borderTopColor: COLORS.navy[200],
    marginTop: 6,
    paddingTop: 6,
  },
  fareTotalLabel: {
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.navy[950],
  },
  fareTotalVal: {
    fontSize: 16,
    fontWeight: '900',
    color: COLORS.bee[700],
  },
  confirmCta: {
    backgroundColor: COLORS.bee[600],
    borderRadius: 16,
    height: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    ...SHADOWS.cta,
    marginBottom: 20,
  },
  confirmCtaText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
  },
  confirmCtaPrice: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '900',
  },
  searchingContainer: {
    paddingVertical: 30,
    alignItems: 'center',
  },
  searchStatusBox: {
    alignItems: 'center',
    paddingHorizontal: 24,
    marginTop: 20,
  },
  searchTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.navy[950],
    marginBottom: 6,
  },
  searchDesc: {
    fontSize: 12,
    color: COLORS.navy[600],
    textAlign: 'center',
    lineHeight: 18,
    marginBottom: 12,
  },
  driverSearchingPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    gap: 6,
  },
  driverSearchingText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#065F46',
  },
  confirmedContainer: {
    paddingHorizontal: 20,
    paddingVertical: 20,
    alignItems: 'center',
  },
  successCheckCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: COLORS.status.success,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
    ...SHADOWS.card,
  },
  assignedTitle: {
    fontSize: 18,
    fontWeight: '900',
    color: COLORS.navy[950],
  },
  assignedDesc: {
    fontSize: 12,
    color: COLORS.navy[500],
    marginTop: 4,
    textAlign: 'center',
  },
  driverCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.bee[50],
    borderWidth: 1,
    borderColor: COLORS.bee[300],
    borderRadius: 18,
    padding: 14,
    width: '100%',
    marginTop: 16,
    gap: 12,
  },
  driverPhoto: {
    width: 52,
    height: 52,
    borderRadius: 16,
    backgroundColor: COLORS.navy[200],
  },
  driverName: {
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.navy[950],
  },
  driverBadge: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.bee[700],
    marginTop: 1,
  },
  driverMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 3,
  },
  driverRating: {
    fontSize: 11,
    fontWeight: '800',
    color: '#D97706',
  },
  driverTrips: {
    fontSize: 11,
    color: COLORS.navy[500],
  },
  driverExp: {
    fontSize: 11,
    color: COLORS.navy[500],
  },
  callDriverBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: COLORS.status.success,
    alignItems: 'center',
    justifyContent: 'center',
    ...SHADOWS.card,
  },
  tripDetailsBox: {
    width: '100%',
    backgroundColor: COLORS.navy[50],
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.navy[200],
    padding: 12,
    marginTop: 14,
    gap: 6,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  detailLabel: {
    fontSize: 11,
    color: COLORS.navy[500],
  },
  detailVal: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.navy[900],
    maxWidth: '65%',
  },
  detailValBold: {
    fontSize: 11,
    fontWeight: '800',
    color: COLORS.bee[700],
  },
  confirmedActions: {
    flexDirection: 'row',
    width: '100%',
    gap: 10,
    marginTop: 16,
  },
  receiptBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.navy[100],
    borderRadius: 14,
    height: 48,
    gap: 6,
  },
  receiptBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.navy[900],
  },
  doneBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.navy[950],
    borderRadius: 14,
    height: 48,
  },
  doneBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
  },
  addStopBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.bee[100],
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    gap: 4,
  },
  addStopText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.bee[800],
  },
  stopBadge: {
    fontSize: 10,
    fontWeight: '800',
    color: COLORS.bee[800],
    backgroundColor: COLORS.bee[200],
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  saveStopBtn: {
    backgroundColor: COLORS.bee[600],
    padding: 6,
    borderRadius: 6,
  },
  promoInputRow: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
  },
  applyBtn: {
    backgroundColor: COLORS.navy[900],
    paddingHorizontal: 16,
    height: 44,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  applyBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
  },
  promoAppliedText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#059669',
    marginTop: 4,
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#EEF2FF',
    borderWidth: 1,
    borderColor: '#C7D2FE',
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 20,
    gap: 6,
    marginTop: 10,
    marginBottom: 4,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#4F46E5',
  },
  statusPillText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#3730A3',
    letterSpacing: 0.5,
  },
  safetyActionRow: {
    flexDirection: 'row',
    width: '100%',
    gap: 10,
    marginTop: 12,
  },
  shareBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#D1FAE5',
    borderWidth: 1,
    borderColor: '#6EE7B7',
    borderRadius: 12,
    paddingVertical: 10,
    gap: 6,
  },
  shareBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#047857',
  },
  sosButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#DC2626',
    borderRadius: 12,
    paddingVertical: 10,
    gap: 6,
  },
  sosButtonText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  ratingOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  ratingBox: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 24,
    width: '100%',
    maxWidth: 360,
    alignItems: 'center',
  },
  ratingTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.navy[950],
  },
  ratingSub: {
    fontSize: 12,
    color: COLORS.navy[500],
    marginTop: 4,
    textAlign: 'center',
  },
  starsRow: {
    flexDirection: 'row',
    gap: 8,
    marginVertical: 16,
  },
  ratingInput: {
    backgroundColor: COLORS.navy[50],
    borderWidth: 1,
    borderColor: COLORS.navy[200],
    borderRadius: 12,
    padding: 12,
    fontSize: 12,
    color: COLORS.navy[950],
    width: '100%',
    height: 70,
    textAlignVertical: 'top',
    marginBottom: 16,
  },
  submitRatingBtn: {
    backgroundColor: COLORS.bee[600],
    width: '100%',
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
  },
  submitRatingText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
  },
  otpPreviewPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#FEF3C7',
    borderWidth: 1,
    borderColor: '#FDE68A',
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 12,
    marginBottom: 10,
  },
  otpPreviewText: { fontSize: 13, fontWeight: '900', color: '#92400E' },
  cancelSearchBtn: {
    marginTop: 14,
    paddingHorizontal: 20,
    paddingVertical: 9,
    borderRadius: 10,
    backgroundColor: COLORS.navy[100],
  },
  cancelSearchText: { fontSize: 12, fontWeight: '800', color: COLORS.navy[700] },
  retryBtn: {
    marginTop: 10,
    backgroundColor: COLORS.bee[500],
    paddingHorizontal: 20,
    paddingVertical: 11,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  retryBtnText: { fontSize: 13, fontWeight: '900', color: '#FFFFFF' },
  otpBannerCard: {
    width: '100%',
    marginTop: 10,
    backgroundColor: '#FFFBEB',
    borderWidth: 1.5,
    borderColor: '#F59E0B',
    borderRadius: 16,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  otpIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: '#FEF3C7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  otpBannerLabel: { fontSize: 10, fontWeight: '900', color: '#92400E' },
  otpBannerSub: { fontSize: 10.5, color: '#B45309', marginTop: 1 },
  otpCodeBox: {
    backgroundColor: '#0F172A',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 10,
  },
  otpCodeDigits: { fontSize: 18, fontWeight: '900', color: '#F59E0B', letterSpacing: 2 },
  driverVehicleInfo: { fontSize: 11, fontWeight: '700', color: COLORS.navy[700], marginTop: 2 },
  driverPlateInfo: { fontSize: 11, fontWeight: '800', color: COLORS.navy[900], marginTop: 1 },
  driverActionCol: { gap: 8 },
  chatDriverBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: COLORS.navy[900],
    alignItems: 'center',
    justifyContent: 'center',
  },
});
