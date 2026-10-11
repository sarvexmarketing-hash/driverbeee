import React, { useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  Image,
} from 'react-native';
import { Sparkles } from 'lucide-react-native';
import { Header } from '../components/Header';
import { BookingCard } from '../components/BookingCard';
import { WhyChooseDriverBee } from '../components/WhyChooseDriverBee';
import { OneDriverEveryJourney } from '../components/OneDriverEveryJourney';
import { HowDriverBeeWorks } from '../components/HowDriverBeeWorks';
import { FoundersSection } from '../components/FoundersSection';
import { CustomerStories } from '../components/CustomerStories';
import { FaqSection } from '../components/FaqSection';
import { FooterSection } from '../components/FooterSection';
import { BookingModal } from '../components/BookingModal';
import { MyBookingsDrawer } from '../components/MyBookingsDrawer';
import { FamilyManagerModal } from '../components/FamilyManagerModal';
import { WalletModal } from '../components/WalletModal';
import { LocationModal } from '../components/LocationModal';
import { ComingSoonModal } from '../components/ComingSoonModal';
import { EmailReceiptModal } from '../components/EmailReceiptModal';
import { AuthModal } from '../components/AuthModal';
import { BookingState, getTimeGreeting } from '../types';
import { COLORS } from '../constants/theme';
import { isWarangalLocation } from '../utils/location';
import { useAuth } from '../context/AuthContext';

interface HomeScreenProps {
  onNavigateBookings?: () => void;
}

export const HomeScreen: React.FC<HomeScreenProps> = ({ onNavigateBookings }) => {
  const { user, profile } = useAuth();

  // Default to Visakhapatnam to match screenshot or Warangal if selected
  const [selectedCity, setSelectedCity] = useState('Visakhapatnam, Andhra Pradesh');

  // Booking Form State
  const tomorrow = new Date(Date.now() + 86400000).toISOString().split('T')[0];
  const [bookingState, setBookingState] = useState<BookingState>({
    tripType: 'city',
    duration: 2,
    scheduleType: 'later',
    date: tomorrow,
    time: '10:30 AM',
    carType: 'sedan',
    transmission: 'automatic',
    passengerType: 'self',
  });

  const updateBookingState = (updates: Partial<BookingState>) => {
    setBookingState((prev) => ({ ...prev, ...updates }));
  };

  // Modals
  const [isBookingModalOpen, setIsBookingModalOpen] = useState(false);
  const [isBookingsDrawerOpen, setIsBookingsDrawerOpen] = useState(false);
  const [isLocationModalOpen, setIsLocationModalOpen] = useState(false);
  const [isComingSoonModalOpen, setIsComingSoonModalOpen] = useState(false);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [selectedReceiptId, setSelectedReceiptId] = useState<string | null>(null);
  const [isReceiptModalOpen, setIsReceiptModalOpen] = useState(false);

  const handleBookNow = () => {
    if (!isWarangalLocation(selectedCity)) {
      setIsComingSoonModalOpen(true);
      return;
    }
    if (!user) {
      setIsAuthModalOpen(true);
      return;
    }
    setIsBookingModalOpen(true);
  };

  const handleOpenReceipt = (id: string) => {
    setSelectedReceiptId(id);
    setIsReceiptModalOpen(true);
  };

  const handleSwitchToWarangal = () => {
    setSelectedCity('Warangal, Telangana');
    setIsComingSoonModalOpen(false);
  };

  const greeting = getTimeGreeting();

  return (
    <View style={styles.container}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll}>
        {/* ============================================================
            ATMOSPHERIC HERO SECTION (MATCHES SCREENSHOT 1 1:1)
            - Light blue gradient background
            - Top Header Row (Logo, Location Pill, Phone Button, Sign In)
            - 2-Column Hero Content (Badge, Greeting, Title, Tagline + Image)
            ============================================================ */}
        <View style={styles.heroBackground}>
          {/* Top Bar Header inside Hero */}
          <Header
            selectedCity={selectedCity}
            onOpenLocationModal={() => setIsLocationModalOpen(true)}
            onOpenAuth={() => setIsAuthModalOpen(true)}
            onOpenProfile={() => setIsAuthModalOpen(true)}
          />

          {/* Hero 2-Column Content */}
          <View style={styles.heroContent}>
            {/* Left Column: Titles */}
            <View style={styles.heroLeftCol}>
              <View style={styles.heroBadge}>
                <Sparkles size={11} color="#E89218" />
                <Text style={styles.heroBadgeText}>On-Demand Car Drivers</Text>
              </View>

              <Text style={styles.heroGreetingText}>{greeting}</Text>
              <Text style={styles.heroMainTitle}>Book a Driver</Text>
              <Text style={styles.heroTaglineText}>Your car our driver, on demand</Text>
            </View>

            {/* Right Column: Driver Steering Wheel Image */}
            <View style={styles.heroRightCol}>
              <Image
                source={require('../../assets/images/hero-driver-car.jpg')}
                style={styles.heroImage}
              />
            </View>
          </View>
        </View>

        {/* ============================================================
            MAIN BOOKING SECTION (MATCHES SCREENSHOT 1, 2, 3 1:1)
            - Warning banner (DriverBee is Coming Soon to Visakhapatnam!)
            - Transmission switch
            - Select Your Trip (Within the City, Outside City, One Way)
            - Select Duration (2h, 4h, 6h, 8h in 2x2 grid)
            - Schedule Your Driver (Right Now vs Later)
            - Book Driver Now Button
            ============================================================ */}
        <BookingCard
          bookingState={bookingState}
          updateBookingState={updateBookingState}
          onBookNow={handleBookNow}
          selectedCity={selectedCity}
          onSwitchToWarangal={handleSwitchToWarangal}
        />

        {/* ============================================================
            WHY CHOOSE DRIVERBEE SECTION (MATCHES SCREENSHOT 3 & 4 1:1)
            - Badge: WHY CHOOSE DRIVERBEE
            - Title: We don't sell you a ride. We provide a verified driver for your car.
            - 4 Feature Cards with points
            - Value Proposition Strip (20,000+ safe trips completed)
            ============================================================ */}
        <WhyChooseDriverBee onBookClick={() => handleBookNow()} />

        {/* ============================================================
            VERSATILE MOBILITY SECTION (MATCHES NEW SCREENSHOT 1 & 2 1:1)
            - Badge: VERSATILE MOBILITY
            - Title: One Driver. Every Journey.
            - Category Tabs (City Rides, Daily Commute, Outstation)
            - Spotlight Card with Pricing & Blue Car Image
            ============================================================ */}
        <OneDriverEveryJourney onBookClick={() => handleBookNow()} />

        {/* ============================================================
            HOW IT WORKS SECTION (MATCHES NEW SCREENSHOT 3, 4, 5 1:1)
            - Badge: SIMPLE 5-STEP PROCESS
            - Title: How DriverBee Works
            - 5 Step Cards (01 to 05) with Icons
            - Try DriverBee Now • 30 Min Arrival Button
            ============================================================ */}
        <HowDriverBeeWorks onBookClick={() => handleBookNow()} />

        {/* ============================================================
            FOUNDERS SECTION (MATCHES SCREENSHOT 1, 2, 3, 4 1:1)
            - Badge: LEADERSHIP & VISION
            - Title: Meet the Mind Behind DriverBee
            - Founder Card with photo Mr. Viswa Teja, Warangal
            - Drive with DriverBee hiring callout
            - Founder's Perspective letter & signature
            - 3 Value Cards (Safety, Care, Dignity)
            - Driver Onboarding dark card
            - 4 Stats: 10,000+, 4.9★, 100%, 30 Min
            ============================================================ */}
        <FoundersSection onJoinDriver={() => {}} />

        {/* ============================================================
            CUSTOMER STORIES (MATCHES SCREENSHOT 5 1:1)
            - Badge: REAL WARANGAL STORIES
            - Title: Loved by 10,000+ Car Owners
            - Testimonial Cards (Naveen, Deepa & Harish, Shreya)
            ============================================================ */}
        <CustomerStories />

        {/* ============================================================
            FAQ SECTION (MATCHES WEB 1:1)
            - Badge: FREQUENTLY ASKED QUESTIONS
            - Title: Got Questions? We’ve Got Answers.
            - Accordion items
            ============================================================ */}
        <FaqSection />

        {/* ============================================================
            FOOTER SECTION (MATCHES WEB 1:1)
            - Brand description & trust badges
            - Contact & support (+91 75694 02288)
            - Active driver hubs in Warangal
            - Copyright & Legal links
            ============================================================ */}
        <FooterSection />
      </ScrollView>

      {/* Integrated Modals */}
      <BookingModal
        isOpen={isBookingModalOpen}
        onClose={() => setIsBookingModalOpen(false)}
        bookingState={bookingState}
        onConfirmSuccess={(bId) => {}}
        onOpenReceipt={handleOpenReceipt}
      />

      <MyBookingsDrawer
        isOpen={isBookingsDrawerOpen}
        onClose={() => setIsBookingsDrawerOpen(false)}
        onOpenReceipt={handleOpenReceipt}
      />

      <LocationModal
        isOpen={isLocationModalOpen}
        onClose={() => setIsLocationModalOpen(false)}
        selectedCity={selectedCity}
        onSelectCity={(city) => setSelectedCity(city)}
        onDetectLocation={() => setSelectedCity('Warangal, Telangana')}
      />

      <ComingSoonModal
        isOpen={isComingSoonModalOpen}
        onClose={() => setIsComingSoonModalOpen(false)}
        selectedCity={selectedCity}
        onSwitchToWarangal={handleSwitchToWarangal}
      />

      <EmailReceiptModal
        isOpen={isReceiptModalOpen}
        onClose={() => setIsReceiptModalOpen(false)}
        bookingId={selectedReceiptId}
      />

      <AuthModal
        isOpen={isAuthModalOpen}
        onClose={() => setIsAuthModalOpen(false)}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  scroll: {
    paddingBottom: 20,
  },
  heroBackground: {
    backgroundColor: '#E4F0F9',
    paddingTop: 4,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(0, 0, 0, 0.04)',
  },
  heroContent: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    paddingLeft: 16,
    paddingTop: 6,
  },
  heroLeftCol: {
    flex: 1,
    paddingBottom: 16,
    paddingRight: 6,
  },
  heroBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(255, 255, 255, 0.85)',
    paddingHorizontal: 8,
    paddingVertical: 3.5,
    borderRadius: 20,
    alignSelf: 'flex-start',
    marginBottom: 6,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.6)',
  },
  heroBadgeText: {
    fontSize: 9.5,
    fontWeight: '800',
    color: '#070B14',
  },
  heroGreetingText: {
    fontSize: 11.5,
    color: '#475569',
    fontWeight: '600',
    marginBottom: 2,
  },
  heroMainTitle: {
    fontSize: 24,
    fontWeight: '900',
    color: '#070B14',
    letterSpacing: -0.5,
    lineHeight: 28,
  },
  heroTaglineText: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#070B14',
    marginTop: 3,
  },
  heroRightCol: {
    width: 175,
    height: 125,
    borderTopLeftRadius: 28,
    overflow: 'hidden',
  },
  heroImage: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
});
