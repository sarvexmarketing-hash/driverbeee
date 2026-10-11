import React, { useState } from 'react';
import {
  View,
  Text,
  Modal,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Image,
  Linking,
  Alert,
} from 'react-native';
import { X, Calendar, Clock, MapPin, Phone, Car, FileText, Ban, AlertCircle } from 'lucide-react-native';
import { COLORS, SHADOWS } from '../constants/theme';
import { useBookings } from '../context/BookingContext';
import { BookingRecord, formatDisplayDate } from '../types';

interface MyBookingsDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenReceipt: (bookingId: string) => void;
}

export const MyBookingsDrawer: React.FC<MyBookingsDrawerProps> = ({
  isOpen,
  onClose,
  onOpenReceipt,
}) => {
  const { bookings, cancelBooking } = useBookings();
  const [tab, setTab] = useState<'active' | 'past'>('active');

  const activeBookings = bookings.filter(
    (b) => b.status === 'assigned' || b.status === 'accepted' || b.status === 'pending' || b.status === 'ongoing'
  );
  const pastBookings = bookings.filter(
    (b) => b.status === 'completed' || b.status === 'cancelled'
  );

  const displayed = tab === 'active' ? activeBookings : pastBookings;

  const handleCancel = (id: string) => {
    Alert.alert(
      'Cancel Booking',
      'Are you sure you want to cancel this booking?',
      [
        { text: 'Keep Booking', style: 'cancel' },
        { text: 'Yes, Cancel', style: 'destructive', onPress: () => cancelBooking(id) },
      ]
    );
  };

  return (
    <Modal visible={isOpen} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={styles.drawerCard}>
          {/* Header */}
          <View style={styles.header}>
            <View>
              <Text style={styles.title}>My Driver Bookings</Text>
              <Text style={styles.subtitle}>Track active chauffeurs & review trip history</Text>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <X size={18} color={COLORS.navy[700]} />
            </TouchableOpacity>
          </View>

          {/* Tabs */}
          <View style={styles.tabRow}>
            <TouchableOpacity
              style={[styles.tabBtn, tab === 'active' && styles.tabBtnActive]}
              onPress={() => setTab('active')}
            >
              <Text style={[styles.tabText, tab === 'active' && styles.tabTextActive]}>
                Active Trips ({activeBookings.length})
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.tabBtn, tab === 'past' && styles.tabBtnActive]}
              onPress={() => setTab('past')}
            >
              <Text style={[styles.tabText, tab === 'past' && styles.tabTextActive]}>
                Past & Completed ({pastBookings.length})
              </Text>
            </TouchableOpacity>
          </View>

          {/* List */}
          <ScrollView contentContainerStyle={styles.listContent} showsVerticalScrollIndicator={false}>
            {displayed.length === 0 ? (
              <View style={styles.emptyBox}>
                <Calendar size={40} color={COLORS.navy[300]} />
                <Text style={styles.emptyTitle}>
                  {tab === 'active' ? 'No active bookings' : 'No past bookings yet'}
                </Text>
                <Text style={styles.emptyDesc}>
                  {tab === 'active'
                    ? 'When you book a chauffeur, your live ride will appear here.'
                    : 'Your completed journeys and digital invoices will be listed here.'}
                </Text>
              </View>
            ) : (
              displayed.map((item) => (
                <View key={item.id} style={styles.bookingCard}>
                  {/* Card Header */}
                  <View style={styles.cardTop}>
                    <View style={styles.idRow}>
                      <Text style={styles.bookingId}>{item.id}</Text>
                      <View
                        style={[
                          styles.statusBadge,
                          item.status === 'completed'
                            ? styles.statusCompleted
                            : item.status === 'cancelled'
                            ? styles.statusCancelled
                            : styles.statusActive,
                        ]}
                      >
                        <Text
                          style={[
                            styles.statusText,
                            item.status === 'completed'
                              ? styles.statusTextCompleted
                              : item.status === 'cancelled'
                              ? styles.statusTextCancelled
                              : styles.statusTextActive,
                          ]}
                        >
                          {item.status.toUpperCase()}
                        </Text>
                      </View>
                    </View>
                    <Text style={styles.fareAmount}>₹{item.amount}</Text>
                  </View>

                  {/* Trip Details */}
                  <View style={styles.tripInfo}>
                    <View style={styles.infoRow}>
                      <Calendar size={13} color={COLORS.navy[500]} />
                      <Text style={styles.infoText}>
                        {formatDisplayDate(item.date)} at {item.time} ({item.duration}h {item.tripType === 'outside' ? 'Outstation' : 'City'})
                      </Text>
                    </View>

                    <View style={styles.infoRow}>
                      <MapPin size={13} color={COLORS.bee[700]} />
                      <Text style={styles.infoText} numberOfLines={1}>
                        {item.area || item.pickupAddress || 'Warangal'}
                      </Text>
                    </View>

                    <View style={styles.infoRow}>
                      <Car size={13} color={COLORS.navy[500]} />
                      <Text style={styles.infoText} numberOfLines={1}>
                        {item.carName} • {item.forWhom}
                      </Text>
                    </View>
                  </View>

                  {/* Driver Section */}
                  {item.driver && (
                    <View style={styles.driverSection}>
                      <Image source={{ uri: item.driver.photo }} style={styles.driverImg} />
                      <View style={{ flex: 1 }}>
                        <Text style={styles.driverName}>{item.driver.name}</Text>
                        <Text style={styles.driverBadge}>{item.driver.badge}</Text>
                      </View>
                      {item.status !== 'cancelled' && item.driver.phone && (
                        <TouchableOpacity
                          style={styles.phoneBtn}
                          onPress={() => Linking.openURL(`tel:${item.driver!.phone}`)}
                        >
                          <Phone size={14} color="#FFFFFF" />
                        </TouchableOpacity>
                      )}
                    </View>
                  )}

                  {/* Bottom Actions */}
                  <View style={styles.cardActions}>
                    <TouchableOpacity
                      style={styles.receiptAction}
                      onPress={() => onOpenReceipt(item.id)}
                    >
                      <FileText size={13} color={COLORS.navy[700]} />
                      <Text style={styles.receiptActionText}>Digital Invoice</Text>
                    </TouchableOpacity>

                    {tab === 'active' && item.status !== 'cancelled' && (
                      <TouchableOpacity
                        style={styles.cancelAction}
                        onPress={() => handleCancel(item.id)}
                      >
                        <Ban size={13} color={COLORS.status.error} />
                        <Text style={styles.cancelActionText}>Cancel Ride</Text>
                      </TouchableOpacity>
                    )}
                  </View>
                </View>
              ))
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(7, 11, 20, 0.65)',
    justifyContent: 'flex-end',
  },
  drawerCard: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    maxHeight: '90%',
    paddingBottom: 24,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.navy[100],
  },
  title: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.navy[950],
  },
  subtitle: {
    fontSize: 11,
    color: COLORS.navy[500],
    marginTop: 2,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: COLORS.navy[100],
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabRow: {
    flexDirection: 'row',
    marginHorizontal: 20,
    marginTop: 12,
    marginBottom: 8,
    backgroundColor: COLORS.navy[100],
    borderRadius: 12,
    padding: 3,
    gap: 4,
  },
  tabBtn: {
    flex: 1,
    paddingVertical: 8,
    alignItems: 'center',
    borderRadius: 9,
  },
  tabBtnActive: {
    backgroundColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 2,
    elevation: 2,
  },
  tabText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.navy[600],
  },
  tabTextActive: {
    fontWeight: '800',
    color: COLORS.navy[950],
  },
  listContent: {
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 20,
  },
  emptyBox: {
    alignItems: 'center',
    paddingVertical: 50,
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.navy[900],
    marginTop: 12,
  },
  emptyDesc: {
    fontSize: 12,
    color: COLORS.navy[500],
    textAlign: 'center',
    marginTop: 4,
    maxWidth: 240,
    lineHeight: 16,
  },
  bookingCard: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: COLORS.navy[200],
    borderRadius: 18,
    padding: 14,
    marginBottom: 12,
    ...SHADOWS.card,
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  idRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  bookingId: {
    fontSize: 13,
    fontWeight: '900',
    color: COLORS.navy[950],
  },
  statusBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  statusActive: {
    backgroundColor: '#FEF3C7',
  },
  statusCompleted: {
    backgroundColor: '#ECFDF5',
  },
  statusCancelled: {
    backgroundColor: '#FEE2E2',
  },
  statusText: {
    fontSize: 9,
    fontWeight: '900',
  },
  statusTextActive: {
    color: '#B45309',
  },
  statusTextCompleted: {
    color: '#047857',
  },
  statusTextCancelled: {
    color: '#B91C1C',
  },
  fareAmount: {
    fontSize: 15,
    fontWeight: '900',
    color: COLORS.bee[700],
  },
  tripInfo: {
    backgroundColor: COLORS.navy[50],
    borderRadius: 12,
    padding: 10,
    gap: 6,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  infoText: {
    fontSize: 11,
    color: COLORS.navy[800],
    flex: 1,
  },
  driverSection: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 10,
    backgroundColor: COLORS.bee[50],
    borderWidth: 1,
    borderColor: COLORS.bee[200],
    borderRadius: 12,
    padding: 8,
    gap: 10,
  },
  driverImg: {
    width: 36,
    height: 36,
    borderRadius: 10,
  },
  driverName: {
    fontSize: 12,
    fontWeight: '800',
    color: COLORS.navy[950],
  },
  driverBadge: {
    fontSize: 10,
    color: COLORS.bee[700],
    fontWeight: '700',
  },
  phoneBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: COLORS.status.success,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardActions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 10,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: COLORS.navy[100],
  },
  receiptAction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  receiptActionText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.navy[700],
  },
  cancelAction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  cancelActionText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.status.error,
  },
});
