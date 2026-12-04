import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  TextInput,
  StyleSheet,
  Linking,
  Alert,
  ActivityIndicator,
} from 'react-native';
import {
  Phone,
  CheckCircle2,
  MapPin,
  Navigation,
  ShieldAlert,
  KeyRound,
  MessageCircle,
  Clock,
} from 'lucide-react-native';
import { COLORS, SHADOWS } from '../constants/theme';
import { DriverBooking } from '../types';
import { useDriver } from '../context/DriverContext';
import { useAuth } from '../context/AuthContext';
import { DriverChatModal } from './DriverChatModal';

interface ActiveRideCardProps {
  booking: DriverBooking;
  onComplete: () => void;
}

export const ActiveRideCard: React.FC<ActiveRideCardProps> = ({ booking, onComplete }) => {
  const { driverProfile } = useAuth();
  const { updateRideLifecycle, verifyOtpAndStartRide, triggerSos } = useDriver();
  const [isUpdating, setIsUpdating] = useState(false);
  const [otpInput, setOtpInput] = useState('');
  const [otpError, setOtpError] = useState<string | null>(null);
  const [isChatOpen, setIsChatOpen] = useState(false);

  const isAtPickup = booking.status === 'DRIVER_ARRIVED' || booking.status === 'DRIVER_AT_PICKUP';
  const isInTrip = ['RIDE_STARTED', 'RIDE_IN_PROGRESS', 'DRIVER_AT_DESTINATION', 'active', 'OTP_VERIFIED'].includes(booking.status);

  const handleCallCustomer = () => {
    if (booking.customerPhone) {
      Linking.openURL(`tel:${booking.customerPhone}`);
    }
  };

  const handleNavigateMaps = () => {
    const target = isInTrip
      ? (booking.destinationAddress || booking.pickupAddress)
      : booking.pickupAddress;
    Linking.openURL(`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(target)}`);
  };

  const handleVerifyOtpAndStart = async () => {
    if (otpInput.trim().length !== 4) {
      setOtpError('Ask customer for the 4-digit OTP code');
      return;
    }
    setOtpError(null);
    setIsUpdating(true);
    try {
      const res = await verifyOtpAndStartRide(booking.id, otpInput);
      if (!res.success) {
        setOtpError(res.error || 'Incorrect OTP. Ride cannot start.');
      } else {
        setOtpInput('');
      }
    } finally {
      setIsUpdating(false);
    }
  };

  const handleNextStep = async () => {
    if (isAtPickup) {
      await handleVerifyOtpAndStart();
      return;
    }
    setIsUpdating(true);
    try {
      if (booking.status === 'accepted' || booking.status === 'DRIVER_ACCEPTED') {
        await updateRideLifecycle(booking.id, 'DRIVER_ARRIVING');
      } else if (booking.status === 'DRIVER_ARRIVING') {
        await updateRideLifecycle(booking.id, 'DRIVER_ARRIVED');
      } else {
        onComplete();
      }
    } finally {
      setIsUpdating(false);
    }
  };

  const handleSosPress = () => {
    Alert.alert(
      'Emergency SOS',
      'Broadcast live emergency coordinates to DriverBee Safety Hub?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'TRIGGER SOS',
          style: 'destructive',
          onPress: async () => {
            await triggerSos(booking.id);
            Alert.alert('SOS Broadcasted', 'DriverBee Safety Center has been alerted.');
          },
        },
      ]
    );
  };

  const getStatusLabel = () => {
    switch (booking.status) {
      case 'DRIVER_ARRIVING':
        return 'NAVIGATING TO PICKUP';
      case 'DRIVER_ARRIVED':
      case 'DRIVER_AT_PICKUP':
        return 'AT PICKUP • ENTER CUSTOMER OTP';
      case 'RIDE_STARTED':
      case 'RIDE_IN_PROGRESS':
      case 'active':
        return 'TRIP IN PROGRESS';
      default:
        return 'RIDE ACCEPTED';
    }
  };

  const getActionBtnText = () => {
    if (booking.status === 'accepted' || booking.status === 'DRIVER_ACCEPTED') return 'Start Driving to Pickup';
    if (booking.status === 'DRIVER_ARRIVING') return 'I Have Arrived at Pickup';
    if (isAtPickup) return 'Verify OTP & Start Ride';
    return 'End Ride & Collect Payment';
  };

  return (
    <View style={styles.card}>
      {/* Top Status & Live ETA */}
      <View style={styles.topRow}>
        <View style={styles.statusBox}>
          <View style={styles.pingDot} />
          <Text style={styles.statusText}>{getStatusLabel()}</Text>
        </View>
        <View style={styles.etaBadge}>
          <Clock size={11} color="#065F46" />
          <Text style={styles.etaBadgeText}>
            {booking.driverEtaMinutes || 6} min • {booking.estimatedDistanceKm || 8.5} km
          </Text>
        </View>
      </View>

      {/* Grid of Trip Info */}
      <View style={styles.grid}>
        <View style={styles.gridItem}>
          <Text style={styles.gridKey}>Passenger</Text>
          <Text style={styles.gridVal} numberOfLines={1}>{booking.forWhom || booking.customerName}</Text>
        </View>

        <View style={styles.gridItem}>
          <Text style={styles.gridKey}>Ride Category</Text>
          <Text style={styles.gridVal}>
            {(booking.vehicleCategory || 'Sedan').toUpperCase()} • {booking.tripType === 'outside' ? 'Outstation' : 'City'}
          </Text>
        </View>

        <View style={styles.gridItem}>
          <Text style={styles.gridKey}>Booking ID</Text>
          <Text style={styles.gridVal}>{booking.id}</Text>
        </View>

        <View style={styles.gridItem}>
          <Text style={styles.gridKey}>Your Payout (85%)</Text>
          <Text style={styles.gridPayout}>₹{booking.driverEarnings}</Text>
        </View>
      </View>

      {/* Pickup & Destination Navigation Box */}
      <View style={styles.destinationBox}>
        <MapPin size={14} color="#059669" />
        <View style={{ flex: 1 }}>
          <Text style={styles.destKey}>{isInTrip ? 'DESTINATION' : 'PICKUP LOCATION'}</Text>
          <Text style={styles.destVal} numberOfLines={2}>
            {isInTrip ? (booking.destinationAddress || booking.pickupAddress) : booking.pickupAddress}
          </Text>
        </View>
        <TouchableOpacity style={styles.navBtn} onPress={handleNavigateMaps} activeOpacity={0.8}>
          <Navigation size={14} color="#FFFFFF" />
          <Text style={styles.navText}>Start Navigation</Text>
        </TouchableOpacity>
      </View>

      {/* Destination Preview before ride start */}
      {!isInTrip && booking.destinationAddress && (
        <View style={[styles.destinationBox, { borderColor: '#E9D5FF', backgroundColor: '#FAF5FF', marginTop: 6 }]}>
          <MapPin size={14} color={COLORS.status.purple} />
          <View style={{ flex: 1 }}>
            <Text style={[styles.destKey, { color: '#7E22CE' }]}>DROP LOCATION</Text>
            <Text style={styles.destVal} numberOfLines={2}>{booking.destinationAddress}</Text>
          </View>
        </View>
      )}

      {/* MANDATORY OTP VERIFICATION GATE AT PICKUP */}
      {isAtPickup && (
        <View style={styles.otpGateCard}>
          <View style={styles.otpGateHeader}>
            <KeyRound size={16} color="#B45309" />
            <Text style={styles.otpGateTitle}>Enter Customer 4-Digit Ride OTP</Text>
          </View>
          <Text style={styles.otpGateSub}>
            Ride cannot start until the customer's OTP PIN is verified by backend.
          </Text>
          <TextInput
            style={styles.otpInput}
            value={otpInput}
            onChangeText={(t) => {
              setOtpInput(t.replace(/\D/g, '').slice(0, 4));
              setOtpError(null);
            }}
            placeholder="4-digit OTP"
            placeholderTextColor={COLORS.navy[400]}
            keyboardType="number-pad"
            maxLength={4}
            textAlign="center"
          />
          {otpError && <Text style={styles.otpErrorText}>{otpError}</Text>}
        </View>
      )}

      {/* Passenger Contact Bar (Call, Chat, SOS) */}
      <View style={styles.passengerBar}>
        <View style={{ flex: 1 }}>
          <Text style={styles.passengerName}>{booking.customerName}</Text>
          <Text style={styles.passengerPhone}>{booking.customerPhone}</Text>
        </View>
        <View style={{ flexDirection: 'row', gap: 6 }}>
          <TouchableOpacity style={styles.chatBtn} onPress={() => setIsChatOpen(true)} activeOpacity={0.8}>
            <MessageCircle size={14} color="#FFFFFF" />
            <Text style={styles.callText}>Chat</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.callBtn} onPress={handleCallCustomer} activeOpacity={0.8}>
            <Phone size={14} color="#FFFFFF" />
            <Text style={styles.callText}>Call</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.sosBtn} onPress={handleSosPress} activeOpacity={0.8}>
            <ShieldAlert size={14} color="#FFFFFF" />
          </TouchableOpacity>
        </View>
      </View>

      {/* Primary Lifecycle Action Button */}
      <TouchableOpacity
        style={[styles.completeBtn, isUpdating && { opacity: 0.7 }]}
        onPress={handleNextStep}
        disabled={isUpdating}
        activeOpacity={0.85}
      >
        {isUpdating ? (
          <ActivityIndicator size="small" color="#FFFFFF" />
        ) : (
          <>
            <CheckCircle2 size={18} color="#FFFFFF" />
            <Text style={styles.completeText}>{getActionBtnText()}</Text>
          </>
        )}
      </TouchableOpacity>

      <DriverChatModal
        isOpen={isChatOpen}
        onClose={() => setIsChatOpen(false)}
        bookingId={booking.id}
        driverId={driverProfile?.id || 'drv-demo-1'}
        customerId={booking.customerId || 'cust-demo-1'}
        customerName={booking.customerName}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#ECFDF5',
    borderWidth: 1.5,
    borderColor: '#A7F3D0',
    borderRadius: 24,
    padding: 16,
    marginHorizontal: 16,
    marginBottom: 16,
    ...SHADOWS.card,
  },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  statusBox: { flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 },
  pingDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: COLORS.status.success },
  statusText: { fontSize: 10.5, fontWeight: '900', color: '#065F46', letterSpacing: 0.4 },
  etaBadge: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    backgroundColor: '#D1FAE5', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8,
  },
  etaBadgeText: { fontSize: 10, fontWeight: '800', color: '#065F46' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 10 },
  gridItem: {
    width: '48.5%', backgroundColor: '#FFFFFF', borderWidth: 1,
    borderColor: '#D1FAE5', borderRadius: 14, padding: 10,
  },
  gridKey: { fontSize: 9.5, fontWeight: '800', color: COLORS.navy[400], textTransform: 'uppercase', marginBottom: 2 },
  gridVal: { fontSize: 12, fontWeight: '800', color: COLORS.navy[900] },
  gridPayout: { fontSize: 16, fontWeight: '900', color: '#059669' },
  destinationBox: {
    flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#FFFFFF',
    borderWidth: 1, borderColor: '#A7F3D0', borderRadius: 14, padding: 10,
  },
  destKey: { fontSize: 9, fontWeight: '900', color: '#047857' },
  destVal: { fontSize: 12, fontWeight: '700', color: COLORS.navy[900], marginTop: 1 },
  navBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: '#059669',
    paddingHorizontal: 10, paddingVertical: 8, borderRadius: 10,
  },
  navText: { color: '#FFFFFF', fontSize: 11, fontWeight: '800' },
  otpGateCard: {
    marginTop: 10, backgroundColor: '#FFFBEB', borderWidth: 1.5, borderColor: '#F59E0B',
    borderRadius: 16, padding: 12,
  },
  otpGateHeader: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  otpGateTitle: { fontSize: 13, fontWeight: '900', color: '#92400E' },
  otpGateSub: { fontSize: 11, color: '#B45309', marginTop: 2, marginBottom: 8 },
  otpInput: {
    height: 48, backgroundColor: '#FFFFFF', borderWidth: 1.5, borderColor: '#D97706',
    borderRadius: 12, fontSize: 22, fontWeight: '900', letterSpacing: 10, color: COLORS.navy[950],
  },
  otpErrorText: { fontSize: 11.5, fontWeight: '700', color: '#DC2626', marginTop: 6, textAlign: 'center' },
  passengerBar: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFFFFF',
    borderRadius: 14, padding: 10, marginTop: 10, borderWidth: 1, borderColor: '#D1FAE5',
  },
  passengerName: { fontSize: 13, fontWeight: '800', color: COLORS.navy[950] },
  passengerPhone: { fontSize: 11, color: COLORS.navy[500] },
  chatBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: COLORS.navy[900],
    paddingHorizontal: 10, paddingVertical: 7, borderRadius: 10,
  },
  callBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: '#2563EB',
    paddingHorizontal: 10, paddingVertical: 7, borderRadius: 10,
  },
  callText: { color: '#FFFFFF', fontSize: 11, fontWeight: '800' },
  sosBtn: {
    alignItems: 'center', justifyContent: 'center', backgroundColor: '#DC2626',
    paddingHorizontal: 10, paddingVertical: 7, borderRadius: 10,
  },
  completeBtn: {
    marginTop: 12, backgroundColor: COLORS.navy[950], height: 50, borderRadius: 14,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
  },
  completeText: { color: '#FFFFFF', fontSize: 14, fontWeight: '900' },
});
