import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  Image,
  Linking,
  Alert,
  Modal,
} from 'react-native';
import {
  User,
  Phone,
  Shield,
  Star,
  Car,
  FileText,
  LogOut,
  ExternalLink,
  ChevronRight,
  Headphones,
  CheckCircle2,
  AlertCircle,
  Clock,
  ShieldCheck,
} from 'lucide-react-native';
import { COLORS, SHADOWS } from '../constants/theme';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../services/apiClient';
import { DriverOnboardingScreen } from './DriverOnboardingScreen';

export const DriverProfileScreen: React.FC = () => {
  const { driverProfile, application, signOut } = useAuth();
  const [isKycModalOpen, setIsKycModalOpen] = useState(false);

  const docs = application?.documents || [];
  const aadhaarDoc = docs.find((d) => d.type === 'AADHAAR');
  const dlDoc = docs.find((d) => d.type === 'DRIVING_LICENSE');
  const panDoc = docs.find((d) => d.type === 'PAN');
  const isApproved =
    application?.status === 'APPROVED' ||
    (!application && driverProfile?.verificationStatus === 'APPROVED');

  const derivedCompleted: string[] = [];
  const derivedMissing: string[] = [];

  if (aadhaarDoc) {
    derivedCompleted.push(
      `Aadhaar Card (${aadhaarDoc.documentNumber || 'Uploaded'} • ${aadhaarDoc.status})`
    );
  } else if (!isApproved) {
    derivedMissing.push('Aadhaar Card (Number & Photo)');
  }

  if (dlDoc) {
    derivedCompleted.push(
      `Driving License (${dlDoc.documentNumber || 'Uploaded'} • ${dlDoc.status})`
    );
  } else if (!isApproved) {
    derivedMissing.push('Driving License (Number & Photo)');
  }

  if (panDoc) {
    derivedCompleted.push(
      `PAN Card (${panDoc.documentNumber || 'Uploaded'} • ${panDoc.status})`
    );
  }

  const derivedScore = isApproved
    ? 100
    : Math.min(95, (aadhaarDoc ? 45 : 0) + (dlDoc ? 45 : 0) + (panDoc ? 10 : 0));

  const [kycData, setKycData] = useState<{
    score: number;
    status: string;
    completed: string[];
    missing: string[];
  }>({
    score: derivedScore,
    status: application?.status || (isApproved ? 'APPROVED' : 'NOT_SUBMITTED'),
    completed: derivedCompleted.length > 0 ? derivedCompleted : isApproved ? ['Identity & Driving License Verified'] : [],
    missing: derivedMissing,
  });

  useEffect(() => {
    setKycData({
      score: derivedScore,
      status: application?.status || (isApproved ? 'APPROVED' : 'NOT_SUBMITTED'),
      completed: derivedCompleted.length > 0 ? derivedCompleted : isApproved ? ['Identity & Driving License Verified'] : [],
      missing: derivedMissing,
    });
  }, [application, isApproved, derivedScore, aadhaarDoc?.status, dlDoc?.status, panDoc?.status]);

  useEffect(() => {
    // Attempt live fetch from /api/driver-kyc only when driver already has an approved profile or backend record
    if (!driverProfile?.id || (!isApproved && !application)) return;
    (async () => {
      try {
        const res = await apiRequest(`/api/driver-kyc?driverId=${encodeURIComponent(driverProfile.id)}`);
        if (res.ok && res.data && res.data.status === 'APPROVED') {
          const d = res.data;
          setKycData((prev) => ({
            score: d.profileScore ?? prev.score,
            status: d.status || prev.status,
            completed: d.completedPillars?.length ? d.completedPillars : prev.completed,
            missing: d.missingPillars || [],
          }));
        }
      } catch {}
    })();
  }, [driverProfile?.id, isApproved, Boolean(application)]);

  const handleSignOut = () => {
    Alert.alert('Sign Out', 'Are you sure you want to go offline and sign out of DriverBee Partner?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Sign Out', style: 'destructive', onPress: signOut },
    ]);
  };

  const handleDeleteAccount = () => {
    Alert.alert(
      'Delete Partner Account',
      'This will permanently deactivate your DriverBee Partner account and anonymize your personal data. This action cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete Account',
          style: 'destructive',
          onPress: async () => {
            const id = driverProfile?.id;
            if (id) {
              await apiRequest(`/api/profiles?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
            }
            await signOut();
          },
        },
      ]
    );
  };

  return (
    <View style={styles.container}>
      {/* Top Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Driver Partner Profile</Text>
      </View>

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {/* Profile Card */}
        <View style={styles.profileCard}>
          <Image
            source={{
              uri:
                driverProfile?.photoUrl ||
                'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=200&auto=format&fit=crop&q=80',
            }}
            style={styles.avatar}
          />
          <View style={{ flex: 1 }}>
            <Text style={styles.name}>{driverProfile?.name || 'Driver Partner'}</Text>
            <Text style={styles.badge}>{driverProfile?.badge || 'Master Chauffeur'}</Text>
            <Text style={styles.phone}>{driverProfile?.phone || '+91 98491 11223'}</Text>
            <View style={styles.ratingRow}>
              <Star size={14} color="#F59E0B" fill="#F59E0B" />
              <Text style={styles.ratingText}>{driverProfile?.rating || '4.95'}</Text>
              <Text style={styles.tripsText}>• {driverProfile?.tripsCount ?? 0} trips • {driverProfile?.experienceYears ?? 0}y exp</Text>
            </View>
          </View>
        </View>

        {/* Vehicle & Availability Details Card */}
        <Text style={styles.sectionHeading}>VEHICLE & AVAILABILITY DETAILS</Text>
        <View style={styles.kycCard}>
          <View style={styles.pillarRow}>
            <Car size={15} color="#D97706" />
            <Text style={styles.pillarText}>Vehicle Type: {driverProfile?.vehicleType || 'Sedan / Chauffeur'}</Text>
          </View>
          <View style={styles.pillarRow}>
            <Car size={15} color="#2563EB" />
            <Text style={styles.pillarText}>Model: {driverProfile?.vehicleModel || 'Swift Dzire / Multi-Car'}</Text>
          </View>
          <View style={styles.pillarRow}>
            <FileText size={15} color="#059669" />
            <Text style={styles.pillarText}>Reg. Number: {driverProfile?.vehicleNumber || 'TS-03-DB-4412'}</Text>
          </View>
          <View style={styles.pillarRow}>
            <Shield size={15} color="#7C3AED" />
            <Text style={styles.pillarText}>Availability: {driverProfile?.isOnDuty ? 'ON DUTY (Accepting Rides)' : 'OFFLINE'}</Text>
          </View>
        </View>

        {/* KYC & Profile Completeness Pillar Card */}
        <Text style={styles.sectionHeading}>PROFILE VERIFICATION & KYC SCORE</Text>
        <View style={styles.kycCard}>
          <View style={styles.kycHeaderRow}>
            <View>
              <Text style={styles.kycScoreTitle}>Completeness Score</Text>
              <Text style={styles.kycScoreSub}>Verifiable compliance documents</Text>
            </View>
            <View style={styles.kycScoreBadge}>
              <Text style={styles.kycScoreText}>{kycData.score}%</Text>
            </View>
          </View>

          {/* Progress bar */}
          <View style={styles.progressBarBg}>
            <View style={[styles.progressBarFill, { width: `${kycData.score}%` }]} />
          </View>

          {/* Status badge */}
          <View style={styles.kycStatusRow}>
            <View style={styles.statusPill}>
              <ShieldCheck size={13} color="#047857" />
              <Text style={styles.statusPillText}>STATUS: {kycData.status}</Text>
            </View>
            <Text style={styles.kycEligibleText}>
              {kycData.status === 'APPROVED' ? '✓ Eligible for Ride Dispatch' : 'Verification Incomplete'}
            </Text>
          </View>

          {/* Verified Items */}
          <View style={styles.pillarsList}>
            {kycData.completed.map((item, idx) => (
              <View key={idx} style={styles.pillarRow}>
                <CheckCircle2 size={13} color="#059669" />
                <Text style={styles.pillarText}>{item}</Text>
              </View>
            ))}
            {kycData.missing.map((item, idx) => (
              <View key={idx} style={styles.pillarRow}>
                <AlertCircle size={13} color="#DC2626" />
                <Text style={[styles.pillarText, { color: '#DC2626' }]}>Missing: {item}</Text>
              </View>
            ))}
          </View>

          <TouchableOpacity
            style={styles.manageKycBtn}
            onPress={() => setIsKycModalOpen(true)}
            activeOpacity={0.85}
          >
            <FileText size={14} color="#0A0A0A" />
            <Text style={styles.manageKycBtnText}>
              {!application && !isApproved ? 'Apply Now: Submit Aadhaar & DL' : 'Manage KYC & Documents'}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Fleet & Specialty Info */}
        <Text style={styles.sectionHeading}>FLEET & DRIVER SPECIFICATIONS</Text>
        <View style={styles.specSection}>
          <View style={styles.specRow}>
            <Text style={styles.specKey}>Operating Region</Text>
            <Text style={styles.specVal}>Warangal Tri-City (Hanamkonda, Kazipet)</Text>
          </View>
          <View style={styles.specRow}>
            <Text style={styles.specKey}>Vehicle Class</Text>
            <Text style={styles.specVal}>Sedans, SUVs, Luxury & Commercial LMV</Text>
          </View>
          <View style={styles.specRow}>
            <Text style={styles.specKey}>Transmission</Text>
            <Text style={styles.specVal}>Automatic & Manual Certified</Text>
          </View>
          <View style={styles.specRow}>
            <Text style={styles.specKey}>Police Background Check</Text>
            <Text style={[styles.specVal, { color: '#047857', fontWeight: '800' }]}>VERIFIED & CLEAR</Text>
          </View>
        </View>

        {/* Partner Support & Policies */}
        <Text style={styles.sectionHeading}>HELP & POLICIES</Text>
        <View style={styles.menuSection}>
          <TouchableOpacity
            style={styles.menuRow}
            onPress={() => Linking.openURL('https://wa.me/919848022334?text=Hi%20DriverBee%20Partner%20Support')}
          >
            <View style={[styles.menuIconBox, { backgroundColor: '#ECFDF5' }]}>
              <Headphones size={18} color="#047857" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.menuTitle}>Partner Dispatch Helpline</Text>
              <Text style={styles.menuDesc}>24x7 Warangal Operations Desk</Text>
            </View>
            <ChevronRight size={18} color={COLORS.navy[400]} />
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.menuRow}
            onPress={() => Linking.openURL('https://driverbee.in/terms')}
          >
            <View style={styles.menuIconBox}>
              <FileText size={18} color={COLORS.navy[700]} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.menuTitle}>Partner Code of Conduct</Text>
            </View>
            <ExternalLink size={16} color={COLORS.navy[400]} />
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.menuRow, { borderBottomWidth: 0 }]}
            onPress={() => Linking.openURL('https://driverbee.in/privacy')}
          >
            <View style={styles.menuIconBox}>
              <ShieldCheck size={18} color={COLORS.navy[700]} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.menuTitle}>Privacy Policy</Text>
            </View>
            <ExternalLink size={16} color={COLORS.navy[400]} />
          </TouchableOpacity>
        </View>

        {/* Sign Out & Account Deletion */}
        <TouchableOpacity style={styles.signOutBtn} onPress={handleSignOut} activeOpacity={0.85}>
          <LogOut size={16} color={COLORS.status.error} />
          <Text style={styles.signOutText}>Sign Out & Go Offline</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.deleteAccountBtn} onPress={handleDeleteAccount} activeOpacity={0.8}>
          <Text style={styles.deleteAccountText}>Delete Partner Account</Text>
        </TouchableOpacity>

        <Text style={styles.versionText}>DriverBee Partner App v1.0.0</Text>
      </ScrollView>

      <Modal visible={isKycModalOpen} animationType="slide" onRequestClose={() => setIsKycModalOpen(false)}>
        <View style={{ flex: 1, backgroundColor: '#FFFFFF' }}>
          <DriverOnboardingScreen onGoToDashboard={() => setIsKycModalOpen(false)} />
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F7F7F5',
  },
  manageKycBtn: {
    marginTop: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#FBBF24',
    paddingVertical: 10,
    borderRadius: 10,
  },
  manageKycBtnText: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#0A0A0A',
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
  scroll: {
    padding: 20,
    paddingBottom: 40,
  },
  profileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: COLORS.navy[200],
    padding: 16,
    marginBottom: 20,
    gap: 14,
    ...SHADOWS.card,
  },
  avatar: {
    width: 60,
    height: 60,
    borderRadius: 20,
  },
  name: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.navy[950],
  },
  badge: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.bee[700],
    marginTop: 1,
  },
  phone: {
    fontSize: 11,
    color: COLORS.navy[500],
    marginTop: 2,
  },
  ratingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 4,
  },
  ratingText: {
    fontSize: 12,
    fontWeight: '800',
    color: COLORS.navy[950],
  },
  tripsText: {
    fontSize: 11,
    color: COLORS.navy[500],
  },
  sectionHeading: {
    fontSize: 10.5,
    fontWeight: '900',
    color: COLORS.navy[400],
    letterSpacing: 0.8,
    marginBottom: 8,
    marginLeft: 4,
  },
  kycCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.navy[200],
    padding: 16,
    marginBottom: 20,
    ...SHADOWS.card,
  },
  kycHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  kycScoreTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.navy[950],
  },
  kycScoreSub: {
    fontSize: 11,
    color: COLORS.navy[500],
    marginTop: 2,
  },
  kycScoreBadge: {
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  kycScoreText: {
    fontSize: 14,
    fontWeight: '900',
    color: '#047857',
  },
  progressBarBg: {
    width: '100%',
    height: 8,
    backgroundColor: COLORS.navy[100],
    borderRadius: 4,
    marginTop: 12,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: '#10B981',
    borderRadius: 4,
  },
  kycStatusRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: COLORS.navy[100],
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#F0FDF4',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  statusPillText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#065F46',
  },
  kycEligibleText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#059669',
  },
  pillarsList: {
    marginTop: 12,
    gap: 6,
  },
  pillarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  pillarText: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.navy[700],
  },
  specSection: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.navy[200],
    padding: 14,
    marginBottom: 20,
    gap: 10,
  },
  specRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 3,
  },
  specKey: {
    fontSize: 12,
    color: COLORS.navy[500],
  },
  specVal: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.navy[950],
    maxWidth: '55%',
    textAlign: 'right',
  },
  menuSection: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.navy[200],
    paddingHorizontal: 12,
    paddingVertical: 4,
    marginBottom: 20,
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.navy[50],
    gap: 12,
  },
  menuIconBox: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: COLORS.navy[100],
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.navy[950],
  },
  menuDesc: {
    fontSize: 11,
    color: COLORS.navy[500],
    marginTop: 1,
  },
  signOutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FEE2E2',
    height: 48,
    borderRadius: 14,
    gap: 8,
    marginBottom: 16,
  },
  signOutText: {
    color: COLORS.status.error,
    fontSize: 13,
    fontWeight: '800',
  },
  deleteAccountBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    marginBottom: 12,
  },
  deleteAccountText: {
    color: COLORS.navy[500],
    fontSize: 12,
    fontWeight: '700',
    textDecorationLine: 'underline',
  },
  versionText: {
    fontSize: 11,
    color: COLORS.navy[400],
    textAlign: 'center',
  },
});
