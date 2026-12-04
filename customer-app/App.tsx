import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { AuthProvider } from './src/context/AuthContext';
import { BookingProvider, useBookings } from './src/context/BookingContext';
import { HomeScreen } from './src/screens/HomeScreen';
import { BookingsScreen } from './src/screens/BookingsScreen';
import { ProfileScreen } from './src/screens/ProfileScreen';
import { BottomNav } from './src/components/BottomNav';
import { SplashIntroOverlay } from './src/components/SplashIntroOverlay';

const MainNavigator: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'home' | 'bookings' | 'profile'>('home');
  const [showSplash, setShowSplash] = useState(true);
  const { bookings } = useBookings();

  const activeRidesCount = bookings.filter((b) =>
    ['pending', 'REQUESTED', 'SEARCHING_DRIVER', 'assigned', 'DRIVER_ASSIGNED', 'accepted', 'DRIVER_ACCEPTED', 'DRIVER_ARRIVING', 'DRIVER_ARRIVED', 'DRIVER_AT_PICKUP', 'OTP_VERIFIED', 'RIDE_STARTED', 'RIDE_IN_PROGRESS', 'active', 'ongoing'].includes(b.status)
  ).length;

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      <StatusBar style="dark" />

      <View style={styles.screenContainer}>
        {activeTab === 'home' && <HomeScreen onNavigateBookings={() => setActiveTab('bookings')} />}
        {activeTab === 'bookings' && <BookingsScreen />}
        {activeTab === 'profile' && <ProfileScreen />}
      </View>

      <BottomNav
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        activeCount={activeRidesCount}
      />

      {showSplash && <SplashIntroOverlay onFinish={() => setShowSplash(false)} />}
    </SafeAreaView>
  );
};

export default function App() {
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <BookingProvider>
          <MainNavigator />
        </BookingProvider>
      </AuthProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FAFAFA',
  },
  screenContainer: {
    flex: 1,
    backgroundColor: '#FAFAFA',
  },
});
