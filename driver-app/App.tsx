import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { AuthProvider, useAuth } from './src/context/AuthContext';
import { DriverProvider, useDriver } from './src/context/DriverContext';
import { DriverDashboardScreen } from './src/screens/DriverDashboardScreen';
import { DriverOnboardingScreen } from './src/screens/DriverOnboardingScreen';
import { DriverEarningsScreen } from './src/screens/DriverEarningsScreen';
import { DriverProfileScreen } from './src/screens/DriverProfileScreen';
import { DriverAuthScreen } from './src/screens/DriverAuthScreen';
import { BottomNav } from './src/components/BottomNav';

const MainNavigator: React.FC = () => {
  const { user } = useAuth();
  const { activeRide } = useDriver();
  const [activeTab, setActiveTab] = useState<'dashboard' | 'earnings' | 'kyc' | 'profile'>('dashboard');

  if (!user) {
    return <DriverAuthScreen />;
  }

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      <StatusBar style="dark" />

      <View style={styles.screenContainer}>
        {activeTab === 'dashboard' && <DriverDashboardScreen />}
        {activeTab === 'earnings' && <DriverEarningsScreen />}
        {activeTab === 'kyc' && (
          <DriverOnboardingScreen onGoToDashboard={() => setActiveTab('dashboard')} />
        )}
        {activeTab === 'profile' && <DriverProfileScreen />}
      </View>

      <BottomNav
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        hasActiveRide={!!activeRide}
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
    backgroundColor: '#FFFFFF',
  },
  screenContainer: {
    flex: 1,
    backgroundColor: '#F8FAFD',
  },
});
