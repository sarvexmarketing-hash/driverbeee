import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Linking } from 'react-native';
import { MapPin, ChevronDown, Phone, User } from 'lucide-react-native';
import { DriverBeeLogo } from './DriverBeeLogo';
import { COLORS } from '../constants/theme';
import { useAuth } from '../context/AuthContext';
import { isWarangalLocation } from '../utils/location';

interface HeaderProps {
  selectedCity: string;
  onOpenLocationModal: () => void;
  onOpenAuth: () => void;
  onOpenProfile: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  selectedCity,
  onOpenLocationModal,
  onOpenAuth,
  onOpenProfile,
}) => {
  const { user, profile } = useAuth();
  const isWarangal = isWarangalLocation(selectedCity);
  const cityDisplayName = selectedCity.split(',')[0];

  const handleCallSupport = () => {
    Linking.openURL('tel:+917569402288');
  };

  return (
    <View style={styles.header}>
      {/* Brand Logo */}
      <View style={styles.logoWrap}>
        <DriverBeeLogo height={24} />
      </View>

      {/* Right Controls: Location Pill + Phone Button + Sign In */}
      <View style={styles.rightGroup}>
        {/* Location Dropdown Pill */}
        <TouchableOpacity
          style={styles.locationPill}
          onPress={onOpenLocationModal}
          activeOpacity={0.8}
        >
          <MapPin size={11} color="#E89218" />
          <Text style={styles.locationText} numberOfLines={1}>
            {cityDisplayName}
          </Text>
          {!isWarangal && (
            <View style={styles.soonBadge}>
              <Text style={styles.soonBadgeText}>Soon</Text>
            </View>
          )}
          <ChevronDown size={11} color="#64748B" />
        </TouchableOpacity>

        {/* Helpline Phone Call Button */}
        <TouchableOpacity
          style={styles.phoneButton}
          onPress={handleCallSupport}
          activeOpacity={0.8}
        >
          <Phone size={13} color="#059669" />
        </TouchableOpacity>

        {/* Sign In / User Profile */}
        {user ? (
          <TouchableOpacity
            style={styles.authButton}
            onPress={onOpenProfile}
            activeOpacity={0.8}
          >
            <View style={styles.activeDot} />
            <Text style={styles.authButtonText} numberOfLines={1}>
              {profile?.full_name?.split(' ')[0] || user.email?.split('@')[0]}
            </Text>
          </TouchableOpacity>
        ) : (
          <TouchableOpacity
            style={styles.authButton}
            onPress={onOpenAuth}
            activeOpacity={0.8}
          >
            <User size={12} color="#E89218" />
            <Text style={styles.authButtonText}>Sign In</Text>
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
    paddingHorizontal: 14,
    paddingTop: 10,
    paddingBottom: 8,
    backgroundColor: 'transparent',
  },
  logoWrap: {
    flexShrink: 0,
  },
  rightGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  locationPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: 'rgba(255, 255, 255, 0.95)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.8)',
    paddingHorizontal: 7,
    paddingVertical: 4,
    borderRadius: 14,
    maxWidth: 130,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  locationText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#070B14',
    maxWidth: 65,
  },
  soonBadge: {
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 4,
    paddingVertical: 1,
    borderRadius: 4,
  },
  soonBadgeText: {
    fontSize: 8,
    fontWeight: '900',
    color: '#78350F',
  },
  phoneButton: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(255, 255, 255, 0.95)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.8)',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  authButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: 'rgba(255, 255, 255, 0.95)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.8)',
    paddingHorizontal: 8,
    paddingVertical: 4.5,
    borderRadius: 14,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  authButtonText: {
    fontSize: 10.5,
    fontWeight: '800',
    color: '#070B14',
  },
  activeDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#10B981',
  },
});
