import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Linking } from 'react-native';
import { MapPin, ChevronDown, Phone, User, Bell } from 'lucide-react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { useAuth } from '../context/AuthContext';

interface HeaderProps {
  selectedCity: string;
  onOpenLocationModal: () => void;
  onOpenAuth: () => void;
  onOpenProfile: () => void;
  onOpenNotifications?: () => void;
  unreadNotificationsCount?: number;
}

export const Header: React.FC<HeaderProps> = ({
  selectedCity,
  onOpenLocationModal,
  onOpenAuth,
  onOpenProfile,
  onOpenNotifications,
  unreadNotificationsCount = 0,
}) => {
  const { user, profile } = useAuth();
  const cityDisplayName = selectedCity.split(',')[0].trim() || 'Warangal';

  const handleCallSupport = () => {
    Linking.openURL('tel:+917569402288');
  };

  const displayName =
    profile?.full_name?.trim().split(' ')[0] ||
    user?.email?.split('@')[0] ||
    'Account';

  return (
    <View style={styles.header}>
      {/* Left: Clean DRIVERBEE + Steering Wheel Mark matching web UI */}
      <View style={styles.brandRow}>
        <Text style={styles.brandText}>DRIVERBEE</Text>
        <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
          <Circle cx="12" cy="12" r="9.5" stroke="#0A0A0A" strokeWidth="2.1" />
          <Circle cx="12" cy="12" r="2.2" stroke="#0A0A0A" strokeWidth="1.8" />
          <Path d="M3.2 10.5H9.8M14.2 10.5H20.8M12 14.2V21.2" stroke="#0A0A0A" strokeWidth="2" strokeLinecap="round" />
        </Svg>
      </View>

      {/* Right: Compact Location Pill + Call Icon + User Pill */}
      <View style={styles.rightGroup}>
        <TouchableOpacity
          style={styles.locationPill}
          onPress={onOpenLocationModal}
          activeOpacity={0.8}
        >
          <MapPin size={12} color="#F59E0B" strokeWidth={2.3} />
          <Text style={styles.locationText} numberOfLines={1}>
            {cityDisplayName}
          </Text>
          <ChevronDown size={12} color="#737373" />
        </TouchableOpacity>

        {onOpenNotifications && unreadNotificationsCount > 0 && (
          <TouchableOpacity
            style={styles.circleBtn}
            onPress={onOpenNotifications}
            activeOpacity={0.8}
          >
            <Bell size={13} color="#171717" />
            <View style={styles.notifBadge}>
              <Text style={styles.notifBadgeText}>{Math.min(9, unreadNotificationsCount)}</Text>
            </View>
          </TouchableOpacity>
        )}

        <TouchableOpacity
          style={styles.circleBtn}
          onPress={handleCallSupport}
          activeOpacity={0.8}
        >
          <Phone size={13} color="#059669" strokeWidth={2.2} />
        </TouchableOpacity>

        {user ? (
          <TouchableOpacity
            style={styles.accountPill}
            onPress={onOpenProfile}
            activeOpacity={0.8}
          >
            <View style={styles.onlineDot} />
            <Text style={styles.accountText} numberOfLines={1}>
              {displayName.toLowerCase()}
            </Text>
          </TouchableOpacity>
        ) : (
          <TouchableOpacity
            style={styles.accountPill}
            onPress={onOpenAuth}
            activeOpacity={0.8}
          >
            <User size={12} color="#F59E0B" />
            <Text style={styles.accountText}>Sign In</Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 10,
    backgroundColor: 'transparent',
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    flexShrink: 0,
  },
  brandText: {
    fontSize: 16.5,
    fontWeight: '900',
    color: '#0A0A0A',
    letterSpacing: -0.6,
  },
  rightGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  locationPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5E5E5',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    maxWidth: 118,
  },
  locationText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#171717',
    maxWidth: 72,
  },
  circleBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5E5E5',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  notifBadge: {
    position: 'absolute',
    top: -3,
    right: -3,
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: '#EF4444',
    alignItems: 'center',
    justifyContent: 'center',
  },
  notifBadgeText: {
    color: '#FFFFFF',
    fontSize: 8,
    fontWeight: '900',
  },
  accountPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5E5E5',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    maxWidth: 96,
  },
  onlineDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: '#10B981',
  },
  accountText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#171717',
  },
});
