import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Linking } from 'react-native';
import { Phone, CheckCircle2, Car, MapPin, Clock, Navigation } from 'lucide-react-native';
import { COLORS, SHADOWS } from '../constants/theme';
import { DriverBooking } from '../types';

interface ActiveRideCardProps {
  booking: DriverBooking;
  onComplete: () => void;
}

export const ActiveRideCard: React.FC<ActiveRideCardProps> = ({ booking, onComplete }) => {
  const handleCallCustomer = () => {
    if (booking.customerPhone) {
      Linking.openURL(`tel:${booking.customerPhone}`);
    }
  };

  return (
    <View style={styles.card}>
      {/* Top Status */}
      <View style={styles.topRow}>
        <View style={styles.statusBox}>
          <View style={styles.pingDot} />
          <Text style={styles.statusText}>RIDE IN PROGRESS</Text>
        </View>
        <Text style={styles.bookingId}>{booking.id}</Text>
      </View>

      {/* Grid of Trip Info */}
      <View style={styles.grid}>
        <View style={styles.gridItem}>
          <Text style={styles.gridKey}>Passenger</Text>
          <Text style={styles.gridVal} numberOfLines={1}>{booking.forWhom || booking.customerName}</Text>
        </View>

        <View style={styles.gridItem}>
          <Text style={styles.gridKey}>Trip Package</Text>
          <Text style={styles.gridVal}>
            {booking.tripType === 'outside' ? `${booking.duration} Day(s) Outstation` : `${booking.duration}h City Ride`}
          </Text>
        </View>

        <View style={styles.gridItem}>
          <Text style={styles.gridKey}>Vehicle</Text>
          <Text style={styles.gridVal} numberOfLines={1}>{booking.carModel}</Text>
          <Text style={styles.gridPlate}>{booking.carPlate}</Text>
        </View>

        <View style={styles.gridItem}>
          <Text style={styles.gridKey}>Your Payout</Text>
          <Text style={styles.gridPayout}>₹{booking.driverEarnings}</Text>
        </View>
      </View>

      {/* Destination if outstation */}
      {booking.destinationAddress && (
        <View style={styles.destinationBox}>
          <MapPin size={14} color={COLORS.status.purple} />
          <View style={{ flex: 1 }}>
            <Text style={styles.destKey}>OUTSTATION DESTINATION</Text>
            <Text style={styles.destVal} numberOfLines={1}>{booking.destinationAddress}</Text>
          </View>
        </View>
      )}

      {/* Passenger Contact Bar */}
      <View style={styles.passengerBar}>
        <View style={{ flex: 1 }}>
          <Text style={styles.passengerName}>{booking.customerName}</Text>
          <Text style={styles.passengerPhone}>{booking.customerPhone}</Text>
        </View>
        <TouchableOpacity style={styles.callBtn} onPress={handleCallCustomer} activeOpacity={0.8}>
          <Phone size={16} color="#FFFFFF" />
          <Text style={styles.callText}>Call Customer</Text>
        </TouchableOpacity>
      </View>

      {/* Mark Completed Button */}
      <TouchableOpacity style={styles.completeBtn} onPress={onComplete} activeOpacity={0.85}>
        <CheckCircle2 size={20} color="#FFFFFF" />
        <Text style={styles.completeText}>Mark Ride as Completed</Text>
      </TouchableOpacity>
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
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  statusBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  pingDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: COLORS.status.success,
  },
  statusText: {
    fontSize: 10.5,
    fontWeight: '900',
    color: '#065F46',
    letterSpacing: 0.5,
  },
  bookingId: {
    fontSize: 12,
    fontWeight: '800',
    color: COLORS.navy[400],
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 10,
  },
  gridItem: {
    width: '48.5%',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#D1FAE5',
    borderRadius: 14,
    padding: 10,
  },
  gridKey: {
    fontSize: 10,
    fontWeight: '600',
    color: COLORS.navy[400],
    marginBottom: 2,
  },
  gridVal: {
    fontSize: 12,
    fontWeight: '800',
    color: COLORS.navy[950],
  },
  gridPlate: {
    fontSize: 10,
    fontWeight: '800',
    color: COLORS.bee[700],
    marginTop: 1,
  },
  gridPayout: {
    fontSize: 14,
    fontWeight: '900',
    color: '#059669',
  },
  destinationBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FAF5FF',
    borderWidth: 1,
    borderColor: '#E9D5FF',
    borderRadius: 12,
    padding: 10,
    gap: 8,
    marginBottom: 10,
  },
  destKey: {
    fontSize: 9,
    fontWeight: '900',
    color: COLORS.status.purple,
    letterSpacing: 0.5,
  },
  destVal: {
    fontSize: 12,
    fontWeight: '800',
    color: COLORS.navy[950],
  },
  passengerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#D1FAE5',
    borderRadius: 14,
    padding: 10,
    gap: 10,
    marginBottom: 12,
  },
  passengerName: {
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.navy[950],
  },
  passengerPhone: {
    fontSize: 11,
    color: COLORS.navy[500],
    marginTop: 1,
  },
  callBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.status.success,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    gap: 6,
  },
  callText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
  },
  completeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#059669',
    height: 48,
    borderRadius: 14,
    gap: 8,
    ...SHADOWS.card,
  },
  completeText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
  },
});
