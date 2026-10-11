import React, { createContext, useContext, useState, useEffect } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from '../services/supabase';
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
    carModel: string;
    carPlate: string;
    notes?: string;
    amount: number;
  }) => Promise<string>;
  cancelBooking: (bookingId: string) => Promise<void>;
  refreshBookings: () => Promise<void>;
}

export const INITIAL_DRIVERS: Driver[] = [
  {
    id: 'drv-1',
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
  },
  {
    id: 'drv-4',
    name: 'Venkatesh Rao',
    phone: '+91 98494 77889',
    rating: 4.97,
    tripsCount: 1650,
    experienceYears: 11,
    languages: ['Telugu', 'English', 'Hindi'],
    photo: 'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=200&auto=format&fit=crop&q=80',
    badge: 'Senior Chauffeur',
    verified: true,
    carSpecialty: 'All Vehicle Classes',
  }
];

const INITIAL_BOOKINGS: BookingRecord[] = [
  {
    id: 'DB-8842',
    date: '2026-10-04',
    time: '10:30 AM',
    tripType: 'city',
    duration: 4,
    amount: 849,
    status: 'assigned',
    forWhom: 'Rajesh Varma (Self)',
    carName: 'Honda City Automatic (TS-03-MJ-4412)',
    area: 'Hanamkonda, Warangal',
    driver: INITIAL_DRIVERS[0],
    pickupAddress: 'Kakatiya University Road, Hanamkonda',
    notes: 'Airport transfer drop and return to residence.',
  },
  {
    id: 'DB-7619',
    date: '2026-09-28',
    time: '07:00 AM',
    tripType: 'outside',
    duration: 1,
    amount: 1500,
    status: 'completed',
    forWhom: 'Lakshmi Rao (Parent)',
    carName: 'Toyota Innova Crysta (TS-03-EB-9921)',
    area: 'Warangal ➔ Hyderabad (Gachibowli)',
    driver: INITIAL_DRIVERS[1],
    pickupAddress: 'Nakkalagutta, Hanamkonda',
    dropAddress: 'Gachibowli, Hyderabad',
    notes: 'Safe family highway drive.',
  }
];

const BookingContext = createContext<BookingContextType>({} as BookingContextType);

export const BookingProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [bookings, setBookings] = useState<BookingRecord[]>(INITIAL_BOOKINGS);
  const [drivers, setDrivers] = useState<Driver[]>(INITIAL_DRIVERS);
  const [isLoading, setIsLoading] = useState(true);

  const loadLocalBookings = async () => {
    try {
      const stored = await AsyncStorage.getItem('driverbee_customer_bookings');
      if (stored) {
        setBookings(JSON.parse(stored));
      } else {
        await AsyncStorage.setItem('driverbee_customer_bookings', JSON.stringify(INITIAL_BOOKINGS));
      }
    } catch (e) {
      console.warn('Error loading bookings:', e);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadLocalBookings();

    // Supabase Realtime channel subscription
    const channel = supabase
      .channel('customer_bookings_channel')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'bookings' },
        (payload: any) => {
          if (payload.new && payload.new.id) {
            setBookings((prev) => {
              const idx = prev.findIndex((b) => b.id === payload.new.id);
              const mapped: BookingRecord = {
                id: payload.new.id,
                date: payload.new.scheduled_date || new Date().toISOString().split('T')[0],
                time: payload.new.scheduled_time || '10:30 AM',
                tripType: payload.new.trip_type as TripType,
                duration: payload.new.duration || 2,
                amount: Number(payload.new.estimated_fare) || 549,
                status: payload.new.status,
                forWhom: payload.new.for_whom || 'Self',
                carName: `${payload.new.car_model || 'Sedan'} (${payload.new.car_plate || ''})`,
                area: payload.new.area || 'Warangal',
                driver: payload.new.assigned_driver_id
                  ? drivers.find((d) => d.id === payload.new.assigned_driver_id) || INITIAL_DRIVERS[0]
                  : null,
                pickupAddress: payload.new.area,
              };

              let nextList: BookingRecord[];
              if (idx >= 0) {
                nextList = [...prev];
                nextList[idx] = { ...nextList[idx], ...mapped };
              } else {
                nextList = [mapped, ...prev];
              }
              AsyncStorage.setItem('driverbee_customer_bookings', JSON.stringify(nextList));
              return nextList;
            });
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  const refreshBookings = async () => {
    try {
      const { data, error } = await supabase
        .from('bookings')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(20);

      if (data && !error && data.length > 0) {
        const mappedList: BookingRecord[] = data.map((b: any) => ({
          id: b.id,
          date: b.scheduled_date || b.created_at?.split('T')[0] || '',
          time: b.scheduled_time || '10:30 AM',
          tripType: b.trip_type,
          duration: b.duration,
          amount: Number(b.estimated_fare) || 549,
          status: b.status,
          forWhom: b.for_whom || 'Customer',
          carName: `${b.car_model || 'Car'} (${b.car_plate || ''})`,
          area: b.area,
          driver: b.assigned_driver_id
            ? drivers.find((d) => d.id === b.assigned_driver_id) || INITIAL_DRIVERS[0]
            : null,
          pickupAddress: b.area,
          notes: b.notes,
        }));
        setBookings(mappedList);
        await AsyncStorage.setItem('driverbee_customer_bookings', JSON.stringify(mappedList));
      }
    } catch {}
  };

  const createBooking = async (params: {
    bookingState: BookingState;
    customerName: string;
    customerPhone: string;
    pickupAddress: string;
    dropAddress?: string;
    carModel: string;
    carPlate: string;
    notes?: string;
    amount: number;
  }): Promise<string> => {
    const bookingId = 'DB-' + Math.floor(1000 + Math.random() * 9000);
    const assignedDriver = INITIAL_DRIVERS[0];

    const newRecord: BookingRecord = {
      id: bookingId,
      date: params.bookingState.date,
      time: params.bookingState.time,
      tripType: params.bookingState.tripType,
      duration: params.bookingState.duration,
      amount: params.amount,
      status: 'assigned',
      forWhom: params.bookingState.passengerType === 'family' && params.bookingState.familyMemberName
        ? `${params.bookingState.familyMemberName} (Family)`
        : `${params.customerName} (Self)`,
      carName: `${params.carModel} (${params.carPlate})`,
      area: params.pickupAddress,
      pickupAddress: params.pickupAddress,
      dropAddress: params.dropAddress,
      driver: assignedDriver,
      notes: params.notes,
    };

    const nextBookings = [newRecord, ...bookings];
    setBookings(nextBookings);
    await AsyncStorage.setItem('driverbee_customer_bookings', JSON.stringify(nextBookings));

    // Try sending to Supabase backend table
    try {
      await supabase.from('bookings').insert({
        id: bookingId,
        customer_name: params.customerName,
        customer_phone: params.customerPhone,
        trip_type: params.bookingState.tripType,
        duration: params.bookingState.duration,
        schedule_type: params.bookingState.scheduleType,
        scheduled_date: params.bookingState.date,
        scheduled_time: params.bookingState.time,
        transmission: params.bookingState.transmission,
        car_model: params.carModel,
        car_plate: params.carPlate,
        for_whom: newRecord.forWhom,
        area: params.pickupAddress,
        estimated_fare: params.amount,
        status: 'assigned',
        assigned_driver_id: assignedDriver.id,
        assigned_driver_name: assignedDriver.name,
        notes: params.notes,
      });
    } catch (e) {
      console.warn('Booking saved locally, backend sync note:', e);
    }

    return bookingId;
  };

  const cancelBooking = async (bookingId: string) => {
    const updated = bookings.map((b) =>
      b.id === bookingId ? { ...b, status: 'cancelled' as const } : b
    );
    setBookings(updated);
    await AsyncStorage.setItem('driverbee_customer_bookings', JSON.stringify(updated));

    try {
      await supabase.from('bookings').update({ status: 'cancelled' }).eq('id', bookingId);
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
