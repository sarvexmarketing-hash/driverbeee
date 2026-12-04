import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { AuthProvider, useAuth } from './src/context/AuthContext';
import { DriverProvider, useDriver } from './src/context/DriverContext';
import { DriverDashboardScreen } from './src/screens/DriverDashboardScreen';
import { DriverBookingsScreen } from './src/screens/DriverBookingsScreen';
import { DriverEarningsScreen } from './src/screens/DriverEarningsScreen';
import { DriverProfileScreen } from './src/screens/DriverProfileScreen';
import { DriverAuthScreen } from './src/screens/DriverAuthScreen';
import { BottomNav } from './src/components/BottomNav';
import { PartnerTab } from './src/types';

const MainNavigator: React.FC = () => {
  const { user } = useAuth();
  const { activeRide, nearbyRequests } = useDriver();
  const [activeTab, setActiveTab] = useState<PartnerTab>('home');

  if (!user) {
    return <DriverAuthScreen />;
  }

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      <StatusBar style="dark" />

      <View style={styles.screenContainer}>
        {activeTab === 'home' && <DriverDashboardScreen onNavigateTab={setActiveTab} />}
        {activeTab === 'bookings' && <DriverBookingsScreen />}
        {activeTab === 'earnings' && <DriverEarningsScreen />}
        {activeTab === 'profile' && <DriverProfileScreen />}
      </View>

      <BottomNav
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        hasActiveRide={!!activeRide}
        nearbyCount={nearbyRequests.length}
      />
    </SafeAreaView>
  );
};

export default function App() {
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <DriverProvider>
          <MainNavigator />
        </DriverProvider>
      </AuthProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F7F7F5',
  },
  screenContainer: {
    flex: 1,
    backgroundColor: '#F7F7F5',
  },
});
