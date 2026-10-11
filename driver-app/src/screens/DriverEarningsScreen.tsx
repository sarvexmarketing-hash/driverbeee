import React from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  Alert,
} from 'react-native';
import { Wallet, TrendingUp, ArrowDownLeft, CheckCircle2, AlertCircle } from 'lucide-react-native';
import { COLORS, SHADOWS } from '../constants/theme';
import { useAuth } from '../context/AuthContext';
import { useDriver } from '../context/DriverContext';
import { formatDisplayDate } from '../types';

export const DriverEarningsScreen: React.FC = () => {
  const { driverProfile } = useAuth();
  const { completedTrips } = useDriver();

  const handleRequestPayout = () => {
    Alert.alert(
      'Request Payout',
      `Submit withdrawal request for ₹${driverProfile?.todayEarnings || 0} to your registered UPI / Bank account?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Request Transfer',
          onPress: () => Alert.alert('Payout Initiated', 'Funds will be transferred to your account within 2 hours.'),
        },
      ]
    );
  };

  return (
    <View style={styles.container}>
      {/* Top Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Driver Earnings & Payouts</Text>
        <Text style={styles.headerSub}>Transparent commission & instant daily settlements</Text>
      </View>

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {/* Total Today Payout Card */}
        <View style={styles.earningsCard}>
          <Text style={styles.cardLabel}>TODAY'S NET EARNINGS</Text>
          <Text style={styles.cardAmount}>₹{driverProfile?.todayEarnings || 1850}</Text>
          <Text style={styles.cardSub}>Total Lifetime: ₹{driverProfile?.totalEarnings?.toLocaleString('en-IN') || '48,900'}</Text>

          <TouchableOpacity
            style={styles.payoutBtn}
            onPress={handleRequestPayout}
            activeOpacity={0.85}
          >
            <Wallet size={16} color="#FFFFFF" />
            <Text style={styles.payoutBtnText}>Request Instant Payout to UPI</Text>
          </TouchableOpacity>
        </View>

        {/* Commission Policy Banner */}
        <View style={styles.policyCard}>
          <CheckCircle2 size={18} color="#047857" />
          <View style={{ flex: 1 }}>
            <Text style={styles.policyTitle}>85% Direct Driver Payout Guaranteed</Text>
            <Text style={styles.policySub}>
              DriverBee charges only 15% platform and insurance maintenance fee. Zero hidden deductions.
            </Text>
          </View>
        </View>

        {/* Completed Trips Ledger */}
        <Text style={styles.sectionHeading}>EARNINGS HISTORY</Text>
        {completedTrips.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyText}>No completed trips recorded yet.</Text>
          </View>
        ) : (
          completedTrips.map((trip) => (
            <View key={trip.id} style={styles.tripRow}>
              <View style={styles.iconBox}>
                <ArrowDownLeft size={16} color="#047857" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.tripCustomer}>{trip.customerName}</Text>
                <Text style={styles.tripMeta}>
                  {formatDisplayDate(trip.date)} • {trip.duration}h {trip.tripType}
                </Text>
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <Text style={styles.tripEarnings}>+₹{trip.driverEarnings}</Text>
                <Text style={styles.tripTotal}>Gross: ₹{trip.estimatedFare}</Text>
              </View>
            </View>
          ))
        )}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFD',
  },
  header: {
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
  scroll: {
    padding: 20,
    paddingBottom: 40,
  },
  earningsCard: {
    backgroundColor: COLORS.navy[950],
    borderRadius: 24,
    padding: 22,
    alignItems: 'center',
    marginBottom: 16,
    ...SHADOWS.card,
  },
  cardLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: COLORS.bee[400],
    letterSpacing: 0.8,
  },
  cardAmount: {
    fontSize: 34,
    fontWeight: '900',
    color: '#FFFFFF',
    marginVertical: 4,
  },
  cardSub: {
    fontSize: 11,
    color: COLORS.navy[400],
    marginBottom: 16,
  },
  payoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.bee[600],
    height: 46,
    borderRadius: 12,
    width: '100%',
    gap: 8,
    ...SHADOWS.cta,
  },
  payoutBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
  },
  policyCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    borderRadius: 16,
    padding: 14,
    gap: 12,
    marginBottom: 20,
  },
  policyTitle: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#065F46',
  },
  policySub: {
    fontSize: 11,
    color: '#047857',
    marginTop: 2,
    lineHeight: 15,
  },
  sectionHeading: {
    fontSize: 11,
    fontWeight: '900',
    color: COLORS.navy[400],
    letterSpacing: 0.8,
    marginBottom: 12,
  },
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 24,
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 12,
    color: COLORS.navy[400],
  },
  tripRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: COLORS.navy[200],
    borderRadius: 14,
    padding: 12,
    marginBottom: 8,
    gap: 12,
  },
  iconBox: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#ECFDF5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tripCustomer: {
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.navy[950],
  },
  tripMeta: {
    fontSize: 11,
    color: COLORS.navy[500],
    marginTop: 2,
  },
  tripEarnings: {
    fontSize: 14,
    fontWeight: '900',
    color: '#047857',
  },
  tripTotal: {
    fontSize: 10,
    color: COLORS.navy[400],
    marginTop: 1,
  },
});
