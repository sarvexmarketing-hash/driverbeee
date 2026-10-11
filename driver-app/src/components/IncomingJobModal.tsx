import React from 'react';
import { View, Text, Modal, TouchableOpacity, StyleSheet } from 'react-native';
import { Bell, CheckCircle2, XCircle, MapPin, Clock, Car } from 'lucide-react-native';
import { COLORS, SHADOWS } from '../constants/theme';
import { DriverBooking } from '../types';

interface IncomingJobModalProps {
  booking: DriverBooking | null;
  onAccept: () => void;
  onDecline: () => void;
}

export const IncomingJobModal: React.FC<IncomingJobModalProps> = ({
  booking,
  onAccept,
  onDecline,
}) => {
  if (!booking) return null;

  return (
    <Modal visible={!!booking} transparent animationType="slide">
      <View style={styles.overlay}>
        <View style={styles.card}>
          {/* Header */}
          <View style={styles.header}>
            <View style={styles.bellBox}>
              <Bell size={24} color={COLORS.bee[600]} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.alertLabel}>NEW CHAUFFEUR DISPATCH ALERT!</Text>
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
              <Text style={styles.key}>Trip Type</Text>
              <Text style={styles.val}>
                {booking.tripType === 'city' ? 'Within City (Hourly)' : 'Outstation Journey'}
              </Text>
            </View>

            <View style={styles.row}>
              <Text style={styles.key}>Duration</Text>
              <Text style={styles.val}>
                {booking.tripType === 'outside' ? `${booking.duration} Day(s)` : `${booking.duration} Hours`}
              </Text>
            </View>

            <View style={styles.row}>
              <Text style={styles.key}>Schedule</Text>
              <Text style={styles.val}>
                {booking.scheduleType === 'now' ? 'Immediate (Pickup Now)' : `${booking.date} at ${booking.time}`}
              </Text>
            </View>

            <View style={styles.row}>
              <Text style={styles.key}>Vehicle</Text>
              <Text style={styles.val}>{booking.carModel} ({booking.carPlate})</Text>
            </View>

            <View style={styles.row}>
              <Text style={styles.key}>Pickup Address</Text>
              <Text style={styles.val} numberOfLines={1}>{booking.pickupAddress}</Text>
            </View>

            {booking.destinationAddress && (
              <View style={[styles.row, { borderTopWidth: 1, borderTopColor: COLORS.navy[200], paddingTop: 6 }]}>
                <Text style={styles.key}>Destination</Text>
                <Text style={[styles.val, { color: COLORS.status.purple, fontWeight: '800' }]} numberOfLines={1}>
                  {booking.destinationAddress}
                </Text>
              </View>
            )}
          </View>

          {/* Buttons */}
          <View style={styles.btnRow}>
            <TouchableOpacity style={styles.declineBtn} onPress={onDecline} activeOpacity={0.8}>
              <XCircle size={18} color={COLORS.status.error} />
              <Text style={styles.declineText}>Decline</Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.acceptBtn} onPress={onAccept} activeOpacity={0.85}>
              <CheckCircle2 size={18} color="#FFFFFF" />
              <Text style={styles.acceptText}>Accept Ride</Text>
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
    ...SHADOWS.modal,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 16,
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
