import React from 'react';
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
} from 'lucide-react-native';
import { COLORS, SHADOWS } from '../constants/theme';
import { useAuth } from '../context/AuthContext';

export const DriverProfileScreen: React.FC = () => {
  const { driverProfile, signOut } = useAuth();

  const handleSignOut = () => {
    Alert.alert('Sign Out', 'Are you sure you want to go offline and sign out of DriverBee Partner?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Sign Out', style: 'destructive', onPress: signOut },
    ]);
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
              <Text style={styles.tripsText}>• {driverProfile?.tripsCount || 1420} completed trips</Text>
            </View>
          </View>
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
        </View>

        {/* Sign Out Button */}
        <TouchableOpacity style={styles.signOutBtn} onPress={handleSignOut} activeOpacity={0.85}>
          <LogOut size={16} color={COLORS.status.error} />
          <Text style={styles.signOutText}>Sign Out & Go Offline</Text>
        </TouchableOpacity>

        <Text style={styles.versionText}>DriverBee Partner App v1.0.0 (Build 2026)</Text>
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
  versionText: {
    fontSize: 11,
    color: COLORS.navy[400],
    textAlign: 'center',
  },
});
