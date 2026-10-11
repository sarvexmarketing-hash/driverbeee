import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Car, Wallet, FileText, User } from 'lucide-react-native';
import { COLORS } from '../constants/theme';

interface BottomNavProps {
  activeTab: 'dashboard' | 'earnings' | 'kyc' | 'profile';
  onSelectTab: (tab: 'dashboard' | 'earnings' | 'kyc' | 'profile') => void;
  hasActiveRide?: boolean;
}

export const BottomNav: React.FC<BottomNavProps> = ({
  activeTab,
  onSelectTab,
  hasActiveRide = false,
}) => {
  const tabs: { id: 'dashboard' | 'earnings' | 'kyc' | 'profile'; label: string; icon: any }[] = [
    { id: 'dashboard', label: 'Duty & Rides', icon: Car },
    { id: 'earnings', label: 'Earnings', icon: Wallet },
    { id: 'kyc', label: 'KYC Status', icon: FileText },
    { id: 'profile', label: 'Profile', icon: User },
  ];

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
          >
            <View style={styles.iconContainer}>
              <Icon
                size={22}
                color={isSelected ? COLORS.bee[600] : COLORS.navy[400]}
              />
              {tab.id === 'dashboard' && hasActiveRide && (
                <View style={styles.activeDot} />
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
    borderTopColor: COLORS.navy[100],
    paddingTop: 8,
    paddingBottom: 20,
    justifyContent: 'space-around',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 8,
  },
  tabBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 2,
    flex: 1,
  },
  iconContainer: {
    position: 'relative',
  },
  activeDot: {
    position: 'absolute',
    top: -2,
    right: -4,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: COLORS.status.success,
  },
  tabLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: COLORS.navy[400],
    marginTop: 4,
  },
  tabLabelActive: {
    color: COLORS.bee[700],
    fontWeight: '800',
  },
});
