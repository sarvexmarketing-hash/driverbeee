import React, { createContext, useContext, useState, useEffect } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { apiRequest } from '../services/apiClient';
import { useAuth } from './AuthContext';
import { BookingRecord, Driver, BookingState, TripType } from '../types';

interface BookingContextType {
  bookings: BookingRecord[];
  drivers: Driver[];
  isLoading: boolean;
  createBooking: (params: {
    bookingState: BookingState;
    customerName: string;
    customerPhone: string;
    pickupAddress: string;
    dropAddress?: string;
    pickupLat?: number;
    pickupLng?: number;
    dropLat?: number;
    dropLng?: number;
    carModel: string;
    carPlate: string;
    notes?: string;
    amount: number;
    stops?: string[];
    promoCode?: string;
    paymentMethod?: string;
  }) => Promise<BookingRecord | null>;
  cancelBooking: (bookingId: string) => Promise<void>;
  refreshBookings: () => Promise<void>;
}

export const INITIAL_DRIVERS: Driver[] = [
  {
    id: 'drv-demo-1',
    name: 'Ramesh Naidu',
    phone: '+91 98491 11223',
    rating: 4.95,
    tripsCount: 1420,
    experienceYears: 9,
    languages: ['Telugu', 'Hindi', 'English'],
    photo: 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=200&auto=format&fit=crop&q=80',
    badge: 'Master Chauffeur',
    verified: true,
    carSpecialty: 'Luxury Sedans & SUVs',
    vehicleModel: 'Swift Dzire / Sedan',
    vehicleNumber: 'TS-03-DB-4412',
    favorite: true,
  },
  {
    id: 'drv-2',
    name: 'Mohammad Imran',
    phone: '+91 98492 33445',
    rating: 4.92,
    tripsCount: 1180,
    experienceYears: 7,
    languages: ['Telugu', 'Hindi', 'Urdu'],
    photo: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=200&auto=format&fit=crop&q=80',
    badge: 'Outstation Specialist',
    verified: true,
    carSpecialty: 'Highways & Long Distance',
    vehicleModel: 'Toyota Innova',
    vehicleNumber: 'TS-03-DB-9921',
  },
  {
    id: 'drv-3',
    name: 'Srinivas Goud',
    phone: '+91 98493 55667',
    rating: 4.88,
    tripsCount: 860,
    experienceYears: 6,
    languages: ['Telugu', 'Hindi'],
    photo: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=200&auto=format&fit=crop&q=80',
    badge: 'City Route Expert',
    verified: true,
    carSpecialty: 'Automatics & Hatchbacks',
    vehicleModel: 'Bajaj / Auto & City Car',
    vehicleNumber: 'AP-16-DB-3310',
  },
];

function mapBackendBooking(b: any, fallbackDrivers: Driver[]): BookingRecord {
  const matchedDriver = b.driver_id
    ? {
        id: b.driver_id,
        name: b.driver_name || fallbackDrivers.find((d) => d.id === b.driver_id)?.name || 'DriverBee Partner',
        phone: b.driver_phone || fallbackDrivers.find((d) => d.id === b.driver_id)?.phone || '+91 98491 11223',
        rating: Number(b.driver_rating || 4.95),
        tripsCount: 420,
        experienceYears: 6,
        languages: ['Telugu', 'Hindi', 'English'],
        photo: b.driver_photo || fallbackDrivers[0].photo,
        badge: 'Verified Chauffeur',
        verified: true,
        carSpecialty: b.vehicle_category || 'Sedan',
        vehicleModel: b.driver_vehicle_model || b.car_type || 'DriverBee Verified',
        vehicleNumber: b.driver_vehicle_number || 'TS-03-DB-4412',
      }
    : null;

  return {
    id: b.id,
    date: b.pickup_date || b.scheduled_date || new Date().toISOString().split('T')[0],
    time: b.pickup_time || b.scheduled_time || '10:30 AM',
    tripType: (b.trip_type || 'city') as TripType,
    duration: Number(b.estimated_duration_hours || b.duration || 2),
    amount: Number(b.actual_fare || b.estimated_fare || 349),
    status: b.status || 'pending',
    forWhom: b.customer_name || 'Self',
    carName: b.car_type || 'Manual / Automatic',
    vehicleCategory: b.vehicle_category || 'sedan',
    area: b.pickup_address || 'Warangal',
    pickupAddress: b.pickup_address || 'Warangal',
    dropAddress: b.drop_address || undefined,
    pickupLat: b.pickup_lat ? Number(b.pickup_lat) : 17.9689,
    pickupLng: b.pickup_lng ? Number(b.pickup_lng) : 79.5941,
    dropLat: b.drop_lat ? Number(b.drop_lat) : 17.9985,
    dropLng: b.drop_lng ? Number(b.drop_lng) : 79.5612,
    driverLat: b.driver_lat ? Number(b.driver_lat) : undefined,
    driverLng: b.driver_lng ? Number(b.driver_lng) : undefined,
    driverEtaMinutes: b.driver_eta_minutes ? Number(b.driver_eta_minutes) : 6,
    estimatedDistanceKm: b.estimated_distance_km ? Number(b.estimated_distance_km) : 8.5,
    estimatedDurationMinutes: b.estimated_duration_minutes ? Number(b.estimated_duration_minutes) : 25,
    rideOtp: b.ride_otp || undefined,
    otpVerified: Boolean(b.otp_verified),
    paymentStatus: b.payment_status || 'pending',
    paymentMethod: b.payment_method || 'cash',
    startedAt: b.started_at,
    completedAt: b.completed_at,
    driver: matchedDriver,
    notes: b.special_instructions || b.notes,
  };
}

const BookingContext = createContext<BookingContextType>({} as BookingContextType);

export const BookingProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { profile } = useAuth();
  const [bookings, setBookings] = useState<BookingRecord[]>([]);
  const [drivers] = useState<Driver[]>(INITIAL_DRIVERS);
  const [isLoading, setIsLoading] = useState(true);

  const refreshBookings = async () => {
    try {
      const custId = profile?.id;
      const url = custId ? `/api/bookings?userId=${encodeURIComponent(custId)}` : '/api/bookings';
      const { ok, data } = await apiRequest(url);
      if (ok && data?.success && Array.isArray(data.bookings)) {
        const mapped = data.bookings.map((b: any) => mapBackendBooking(b, drivers));
        setBookings(mapped);
        await AsyncStorage.setItem('driverbee_customer_bookings', JSON.stringify(mapped));
        return;
      }
    } catch {}
    try {
      const stored = await AsyncStorage.getItem('driverbee_customer_bookings');
      if (stored) setBookings(JSON.parse(stored));
    } catch {}
  };

  useEffect(() => {
    (async () => {
      await refreshBookings();
      setIsLoading(false);
    })();

    const interval = setInterval(() => {
      refreshBookings();
    }, 3500);

    return () => clearInterval(interval);
  }, [profile?.id]);

  const createBooking = async (params: {
    bookingState: BookingState;
    customerName: string;
    customerPhone: string;
    pickupAddress: string;
    dropAddress?: string;
    pickupLat?: number;
    pickupLng?: number;
    dropLat?: number;
    dropLng?: number;
    carModel: string;
    carPlate: string;
    notes?: string;
    amount: number;
    stops?: string[];
    promoCode?: string;
    paymentMethod?: string;
  }): Promise<BookingRecord | null> => {
    const bookingId = 'DB-' + Math.floor(100000 + Math.random() * 899999);

    const payload = {
      id: bookingId,
      customer_id: profile?.id || 'cust-demo-1',
      customer_name: params.customerName,
      customer_phone: params.customerPhone,
      customer_email: profile?.email,
      trip_type: params.bookingState.tripType,
      duration: params.bookingState.duration,
      schedule_type: params.bookingState.scheduleType,
      scheduled_date: params.bookingState.date,
      scheduled_time: params.bookingState.time,
      vehicle_category: params.bookingState.vehicleCategory || 'sedan',
      car_model: `${params.carModel} (${params.carPlate})`,
      pickup_address: params.pickupAddress,
      drop_address: params.dropAddress || params.bookingState.dropAddress || 'City Center',
      pickup_lat: params.pickupLat ?? params.bookingState.pickupLat ?? 17.9689,
      pickup_lng: params.pickupLng ?? params.bookingState.pickupLng ?? 79.5941,
      drop_lat: params.dropLat ?? params.bookingState.dropLat ?? 17.9985,
      drop_lng: params.dropLng ?? params.bookingState.dropLng ?? 79.5612,
      estimated_distance_km: params.bookingState.estimatedDistanceKm ?? 8.5,
      estimated_duration_minutes: params.bookingState.estimatedDurationMinutes ?? 25,
      estimated_fare: params.amount,
      promo_code: params.promoCode || params.bookingState.promoCode,
      payment_method: params.paymentMethod || 'cash',
      stops: (params.stops || []).map((s) => ({ address: s })),
      notes: params.notes,
      status: 'SEARCHING_DRIVER',
    };

    try {
      const { ok, data } = await apiRequest('/api/bookings', {
        method: 'POST',
        body: JSON.stringify(payload),
      });

      if (ok && data?.success && data?.booking) {
        const mapped = mapBackendBooking(data.booking, drivers);
        const nextList = [mapped, ...bookings];
        setBookings(nextList);
        await AsyncStorage.setItem('driverbee_customer_bookings', JSON.stringify(nextList));
        return mapped;
      }
    } catch (e) {
      console.warn('[BookingContext] Create booking error:', e);
    }

    return null;
  };

  const cancelBooking = async (bookingId: string) => {
    try {
      await apiRequest('/api/bookings', {
        method: 'PATCH',
        body: JSON.stringify({
          id: bookingId,
          status: 'CANCELLED_BY_CUSTOMER',
          userId: profile?.id,
        }),
      });
      await refreshBookings();
    } catch {}
  };

  return (
    <BookingContext.Provider
      value={{
        bookings,
        drivers,
        isLoading,
        createBooking,
        cancelBooking,
        refreshBookings,
      }}
    >
      {children}
    </BookingContext.Provider>
  );
};

export const useBookings = () => useContext(BookingContext);
