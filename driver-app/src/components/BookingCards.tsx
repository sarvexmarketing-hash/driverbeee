import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Modal,
  Linking,
  ActivityIndicator,
} from 'react-native';
import {
  Clock,
  Navigation,
  ChevronRight,
  CheckCircle2,
  XCircle,
  Car,
  X,
  Phone,
  MapPin,
} from 'lucide-react-native';
import { DriverBooking, formatDisplayDate } from '../types';

export function formatBookingTypeLabel(tripType?: string): string {
  switch (tripType) {
    case 'airport':
      return 'Airport';
    case 'outside':
      return 'Outstation';
    case 'oneway':
    case 'intercity':
      return 'Inter-City (1-way)';
    case 'city':
    default:
      return 'In-City';
  }
}

export function openGoogleMapsNavigation(destinationAddress: string, lat?: number, lng?: number) {
  const dest =
    lat !== undefined && lng !== undefined
      ? `${lat},${lng}`
      : encodeURIComponent(destinationAddress);
  Linking.openURL(`https://www.google.com/maps/dir/?api=1&destination=${dest}`).catch(() => {});
}

interface NearbyBookingCardProps {
  booking: DriverBooking;
  isAccepting: boolean;
  onAccept: (bookingId: string) => void;
  onDecline: (bookingId: string) => void;
}

export const NearbyBookingCard: React.FC<NearbyBookingCardProps> = ({
  booking,
  isAccepting,
  onAccept,
  onDecline,
}) => {
  const getInitialSec = () => {
    if (!booking.expiresAt) return 10;
    const diff = Math.ceil((new Date(booking.expiresAt).getTime() - Date.now()) / 1000);
    return Math.max(0, Math.min(30, diff));
  };

  const [secondsLeft, setSecondsLeft] = useState<number>(getInitialSec);

  useEffect(() => {
    setSecondsLeft(getInitialSec());
    const t = setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(t);
  }, [booking.id, booking.requestId, booking.expiresAt]);

  const urgent = secondsLeft <= 4;

  return (
    <View style={styles.nearbyCard}>
      {/* Top Meta Bar */}
      <View style={styles.nearbyTopRow}>
        <View style={styles.typePill}>
          <Car size={12} color="#0A0A0A" />
          <Text style={styles.typePillText}>{formatBookingTypeLabel(booking.tripType)}</Text>
        </View>

        <View style={styles.topRightMeta}>
          <View style={[styles.timerPill, urgent && styles.timerPillUrgent]}>
            <Clock size={11} color={urgent ? '#B91C1C' : '#92400E'} />
            <Text style={[styles.timerPillText, urgent && { color: '#B91C1C' }]}>
              {secondsLeft}s
            </Text>
          </View>
          <View style={styles.payoutPill}>
            <Text style={styles.payoutText}>+₹{booking.driverEarnings}</Text>
          </View>
        </View>
      </View>

      {/* Distance & Trip Metrics */}
      <View style={styles.metricsStrip}>
        <Text style={styles.metricHighlight}>
          {booking.distanceToPickupKm !== undefined ? `${booking.distanceToPickupKm} km to pickup` : 'Nearby pickup'}
        </Text>
        <Text style={styles.metricDot}>•</Text>
        <Text style={styles.metricSub}>
          {booking.estimatedDistanceKm || 8.5} km trip (~{booking.estimatedDurationMinutes || 25} min)
        </Text>
      </View>

      {/* Route Timeline */}
      <View style={styles.timelineBox}>
        <View style={styles.timelineRow}>
          <View style={[styles.nodeDot, { backgroundColor: '#10B981' }]} />
          <Text style={styles.addressText} numberOfLines={2}>
            {booking.pickupAddress}
          </Text>
        </View>
        <View style={styles.timelineLine} />
        <View style={styles.timelineRow}>
          <View style={[styles.nodeSquare, { backgroundColor: '#0A0A0A' }]} />
          <Text style={styles.addressTextMuted} numberOfLines={2}>
            {booking.destinationAddress || booking.area || 'City Destination'}
          </Text>
        </View>
      </View>

      {/* Actions */}
      <View style={styles.actionRow}>
        <TouchableOpacity
          style={styles.declineBtn}
          onPress={() => onDecline(booking.id)}
          disabled={isAccepting}
          activeOpacity={0.8}
        >
          <XCircle size={16} color="#DC2626" />
          <Text style={styles.declineBtnText}>Decline</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.acceptBtn, isAccepting && { opacity: 0.7 }]}
          onPress={() => onAccept(booking.id)}
          disabled={isAccepting}
          activeOpacity={0.88}
        >
          {isAccepting ? (
            <ActivityIndicator size="small" color="#0A0A0A" />
          ) : (
            <CheckCircle2 size={16} color="#0A0A0A" />
          )}
          <Text style={styles.acceptBtnText}>
            {isAccepting ? 'Claiming...' : 'Accept Ride'}
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

interface UpcomingBookingCardProps {
  trip: DriverBooking;
  onViewDetails: (trip: DriverBooking) => void;
}

export const UpcomingBookingCard: React.FC<UpcomingBookingCardProps> = ({
  trip,
  onViewDetails,
}) => {
  return (
    <View style={styles.upcomingCard}>
      <View style={styles.upcomingHeader}>
        <View style={styles.scheduleBadge}>
          <Clock size={12} color="#92400E" />
          <Text style={styles.scheduleBadgeText}>
            {formatDisplayDate(trip.date)} • {trip.time}
          </Text>
        </View>
        <View style={styles.statusAssignedBadge}>
          <Text style={styles.statusAssignedText}>
            {trip.status === 'DRIVER_ASSIGNED' ? 'ASSIGNED' : trip.status.toUpperCase()}
          </Text>
        </View>
      </View>

      <View style={styles.timelineBox}>
        <View style={styles.timelineRow}>
          <View style={[styles.nodeDot, { backgroundColor: '#10B981' }]} />
          <Text style={styles.addressText} numberOfLines={1}>
            {trip.pickupAddress}
          </Text>
        </View>
        <View style={styles.timelineLine} />
        <View style={styles.timelineRow}>
          <View style={[styles.nodeSquare, { backgroundColor: '#0A0A0A' }]} />
          <Text style={styles.addressTextMuted} numberOfLines={1}>
            {trip.destinationAddress || trip.area || 'Destination'}
          </Text>
        </View>
      </View>

      <View style={styles.upcomingFooter}>
        <Text style={styles.upcomingPayout}>Est. Payout ₹{trip.driverEarnings}</Text>
        <View style={styles.upcomingActions}>
          <TouchableOpacity
            style={styles.navChipBtn}
            onPress={() => openGoogleMapsNavigation(trip.pickupAddress, trip.pickupLat, trip.pickupLng)}
            activeOpacity={0.85}
          >
            <Navigation size={13} color="#0A0A0A" />
            <Text style={styles.navChipText}>Navigate</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.detailChipBtn}
            onPress={() => onViewDetails(trip)}
            activeOpacity={0.85}
          >
            <Text style={styles.detailChipText}>Details</Text>
            <ChevronRight size={13} color="#374151" />
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
};

interface RecentTripRowProps {
  trip: DriverBooking;
  onPress?: (trip: DriverBooking) => void;
}

export const RecentTripRow: React.FC<RecentTripRowProps> = ({ trip, onPress }) => {
  const isCancelled = trip.status.includes('CANCEL') || trip.status === 'cancelled';

  return (
    <TouchableOpacity
      style={styles.recentCard}
      onPress={() => onPress?.(trip)}
      activeOpacity={onPress ? 0.85 : 1}
    >
      <View style={styles.recentTop}>
        <View style={styles.recentRefRow}>
          <Text style={styles.recentId}>{trip.id}</Text>
          <Text style={styles.recentDate}>
            {formatDisplayDate(trip.date)} • {trip.time}
          </Text>
        </View>
        <Text style={[styles.recentFare, isCancelled && { color: '#6B7280' }]}>
          {isCancelled ? '₹0' : `+₹${trip.driverEarnings}`}
        </Text>
      </View>

      <Text style={styles.recentRoute} numberOfLines={1}>
        {trip.pickupAddress} → {trip.destinationAddress || trip.area || 'Local Ride'}
      </Text>

      <View style={styles.recentBottom}>
        <Text style={styles.recentCustomer}>
          {trip.customerName} • {formatBookingTypeLabel(trip.tripType)}
        </Text>
        <View style={[styles.statusPill, isCancelled ? styles.statusCancelled : styles.statusCompleted]}>
          <Text style={isCancelled ? styles.statusCancelledText : styles.statusCompletedText}>
            {isCancelled ? 'CANCELLED' : 'COMPLETED'}
          </Text>
        </View>
      </View>
    </TouchableOpacity>
  );
};

interface BookingDetailModalProps {
  booking: DriverBooking | null;
  onClose: () => void;
}

export const BookingDetailModal: React.FC<BookingDetailModalProps> = ({ booking, onClose }) => {
  if (!booking) return null;

  return (
    <Modal visible={!!booking} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.modalBackdrop}>
        <View style={styles.modalCard}>
          <View style={styles.modalHeader}>
            <View>
              <Text style={styles.modalTitle}>Booking {booking.id}</Text>
              <Text style={styles.modalSub}>
                {formatBookingTypeLabel(booking.tripType)} • {formatDisplayDate(booking.date)} at {booking.time}
              </Text>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <X size={20} color="#111827" />
            </TouchableOpacity>
          </View>

          <View style={styles.modalBody}>
            <View style={styles.detailRow}>
              <Text style={styles.detailKey}>Customer</Text>
              <Text style={styles.detailVal}>{booking.customerName}</Text>
            </View>
            <View style={styles.detailRow}>
              <Text style={styles.detailKey}>Vehicle</Text>
              <Text style={styles.detailVal}>
                {booking.carModel} ({booking.carPlate})
              </Text>
            </View>
            <View style={styles.detailRow}>
              <Text style={styles.detailKey}>Trip Distance</Text>
              <Text style={styles.detailVal}>
                {booking.estimatedDistanceKm || 8.5} km ({booking.duration}h)
              </Text>
            </View>
            <View style={styles.detailRow}>
              <Text style={styles.detailKey}>Driver Payout</Text>
              <Text style={[styles.detailVal, { color: '#047857', fontWeight: '900' }]}>
                ₹{booking.driverEarnings}
              </Text>
            </View>
            <View style={styles.detailAddressBox}>
              <MapPin size={14} color="#059669" />
              <Text style={styles.detailAddress}>{booking.pickupAddress}</Text>
            </View>
            <View style={styles.detailAddressBox}>
              <MapPin size={14} color="#111827" />
              <Text style={styles.detailAddress}>{booking.destinationAddress || booking.area || 'City Destination'}</Text>
            </View>
          </View>

          <View style={styles.modalActions}>
            {Boolean(booking.customerPhone) && (
              <TouchableOpacity
                style={styles.callCustomerBtn}
                onPress={() => Linking.openURL(`tel:${booking.customerPhone}`).catch(() => {})}
              >
                <Phone size={15} color="#111827" />
                <Text style={styles.callCustomerText}>Call Customer</Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity
              style={styles.navMapsBtn}
              onPress={() => openGoogleMapsNavigation(booking.pickupAddress, booking.pickupLat, booking.pickupLng)}
            >
              <Navigation size={15} color="#0A0A0A" />
              <Text style={styles.navMapsText}>Navigate Pickup</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  nearbyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: '#FDE68A',
    padding: 16,
    shadowColor: '#0A0A0A',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.06,
    shadowRadius: 14,
    elevation: 4,
  },
  nearbyTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  typePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  typePillText: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#0A0A0A',
  },
  topRightMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  timerPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#FFFBEB',
    borderWidth: 1,
    borderColor: '#FDE68A',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
  },
  timerPillUrgent: {
    backgroundColor: '#FEE2E2',
    borderColor: '#FCA5A5',
  },
  timerPillText: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#92400E',
  },
  payoutPill: {
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  payoutText: {
    fontSize: 14,
    fontWeight: '900',
    color: '#047857',
  },
  metricsStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 10,
  },
  metricHighlight: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#059669',
  },
  metricDot: {
    fontSize: 12,
    color: '#9CA3AF',
  },
  metricSub: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#4B5563',
  },
  timelineBox: {
    backgroundColor: '#F9FAFB',
    borderRadius: 14,
    padding: 12,
    marginBottom: 12,
  },
  timelineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  nodeDot: {
    width: 9,
    height: 9,
    borderRadius: 5,
  },
  nodeSquare: {
    width: 9,
    height: 9,
    borderRadius: 2,
  },
  timelineLine: {
    width: 1.5,
    height: 12,
    backgroundColor: '#D1D5DB',
    marginLeft: 3.7,
    marginVertical: 2,
  },
  addressText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '700',
    color: '#111827',
  },
  addressTextMuted: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: '600',
    color: '#4B5563',
  },
  actionRow: {
    flexDirection: 'row',
    gap: 10,
  },
  declineBtn: {
    flex: 0.9,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: 44,
    borderRadius: 12,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  declineBtnText: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#DC2626',
  },
  acceptBtn: {
    flex: 1.4,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: 44,
    borderRadius: 12,
    backgroundColor: '#FBBF24',
    shadowColor: '#F59E0B',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 6,
    elevation: 3,
  },
  acceptBtnText: {
    fontSize: 14,
    fontWeight: '900',
    color: '#0A0A0A',
  },
  upcomingCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    padding: 14,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  upcomingHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  scheduleBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 8,
  },
  scheduleBadgeText: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#78350F',
  },
  statusAssignedBadge: {
    backgroundColor: '#EFF6FF',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  statusAssignedText: {
    fontSize: 10.5,
    fontWeight: '800',
    color: '#1D4ED8',
  },
  upcomingFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  upcomingPayout: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#047857',
  },
  upcomingActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  navChipBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#FBBF24',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  navChipText: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#0A0A0A',
  },
  detailChipBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    backgroundColor: '#F3F4F6',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  detailChipText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#374151',
  },
  recentCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    padding: 14,
  },
  recentTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  recentRefRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  recentId: {
    fontSize: 13,
    fontWeight: '800',
    color: '#111827',
  },
  recentDate: {
    fontSize: 11.5,
    color: '#6B7280',
  },
  recentFare: {
    fontSize: 15,
    fontWeight: '900',
    color: '#047857',
  },
  recentRoute: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#374151',
    marginBottom: 8,
  },
  recentBottom: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  recentCustomer: {
    fontSize: 11.5,
    color: '#6B7280',
  },
  statusPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  statusCompleted: {
    backgroundColor: '#ECFDF5',
  },
  statusCompletedText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#047857',
  },
  statusCancelled: {
    backgroundColor: '#FEF2F2',
  },
  statusCancelledText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#DC2626',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(10,10,10,0.6)',
    justifyContent: 'flex-end',
  },
  modalCard: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    paddingBottom: 28,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '900',
    color: '#111827',
  },
  modalSub: {
    fontSize: 12.5,
    color: '#6B7280',
    marginTop: 2,
  },
  closeBtn: {
    padding: 6,
    borderRadius: 999,
    backgroundColor: '#F3F4F6',
  },
  modalBody: {
    backgroundColor: '#F9FAFB',
    borderRadius: 16,
    padding: 14,
    gap: 8,
    marginBottom: 16,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  detailKey: {
    fontSize: 12.5,
    color: '#6B7280',
  },
  detailVal: {
    fontSize: 13,
    fontWeight: '700',
    color: '#111827',
  },
  detailAddressBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingTop: 4,
  },
  detailAddress: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: '600',
    color: '#1F2937',
  },
  modalActions: {
    flexDirection: 'row',
    gap: 10,
  },
  callCustomerBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: 46,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#D1D5DB',
    backgroundColor: '#FFFFFF',
  },
  callCustomerText: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#111827',
  },
  navMapsBtn: {
    flex: 1.3,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: 46,
    borderRadius: 12,
    backgroundColor: '#FBBF24',
  },
  navMapsText: {
    fontSize: 13.5,
    fontWeight: '900',
    color: '#0A0A0A',
  },
});
