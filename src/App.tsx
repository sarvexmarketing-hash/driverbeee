import React, { useState, useEffect, useMemo, Suspense, lazy } from 'react';
import { Header } from './components/Header';
import { Hero } from './components/Hero';
import { WhyDriverBee } from './components/WhyDriverBee';
import { OneDriverEveryJourney } from './components/OneDriverEveryJourney';
import { INITIAL_DRIVERS } from './components/TrustedDrivers';
import { INITIAL_FAMILY } from './components/FamilySafety';
import { BottomNav } from './components/BottomNav';
import { CookieBanner } from './components/CookieBanner';
import { getEmailByBookingId, getSentEmails, SentEmailRecord } from './services/emailService';
import { isWarangalLocation, isWithin60kmOfWarangal, isWithinServiceArea, detectAccurateLocation } from './utils/location';
import { BookingState, BookingRecord, Driver, FamilyMember, TripType } from './types';
import { useBookings } from './context/BookingContext';
import { useAuth } from './context/AuthContext';

// Asynchronously load below-the-fold content and heavy modals to slash initial bundle size and eliminate TBT
const HowItWorks = lazy(() => import('./components/HowItWorks').then(m => ({ default: m.HowItWorks })));
const FoundersSection = lazy(() => import('./components/FoundersSection').then(m => ({ default: m.FoundersSection })));
const CustomerStories = lazy(() => import('./components/CustomerStories').then(m => ({ default: m.CustomerStories })));
const FaqSection = lazy(() => import('./components/FaqSection').then(m => ({ default: m.FaqSection })));
const Footer = lazy(() => import('./components/Footer').then(m => ({ default: m.Footer })));
const BookingModal = lazy(() => import('./components/BookingModal').then(m => ({ default: m.BookingModal })));
const MyBookingsDrawer = lazy(() => import('./components/MyBookingsDrawer').then(m => ({ default: m.MyBookingsDrawer })));
const FamilyManagerModal = lazy(() => import('./components/FamilyManagerModal').then(m => ({ default: m.FamilyManagerModal })));
const AuthModal = lazy(() => import('./components/AuthModal').then(m => ({ default: m.AuthModal })));
const ProfileModal = lazy(() => import('./components/ProfileModal').then(m => ({ default: m.ProfileModal })));
const LocationModal = lazy(() => import('./components/LocationModal').then(m => ({ default: m.LocationModal })));
const ComingSoonModal = lazy(() => import('./components/ComingSoonModal').then(m => ({ default: m.ComingSoonModal })));
const EmailReceiptModal = lazy(() => import('./components/EmailReceiptModal').then(m => ({ default: m.EmailReceiptModal })));

export const App: React.FC = () => {
  const { bookings: contextBookings, drivers } = useBookings();
  const { profile, user } = useAuth();

  // Navigation & City
  const [activeTab, setActiveTab] = useState<string>('home');
  const [selectedCity, setSelectedCity] = useState<string>('Warangal, Telangana');
  const [isDetectingLocation, setIsDetectingLocation] = useState<boolean>(false);
  // Store user GPS coords for accurate 60km radius check
  const [userCoords, setUserCoords] = useState<{ lat: number; lon: number } | null>(null);
  // Track whether user has explicitly chosen their city (manual > auto-detect)
  const [userManuallySelectedCity, setUserManuallySelectedCity] = useState<boolean>(false);

  // Automatically grasp the user's real GPS or network location
  const detectLocation = async (isExplicitUserAction = false) => {
    setIsDetectingLocation(true);

    try {
      const result = await detectAccurateLocation({ forceGps: isExplicitUserAction });

      // If user manually chose a city, and this is NOT an explicit user request (e.g. background check),
      // keep the city selection intact while updating real GPS coordinates for radius accuracy.
      if (!isExplicitUserAction && userManuallySelectedCity) {
        setUserCoords(result.coords);
        try {
          localStorage.setItem('driverbee_user_coords', JSON.stringify(result.coords));
        } catch {}
        setIsDetectingLocation(false);
        return;
      }

      // Explicit user click or first visit: apply the accurately detected location
      setSelectedCity(result.cityName);
      setUserCoords(result.coords);
      setUserManuallySelectedCity(false);

      try {
        localStorage.setItem('driverbee_user_location', result.cityName);
        localStorage.removeItem('driverbee_user_manual_city');
        localStorage.setItem('driverbee_user_coords', JSON.stringify(result.coords));
      } catch {}
    } catch (err: any) {
      console.warn('Location detection notice:', err);
    } finally {
      setIsDetectingLocation(false);
    }
  };

  useEffect(() => {
    // 1. Restore previously saved location (explicit user choice or prior detection)
    let hasSavedCity = false;
    try {
      const saved = localStorage.getItem('driverbee_user_location');
      if (saved) {
        setSelectedCity(saved);
        hasSavedCity = true;
      }
      const savedManual = localStorage.getItem('driverbee_user_manual_city');
      if (savedManual === 'true') setUserManuallySelectedCity(true);
      const savedCoords = localStorage.getItem('driverbee_user_coords');
      if (savedCoords) setUserCoords(JSON.parse(savedCoords));
    } catch {}

    // 2. Only auto-detect on first visit (no saved city yet)
    if (!hasSavedCity) {
      detectLocation(false);
    } else {
      setIsDetectingLocation(false);
    }
  }, []);

  // Booking Form State
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  const tomorrowStr = tomorrow.toISOString().split('T')[0];

  const [bookingState, setBookingState] = useState<BookingState>({
    tripType: 'city',
    duration: 2,
    scheduleType: 'later', // default matching reference screenshot
    date: tomorrowStr,
    time: '10:30 AM',
    carType: 'sedan',
    transmission: 'automatic',
    passengerType: 'self'
  });

  const updateBookingState = (updates: Partial<BookingState>) => {
    setBookingState(prev => ({ ...prev, ...updates }));
  };

  // Modals & Drawers
  const [isBookingModalOpen, setIsBookingModalOpen] = useState(false);
  const [isBookingsDrawerOpen, setIsBookingsDrawerOpen] = useState(false);
  const [isFamilyModalOpen, setIsFamilyModalOpen] = useState(false);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [isLocationModalOpen, setIsLocationModalOpen] = useState(false);
  const [isComingSoonModalOpen, setIsComingSoonModalOpen] = useState(false);
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<'login' | 'signup'>('login');
  const [selectedEmailRecord, setSelectedEmailRecord] = useState<SentEmailRecord | null>(null);
  const [isEmailReceiptModalOpen, setIsEmailReceiptModalOpen] = useState<boolean>(false);

  const handleOpenEmailReceipt = (bookingId: string) => {
    const record = getEmailByBookingId(bookingId);
    if (record) {
      setSelectedEmailRecord(record);
      setIsEmailReceiptModalOpen(true);
    } else {
      const allSent = getSentEmails();
      if (allSent.length > 0) {
        setSelectedEmailRecord(allSent[0]);
        setIsEmailReceiptModalOpen(true);
      }
    }
  };

  const handleSwitchToWarangal = () => {
    setSelectedCity('Warangal, Telangana');
    setUserManuallySelectedCity(true);
    setUserCoords(null); // clear stale GPS coords when switching manually
    try {
      localStorage.setItem('driverbee_user_location', 'Warangal, Telangana');
      localStorage.setItem('driverbee_user_manual_city', 'true');
      localStorage.removeItem('driverbee_user_coords');
    } catch {}
  };

  const handleBookNow = () => {
    // 1. COMPULSORY LOGIN: Customers must be logged in before booking
    if (!profile && !user) {
      handleOpenAuth('login');
      return;
    }

    const pickupCheck = (bookingState.pickupLocation || selectedCity || '').trim();

    // People from all around Andhra Pradesh and Telangana can book the driver!
    if (isWarangalLocation(pickupCheck, selectedCity)) {
      setIsBookingModalOpen(true);
      return;
    }

    // Secondary check with GPS coordinates if available
    if (userCoords) {
      if (isWithinServiceArea(userCoords.lat, userCoords.lon)) {
        setIsBookingModalOpen(true);
      } else {
        setIsComingSoonModalOpen(true);
      }
      return;
    }

    // Allow general local booking by default unless explicitly out-of-state
    const lower = pickupCheck.toLowerCase();
    const explicitOutside = [
      'bangalore', 'bengaluru', 'karnataka', 'chennai', 'tamil nadu',
      'mumbai', 'pune', 'maharashtra', 'delhi', 'kolkata', 'kerala', 'gujarat'
    ].some(state => lower.includes(state));

    if (!explicitOutside) {
      setIsBookingModalOpen(true);
      return;
    }

    // Only explicitly out of state locations trigger Coming Soon
    setIsComingSoonModalOpen(true);
  };

  // User State
  const [familyMembers, setFamilyMembers] = useState<FamilyMember[]>(INITIAL_FAMILY);

  // Track bookings created on this device / browser session
  const [localBookingIds, setLocalBookingIds] = useState<string[]>(() => {
    try {
      const stored = localStorage.getItem('driverbee_my_booking_ids');
      return stored ? JSON.parse(stored) : [];
    } catch {
      return [];
    }
  });

  const handleConfirmSuccess = (bookingId: string) => {
    if (!bookingId) return;
    setLocalBookingIds(prev => {
      const updated = prev.includes(bookingId) ? prev : [bookingId, ...prev];
      try {
        localStorage.setItem('driverbee_my_booking_ids', JSON.stringify(updated));
      } catch {}
      return updated;
    });
  };

  // Helper to normalize phone numbers for accurate comparison (last 10 digits)
  const normalizePhone = (phone?: string | null): string => {
    if (!phone) return '';
    return phone.replace(/\D/g, '').slice(-10);
  };
  
  // Derive displayed bookings dynamically filtered to ONLY the logged-in user's own bookings
  const displayedBookings: BookingRecord[] = useMemo(() => {
    const userPhone = normalizePhone(profile?.phone || user?.phone);
    const userId = profile?.id || user?.id;
    const userName = profile?.full_name?.trim().toLowerCase();

    // Filter contextBookings strictly to this customer's bookings
    const myBookings = contextBookings.filter(b => {
      // 1. Match by customer ID
      if (userId && b.customerId && b.customerId === userId) {
        return true;
      }
      // 2. Match by normalized 10-digit phone
      const bPhone = normalizePhone(b.customerPhone);
      if (userPhone && bPhone && userPhone === bPhone) {
        return true;
      }
      // 3. Match by customer name if logged in
      if (userName && b.customerName && userName === b.customerName.trim().toLowerCase()) {
        return true;
      }
      // 4. Match if booked on this device/browser session
      if (localBookingIds.includes(b.id)) {
        return true;
      }
      return false;
    });

    return myBookings.map(b => {
      const driverMatch = drivers.find(d => d.id === b.assignedDriverId || d.name === b.assignedDriverName)
        || INITIAL_DRIVERS.find(d => d.id === b.assignedDriverId || d.name === b.assignedDriverName);

      const driver: Driver | null = driverMatch ? {
        id: driverMatch.id,
        name: driverMatch.name,
        phone: driverMatch.phone || b.assignedDriverPhone || undefined,
        rating: driverMatch.rating,
        tripsCount: driverMatch.tripsCount,
        experienceYears: 6,
        languages: ['Telugu', 'English', 'Hindi'],
        photo: driverMatch.photo,
        badge: driverMatch.badge,
        verified: true,
        carSpecialty: (driverMatch as any).area || 'Professional Driver',
      } : (b.assignedDriverName ? {
        id: b.assignedDriverId || 'drv-assigned',
        name: b.assignedDriverName,
        phone: b.assignedDriverPhone || '7569402288',
        rating: 4.9,
        tripsCount: 140,
        experienceYears: 6,
        languages: ['Telugu', 'English', 'Hindi'],
        photo: 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=120&q=80',
        badge: 'Verified Professional Driver',
        verified: true,
        carSpecialty: 'Driver',
      } : null);

      return {
        id: b.id,
        date: b.date || 'Today',
        time: b.time || 'Immediate',
        tripType: b.tripType,
        duration: b.duration,
        amount: b.estimatedFare,
        driver,
        status: b.status as any,
        forWhom: b.forWhom || 'Myself',
        carName: b.carModel || 'Personal Car',
        area: b.area,
        notes: b.notes,
      };
    });
  }, [contextBookings, drivers, profile, user, localBookingIds]);

  const handleSelectDriverToBook = (driver: Driver) => {
    if (!profile && !user) {
      handleOpenAuth('login');
      return;
    }
    setIsBookingModalOpen(true);
  };

  const handleBookForFamilyMember = (member: FamilyMember) => {
    if (!profile && !user) {
      handleOpenAuth('login');
      return;
    }
    updateBookingState({
      passengerType: 'family',
      familyMemberName: `${member.name} (${member.relation})`
    });
    setIsBookingModalOpen(true);
  };

  const handleSelectCategory = (cat: string) => {
    if (cat === 'outside' || cat === 'outstation') updateBookingState({ tripType: 'outside' });
    else updateBookingState({ tripType: 'city' });
  };

  const handleAddFamilyMember = (newMem: FamilyMember) => {
    setFamilyMembers(prev => [...prev, newMem]);
  };

  const handleRemoveFamilyMember = (id: string) => {
    setFamilyMembers(prev => prev.filter(m => m.id !== id));
  };

  const handleOpenAuth = (mode: 'login' | 'signup' = 'login') => {
    setAuthModalMode(mode);
    setIsAuthModalOpen(true);
  };

  return (
    <div className="min-h-screen flex flex-col bg-white lg:bg-[#F7FAFD] selection:bg-bee-500/20 selection:text-navy-950 pb-16 lg:pb-0">
      
      {/* 1. Header (Responsive Desktop & Mobile) */}
      <Header
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        onOpenBookings={() => setIsBookingsDrawerOpen(true)}
        onOpenDrivers={() => {}}
        onOpenFamily={() => setIsFamilyModalOpen(true)}
        selectedCity={selectedCity}
        setSelectedCity={setSelectedCity}
        onDetectLocation={() => detectLocation(true)}
        isDetectingLocation={isDetectingLocation}
        onOpenAuth={handleOpenAuth}
      />

      {/* 2. Hero Section: Book Your Driver (Matches Reference Design) */}
      <Hero
        selectedCity={selectedCity}
        onOpenCitySelector={() => setIsLocationModalOpen(true)}
        onOpenNotifications={() => {}}
        onOpenAuth={handleOpenAuth}
        onOpenProfile={() => setIsProfileModalOpen(true)}
        bookingState={bookingState}
        updateBookingState={updateBookingState}
        onBookNow={handleBookNow}
        onSwitchToWarangal={handleSwitchToWarangal}
      />

      {/* 4. Below-the-fold content optimized for mobile performance & CLS */}
      <div className="content-visibility-auto">
        <WhyDriverBee 
          onBookClick={() => {
            const el = document.getElementById('booking-card-section');
            el?.scrollIntoView({ behavior: 'smooth' });
          }} 
        />

        <OneDriverEveryJourney onSelectCategory={handleSelectCategory} />

        <Suspense fallback={<div className="min-h-[400px] w-full" />}>
          <HowItWorks 
            onBookClick={() => {
              const el = document.getElementById('booking-card-section');
              el?.scrollIntoView({ behavior: 'smooth' });
            }} 
          />

          <FoundersSection 
            onBookClick={() => {
              const el = document.getElementById('booking-card-section');
              el?.scrollIntoView({ behavior: 'smooth' });
            }} 
          />

          <CustomerStories />

          <FaqSection />

          <Footer />
        </Suspense>
      </div>

      {/* 12. Mobile Fixed Bottom Navigation */}
      <BottomNav
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        onOpenBookings={() => setIsBookingsDrawerOpen(true)}
        onOpenAuth={handleOpenAuth}
        onOpenProfile={() => setIsProfileModalOpen(true)}
      />

      {/* MODALS (Rendered on demand with zero initial blocking or memory overhead) */}
      <Suspense fallback={null}>
        {isBookingModalOpen && (
          <BookingModal
            isOpen={isBookingModalOpen}
            onClose={() => setIsBookingModalOpen(false)}
            bookingState={bookingState}
            onConfirmSuccess={handleConfirmSuccess}
            familyMembers={familyMembers}
            onOpenEmailReceipt={handleOpenEmailReceipt}
            selectedCity={selectedCity}
            userCoords={userCoords}
            onOpenAuth={handleOpenAuth}
          />
        )}

        {isBookingsDrawerOpen && (
          <MyBookingsDrawer
            isOpen={isBookingsDrawerOpen}
            onClose={() => setIsBookingsDrawerOpen(false)}
            bookings={displayedBookings}
            onOpenEmailReceipt={handleOpenEmailReceipt}
          />
        )}

        {isEmailReceiptModalOpen && (
          <EmailReceiptModal
            isOpen={isEmailReceiptModalOpen}
            onClose={() => setIsEmailReceiptModalOpen(false)}
            emailRecord={selectedEmailRecord}
          />
        )}

        {isFamilyModalOpen && (
          <FamilyManagerModal
            isOpen={isFamilyModalOpen}
            onClose={() => setIsFamilyModalOpen(false)}
            familyMembers={familyMembers}
            onAddMember={handleAddFamilyMember}
            onRemoveMember={handleRemoveFamilyMember}
          />
        )}

        {isProfileModalOpen && (
          <ProfileModal
            isOpen={isProfileModalOpen}
            onClose={() => setIsProfileModalOpen(false)}
            onOpenBookings={() => setIsBookingsDrawerOpen(true)}
            onOpenFamily={() => setIsFamilyModalOpen(true)}
            selectedCity={selectedCity}
          />
        )}

        {isAuthModalOpen && (
          <AuthModal
            isOpen={isAuthModalOpen}
            initialMode={authModalMode}
            onClose={() => setIsAuthModalOpen(false)}
          />
        )}

        {isLocationModalOpen && (
          <LocationModal
            isOpen={isLocationModalOpen}
            onClose={() => setIsLocationModalOpen(false)}
            selectedCity={selectedCity}
            onSelectCity={(city) => {
              setSelectedCity(city);
              setUserManuallySelectedCity(true);
              setUserCoords(null);
              try {
                localStorage.setItem('driverbee_user_location', city);
                localStorage.setItem('driverbee_user_manual_city', 'true');
                localStorage.removeItem('driverbee_user_coords');
              } catch {}
            }}
            onNonWarangalSelected={(city) => {
              if (!isWarangalLocation(city)) {
                setIsComingSoonModalOpen(true);
              }
            }}
            onDetectLocation={() => detectLocation(true)}
            isDetectingLocation={isDetectingLocation}
          />
        )}

        {isComingSoonModalOpen && (
          <ComingSoonModal
            isOpen={isComingSoonModalOpen}
            onClose={() => setIsComingSoonModalOpen(false)}
            city={selectedCity}
            onSwitchToWarangal={handleSwitchToWarangal}
          />
        )}
      </Suspense>

      {/* Cookie Consent Banner */}
      <CookieBanner />

    </div>
  );
};
export default App;
