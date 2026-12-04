import React, { useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  Image,
  Linking,
  Alert,
} from 'react-native';
import { Calendar, MapPin, Car, Phone, FileText, Ban, RefreshCw, KeyRound, MessageCircle } from 'lucide-react-native';
import { COLORS, SHADOWS } from '../constants/theme';
import { useBookings } from '../context/BookingContext';
import { useAuth } from '../context/AuthContext';
import { formatDisplayDate } from '../types';
import { EmailReceiptModal } from '../components/EmailReceiptModal';
import { RouteMapPreview } from '../components/RouteMapPreview';
import { RideChatModal } from '../components/RideChatModal';

export const BookingsScreen: React.FC = () => {
  const { profile } = useAuth();
  const { bookings, cancelBooking, refreshBookings } = useBookings();
  const [tab, setTab] = useState<'active' | 'past'>('active');
  const [selectedReceiptId, setSelectedReceiptId] = useState<string | null>(null);
  const [isReceiptOpen, setIsReceiptOpen] = useState(false);
  const [chatTarget, setChatTarget] = useState<{ bookingId: string; driverId: string; driverName: string } | null>(null);

  const active = bookings.filter((b) =>
    ['pending', 'REQUESTED', 'SEARCHING_DRIVER', 'assigned', 'DRIVER_ASSIGNED', 'accepted', 'DRIVER_ACCEPTED', 'DRIVER_ARRIVING', 'DRIVER_ARRIVED', 'DRIVER_AT_PICKUP', 'OTP_VERIFIED', 'RIDE_STARTED', 'RIDE_IN_PROGRESS', 'active', 'ongoing'].includes(b.status)
  );
  const past = bookings.filter((b) =>
    ['completed', 'RIDE_COMPLETED', 'PAYMENT_COMPLETED', 'RATED', 'cancelled', 'CANCELLED_BY_CUSTOMER', 'CANCELLED_BY_DRIVER', 'EXPIRED', 'NO_DRIVER_FOUND', 'NO_DRIVER_AVAILABLE'].includes(b.status)
  );

  const list = tab === 'active' ? active : past;

  const handleCancel = (id: string) => {
    Alert.alert('Cancel Ride', 'Are you sure you wish to cancel this driver reservation?', [
      { text: 'Keep Ride', style: 'cancel' },
      { text: 'Cancel Ride', style: 'destructive', onPress: () => cancelBooking(id) },
    ]);
  };

  return (
    <View style={styles.container}>
      {/* Top Header */}
      <View style={styles.topHeader}>
        <View>
          <Text style={styles.headerTitle}>My Driver Bookings</Text>
          <Text style={styles.headerSub}>Real-time trip status & chauffeur tracking</Text>
        </View>
        <TouchableOpacity style={styles.refreshBtn} onPress={refreshBookings}>
          <RefreshCw size={16} color={COLORS.navy[700]} />
        </TouchableOpacity>
      </View>

      {/* Segmented Control */}
      <View style={styles.tabContainer}>
        <TouchableOpacity
          style={[styles.tabBtn, tab === 'active' && styles.tabBtnActive]}
          onPress={() => setTab('active')}
        >
          <Text style={[styles.tabText, tab === 'active' && styles.tabTextActive]}>
            Active & Upcoming ({active.length})
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tabBtn, tab === 'past' && styles.tabBtnActive]}
          onPress={() => setTab('past')}
        >
          <Text style={[styles.tabText, tab === 'past' && styles.tabTextActive]}>
            Past Trips ({past.length})
          </Text>
        </TouchableOpacity>
      </View>

      {/* Bookings List */}
      <ScrollView contentContainerStyle={styles.listContent} showsVerticalScrollIndicator={false}>
        {list.length === 0 ? (
          <View style={styles.emptyView}>
            <Calendar size={48} color={COLORS.navy[300]} />
            <Text style={styles.emptyTitle}>
              {tab === 'active' ? 'No active journeys' : 'No past bookings found'}
            </Text>
            <Text style={styles.emptyDesc}>
              {tab === 'active'
                ? 'Your requested chauffeurs will appear here once booked.'
                : 'Completed trips and downloadable receipts will appear here.'}
            </Text>
          </View>
        ) : (
          list.map((booking) => (
            <View key={booking.id} style={styles.card}>
              <View style={styles.cardHeader}>
                <View style={styles.idGroup}>
                  <Text style={styles.bookingId}>{booking.id}</Text>
                  <View
                    style={[
                      styles.statusPill,
                      booking.status === 'completed'
                        ? styles.statusPillCompleted
                        : booking.status === 'cancelled'
                        ? styles.statusPillCancelled
                        : styles.statusPillActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.statusText,
                        booking.status === 'completed'
                          ? styles.statusTextCompleted
                          : booking.status === 'cancelled'
                          ? styles.statusTextCancelled
                          : styles.statusTextActive,
                      ]}
                    >
                      {booking.status.toUpperCase()}
                    </Text>
                  </View>
                </View>
                <Text style={styles.amount}>₹{booking.amount}</Text>
              </View>

              {/* Ride Summary */}
              <View style={styles.infoCard}>
                <View style={styles.infoRow}>
                  <Calendar size={13} color={COLORS.navy[500]} />
                  <Text style={styles.infoText}>
                    {formatDisplayDate(booking.date)} at {booking.time} ({booking.duration}h {booking.tripType === 'outside' ? 'Outstation' : 'City'})
                  </Text>
                </View>

                <View style={styles.infoRow}>
                  <MapPin size={13} color={COLORS.bee[700]} />
                  <Text style={styles.infoText} numberOfLines={1}>
                    {booking.area || booking.pickupAddress || 'Warangal'}
                  </Text>
                </View>

                <View style={styles.infoRow}>
                  <Car size={13} color={COLORS.navy[500]} />
                  <Text style={styles.infoText}>
                    {booking.carName} • {booking.forWhom}
                  </Text>
                </View>
              </View>

              {/* Driver Details, Live Tracking & OTP */}
              {booking.rideOtp && tab === 'active' && !booking.otpVerified && (
                <View style={styles.otpPillRow}>
                  <KeyRound size={14} color="#B45309" />
                  <Text style={styles.otpPillText}>Ride Start OTP: {booking.rideOtp}</Text>
                  {booking.driverEtaMinutes && (
                    <Text style={styles.etaChipText}>• ETA {booking.driverEtaMinutes} min</Text>
                  )}
                </View>
              )}

              {tab === 'active' && booking.driver && (
                <View style={{ marginBottom: 10 }}>
                  <RouteMapPreview
                    pickupLabel={booking.pickupAddress || 'Pickup'}
                    dropLabel={booking.dropAddress}
                    pickupLat={booking.pickupLat}
                    pickupLng={booking.pickupLng}
                    dropLat={booking.dropLat}
                    dropLng={booking.dropLng}
                    driverLat={booking.driverLat}
                    driverLng={booking.driverLng}
                    etaMinutes={booking.driverEtaMinutes}
                    distanceKm={booking.estimatedDistanceKm}
                    height={130}
                  />
                </View>
              )}

              {booking.driver && (
                <View style={styles.driverBox}>
                  <Image source={{ uri: booking.driver.photo }} style={styles.driverAvatar} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.driverName}>{booking.driver.name}</Text>
                    <Text style={styles.driverBadge}>
                      ★ {booking.driver.rating} • {booking.driver.vehicleNumber || 'TS-03-DB-4412'}
                    </Text>
                  </View>
                  {tab === 'active' && (
                    <TouchableOpacity
                      style={[styles.callBtn, { backgroundColor: COLORS.navy[900], marginRight: 6 }]}
                      onPress={() =>
                        setChatTarget({
                          bookingId: booking.id,
                          driverId: booking.driver!.id,
                          driverName: booking.driver!.name,
                        })
                      }
                    >
                      <MessageCircle size={14} color="#FFFFFF" />
                    </TouchableOpacity>
                  )}
                  {booking.status !== 'cancelled' && booking.driver.phone && (
                    <TouchableOpacity
                      style={styles.callBtn}
                      onPress={() => Linking.openURL(`tel:${booking.driver!.phone}`)}
                    >
                      <Phone size={14} color="#FFFFFF" />
                    </TouchableOpacity>
                  )}
                </View>
              )}

              {/* Action Buttons */}
              <View style={styles.actionsRow}>
                <TouchableOpacity
                  style={styles.invoiceBtn}
                  onPress={() => {
                    setSelectedReceiptId(booking.id);
                    setIsReceiptOpen(true);
                  }}
                >
                  <FileText size={14} color={COLORS.navy[700]} />
                  <Text style={styles.invoiceBtnText}>View Receipt</Text>
                </TouchableOpacity>

                {tab === 'active' && booking.status !== 'cancelled' && (
                  <TouchableOpacity
                    style={styles.cancelBtn}
                    onPress={() => handleCancel(booking.id)}
                  >
                    <Ban size={14} color={COLORS.status.error} />
                    <Text style={styles.cancelBtnText}>Cancel</Text>
                  </TouchableOpacity>
                )}
              </View>
            </View>
          ))
        )}
      </ScrollView>

      <EmailReceiptModal
        isOpen={isReceiptOpen}
        onClose={() => setIsReceiptOpen(false)}
        bookingId={selectedReceiptId}
      />

      {chatTarget && (
        <RideChatModal
          isOpen={!!chatTarget}
          onClose={() => setChatTarget(null)}
          bookingId={chatTarget.bookingId}
          currentUserId={profile?.id || 'cust-demo-1'}
          peerUserId={chatTarget.driverId}
          peerName={chatTarget.driverName}
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFD',
  },
  topHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 12,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: COLORS.navy[100],
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '900',
    color: COLORS.navy[950],
  },
  headerSub: {
    fontSize: 11,
    color: COLORS.navy[500],
    marginTop: 2,
  },
  refreshBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: COLORS.navy[100],
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabContainer: {
    flexDirection: 'row',
    backgroundColor: COLORS.navy[100],
    borderRadius: 12,
    marginHorizontal: 20,
    marginVertical: 12,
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
    paddingBottom: 40,
  },
  emptyView: {
    alignItems: 'center',
    paddingVertical: 60,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.navy[900],
    marginTop: 12,
  },
  emptyDesc: {
    fontSize: 12,
    color: COLORS.navy[500],
    textAlign: 'center',
    marginTop: 4,
    maxWidth: 260,
    lineHeight: 16,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: COLORS.navy[200],
    padding: 14,
    marginBottom: 12,
    ...SHADOWS.card,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  idGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  bookingId: {
    fontSize: 14,
    fontWeight: '900',
    color: COLORS.navy[950],
  },
  statusPill: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  statusPillActive: {
    backgroundColor: '#FEF3C7',
  },
  statusPillCompleted: {
    backgroundColor: '#ECFDF5',
  },
  statusPillCancelled: {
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
  amount: {
    fontSize: 16,
    fontWeight: '900',
    color: COLORS.bee[700],
  },
  infoCard: {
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
  driverBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.bee[50],
    borderWidth: 1,
    borderColor: COLORS.bee[200],
    borderRadius: 12,
    padding: 8,
    marginTop: 10,
    gap: 10,
  },
  driverAvatar: {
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
    fontWeight: '700',
    color: COLORS.bee[700],
  },
  callBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: COLORS.status.success,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 10,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: COLORS.navy[100],
  },
  invoiceBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  invoiceBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.navy[700],
  },
  cancelBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  cancelBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.status.error,
  },
  otpPillRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#FFFBEB',
    borderWidth: 1,
    borderColor: '#FDE68A',
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 10,
    marginTop: 8,
    marginBottom: 6,
  },
  otpPillText: { fontSize: 12, fontWeight: '900', color: '#92400E' },
  etaChipText: { fontSize: 11, fontWeight: '700', color: '#047857' },
});
