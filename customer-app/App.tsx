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

const MainNavigator: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'home' | 'bookings' | 'profile'>('home');
  const { bookings } = useBookings();

  const activeRidesCount = bookings.filter(
    (b) => b.status === 'assigned' || b.status === 'accepted' || b.status === 'pending' || b.status === 'ongoing'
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
    backgroundColor: '#FFFFFF',
  },
  screenContainer: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
});
