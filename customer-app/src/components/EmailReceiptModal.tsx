import React from 'react';
import { View, Text, Modal, TouchableOpacity, StyleSheet, Share } from 'react-native';
import { X, CheckCircle, Share2, Printer, ShieldCheck } from 'lucide-react-native';
import { COLORS, SHADOWS } from '../constants/theme';
import { DriverBeeLogo } from './DriverBeeLogo';
import { useBookings } from '../context/BookingContext';
import { formatDisplayDate } from '../types';

interface EmailReceiptModalProps {
  isOpen: boolean;
  onClose: () => void;
  bookingId: string | null;
}

export const EmailReceiptModal: React.FC<EmailReceiptModalProps> = ({
  isOpen,
  onClose,
  bookingId,
}) => {
  const { bookings } = useBookings();
  const booking = bookings.find((b) => b.id === bookingId) || bookings[0];

  const handleShare = async () => {
    if (!booking) return;
    try {
      await Share.share({
        message: `DriverBee Booking Receipt [${booking.id}]\nAmount: ₹${booking.amount}\nDate: ${booking.date} at ${booking.time}\nDriver: ${booking.driver?.name || 'Verified Chauffeur'}\nPickup: ${booking.area || 'Warangal'}`,
      });
    } catch {}
  };

  if (!booking) return null;

  return (
    <Modal visible={isOpen} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={styles.card}>
          <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
            <X size={18} color={COLORS.navy[700]} />
          </TouchableOpacity>

          <View style={styles.receiptTop}>
            <DriverBeeLogo height={26} />
            <Text style={styles.receiptTag}>TAX INVOICE / RECEIPT</Text>
          </View>

          <View style={styles.verifiedRow}>
            <CheckCircle size={16} color={COLORS.status.success} />
            <Text style={styles.verifiedText}>Booking Confirmed & Dispatched</Text>
          </View>

          {/* Receipt Lines */}
          <View style={styles.invoiceBody}>
            <View style={styles.line}>
              <Text style={styles.lineKey}>Receipt Number:</Text>
              <Text style={styles.lineVal}>{booking.id}</Text>
            </View>
            <View style={styles.line}>
              <Text style={styles.lineKey}>Date & Time:</Text>
              <Text style={styles.lineVal}>{formatDisplayDate(booking.date)} • {booking.time}</Text>
            </View>
            <View style={styles.line}>
              <Text style={styles.lineKey}>Trip Package:</Text>
              <Text style={styles.lineVal}>
                {booking.duration}h ({booking.tripType === 'outside' ? 'Outstation' : 'City'})
              </Text>
            </View>
            <View style={styles.line}>
              <Text style={styles.lineKey}>Assigned Chauffeur:</Text>
              <Text style={styles.lineVal}>{booking.driver?.name || 'Assigned Driver'}</Text>
            </View>
            <View style={styles.line}>
              <Text style={styles.lineKey}>Pickup Point:</Text>
              <Text style={styles.lineVal} numberOfLines={1}>{booking.area || booking.pickupAddress || 'Warangal'}</Text>
            </View>
            <View style={styles.line}>
              <Text style={styles.lineKey}>Passenger:</Text>
              <Text style={styles.lineVal}>{booking.forWhom}</Text>
            </View>

            <View style={styles.divider} />

            <View style={styles.line}>
              <Text style={styles.totalKey}>Total Fare</Text>
              <Text style={styles.totalVal}>₹{booking.amount}</Text>
            </View>
          </View>

          {/* Action Row */}
          <View style={styles.btnRow}>
            <TouchableOpacity style={styles.shareBtn} onPress={handleShare}>
              <Share2 size={16} color={COLORS.navy[900]} />
              <Text style={styles.shareText}>Share Receipt</Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.doneBtn} onPress={onClose}>
              <Text style={styles.doneText}>Done</Text>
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
    backgroundColor: 'rgba(7, 11, 20, 0.7)',
    justifyContent: 'center',
    padding: 20,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 20,
    ...SHADOWS.modal,
    position: 'relative',
  },
  closeBtn: {
    position: 'absolute',
    top: 16,
    right: 16,
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: COLORS.navy[100],
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 10,
  },
  receiptTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.navy[200],
    paddingRight: 40,
  },
  receiptTag: {
    fontSize: 9,
    fontWeight: '900',
    color: COLORS.navy[500],
    letterSpacing: 0.5,
  },
  verifiedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ECFDF5',
    padding: 10,
    borderRadius: 12,
    marginTop: 14,
    gap: 8,
  },
  verifiedText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#065F46',
  },
  invoiceBody: {
    backgroundColor: COLORS.navy[50],
    borderRadius: 14,
    padding: 14,
    marginTop: 14,
    gap: 8,
  },
  line: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  lineKey: {
    fontSize: 12,
    color: COLORS.navy[500],
  },
  lineVal: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.navy[950],
    maxWidth: '60%',
  },
  divider: {
    height: 1,
    backgroundColor: COLORS.navy[200],
    marginVertical: 4,
  },
  totalKey: {
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.navy[950],
  },
  totalVal: {
    fontSize: 18,
    fontWeight: '900',
    color: COLORS.bee[700],
  },
  btnRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 18,
  },
  shareBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.navy[100],
    height: 46,
    borderRadius: 12,
    gap: 6,
  },
  shareText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.navy[900],
  },
  doneBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.navy[950],
    height: 46,
    borderRadius: 12,
  },
  doneText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#FFFFFF',
  },
});
