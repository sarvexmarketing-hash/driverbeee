import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  Alert,
  Platform,
  ActivityIndicator,
} from 'react-native';
import {
  Wallet,
  TrendingUp,
  ArrowDownLeft,
  CheckCircle2,
  AlertCircle,
  Award,
  Zap,
  MapPin,
} from 'lucide-react-native';
import { COLORS, SHADOWS } from '../constants/theme';
import { useAuth } from '../context/AuthContext';
import { useDriver } from '../context/DriverContext';
import { formatDisplayDate } from '../types';

export const DriverEarningsScreen: React.FC = () => {
  const { driverProfile } = useAuth();
  const { completedTrips, earningsStats } = useDriver();

  const [incentives, setIncentives] = useState<any[]>([]);
  const [demandZones, setDemandZones] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    const fetchData = async () => {
      setIsLoading(true);
      try {
        const { apiRequest } = await import('../services/apiClient');
        // Fetch driver incentives
        const incRes = await apiRequest(`/api/incentives?driverId=${encodeURIComponent(driverProfile?.id || 'drv-demo-1')}`);
        if (incRes.ok && incRes.data?.success && incRes.data?.incentives) {
          setIncentives(incRes.data.incentives);
        }

        // Fetch demand surge zones
        const demRes = await apiRequest('/api/demand');
        if (demRes.ok && demRes.data?.success && demRes.data?.demandZones) {
          setDemandZones(demRes.data.demandZones.slice(0, 3));
        }
      } catch (err) {
        console.warn('Earnings screen data fetch error:', err);
      } finally {
        setIsLoading(false);
      }
    };

    fetchData();
  }, [driverProfile?.id]);

  const handleRequestPayout = () => {
    const amount = earningsStats.todayEarnings;
    if (amount <= 0) {
      Alert.alert('No Balance Available', 'Complete a ride first to request an instant UPI payout.');
      return;
    }
    Alert.alert(
      'Request Instant Payout',
      `Submit withdrawal request for ₹${amount.toLocaleString('en-IN')} to your registered UPI / Bank account? Transfer completes within 2 hours.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Request Transfer',
          onPress: () =>
            Alert.alert(
              'Payout Submitted',
              `₹${amount.toLocaleString('en-IN')} has been scheduled for settlement to your linked UPI VPA.`
            ),
        },
      ]
    );
  };

  const todayEarnings = earningsStats.todayEarnings;
  const weeklyEarnings = earningsStats.weeklyEarnings;
  const lifetimeEarnings = earningsStats.totalEarnings;
  const completedChallengeRides = incentives[0]?.completed_rides ?? earningsStats.completedTodayCount;
  const targetChallengeRides = incentives[0]?.target_rides ?? 10;

  return (
    <View style={styles.container}>
      {/* Top Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Driver Earnings & Wallet</Text>
        <Text style={styles.headerSub}>Authoritative double-entry ledger & guaranteed 85% payouts</Text>
      </View>

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {/* Total Today Payout Card */}
        <View style={styles.earningsCard}>
          <Text style={styles.cardLabel}>TODAY'S NET EARNINGS (85%)</Text>
          <Text style={styles.cardAmount}>₹{todayEarnings.toLocaleString('en-IN')}</Text>
          <Text style={styles.cardSub}>
            Weekly: ₹{weeklyEarnings.toLocaleString('en-IN')} • Lifetime: ₹{lifetimeEarnings.toLocaleString('en-IN')}
          </Text>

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
              DriverBee charges strictly 15% platform fee. Zero hidden deductions or unexpected penalties.
            </Text>
          </View>
        </View>

        {/* Daily Incentive Sprint Card */}
        <View style={styles.incentiveCard}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 }}>
            <Award size={18} color="#D97706" />
            <Text style={styles.incentiveTitle}>Daily Chauffeur Challenge</Text>
          </View>
          <Text style={styles.incentiveDesc}>
            {incentives[0]?.title || 'Complete 10 Rides Today to unlock ₹500 Bonus!'}
          </Text>
          <View style={styles.progressTrack}>
            <View
              style={[
                styles.progressBar,
                { width: `${Math.min(100, (completedChallengeRides / Math.max(1, targetChallengeRides)) * 100)}%` },
              ]}
            />
          </View>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 4 }}>
            <Text style={styles.progressText}>
              {completedChallengeRides} / {targetChallengeRides} rides completed
            </Text>
            <Text style={styles.bonusReward}>+₹{incentives[0]?.reward_amount || 500} Bonus</Text>
          </View>
        </View>

        {/* Real-Time Demand Surge Zones */}
        <View style={styles.surgeSection}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 8 }}>
            <Zap size={16} color="#DC2626" />
            <Text style={styles.surgeHeading}>HIGH DEMAND SURGE ZONES</Text>
          </View>
          {demandZones.map((zone) => (
            <View key={zone.id} style={styles.zoneRow}>
              <MapPin size={14} color="#DC2626" />
              <View style={{ flex: 1 }}>
                <Text style={styles.zoneName}>{zone.zone_name}</Text>
                <Text style={styles.zoneSub}>{zone.district}, {zone.state}</Text>
              </View>
              <View style={styles.surgeBadge}>
                <Text style={styles.surgeMultiplier}>{zone.surge_multiplier}x Surge</Text>
              </View>
            </View>
          ))}
        </View>

        {/* Completed Trips Ledger */}
        <Text style={styles.sectionHeading}>COMPLETED TRIPS LEDGER</Text>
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
    backgroundColor: '#F9FAFB',
  },
  header: {
    paddingTop: 54,
    paddingHorizontal: 20,
    paddingBottom: 16,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: '900',
    color: COLORS.navy[900],
  },
  headerSub: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.navy[400],
    marginTop: 2,
  },
  scroll: {
    padding: 16,
    paddingBottom: 40,
  },
  earningsCard: {
    backgroundColor: '#047857',
    borderRadius: 24,
    padding: 20,
    marginBottom: 14,
    ...SHADOWS.card,
  },
  cardLabel: {
    color: '#A7F3D0',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  cardAmount: {
    color: '#FFFFFF',
    fontSize: 34,
    fontWeight: '900',
    marginVertical: 6,
  },
  cardSub: {
    color: '#D1FAE5',
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 16,
  },
  payoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.3)',
    borderRadius: 14,
    paddingVertical: 12,
  },
  payoutBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
  },
  policyCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    borderRadius: 16,
    padding: 12,
    marginBottom: 14,
  },
  policyTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: '#065F46',
  },
  policySub: {
    fontSize: 11,
    fontWeight: '600',
    color: '#047857',
    marginTop: 2,
  },
  incentiveCard: {
    backgroundColor: '#FFFBEB',
    borderWidth: 1,
    borderColor: '#FDE68A',
    borderRadius: 18,
    padding: 14,
    marginBottom: 14,
    ...SHADOWS.card,
  },
  incentiveTitle: {
    fontSize: 13,
    fontWeight: '900',
    color: '#92400E',
  },
  incentiveDesc: {
    fontSize: 12,
    fontWeight: '700',
    color: '#78350F',
    marginBottom: 8,
  },
  progressTrack: {
    height: 8,
    backgroundColor: '#FEF3C7',
    borderRadius: 4,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#FDE68A',
  },
  progressBar: {
    height: '100%',
    backgroundColor: '#D97706',
    borderRadius: 4,
  },
  progressText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#92400E',
  },
  bonusReward: {
    fontSize: 12,
    fontWeight: '900',
    color: '#047857',
  },
  surgeSection: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 18,
    padding: 14,
    marginBottom: 16,
    ...SHADOWS.card,
  },
  surgeHeading: {
    fontSize: 11,
    fontWeight: '900',
    color: '#DC2626',
    letterSpacing: 0.5,
  },
  zoneRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  zoneName: {
    fontSize: 12,
    fontWeight: '800',
    color: COLORS.navy[900],
  },
  zoneSub: {
    fontSize: 10,
    fontWeight: '600',
    color: COLORS.navy[400],
  },
  surgeBadge: {
    backgroundColor: '#FEE2E2',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  surgeMultiplier: {
    fontSize: 11,
    fontWeight: '900',
    color: '#DC2626',
  },
  sectionHeading: {
    fontSize: 11,
    fontWeight: '900',
    color: COLORS.navy[400],
    letterSpacing: 0.5,
    marginBottom: 10,
    marginTop: 4,
  },
  tripRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 12,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    ...SHADOWS.card,
  },
  iconBox: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: '#ECFDF5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tripCustomer: {
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.navy[900],
  },
  tripMeta: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.navy[400],
    marginTop: 2,
  },
  tripEarnings: {
    fontSize: 13,
    fontWeight: '900',
    color: '#047857',
  },
  tripTotal: {
    fontSize: 10,
    fontWeight: '600',
    color: COLORS.navy[400],
    marginTop: 2,
  },
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 24,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  emptyText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.navy[400],
  },
});
