import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Home, Car, Wallet, User } from 'lucide-react-native';
import { PartnerTab } from '../types';

interface BottomNavProps {
  activeTab: PartnerTab;
  onSelectTab: (tab: PartnerTab) => void;
  hasActiveRide?: boolean;
  nearbyCount?: number;
}

export const BottomNav: React.FC<BottomNavProps> = ({
  activeTab,
  onSelectTab,
  hasActiveRide = false,
  nearbyCount = 0,
}) => {
  const tabs: { id: PartnerTab; label: string; icon: any }[] = [
    { id: 'home', label: 'Home', icon: Home },
    { id: 'bookings', label: 'Bookings', icon: Car },
    { id: 'earnings', label: 'Earnings', icon: Wallet },
    { id: 'profile', label: 'Profile', icon: User },
  ];

  const badgeCount = hasActiveRide ? 1 : nearbyCount;

  return (
    <View style={styles.navBar}>
      {tabs.map((tab) => {
        const isSelected = activeTab === tab.id;
        const Icon = tab.icon;

        return (
          <TouchableOpacity
            key={tab.id}
            style={styles.tabBtn}
            onPress={() => onSelectTab(tab.id)}
            activeOpacity={0.8}
            accessibilityRole="tab"
            accessibilityState={{ selected: isSelected }}
            accessibilityLabel={tab.label}
          >
            <View style={[styles.iconPill, isSelected && styles.iconPillActive]}>
              <Icon
                size={20}
                color={isSelected ? '#0A0A0A' : '#6B7280'}
                strokeWidth={isSelected ? 2.4 : 1.9}
              />
              {tab.id === 'bookings' && badgeCount > 0 && (
                <View style={styles.badge}>
                  <Text style={styles.badgeText}>{Math.min(9, badgeCount)}</Text>
                </View>
              )}
            </View>
            <Text style={[styles.tabLabel, isSelected && styles.tabLabelActive]}>
              {tab.label}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
};

const styles = StyleSheet.create({
  navBar: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#E5E7EB',
    paddingTop: 8,
    paddingBottom: 16,
    paddingHorizontal: 8,
    justifyContent: 'space-around',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -3 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 10,
  },
  tabBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 48,
    flex: 1,
  },
  iconPill: {
    position: 'relative',
    paddingHorizontal: 16,
    paddingVertical: 6,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconPillActive: {
    backgroundColor: '#FBBF24',
  },
  badge: {
    position: 'absolute',
    top: 1,
    right: 6,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: '#10B981',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
  },
  badgeText: {
    color: '#FFFFFF',
    fontSize: 9,
    fontWeight: '900',
  },
  tabLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#6B7280',
    marginTop: 3,
  },
  tabLabelActive: {
    color: '#0A0A0A',
    fontWeight: '900',
  },
});
