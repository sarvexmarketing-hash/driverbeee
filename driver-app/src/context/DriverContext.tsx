import React, { createContext, useContext, useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { Alert, AppState } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Location from 'expo-location';
import { API_BASE_URL, apiRequest } from '../services/apiClient';
import { DriverBooking, BookingStatus, DriverEarningsStats } from '../types';
import { useAuth } from './AuthContext';

interface OtpVerifyResult {
  success: boolean;
  error?: string;
}

interface DriverContextType {
  activeRide: DriverBooking | null;
  pendingRequest: DriverBooking | null;
  nearbyRequests: DriverBooking[];
  isAccepting: boolean;
  isInitialLoading: boolean;
  isRefreshing: boolean;
  fetchError: string | null;
  isOffline: boolean;
  wsConnected: boolean;
  locationPermission: 'granted' | 'denied' | 'undetermined';
  notifications: any[];
  unreadNotificationsCount: number;
  upcomingTrips: DriverBooking[];
  completedTrips: DriverBooking[];
  earningsStats: DriverEarningsStats;
  acceptBooking: (bookingId: string) => Promise<{ success: boolean; error?: string }>;
  declineBooking: (bookingId: string) => Promise<void>;
  updateRideLifecycle: (bookingId: string, nextStatus: BookingStatus) => Promise<void>;
  verifyOtpAndStartRide: (bookingId: string, otp: string) => Promise<OtpVerifyResult>;
  completeRide: (bookingId: string) => Promise<void>;
  triggerSos: (bookingId?: string) => Promise<void>;
  refreshDriverBookings: (manual?: boolean) => Promise<void>;
  requestLocationPermission: () => Promise<boolean>;
}

function mapBookingFromApi(b: any): DriverBooking {
  const estFare = Number(b.actual_fare || b.estimated_fare || 349);
  return {
    id: b.id,
    customerId: b.customer_id || 'cust-demo-1',
    customerName: b.customer_name || 'Customer',
    customerPhone: b.customer_phone || '+91 98480 22334',
    tripType: b.trip_type || 'city',
    vehicleCategory: b.vehicle_category || 'sedan',
    duration: Number(b.estimated_duration_hours || b.duration || 2),
    estimatedDistanceKm: Number(b.estimated_distance_km || 8.5),
    estimatedDurationMinutes: Number(b.estimated_duration_minutes || 25),
    date: b.pickup_date || b.scheduled_date || new Date().toISOString().split('T')[0],
    time: b.pickup_time || b.scheduled_time || '10:30 AM',
    scheduleType: b.schedule_type || 'now',
    carModel: b.car_type || b.car_model || 'Manual / Automatic',
    carPlate: b.driver_vehicle_number || b.car_plate || 'TS-03-DB-4412',
    area: b.pickup_address || b.area || 'Warangal Local',
    pickupAddress: b.pickup_address || b.area || 'Warangal',
    destinationAddress: b.drop_address || undefined,
    pickupLat: b.pickup_lat ? Number(b.pickup_lat) : 17.9689,
    pickupLng: b.pickup_lng ? Number(b.pickup_lng) : 79.5941,
    dropLat: b.drop_lat ? Number(b.drop_lat) : 17.9985,
    dropLng: b.drop_lng ? Number(b.drop_lng) : 79.5612,
    driverLat: b.driver_lat ? Number(b.driver_lat) : undefined,
    driverLng: b.driver_lng ? Number(b.driver_lng) : undefined,
    driverEtaMinutes: b.driver_eta_minutes ? Number(b.driver_eta_minutes) : 6,
    otpVerified: Boolean(b.otp_verified),
    estimatedFare: estFare,
    driverEarnings: Math.round(estFare * 0.85),
    distanceToPickupKm: b.distance_to_pickup_km !== undefined ? Number(b.distance_to_pickup_km) : undefined,
    pickupEtaMinutes: b.pickup_eta_minutes !== undefined ? Number(b.pickup_eta_minutes) : undefined,
    forWhom: b.for_whom || b.customer_name || 'Customer',
    status: b.status || 'pending',
    requestId: b.request_id || undefined,
    expiresAt: b.expires_at || undefined,
    dispatchRound: b.dispatch_round ? Number(b.dispatch_round) : undefined,
    notes: b.special_instructions || b.notes,
    startedAt: b.started_at,
    completedAt: b.completed_at,
  };
}

const DriverContext = createContext<DriverContextType>({} as DriverContextType);

const ACTIVE_STATUSES = [
  'accepted',
  'DRIVER_ACCEPTED',
  'DRIVER_ARRIVING',
  'DRIVER_ARRIVED',
  'DRIVER_AT_PICKUP',
  'OTP_VERIFIED',
  'RIDE_STARTED',
  'RIDE_IN_PROGRESS',
  'DRIVER_AT_DESTINATION',
  'active',
];

export const DriverProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { driverProfile } = useAuth();
  const [allBookings, setAllBookings] = useState<DriverBooking[]>([]);
  const [pendingRequest, setPendingRequest] = useState<DriverBooking | null>(null);
  const [nearbyRequests, setNearbyRequests] = useState<DriverBooking[]>([]);
  const [isAccepting, setIsAccepting] = useState(false);
  const [isInitialLoading, setIsInitialLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [isOffline, setIsOffline] = useState(false);
  const [wsConnected, setWsConnected] = useState(false);
  const [locationPermission, setLocationPermission] = useState<'granted' | 'denied' | 'undetermined'>('undetermined');
  const [notifications, setNotifications] = useState<any[]>([]);
  const [declinedBookingIds, setDeclinedBookingIds] = useState<Set<string>>(new Set());
  const driverCoordsRef = useRef<{ lat: number; lng: number } | null>(null);
  const simStepRef = useRef(0);
  const isFetchingRef = useRef(false);

  const activeRide = allBookings.find((b) => ACTIVE_STATUSES.includes(b.status)) || null;

  const requestLocationPermission = useCallback(async (): Promise<boolean> => {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      const mapped = status === 'granted' ? 'granted' : status === 'denied' ? 'denied' : 'undetermined';
      setLocationPermission(mapped);
      if (status === 'granted') {
        await sendPresenceHeartbeat(driverProfile?.isOnDuty ?? true);
        return true;
      }
    } catch {}
    return false;
  }, [driverProfile?.isOnDuty]);

  const sendPresenceHeartbeat = async (isOnDuty: boolean) => {
    const driverId = driverProfile?.id || 'drv-demo-1';
    try {
      const { status } = await Location.getForegroundPermissionsAsync();
      setLocationPermission(status === 'granted' ? 'granted' : status === 'denied' ? 'denied' : 'undetermined');
      if (status === 'granted') {
        const pos = await Promise.race([
          Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }),
          new Promise<null>((resolve) => setTimeout(() => resolve(null), 4000)),
        ]);
        if (pos) {
          driverCoordsRef.current = {
            lat: Number(pos.coords.latitude.toFixed(6)),
            lng: Number(pos.coords.longitude.toFixed(6)),
          };
        }
      }
    } catch { }

    try {
      const res = await apiRequest('/api/drivers', {
        method: 'PATCH',
        body: JSON.stringify({
          id: driverId,
          action: 'heartbeat',
          is_on_duty: isOnDuty,
          is_online: isOnDuty,
          is_available: isOnDuty && !activeRide,
          vehicle_type: (driverProfile as any)?.vehicleType || 'sedan',
          name: driverProfile?.name,
          phone: driverProfile?.phone,
          latitude: driverCoordsRef.current?.lat,
          longitude: driverCoordsRef.current?.lng,
        }),
      });
      if (res.status === 0) {
        setIsOffline(true);
      } else if (res.ok) {
        setIsOffline(false);
      }
    } catch {
      setIsOffline(true);
    }
  };

  const refreshDriverBookings = useCallback(async (manual = false) => {
    if (isFetchingRef.current && !manual) return;
    isFetchingRef.current = true;
    if (manual) setIsRefreshing(true);

    const driverId = driverProfile?.id || 'drv-demo-1';
    const isOnDuty = driverProfile?.isOnDuty ?? true;
    const coordsQuery = driverCoordsRef.current
      ? `&lat=${driverCoordsRef.current.lat}&lng=${driverCoordsRef.current.lng}&radiusKm=30`
      : '';

    try {
      const [driverRes, nearbyRes, notifRes] = await Promise.all([
        apiRequest(`/api/bookings?driverId=${encodeURIComponent(driverId)}`),
        isOnDuty
          ? apiRequest(`/api/bookings?nearbyForDriver=${encodeURIComponent(driverId)}${coordsQuery}`)
          : Promise.resolve({ ok: true, status: 200, data: { bookings: [] } }),
        apiRequest(`/api/notifications?userId=${encodeURIComponent(driverId)}&role=driver`),
      ]);

      if (driverRes.status === 0 && nearbyRes.status === 0) {
        setIsOffline(true);
        setFetchError('Unable to reach DriverBee dispatch servers. Showing cached data.');
        const stored = await AsyncStorage.getItem('driverbee_partner_trips');
        if (stored) setAllBookings(JSON.parse(stored));
        return;
      }

      setIsOffline(false);
      if (!driverRes.ok) {
        setFetchError(driverRes.data?.error || 'Could not sync trip data from backend.');
      } else {
        setFetchError(null);
      }

      if (driverRes.ok && Array.isArray(driverRes.data?.bookings)) {
        const driverBookings: DriverBooking[] = driverRes.data.bookings.map(mapBookingFromApi);
        setAllBookings(driverBookings);
        await AsyncStorage.setItem('driverbee_partner_trips', JSON.stringify(driverBookings));

        const hasActive = driverBookings.some((b) => ACTIVE_STATUSES.includes(b.status));
        const nearbyRaw: any[] = nearbyRes.ok && Array.isArray(nearbyRes.data?.bookings) ? nearbyRes.data.bookings : [];
        const openMapped = nearbyRaw
          .filter((b) => !declinedBookingIds.has(b.id))
          .map(mapBookingFromApi);
        setNearbyRequests(openMapped);

        // Dismiss active ring immediately if claimed by another driver or cancelled
        setPendingRequest((curr) => {
          if (!curr) return null;
          const stillOpen = nearbyRaw.find((b) => b.id === curr.id);
          if (!stillOpen) return null;
          return mapBookingFromApi(stillOpen);
        });

        if (isOnDuty && !hasActive && openMapped.length > 0) {
          setPendingRequest((curr) => curr || openMapped[0]);
        }
      } else if (!driverRes.ok) {
        const stored = await AsyncStorage.getItem('driverbee_partner_trips');
        if (stored) setAllBookings(JSON.parse(stored));
      }

      if (notifRes.ok && Array.isArray(notifRes.data?.notifications)) {
        setNotifications(notifRes.data.notifications);
      }
    } catch {
      setIsOffline(true);
      setFetchError('Network error syncing dispatch feed.');
    } finally {
      isFetchingRef.current = false;
      setIsInitialLoading(false);
      setIsRefreshing(false);
    }
  }, [driverProfile?.id, driverProfile?.isOnDuty, declinedBookingIds]);

  useEffect(() => {
    const isOnDuty = driverProfile?.isOnDuty ?? true;
    sendPresenceHeartbeat(isOnDuty);
    const hb = setInterval(() => sendPresenceHeartbeat(isOnDuty), 10000);
    return () => clearInterval(hb);
  }, [driverProfile?.id, driverProfile?.isOnDuty, activeRide?.id]);

  // Real-time WebSocket subscription + foreground resume refresh
  useEffect(() => {
    const driverId = driverProfile?.id || 'drv-demo-1';
    const isOnDuty = driverProfile?.isOnDuty ?? true;
    let ws: WebSocket | null = null;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    let closed = false;

    const connectWs = () => {
      if (closed || !isOnDuty) return;
      try {
        const wsBase = API_BASE_URL.replace(/^http/i, 'ws');
        ws = new WebSocket(`${wsBase}/ws?role=driver&userId=${encodeURIComponent(driverId)}`);
        ws.onopen = () => {
          setWsConnected(true);
          setIsOffline(false);
        };
        ws.onerror = () => {
          setWsConnected(false);
        };
        ws.onmessage = (evt) => {
          try {
            const msg = JSON.parse(evt.data);
            const ev = msg?.event;
            const p = msg?.payload || {};
            if (ev === 'NEW_RIDE_REQUEST' && p.ride) {
              const incoming = mapBookingFromApi({
                ...p.ride,
                request_id: p.request_id || p.requestId,
                expires_at: p.expires_at || p.expiresAt,
                distance_to_pickup_km: p.distance_km,
                dispatch_round: p.round,
              });
              setPendingRequest((curr) => {
                if (curr && curr.id === incoming.id) return incoming;
                return curr || incoming;
              });
              setNearbyRequests((prev) => [incoming, ...prev.filter((r) => r.id !== incoming.id)]);
            } else if (
              ev === 'RIDE_REQUEST_EXPIRED' ||
              ev === 'RIDE_REQUEST_CANCELLED' ||
              ev === 'RIDE_ALREADY_ASSIGNED' ||
              ev === 'DRIVER_ASSIGNED'
            ) {
              const targetRideId = p.ride_id || p.booking?.id;
              if (targetRideId) {
                setPendingRequest((curr) => (curr?.id === targetRideId ? null : curr));
                setNearbyRequests((prev) => prev.filter((r) => r.id !== targetRideId));
              }
              refreshDriverBookings();
            } else if (ev === 'RIDE_ASSIGNED' && p.driver_id === driverId) {
              refreshDriverBookings();
            } else if (ev === 'DRIVER_STATUS_CHANGED') {
              refreshDriverBookings();
            }
          } catch { }
        };
        ws.onclose = () => {
          setWsConnected(false);
          if (!closed && isOnDuty) {
            reconnectTimer = setTimeout(connectWs, 3500);
          }
        };
      } catch {
        setWsConnected(false);
      }
    };

    connectWs();

    const sub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        sendPresenceHeartbeat(isOnDuty);
        refreshDriverBookings();
      }
    });

    return () => {
      closed = true;
      setWsConnected(false);
      if (reconnectTimer) clearTimeout(reconnectTimer);
      try {
        ws?.close();
      } catch { }
      sub.remove();
    };
  }, [driverProfile?.id, driverProfile?.isOnDuty]);

  useEffect(() => {
    refreshDriverBookings();
    const pollMs = wsConnected ? 8000 : 4000;
    const poll = setInterval(() => refreshDriverBookings(), pollMs);
    return () => clearInterval(poll);
  }, [refreshDriverBookings, wsConnected]);

  // Battery-efficient continuous live GPS location transmitter only during an active ride
  useEffect(() => {
    if (!activeRide) return;

    let cancelled = false;
    const transmitLocation = async () => {
      if (cancelled) return;
      const driverId = driverProfile?.id || 'drv-demo-1';

      let lat: number | null = null;
      let lng: number | null = null;

      try {
        const { status } = await Location.getForegroundPermissionsAsync();
        if (status === 'granted') {
          const pos = await Promise.race([
            Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }),
            new Promise<null>((resolve) => setTimeout(() => resolve(null), 5000)),
          ]);
          if (pos) {
            lat = pos.coords.latitude;
            lng = pos.coords.longitude;
          }
        }
      } catch { }

      // Smooth route progression fallback when running inside emulator without mock GPS route
      if (lat === null || lng === null) {
        simStepRef.current = (simStepRef.current + 1) % 10;
        const t = simStepRef.current / 9;
        const inTrip = ['RIDE_STARTED', 'RIDE_IN_PROGRESS', 'active', 'OTP_VERIFIED'].includes(activeRide.status);
        const startLat = inTrip ? (activeRide.pickupLat ?? 17.9689) : (activeRide.pickupLat ?? 17.9689) + 0.015;
        const startLng = inTrip ? (activeRide.pickupLng ?? 79.5941) : (activeRide.pickupLng ?? 79.5941) + 0.012;
        const endLat = inTrip ? (activeRide.dropLat ?? 17.9985) : (activeRide.pickupLat ?? 17.9689);
        const endLng = inTrip ? (activeRide.dropLng ?? 79.5612) : (activeRide.pickupLng ?? 79.5941);
        lat = Number((startLat + (endLat - startLat) * t).toFixed(5));
        lng = Number((startLng + (endLng - startLng) * t).toFixed(5));
      }

      try {
        await apiRequest('/api/bookings', {
          method: 'PATCH',
          body: JSON.stringify({
            id: activeRide.id,
            action: 'update-location',
            driverId,
            latitude: lat,
            longitude: lng,
          }),
        });
      } catch { }
    };

    transmitLocation();
    const locTimer = setInterval(transmitLocation, 6500);
    return () => {
      cancelled = true;
      clearInterval(locTimer);
    };
  }, [activeRide?.id, activeRide?.status]);

  const upcomingTrips = allBookings.filter(
    (b) => (b.status === 'assigned' || b.status === 'DRIVER_ASSIGNED') && (!activeRide || b.id !== activeRide.id)
  );

  const completedTrips = useMemo(
    () =>
      allBookings.filter((b) =>
        ['completed', 'RIDE_COMPLETED', 'PAYMENT_COMPLETED', 'cancelled', 'CANCELLED_BY_CUSTOMER', 'CANCELLED_BY_DRIVER'].includes(b.status)
      ),
    [allBookings]
  );

  const earningsStats = useMemo<DriverEarningsStats>(() => {
    const todayStr = new Date().toISOString().split('T')[0];
    const oneWeekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;

    let todayEarnings = 0;
    let weeklyEarnings = 0;
    let totalEarnings = 0;
    let completedTodayCount = 0;
    let completedTotalCount = 0;

    for (const trip of completedTrips) {
      if (['cancelled', 'CANCELLED_BY_CUSTOMER', 'CANCELLED_BY_DRIVER'].includes(trip.status)) continue;
      completedTotalCount += 1;
      const cut = Number(trip.driverEarnings || 0);
      totalEarnings += cut;

      const dateRef = trip.completedAt || trip.startedAt || trip.date;
      if (dateRef && String(dateRef).startsWith(todayStr)) {
        todayEarnings += cut;
        completedTodayCount += 1;
      }
      const ms = dateRef ? new Date(dateRef).getTime() : 0;
      if (ms >= oneWeekAgo) {
        weeklyEarnings += cut;
      }
    }

    return {
      todayEarnings,
      weeklyEarnings,
      totalEarnings,
      completedTodayCount,
      completedTotalCount,
    };
  }, [completedTrips]);

  const unreadNotificationsCount = useMemo(
    () => notifications.filter((n) => !n.is_read).length,
    [notifications]
  );

  const acceptBooking = async (bookingId: string): Promise<{ success: boolean; error?: string }> => {
    if (isAccepting) return { success: false, error: 'Already accepting ride' };
    setIsAccepting(true);
    const driverId = driverProfile?.id || 'drv-demo-1';
    const targetReq =
      (pendingRequest?.id === bookingId ? pendingRequest : null) ||
      nearbyRequests.find((b) => b.id === bookingId) ||
      null;

    try {
      const { ok, status, data } = await apiRequest(`/api/rides/${encodeURIComponent(bookingId)}/accept`, {
        method: 'POST',
        body: JSON.stringify({
          request_id: targetReq?.requestId,
          driver_id: driverId,
        }),
      });

      if (!ok || !data?.success) {
        setPendingRequest(null);
        setNearbyRequests((prev) => prev.filter((b) => b.id !== bookingId));
        if (status === 409 || data?.code === 'RIDE_ALREADY_ASSIGNED') {
          Alert.alert('Ride Already Taken', data?.error || 'Another nearby driver accepted this ride first.');
        } else if (status === 410 || data?.code === 'REQUEST_EXPIRED') {
          Alert.alert('Request Expired', data?.error || 'This ride request timed out.');
        } else {
          Alert.alert('Cannot Accept', data?.error || 'Unable to accept booking.');
        }
        return { success: false, error: data?.error };
      }

      const acceptedBooking = data.booking ? mapBookingFromApi(data.booking) : targetReq;
      if (acceptedBooking) {
        const updatedList = [
          { ...acceptedBooking, status: 'accepted' as BookingStatus },
          ...allBookings.filter((b) => b.id !== bookingId),
        ];
        setAllBookings(updatedList);
        await AsyncStorage.setItem('driverbee_partner_trips', JSON.stringify(updatedList));
      }
      setPendingRequest(null);
      setNearbyRequests([]);
      return { success: true };
    } catch {
      return { success: false, error: 'Network error accepting ride' };
    } finally {
      setIsAccepting(false);
    }
  };

  const declineBooking = async (bookingId: string) => {
    const driverId = driverProfile?.id || 'drv-demo-1';
    const targetReq =
      (pendingRequest?.id === bookingId ? pendingRequest : null) ||
      nearbyRequests.find((b) => b.id === bookingId) ||
      null;

    setDeclinedBookingIds((prev) => new Set(prev).add(bookingId));
    setPendingRequest((curr) => (curr?.id === bookingId ? null : curr));
    setNearbyRequests((prev) => prev.filter((b) => b.id !== bookingId));

    try {
      await apiRequest(`/api/rides/${encodeURIComponent(bookingId)}/reject`, {
        method: 'POST',
        body: JSON.stringify({
          request_id: targetReq?.requestId,
          driver_id: driverId,
          reason: 'Driver declined incoming ride request',
        }),
      });
    } catch { }
  };

  const updateRideLifecycle = async (bookingId: string, nextStatus: BookingStatus) => {
    const driverId = driverProfile?.id || 'drv-demo-1';
    try {
      const { ok, data } = await apiRequest('/api/bookings', {
        method: 'PATCH',
        body: JSON.stringify({
          id: bookingId,
          status: nextStatus,
          driverId,
        }),
      });
      if (ok && data?.booking) {
        const mapped = mapBookingFromApi(data.booking);
        setAllBookings((prev) => prev.map((b) => (b.id === bookingId ? mapped : b)));
      }
    } catch { }
  };

  const verifyOtpAndStartRide = async (bookingId: string, otp: string): Promise<OtpVerifyResult> => {
    const driverId = driverProfile?.id || 'drv-demo-1';
    try {
      const { ok, data } = await apiRequest('/api/bookings', {
        method: 'PATCH',
        body: JSON.stringify({
          id: bookingId,
          action: 'verify-otp',
          otp: otp.trim(),
          driverId,
        }),
      });
      if (!ok || !data?.success) {
        return { success: false, error: data?.error || 'Incorrect OTP. Ride cannot start.' };
      }
      if (data.booking) {
        const mapped = mapBookingFromApi(data.booking);
        setAllBookings((prev) => prev.map((b) => (b.id === bookingId ? mapped : b)));
      }
      return { success: true };
    } catch {
      return { success: false, error: 'Network error verifying OTP.' };
    }
  };

  const triggerSos = async (bookingId?: string) => {
    try {
      await apiRequest('/api/safety', {
        method: 'POST',
        body: JSON.stringify({
          bookingId,
          userId: driverProfile?.id || 'drv-demo-1',
          userRole: 'driver',
          notes: 'Driver SOS alert triggered from Driver App',
        }),
      });
    } catch { }
  };

  const completeRide = async (bookingId: string) => {
    const driverId = driverProfile?.id || 'drv-demo-1';
    const nowIso = new Date().toISOString();
    try {
      const { ok, data } = await apiRequest('/api/bookings', {
        method: 'PATCH',
        body: JSON.stringify({
          id: bookingId,
          status: 'completed',
          driverId,
          completed_at: nowIso,
          payment_status: 'paid',
        }),
      });
      if (ok && data?.booking) {
        const mapped = mapBookingFromApi(data.booking);
        const updated = allBookings.map((b) => (b.id === bookingId ? mapped : b));
        setAllBookings(updated);
        await AsyncStorage.setItem('driverbee_partner_trips', JSON.stringify(updated));
      }
    } catch { }
  };

  return (
    <DriverContext.Provider
      value={{
        activeRide,
        pendingRequest,
        nearbyRequests,
        isAccepting,
        isInitialLoading,
        isRefreshing,
        fetchError,
        isOffline,
        wsConnected,
        locationPermission,
        notifications,
        unreadNotificationsCount,
        upcomingTrips,
        completedTrips,
        earningsStats,
        acceptBooking,
        declineBooking,
        updateRideLifecycle,
        verifyOtpAndStartRide,
        completeRide,
        triggerSos,
        refreshDriverBookings,
        requestLocationPermission,
      }}
    >
      {children}
    </DriverContext.Provider>
  );
};

export const useDriver = () => useContext(DriverContext);
