import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Home, Clock, User } from 'lucide-react-native';
import { useAuth } from '../context/AuthContext';

interface BottomNavProps {
  activeTab: 'home' | 'bookings' | 'profile';
  onSelectTab: (tab: 'home' | 'bookings' | 'profile') => void;
  activeCount?: number;
}

export const BottomNav: React.FC<BottomNavProps> = ({
  activeTab,
  onSelectTab,
  activeCount = 0,
}) => {
  const { user } = useAuth();

  const tabs: { id: 'home' | 'bookings' | 'profile'; label: string; icon: any }[] = [
    { id: 'home', label: 'Home', icon: Home },
    { id: 'bookings', label: 'Bookings', icon: Clock },
    { id: 'profile', label: user ? 'Account' : 'Sign In', icon: User },
  ];

  return (
    <View style={styles.navBar}>
      <View style={styles.navContainer}>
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
                  size={20}
                  color={isSelected ? '#0A0A0A' : '#737373'}
                  strokeWidth={isSelected ? 2.4 : 1.7}
                />
                {tab.id === 'bookings' && activeCount > 0 && (
                  <View style={styles.badge}>
                    <Text style={styles.badgeText}>{activeCount}</Text>
                  </View>
                )}
                {tab.id === 'profile' && user && (
                  <View style={styles.userActiveDot} />
                )}
              </View>
              <Text style={[styles.tabLabel, isSelected && styles.tabLabelActive]}>
                {tab.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  navBar: {
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#E5E5E5',
    paddingTop: 8,
    paddingBottom: 20,
  },
  navContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    maxWidth: 400,
    alignSelf: 'center',
    width: '100%',
  },
  tabBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 2,
    minWidth: 72,
  },
  iconContainer: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabLabel: {
    fontSize: 11,
    fontWeight: '500',
    color: '#737373',
    marginTop: 4,
  },
  tabLabelActive: {
    color: '#0A0A0A',
    fontWeight: '700',
  },
  badge: {
    position: 'absolute',
    top: -4,
    right: -8,
    backgroundColor: '#FBBF24',
    borderRadius: 8,
    minWidth: 15,
    height: 15,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
  },
  badgeText: {
    color: '#0A0A0A',
    fontSize: 9,
    fontWeight: '900',
  },
  userActiveDot: {
    position: 'absolute',
    top: -1,
    right: -3,
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: '#10B981',
    borderWidth: 1,
    borderColor: '#FFFFFF',
  },
});
