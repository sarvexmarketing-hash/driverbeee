import React, { useState, useEffect } from 'react';
import { View, Text, Modal, TouchableOpacity, StyleSheet, Vibration, Animated } from 'react-native';
import { Bell, CheckCircle2, XCircle, MapPin, Clock, Car, Navigation } from 'lucide-react-native';
import { COLORS, SHADOWS } from '../constants/theme';
import { DriverBooking } from '../types';

interface IncomingJobModalProps {
  booking: DriverBooking | null;
  onAccept: () => void;
  onDecline: () => void;
  isAccepting?: boolean;
}

export const IncomingJobModal: React.FC<IncomingJobModalProps> = ({
  booking,
  onAccept,
  onDecline,
  isAccepting = false,
}) => {
  const computeInitialSeconds = (expiresAt?: string) => {
    if (!expiresAt) return 10;
    const diff = Math.ceil((new Date(expiresAt).getTime() - Date.now()) / 1000);
    return Math.max(1, Math.min(30, diff || 10));
  };

  const [secondsLeft, setSecondsLeft] = useState(10);
  const [totalSeconds, setTotalSeconds] = useState(10);

  useEffect(() => {
    if (!booking) {
      setSecondsLeft(10);
      setTotalSeconds(10);
      return;
    }

    const initial = computeInitialSeconds(booking.expiresAt);
    setSecondsLeft(initial);
    setTotalSeconds(initial);

    // Continuous Uber/Rapido repeating ring vibration until driver responds or ride is taken
    try {
      Vibration.vibrate([0, 650, 350, 650, 350], true);
    } catch {}

    const interval = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          onDecline();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => {
      clearInterval(interval);
      try {
        Vibration.cancel();
      } catch {}
    };
  }, [booking?.id, booking?.requestId, booking?.expiresAt]);

  if (!booking) return null;

  const progressPercent = Math.max(0, Math.min(100, (secondsLeft / Math.max(1, totalSeconds)) * 100));

  return (
    <Modal visible={!!booking} transparent animationType="slide">
      <View style={styles.overlay}>
        <View style={styles.card}>
          {/* Rapido/Uber Style Countdown Progress Bar */}
          <View style={styles.progressBarBg}>
            <View style={[styles.progressBarFill, { width: `${progressPercent}%` }]} />
          </View>

          {/* Header */}
          <View style={styles.header}>
            <View style={styles.bellBox}>
              <Bell size={24} color={COLORS.bee[600]} />
            </View>
            <View style={{ flex: 1 }}>
              <View style={styles.badgeRow}>
                <Text style={styles.alertLabel}>NEW RIDE REQUEST</Text>
                <View style={styles.timerBadge}>
                  <Clock size={11} color={COLORS.status.error} />
                  <Text style={styles.timerText}>{secondsLeft}s</Text>
                </View>
              </View>
              <Text style={styles.bookingId}>{booking.id}</Text>
            </View>
            <View style={styles.earningBadge}>
              <Text style={styles.earningLabel}>YOUR EARNING</Text>
              <Text style={styles.earningValue}>₹{booking.driverEarnings}</Text>
            </View>
          </View>

          {/* Details Table */}
          <View style={styles.detailsBox}>
            <View style={styles.row}>
              <Text style={styles.key}>Ride Type</Text>
              <Text style={styles.val}>
                {(booking.vehicleCategory || 'Sedan').toUpperCase()} • {booking.tripType === 'city' ? 'City Ride' : 'Outstation'}
              </Text>
            </View>

            <View style={styles.row}>
              <Text style={styles.key}>Pickup Away</Text>
              <Text style={[styles.val, { color: '#047857' }]}>
                {booking.distanceToPickupKm !== undefined ? `${booking.distanceToPickupKm} km away` : 'Nearby'} •{' '}
                {booking.pickupEtaMinutes !== undefined ? `${booking.pickupEtaMinutes} min` : '5 min'}
              </Text>
            </View>

            <View style={styles.row}>
              <Text style={styles.key}>Distance / Est. Time</Text>
              <Text style={styles.val}>
                {booking.estimatedDistanceKm || 8.5} km • ~{booking.estimatedDurationMinutes || 25} min
              </Text>
            </View>

            <View style={styles.row}>
              <Text style={styles.key}>Estimated Fare</Text>
              <Text style={styles.val}>₹{booking.estimatedFare}</Text>
            </View>

            <View style={styles.row}>
              <Text style={styles.key}>Pickup Location</Text>
              <Text style={styles.val} numberOfLines={2}>{booking.pickupAddress}</Text>
            </View>

            <View style={[styles.row, { borderTopWidth: 1, borderTopColor: COLORS.navy[200], paddingTop: 6 }]}>
              <Text style={styles.key}>Destination</Text>
              <Text style={[styles.val, { color: COLORS.status.purple, fontWeight: '800' }]} numberOfLines={2}>
                {booking.destinationAddress || booking.area || 'City Destination'}
              </Text>
            </View>
          </View>

          {/* Buttons */}
          <View style={styles.btnRow}>
            <TouchableOpacity style={styles.declineBtn} onPress={onDecline} disabled={isAccepting} activeOpacity={0.8}>
              <XCircle size={18} color={COLORS.status.error} />
              <Text style={styles.declineText}>Reject</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.acceptBtn, isAccepting && { opacity: 0.7 }]}
              onPress={onAccept}
              disabled={isAccepting}
              activeOpacity={0.85}
            >
              <CheckCircle2 size={18} color="#FFFFFF" />
              <Text style={styles.acceptText}>{isAccepting ? 'Claiming...' : `Accept Ride (${secondsLeft}s)`}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(7, 11, 20, 0.75)',
    justifyContent: 'center',
    padding: 20,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 20,
    overflow: 'hidden',
    ...SHADOWS.modal,
  },
  progressBarBg: {
    height: 4,
    backgroundColor: COLORS.navy[100],
    borderRadius: 2,
    marginBottom: 14,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: COLORS.bee[500],
    borderRadius: 2,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 16,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 2,
  },
  timerBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEE2E2',
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 6,
    gap: 3,
  },
  timerText: {
    fontSize: 10,
    fontWeight: '800',
    color: COLORS.status.error,
  },
  bellBox: {
    width: 48,
    height: 48,
    borderRadius: 16,
    backgroundColor: COLORS.bee[100],
    borderWidth: 1,
    borderColor: COLORS.bee[300],
    alignItems: 'center',
    justifyContent: 'center',
  },
  alertLabel: {
    fontSize: 10,
    fontWeight: '900',
    color: COLORS.bee[700],
    letterSpacing: 0.5,
  },
  bookingId: {
    fontSize: 18,
    fontWeight: '900',
    color: COLORS.navy[950],
  },
  earningBadge: {
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 6,
    alignItems: 'center',
  },
  earningLabel: {
    fontSize: 8,
    fontWeight: '900',
    color: '#047857',
  },
  earningValue: {
    fontSize: 16,
    fontWeight: '900',
    color: '#047857',
  },
  detailsBox: {
    backgroundColor: COLORS.navy[50],
    borderWidth: 1,
    borderColor: COLORS.navy[200],
    borderRadius: 16,
    padding: 14,
    gap: 8,
    marginBottom: 20,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 2,
  },
  key: {
    fontSize: 12,
    color: COLORS.navy[500],
  },
  val: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.navy[950],
    maxWidth: '65%',
  },
  btnRow: {
    flexDirection: 'row',
    gap: 12,
  },
  declineBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FEE2E2',
    borderWidth: 1,
    borderColor: '#FCA5A5',
    height: 50,
    borderRadius: 14,
    gap: 6,
  },
  declineText: {
    color: COLORS.status.error,
    fontSize: 14,
    fontWeight: '800',
  },
  acceptBtn: {
    flex: 1.4,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.bee[600],
    height: 50,
    borderRadius: 14,
    gap: 6,
    ...SHADOWS.cta,
  },
  acceptText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
  },
});
