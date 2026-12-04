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
import {
  User,
  Phone,
  Mail,
  Shield,
  MapPin,
  Users,
  Wallet,
  FileText,
  LogOut,
  ChevronRight,
  Headphones,
  ExternalLink,
  Gift,
  Bell,
} from 'lucide-react-native';
import { COLORS, SHADOWS } from '../constants/theme';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../services/apiClient';
import { FamilyManagerModal } from '../components/FamilyManagerModal';
import { WalletModal } from '../components/WalletModal';
import { AuthModal } from '../components/AuthModal';
import { ReferralModal } from '../components/ReferralModal';
import { NotificationsModal } from '../components/NotificationsModal';

export const ProfileScreen: React.FC = () => {
  const { user, profile, signOut } = useAuth();
  const [isFamilyOpen, setIsFamilyOpen] = useState(false);
  const [isWalletOpen, setIsWalletOpen] = useState(false);
  const [isAuthOpen, setIsAuthOpen] = useState(false);
  const [isReferralOpen, setIsReferralOpen] = useState(false);
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);

  const handleSignOut = () => {
    Alert.alert('Sign Out', 'Are you sure you want to sign out of DriverBee?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Sign Out', style: 'destructive', onPress: signOut },
    ]);
  };

  const handleDeleteAccount = () => {
    Alert.alert(
      'Delete My Account',
      'This will permanently delete your profile and anonymize your personal data from DriverBee. This action cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete Permanently',
          style: 'destructive',
          onPress: async () => {
            const targetId = profile?.id || user?.id;
            if (targetId) {
              await apiRequest(`/api/profiles?id=${encodeURIComponent(targetId)}`, { method: 'DELETE' });
            }
            await signOut();
          },
        },
      ]
    );
  };

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.topHeader}>
        <Text style={styles.headerTitle}>Account & Profile</Text>
      </View>

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {/* User Card */}
        {user ? (
          <View style={styles.userCard}>
            <Image
              source={{
                uri:
                  profile?.avatar_url ||
                  'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=150&auto=format&fit=crop&q=80',
              }}
              style={styles.avatar}
            />
            <View style={{ flex: 1 }}>
              <Text style={styles.userName}>{profile?.full_name || 'DriverBee Customer'}</Text>
              <Text style={styles.userPhone}>{profile?.phone || '+91 98480 22334'}</Text>
              <Text style={styles.userEmail}>{profile?.email || 'customer@driverbee.in'}</Text>
            </View>
            <View style={styles.roleBadge}>
              <Text style={styles.roleText}>{profile?.role?.toUpperCase() || 'CUSTOMER'}</Text>
            </View>
          </View>
        ) : (
          <TouchableOpacity
            style={styles.guestCard}
            onPress={() => setIsAuthOpen(true)}
            activeOpacity={0.85}
          >
            <View style={styles.guestIconBox}>
              <User size={24} color={COLORS.bee[700]} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.guestTitle}>Sign in to DriverBee</Text>
              <Text style={styles.guestSub}>Access your bookings, wallet, and family contacts</Text>
            </View>
            <ChevronRight size={20} color={COLORS.navy[400]} />
          </TouchableOpacity>
        )}

        {/* Quick Menu Items */}
        <Text style={styles.menuHeading}>MANAGE PREFERENCES</Text>
        <View style={styles.menuSection}>
          <TouchableOpacity
            style={styles.menuRow}
            onPress={() => setIsFamilyOpen(true)}
            activeOpacity={0.8}
          >
            <View style={[styles.menuIconBox, { backgroundColor: COLORS.bee[100] }]}>
              <Users size={18} color={COLORS.bee[700]} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.menuTitle}>Family Members & Safety</Text>
              <Text style={styles.menuDesc}>Emergency contacts and passenger profiles</Text>
            </View>
            <ChevronRight size={18} color={COLORS.navy[400]} />
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.menuRow}
            onPress={() => setIsWalletOpen(true)}
            activeOpacity={0.8}
          >
            <View style={[styles.menuIconBox, { backgroundColor: '#ECFDF5' }]}>
              <Wallet size={18} color="#047857" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.menuTitle}>DriverBee Wallet</Text>
              <Text style={styles.menuDesc}>Balance: ₹{profile?.wallet_balance || 0}</Text>
            </View>
            <ChevronRight size={18} color={COLORS.navy[400]} />
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.menuRow}
            onPress={() => setIsReferralOpen(true)}
            activeOpacity={0.8}
          >
            <View style={[styles.menuIconBox, { backgroundColor: '#FFFBEB' }]}>
              <Gift size={18} color="#D97706" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.menuTitle}>Refer & Earn Rewards</Text>
              <Text style={styles.menuDesc}>Code: {profile?.referral_code || 'BEE2026'} • Earn ₹100/invite</Text>
            </View>
            <ChevronRight size={18} color={COLORS.navy[400]} />
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.menuRow}
            onPress={() => setIsNotificationsOpen(true)}
            activeOpacity={0.8}
          >
            <View style={[styles.menuIconBox, { backgroundColor: '#F5F3FF' }]}>
              <Bell size={18} color="#7C3AED" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.menuTitle}>Notifications & Ride Alerts</Text>
              <Text style={styles.menuDesc}>View booking confirmations and trip alerts</Text>
            </View>
            <ChevronRight size={18} color={COLORS.navy[400]} />
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.menuRow}
            onPress={() => Linking.openURL('https://wa.me/919848022334?text=Hi%20DriverBee%20Help')}
            activeOpacity={0.8}
          >
            <View style={[styles.menuIconBox, { backgroundColor: '#EFF6FF' }]}>
              <Headphones size={18} color="#1D4ED8" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.menuTitle}>24x7 Customer Support</Text>
              <Text style={styles.menuDesc}>WhatsApp and emergency telephone help</Text>
            </View>
            <ChevronRight size={18} color={COLORS.navy[400]} />
          </TouchableOpacity>
        </View>

        {/* Legal & Compliance */}
        <Text style={styles.menuHeading}>LEGAL & INFORMATION</Text>
        <View style={styles.menuSection}>
          <TouchableOpacity
            style={styles.menuRow}
            onPress={() => Linking.openURL('https://driverbee.in/terms')}
            activeOpacity={0.8}
          >
            <View style={styles.menuIconBox}>
              <FileText size={18} color={COLORS.navy[600]} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.menuTitle}>Terms & Conditions</Text>
            </View>
            <ExternalLink size={16} color={COLORS.navy[400]} />
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.menuRow}
            onPress={() => Linking.openURL('https://driverbee.in/privacy')}
            activeOpacity={0.8}
          >
            <View style={styles.menuIconBox}>
              <Shield size={18} color={COLORS.navy[600]} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.menuTitle}>Privacy Policy</Text>
            </View>
            <ExternalLink size={16} color={COLORS.navy[400]} />
          </TouchableOpacity>
        </View>

        {/* Sign Out & Account Deletion */}
        {user && (
          <>
            <TouchableOpacity
              style={styles.signOutBtn}
              onPress={handleSignOut}
              activeOpacity={0.8}
            >
              <LogOut size={16} color={COLORS.status.error} />
              <Text style={styles.signOutText}>Sign Out of DriverBee</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.deleteAccountBtn}
              onPress={handleDeleteAccount}
              activeOpacity={0.8}
            >
              <Text style={styles.deleteAccountText}>Delete My Account</Text>
            </TouchableOpacity>
          </>
        )}

        <Text style={styles.versionText}>DriverBee Mobile Customer App v1.0.0 (Build 2026)</Text>
      </ScrollView>

      <FamilyManagerModal isOpen={isFamilyOpen} onClose={() => setIsFamilyOpen(false)} />
      <WalletModal isOpen={isWalletOpen} onClose={() => setIsWalletOpen(false)} />
      <AuthModal isOpen={isAuthOpen} onClose={() => setIsAuthOpen(false)} />
      <ReferralModal isOpen={isReferralOpen} onClose={() => setIsReferralOpen(false)} />
      <NotificationsModal
        isOpen={isNotificationsOpen}
        onClose={() => setIsNotificationsOpen(false)}
        userId={profile?.id}
        role="customer"
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFD',
  },
  topHeader: {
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
  userCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: COLORS.navy[200],
    padding: 16,
    marginBottom: 20,
    gap: 12,
    ...SHADOWS.card,
  },
  avatar: {
    width: 52,
    height: 52,
    borderRadius: 18,
  },
  userName: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.navy[950],
  },
  userPhone: {
    fontSize: 12,
    color: COLORS.navy[500],
    marginTop: 2,
  },
  userEmail: {
    fontSize: 11,
    color: COLORS.navy[400],
    marginTop: 1,
  },
  roleBadge: {
    backgroundColor: COLORS.bee[100],
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  roleText: {
    fontSize: 9,
    fontWeight: '900',
    color: COLORS.bee[800],
  },
  guestCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.bee[50],
    borderWidth: 1,
    borderColor: COLORS.bee[300],
    borderRadius: 20,
    padding: 16,
    marginBottom: 20,
    gap: 12,
  },
  guestIconBox: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: COLORS.bee[200],
    alignItems: 'center',
    justifyContent: 'center',
  },
  guestTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.navy[950],
  },
  guestSub: {
    fontSize: 11,
    color: COLORS.navy[600],
    marginTop: 2,
  },
  menuHeading: {
    fontSize: 10.5,
    fontWeight: '900',
    color: COLORS.navy[400],
    letterSpacing: 0.8,
    marginBottom: 8,
    marginLeft: 4,
  },
  menuSection: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: COLORS.navy[200],
    paddingVertical: 4,
    paddingHorizontal: 12,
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
    borderRadius: 14,
    paddingVertical: 14,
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
