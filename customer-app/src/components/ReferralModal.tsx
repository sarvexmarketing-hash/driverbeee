import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  Modal,
  TouchableOpacity,
  TextInput,
  ScrollView,
  StyleSheet,
  Share,
  Alert,
} from 'react-native';
import { X, Gift, Share2, CheckCircle2, Users } from 'lucide-react-native';
import { COLORS } from '../constants/theme';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../services/apiClient';

interface ReferralModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const ReferralModal: React.FC<ReferralModalProps> = ({ isOpen, onClose }) => {
  const { profile, refreshProfile } = useAuth();
  const [referralCode, setReferralCode] = useState(profile?.referral_code || 'BEE2026');
  const [config, setConfig] = useState({ referrer_reward: 100, referee_discount: 50 });
  const [stats, setStats] = useState({ totalInvites: 0, completedInvites: 0, totalEarned: 0 });
  const [referrals, setReferrals] = useState<any[]>([]);
  const [applyInput, setApplyInput] = useState('');
  const [isApplying, setIsApplying] = useState(false);

  const loadReferrals = async () => {
    try {
      const uId = profile?.id || 'cust-demo-1';
      const { ok, data } = await apiRequest(`/api/referrals?userId=${encodeURIComponent(uId)}`);
      if (ok && data?.success) {
        if (data.referralCode) setReferralCode(data.referralCode);
        if (data.config) setConfig(data.config);
        if (data.stats) setStats(data.stats);
        if (Array.isArray(data.referrals)) setReferrals(data.referrals);
      }
    } catch {}
  };

  useEffect(() => {
    if (isOpen) loadReferrals();
  }, [isOpen]);

  const handleShare = async () => {
    try {
      await Share.share({
        message: `Book verified car drivers across Telangana & Andhra Pradesh with DriverBee! Use my referral code ${referralCode} to get ₹${config.referee_discount} wallet bonus on signup.`,
      });
    } catch {}
  };

  const handleApplyCode = async () => {
    if (!applyInput.trim()) return;
    setIsApplying(true);
    try {
      const { ok, data } = await apiRequest('/api/referrals', {
        method: 'POST',
        body: JSON.stringify({
          userId: profile?.id || 'cust-demo-1',
          referralCode: applyInput.trim(),
        }),
      });
      if (ok && data?.success) {
        Alert.alert('Success!', data.message || 'Referral bonus credited!');
        setApplyInput('');
        await refreshProfile();
        loadReferrals();
      } else {
        Alert.alert('Notice', data?.error || 'Could not apply referral code');
      }
    } finally {
      setIsApplying(false);
    }
  };

  return (
    <Modal visible={isOpen} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={styles.sheet}>
          <View style={styles.header}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Gift size={20} color={COLORS.bee[600]} />
              <Text style={styles.title}>Refer & Earn</Text>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <X size={18} color={COLORS.navy[700]} />
            </TouchableOpacity>
          </View>

          <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
            <View style={styles.heroCard}>
              <Text style={styles.heroBadge}>INVITE FRIENDS • EARN REAL CASH</Text>
              <Text style={styles.heroTitle}>
                Get ₹{config.referrer_reward} for every friend who completes a ride!
              </Text>
              <Text style={styles.heroSub}>
                Your friend immediately receives ₹{config.referee_discount} in their DriverBee Wallet.
              </Text>

              <View style={styles.codeBox}>
                <Text style={styles.codeLabel}>YOUR REFERRAL CODE</Text>
                <Text style={styles.codeValue}>{referralCode}</Text>
              </View>

              <TouchableOpacity style={styles.shareBtn} onPress={handleShare} activeOpacity={0.85}>
                <Share2 size={16} color="#FFFFFF" />
                <Text style={styles.shareBtnText}>Invite & Share Code</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.statsRow}>
              <View style={styles.statCard}>
                <Text style={styles.statVal}>{stats.totalInvites}</Text>
                <Text style={styles.statLabel}>Friends Invited</Text>
              </View>
              <View style={styles.statCard}>
                <Text style={styles.statVal}>{stats.completedInvites}</Text>
                <Text style={styles.statLabel}>Completed Rides</Text>
              </View>
              <View style={styles.statCard}>
                <Text style={[styles.statVal, { color: '#059669' }]}>₹{stats.totalEarned}</Text>
                <Text style={styles.statLabel}>Earned</Text>
              </View>
            </View>

            <View style={styles.applyCard}>
              <Text style={styles.sectionHeading}>HAVE A REFERRAL CODE?</Text>
              <View style={styles.applyRow}>
                <TextInput
                  style={styles.applyInput}
                  value={applyInput}
                  onChangeText={setApplyInput}
                  placeholder="Enter friend's code"
                  autoCapitalize="characters"
                />
                <TouchableOpacity
                  style={styles.applyBtn}
                  onPress={handleApplyCode}
                  disabled={isApplying}
                >
                  <Text style={styles.applyBtnText}>{isApplying ? '...' : 'Apply'}</Text>
                </TouchableOpacity>
              </View>
            </View>

            <Text style={styles.sectionHeading}>REFERRAL TRACKING ({referrals.length})</Text>
            {referrals.length === 0 ? (
              <View style={styles.emptyBox}>
                <Users size={26} color={COLORS.navy[300]} />
                <Text style={styles.emptyText}>No referrals yet. Share your code to start earning!</Text>
              </View>
            ) : (
              referrals.map((r) => (
                <View key={r.id} style={styles.refRow}>
                  <CheckCircle2 size={16} color={r.status === 'REWARDED' ? '#059669' : '#D97706'} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.refName}>{r.referred_name || 'Invited Friend'}</Text>
                    <Text style={styles.refStatus}>Status: {r.status}</Text>
                  </View>
                  <Text style={styles.refReward}>₹{r.reward_amount}</Text>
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
  overlay: { flex: 1, backgroundColor: 'rgba(7,11,20,0.65)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: '#FFFFFF', borderTopLeftRadius: 26, borderTopRightRadius: 26, maxHeight: '88%' },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    padding: 18, borderBottomWidth: 1, borderBottomColor: COLORS.navy[100],
  },
  title: { fontSize: 17, fontWeight: '900', color: COLORS.navy[950] },
  closeBtn: {
    width: 32, height: 32, borderRadius: 16, backgroundColor: COLORS.navy[100],
    alignItems: 'center', justifyContent: 'center',
  },
  body: { padding: 16, paddingBottom: 32, gap: 14 },
  heroCard: {
    backgroundColor: '#FFFBEB', borderRadius: 20, padding: 18,
    borderWidth: 1, borderColor: '#FDE68A', alignItems: 'center',
  },
  heroBadge: { fontSize: 9.5, fontWeight: '900', color: '#B45309', letterSpacing: 0.7 },
  heroTitle: { fontSize: 17, fontWeight: '900', color: COLORS.navy[950], textAlign: 'center', marginTop: 6 },
  heroSub: { fontSize: 12, color: COLORS.navy[600], textAlign: 'center', marginTop: 4 },
  codeBox: {
    marginTop: 14, backgroundColor: '#FFFFFF', borderWidth: 1.5, borderStyle: 'dashed',
    borderColor: '#D97706', borderRadius: 14, paddingHorizontal: 24, paddingVertical: 10, alignItems: 'center',
  },
  codeLabel: { fontSize: 9, fontWeight: '800', color: COLORS.navy[400] },
  codeValue: { fontSize: 22, fontWeight: '900', color: '#B45309', letterSpacing: 2, marginTop: 2 },
  shareBtn: {
    marginTop: 14, width: '100%', height: 46, borderRadius: 12, backgroundColor: COLORS.bee[500],
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
  },
  shareBtnText: { color: '#FFFFFF', fontSize: 14, fontWeight: '900' },
  statsRow: { flexDirection: 'row', gap: 8 },
  statCard: {
    flex: 1, backgroundColor: COLORS.navy[50], borderRadius: 14, padding: 12,
    alignItems: 'center', borderWidth: 1, borderColor: COLORS.navy[200],
  },
  statVal: { fontSize: 18, fontWeight: '900', color: COLORS.navy[950] },
  statLabel: { fontSize: 10.5, color: COLORS.navy[500], marginTop: 2, fontWeight: '600' },
  applyCard: {
    backgroundColor: COLORS.navy[50], borderRadius: 16, padding: 14,
    borderWidth: 1, borderColor: COLORS.navy[200],
  },
  sectionHeading: { fontSize: 10, fontWeight: '900', color: COLORS.navy[500], letterSpacing: 0.6 },
  applyRow: { flexDirection: 'row', gap: 8, marginTop: 8 },
  applyInput: {
    flex: 1, height: 42, backgroundColor: '#FFFFFF', borderRadius: 10,
    borderWidth: 1, borderColor: COLORS.navy[200], paddingHorizontal: 12, fontWeight: '700',
  },
  applyBtn: {
    backgroundColor: COLORS.navy[900], paddingHorizontal: 16, borderRadius: 10,
    alignItems: 'center', justifyContent: 'center',
  },
  applyBtnText: { color: '#FFFFFF', fontWeight: '800', fontSize: 13 },
  emptyBox: {
    alignItems: 'center', padding: 20, backgroundColor: COLORS.navy[50],
    borderRadius: 14, gap: 6,
  },
  emptyText: { fontSize: 12, color: COLORS.navy[500], textAlign: 'center' },
  refRow: {
    flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12,
    borderRadius: 12, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: COLORS.navy[200],
  },
  refName: { fontSize: 13, fontWeight: '800', color: COLORS.navy[900] },
  refStatus: { fontSize: 11, color: COLORS.navy[500] },
  refReward: { fontSize: 14, fontWeight: '900', color: '#059669' },
});
