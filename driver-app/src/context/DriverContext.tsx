import React, { createContext, useContext, useState, useEffect } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from '../services/supabase';
import { DriverBooking, BookingStatus } from '../types';
import { useAuth } from './AuthContext';

interface DriverContextType {
  activeRide: DriverBooking | null;
  pendingRequest: DriverBooking | null;
  upcomingTrips: DriverBooking[];
  completedTrips: DriverBooking[];
  acceptBooking: (bookingId: string) => Promise<void>;
  declineBooking: (bookingId: string) => Promise<void>;
  completeRide: (bookingId: string) => Promise<void>;
  simulateIncomingBooking: () => void;
  refreshDriverBookings: () => Promise<void>;
}

const INITIAL_BOOKINGS: DriverBooking[] = [
  {
    id: 'DB-8842',
    customerName: 'Rajesh Varma',
    customerPhone: '+91 98480 22334',
    tripType: 'city',
    duration: 4,
    date: '2026-10-04',
    time: '10:30 AM',
    scheduleType: 'later',
    carModel: 'Honda City Automatic',
    carPlate: 'TS-03-MJ-4412',
    area: 'Hanamkonda, Warangal',
    pickupAddress: 'Kakatiya University Main Gate, Hanamkonda',
    estimatedFare: 849,
    driverEarnings: 720,
    forWhom: 'Rajesh Varma (Self)',
    status: 'accepted',
    notes: 'Airport transfer drop and return to residence.',
  },
  {
    id: 'DB-7619',
    customerName: 'Lakshmi Rao',
    customerPhone: '+91 98480 67890',
    tripType: 'outside',
    duration: 1,
    date: '2026-09-28',
    time: '07:00 AM',
    scheduleType: 'later',
    carModel: 'Toyota Innova Crysta',
    carPlate: 'TS-03-EB-9921',
    area: 'Warangal ➔ Hyderabad (Gachibowli)',
    pickupAddress: 'Nakkalagutta, Hanamkonda',
    destinationAddress: 'Gachibowli, Hyderabad',
    estimatedFare: 1500,
    driverEarnings: 1300,
    forWhom: 'Lakshmi Rao (Family)',
    status: 'completed',
    completedAt: '2026-09-28T18:30:00Z',
  },
];

const DriverContext = createContext<DriverContextType>({} as DriverContextType);

export const DriverProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { driverProfile } = useAuth();
  const [allBookings, setAllBookings] = useState<DriverBooking[]>(INITIAL_BOOKINGS);
  const [pendingRequest, setPendingRequest] = useState<DriverBooking | null>(null);

  const loadLocalBookings = async () => {
    try {
      const stored = await AsyncStorage.getItem('driverbee_partner_trips');
      if (stored) {
        setAllBookings(JSON.parse(stored));
      } else {
        await AsyncStorage.setItem('driverbee_partner_trips', JSON.stringify(INITIAL_BOOKINGS));
      }
    } catch {}
  };

  useEffect(() => {
    loadLocalBookings();

    // Supabase Realtime channel for driver assignments
    const channel = supabase
      .channel('driver_dispatch_channel')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'bookings' },
        (payload: any) => {
          if (payload.new) {
            const b = payload.new;
            if (b.status === 'assigned') {
              const newReq: DriverBooking = {
                id: b.id,
                customerName: b.customer_name || 'Customer',
                customerPhone: b.customer_phone || '+91 98480 22334',
                tripType: b.trip_type,
                duration: b.duration || 2,
                date: b.scheduled_date || new Date().toISOString().split('T')[0],
                time: b.scheduled_time || '10:30 AM',
                scheduleType: b.schedule_type || 'now',
                carModel: b.car_model || 'Sedan',
                carPlate: b.car_plate || 'TS-03-AB-1234',
                area: b.area || 'Warangal Local',
                pickupAddress: b.area || 'Warangal',
                estimatedFare: Number(b.estimated_fare) || 549,
                driverEarnings: Math.round((Number(b.estimated_fare) || 549) * 0.85),
                forWhom: b.for_whom || 'Customer',
                status: 'assigned',
                notes: b.notes,
              };
              setPendingRequest(newReq);
            }
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  const activeRide =
    allBookings.find((b) => b.status === 'accepted' || b.status === 'active') || null;

  const upcomingTrips = allBookings.filter(
    (b) => b.status === 'assigned' && (!activeRide || b.id !== activeRide.id)
  );

  const completedTrips = allBookings.filter(
    (b) => b.status === 'completed' || b.status === 'cancelled'
  );

  const acceptBooking = async (bookingId: string) => {
    const updated = allBookings.map((b) =>
      b.id === bookingId ? { ...b, status: 'accepted' as BookingStatus } : b
    );
    if (!allBookings.some((b) => b.id === bookingId) && pendingRequest) {
      updated.unshift({ ...pendingRequest, status: 'accepted' as BookingStatus });
    }
    setAllBookings(updated);
    setPendingRequest(null);
    await AsyncStorage.setItem('driverbee_partner_trips', JSON.stringify(updated));

    try {
      await supabase.from('bookings').update({ status: 'accepted' }).eq('id', bookingId);
    } catch {}
  };

  const declineBooking = async (bookingId: string) => {
    setPendingRequest(null);
    try {
      await supabase.from('bookings').update({ status: 'pending', assigned_driver_id: null }).eq('id', bookingId);
    } catch {}
  };

  const completeRide = async (bookingId: string) => {
    const nowIso = new Date().toISOString();
    const updated = allBookings.map((b) =>
      b.id === bookingId
        ? { ...b, status: 'completed' as BookingStatus, completedAt: nowIso }
        : b
    );
    setAllBookings(updated);
    await AsyncStorage.setItem('driverbee_partner_trips', JSON.stringify(updated));

    try {
      await supabase
        .from('bookings')
        .update({ status: 'completed', completed_at: nowIso })
        .eq('id', bookingId);
    } catch {}
  };

  const simulateIncomingBooking = () => {
    const randId = 'DB-' + Math.floor(1000 + Math.random() * 9000);
    const mock: DriverBooking = {
      id: randId,
      customerName: 'Anil Reddy',
      customerPhone: '+91 98480 33445',
      tripType: 'outside',
      duration: 1,
      date: new Date().toISOString().split('T')[0],
      time: '02:00 PM',
      scheduleType: 'now',
      carModel: 'Hyundai Creta Automatic',
      carPlate: 'TS-03-GH-7788',
      area: 'Hanamkonda ➔ Hyderabad',
      pickupAddress: 'Subedari, Hanamkonda',
      destinationAddress: 'Hyderabad Airport',
      estimatedFare: 1500,
      driverEarnings: 1275,
      forWhom: 'Anil Reddy (Self)',
      status: 'assigned',
      notes: 'Direct transfer to RGIA Shamshabad Airport.',
    };
    setPendingRequest(mock);
  };

  const refreshDriverBookings = async () => {
    loadLocalBookings();
  };

  return (
    <DriverContext.Provider
      value={{
        activeRide,
        pendingRequest,
        upcomingTrips,
        completedTrips,
        acceptBooking,
        declineBooking,
        completeRide,
        simulateIncomingBooking,
        refreshDriverBookings,
      }}
    >
      {children}
    </DriverContext.Provider>
  );
};

export const useDriver = () => useContext(DriverContext);
