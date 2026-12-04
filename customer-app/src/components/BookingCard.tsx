import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Modal,
  ScrollView,
  ActivityIndicator,
} from 'react-native';
import {
  ArrowRight,
  ArrowUpDown,
  Calendar,
  Car,
  ChevronDown,
  Clock,
  LocateFixed,
  X,
} from 'lucide-react-native';
import { BookingState, TripType, VehicleCategoryItem } from '../types';
import { detectAccurateLocation, isWarangalLocation, isWithinAndhraOrTelangana, getCityDisplayName } from '../utils/location';
import { apiRequest } from '../services/apiClient';
import { useAuth } from '../context/AuthContext';

interface BookingCardProps {
  bookingState: BookingState;
  updateBookingState: (updates: Partial<BookingState>) => void;
  onBookNow: () => void;
  selectedCity: string;
  onSwitchToWarangal: () => void;
  onOpenLocationPicker: (focus: 'pickup' | 'drop') => void;
  isAutoPinpointing?: boolean;
  initialGpsMeta?: { lat: number; lon: number; accuracy?: number | null } | null;
}

const DEFAULT_CATEGORIES: VehicleCategoryItem[] = [
  {
    id: 'vcat_sedan',
    code: 'sedan',
    name: 'Sedan Chauffeur',
    description: 'Verified car driver',
    base_fare: 199,
    per_km_rate: 14,
    per_minute_rate: 2,
    per_hour_rate: 150,
    capacity: 4,
    eta_offset_min: 6,
    is_active: true,
  },
];

const TRIP_TYPE_OPTIONS: { id: TripType; label: string }[] = [
  { id: 'airport', label: 'Airport' },
  { id: 'city', label: 'In-City' },
  { id: 'outside', label: 'Outstation' },
  { id: 'oneway', label: 'Inter-City (1-way)' },
];

const PICKER_ITEM_HEIGHT = 44;
const HOURS_LIST = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12'];
const MINUTES_LIST = ['00', '15', '30', '45'];
const PERIODS_LIST: Array<'AM' | 'PM'> = ['AM', 'PM'];

export const BookingCard: React.FC<BookingCardProps> = ({
  bookingState,
  updateBookingState,
  onBookNow,
  selectedCity,
  onSwitchToWarangal,
  onOpenLocationPicker,
  isAutoPinpointing = false,
  initialGpsMeta = null,
}) => {
  const { profile } = useAuth();
  const isOperating =
    isWarangalLocation(selectedCity) ||
    isWarangalLocation(bookingState.pickupAddress || '') ||
    isWithinAndhraOrTelangana(bookingState.pickupLat, bookingState.pickupLng);
  const cityName = getCityDisplayName(selectedCity);

  const [categories, setCategories] = useState<VehicleCategoryItem[]>(DEFAULT_CATEGORIES);
  const [isDetectingGps, setIsDetectingGps] = useState(false);
  const [gpsMeta, setGpsMeta] = useState<{ lat: number; lon: number; accuracy?: number | null } | null>(initialGpsMeta);
  const [gpsError, setGpsError] = useState<string | null>(null);
  const [isDateTimeModalOpen, setIsDateTimeModalOpen] = useState(false);
  const [isTripTypeOpen, setIsTripTypeOpen] = useState(false);

  const selectedTripLabel =
    TRIP_TYPE_OPTIONS.find((opt) => opt.id === bookingState.tripType)?.label || 'In-City';

  useEffect(() => {
    if (initialGpsMeta) {
      setGpsMeta(initialGpsMeta);
    }
  }, [initialGpsMeta?.lat, initialGpsMeta?.lon]);
  const [estimate, setEstimate] = useState<{ fare: number; distanceKm: number; durationMin: number }>({
    fare: 300,
    distanceKm: 8.5,
    durationMin: 24,
  });

  const todayStr = new Date().toISOString().split('T')[0];

  const upcomingDays = Array.from({ length: 21 }, (_, idx) => {
    const dt = new Date(Date.now() + idx * 86400000);
    const iso = dt.toISOString().split('T')[0];
    const weekday = dt.toLocaleDateString('en-US', { weekday: 'short' });
    const dayNum = dt.getDate();
    const month = dt.toLocaleDateString('en-US', { month: 'short' });
    return {
      iso,
      wheelLabel: `${weekday} ${dayNum} ${month}`,
      shortLabel: `${month} ${dayNum}`,
    };
  });

  const parseTimeParts = (timeStr?: string): { hour: string; minute: string; period: 'AM' | 'PM' } => {
    const m = (timeStr || '10:30 AM').match(/(\d{1,2}):(\d{2})\s*(AM|PM)/i);
    if (!m) return { hour: '10', minute: '30', period: 'AM' };
    const hNum = String(Number(m[1]));
    const minStr = MINUTES_LIST.includes(m[2]) ? m[2] : '30';
    const per = m[3].toUpperCase() === 'PM' ? 'PM' : 'AM';
    return {
      hour: HOURS_LIST.includes(hNum) ? hNum : '10',
      minute: minStr,
      period: per,
    };
  };

  const [draftDateIso, setDraftDateIso] = useState<string>(bookingState.date || todayStr);
  const [draftHour, setDraftHour] = useState<string>(() => parseTimeParts(bookingState.time).hour);
  const [draftMinute, setDraftMinute] = useState<string>(() => parseTimeParts(bookingState.time).minute);
  const [draftPeriod, setDraftPeriod] = useState<'AM' | 'PM'>(() => parseTimeParts(bookingState.time).period);

  const dateScrollRef = useRef<ScrollView>(null);
  const hourScrollRef = useRef<ScrollView>(null);
  const minScrollRef = useRef<ScrollView>(null);
  const periodScrollRef = useRef<ScrollView>(null);

  const openDateTimePicker = () => {
    const targetDate = upcomingDays.some((d) => d.iso === bookingState.date) ? bookingState.date : upcomingDays[0].iso;
    const parts = parseTimeParts(bookingState.time);
    setDraftDateIso(targetDate);
    setDraftHour(parts.hour);
    setDraftMinute(parts.minute);
    setDraftPeriod(parts.period);
    setIsDateTimeModalOpen(true);

    setTimeout(() => {
      const dIdx = Math.max(0, upcomingDays.findIndex((d) => d.iso === targetDate));
      const hIdx = Math.max(0, HOURS_LIST.indexOf(parts.hour));
      const mIdx = Math.max(0, MINUTES_LIST.indexOf(parts.minute));
      const pIdx = Math.max(0, PERIODS_LIST.indexOf(parts.period));
      dateScrollRef.current?.scrollTo({ y: dIdx * PICKER_ITEM_HEIGHT, animated: false });
      hourScrollRef.current?.scrollTo({ y: hIdx * PICKER_ITEM_HEIGHT, animated: false });
      minScrollRef.current?.scrollTo({ y: mIdx * PICKER_ITEM_HEIGHT, animated: false });
      periodScrollRef.current?.scrollTo({ y: pIdx * PICKER_ITEM_HEIGHT, animated: false });
    }, 60);
  };

  const selectedDayObj = upcomingDays.find((d) => d.iso === bookingState.date);
  const displayDateTime =
    bookingState.date && bookingState.time
      ? `${selectedDayObj?.wheelLabel || bookingState.date}, ${bookingState.time}`
      : 'Select pickup date and time';

  const draftDayObj = upcomingDays.find((d) => d.iso === draftDateIso) || upcomingDays[0];
  const draftHeaderPreview = `${draftDayObj.shortLabel}, ${draftHour}:${draftMinute} ${draftPeriod}`;

  useEffect(() => {
    (async () => {
      try {
        const catRes = await apiRequest('/api/vehicle-categories');
        if (catRes.ok && Array.isArray(catRes.data?.categories) && catRes.data.categories.length > 0) {
          setCategories(catRes.data.categories);
        }
      } catch {}
    })();
  }, [profile?.id]);

  // Keep estimated distance & duration synced smoothly
  useEffect(() => {
    const pLat = bookingState.pickupLat ?? 17.9689;
    const pLng = bookingState.pickupLng ?? 79.5941;
    const dLat = bookingState.dropLat ?? 17.9985;
    const dLng = bookingState.dropLng ?? 79.5612;

    const R = 6371;
    const dLatRad = ((dLat - pLat) * Math.PI) / 180;
    const dLngRad = ((dLng - pLng) * Math.PI) / 180;
    const a =
      Math.sin(dLatRad / 2) ** 2 +
      Math.cos((pLat * Math.PI) / 180) * Math.cos((dLat * Math.PI) / 180) * Math.sin(dLngRad / 2) ** 2;
    const rawDist = R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    const distanceKm =
      bookingState.tripType === 'outside'
        ? Math.max(45, Math.round(rawDist * 10) / 10 || 120)
        : Math.max(2.5, Math.round(rawDist * 10) / 10 || 8.5);
    const durationMin = Math.max(8, Math.round((distanceKm / (bookingState.tripType === 'outside' ? 50 : 25)) * 60));

    const selectedCat = categories.find((c) => c.code === bookingState.vehicleCategory) || categories[0];
    let estFare = 300;
    if (bookingState.tripType === 'outside') {
      estFare = (bookingState.outstationPrice || 1500) * (bookingState.outstationDays || 1);
    } else if (selectedCat) {
      const distBased = Number(selectedCat.base_fare) + Math.max(0, distanceKm - 2) * Number(selectedCat.per_km_rate);
      const pkgBased = bookingState.duration * Number(selectedCat.per_hour_rate || 150);
      estFare = Math.round(Math.max(distBased, pkgBased));
    }

    setEstimate({ fare: estFare, distanceKm, durationMin });

    if (
      bookingState.estimatedDistanceKm !== distanceKm ||
      bookingState.estimatedDurationMinutes !== durationMin
    ) {
      updateBookingState({
        estimatedDistanceKm: distanceKm,
        estimatedDurationMinutes: durationMin,
      });
    }
  }, [
    bookingState.pickupLat,
    bookingState.pickupLng,
    bookingState.dropLat,
    bookingState.dropLng,
    bookingState.vehicleCategory,
    bookingState.tripType,
    bookingState.duration,
    bookingState.outstationPrice,
    bookingState.outstationDays,
    categories,
  ]);

  const handleDetectCurrentPickup = async () => {
    setIsDetectingGps(true);
    setGpsError(null);
    try {
      const res = await detectAccurateLocation();
      if (res.permissionDenied) {
        setGpsError('Enable location permission to pinpoint exact GPS');
        return;
      }
      if (!res.gpsFixed) {
        setGpsError('Turn on device GPS to pinpoint exact pickup');
        return;
      }
      setGpsMeta({ lat: res.coords.lat, lon: res.coords.lon, accuracy: res.coords.accuracy });
      updateBookingState({
        pickupAddress: res.formattedAddress || res.cityName,
        pickupLat: res.coords.lat,
        pickupLng: res.coords.lon,
      });
    } finally {
      setIsDetectingGps(false);
    }
  };

  const handleSwapLocations = () => {
    if (!bookingState.dropAddress) {
      onOpenLocationPicker('drop');
      return;
    }
    updateBookingState({
      pickupAddress: bookingState.dropAddress,
      pickupLat: bookingState.dropLat ?? 17.9985,
      pickupLng: bookingState.dropLng ?? 79.5612,
      dropAddress: bookingState.pickupAddress || selectedCity,
      dropLat: bookingState.pickupLat ?? 17.9689,
      dropLng: bookingState.pickupLng ?? 79.5941,
    });
  };

  return (
    <View style={styles.cardWrapper}>
      {!isOperating && (
        <View style={styles.warningBanner}>
          <Clock size={16} color="#B45309" />
          <View style={{ flex: 1 }}>
            <Text style={styles.warningTitle}>DriverBee is Coming Soon to {cityName}</Text>
            <TouchableOpacity onPress={onSwitchToWarangal} style={styles.switchBtn} activeOpacity={0.8}>
              <Text style={styles.switchBtnText}>Switch to Warangal / Hyderabad →</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {/* Main White Floating Card matching driverbee.in screenshot */}
      <View style={styles.mainCard}>
        {/* Trip Type Selector Dropdown matching reference UI */}
        <View style={styles.tripTypeWrapper}>
          <Text style={styles.tripTypeTopLabel}>TRIP TYPE</Text>
          <TouchableOpacity
            style={styles.tripTypeTrigger}
            onPress={() => setIsTripTypeOpen((prev) => !prev)}
            activeOpacity={0.85}
          >
            <Car size={17} color="#0A0A0A" />
            <Text style={styles.tripTypeValue} numberOfLines={1}>
              {selectedTripLabel}
            </Text>
            <ChevronDown size={17} color="#525252" />
          </TouchableOpacity>

          {isTripTypeOpen && (
            <View style={styles.tripTypeDropdown}>
              {TRIP_TYPE_OPTIONS.map((opt) => {
                const active = bookingState.tripType === opt.id;
                return (
                  <TouchableOpacity
                    key={opt.id}
                    style={[styles.tripTypeOption, active && styles.tripTypeOptionActive]}
                    onPress={() => {
                      updateBookingState({ tripType: opt.id });
                      setIsTripTypeOpen(false);
                    }}
                    activeOpacity={0.85}
                  >
                    <Text style={[styles.tripTypeOptionText, active && styles.tripTypeOptionTextActive]}>
                      {opt.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          )}
        </View>

        {/* Pickup Location Input Box */}
        <View style={styles.inputBox}>
          <TouchableOpacity
            style={styles.inputLeftTouch}
            onPress={() => onOpenLocationPicker('pickup')}
            activeOpacity={0.8}
          >
            <View style={styles.pinCircle}>
              <View style={styles.pinOuterDot}>
                <View style={styles.pinInnerDot} />
              </View>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.fieldLabel}>Pickup Location</Text>
              <Text style={styles.fieldValue} numberOfLines={2}>
                {(isDetectingGps || isAutoPinpointing)
                  ? 'Pinpointing exact GPS location...'
                  : bookingState.pickupAddress || 'Tap to enter pickup or use GPS'}
              </Text>
              {gpsMeta && !isDetectingGps && !isAutoPinpointing && (
                <Text style={styles.gpsPinText}>
                  Exact GPS: {gpsMeta.lat.toFixed(5)}, {gpsMeta.lon.toFixed(5)}
                  {gpsMeta.accuracy ? ` (±${gpsMeta.accuracy}m)` : ''}
                </Text>
              )}
              {gpsError && !isDetectingGps && (
                <Text style={styles.gpsErrText}>{gpsError}</Text>
              )}
            </View>
          </TouchableOpacity>

          <View style={styles.inputRightActions}>
            {Boolean(bookingState.pickupAddress) && (
              <TouchableOpacity
                style={styles.iconActionBtn}
                onPress={() => {
                  setGpsMeta(null);
                  updateBookingState({ pickupAddress: '' });
                }}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <X size={15} color="#737373" />
              </TouchableOpacity>
            )}
            <TouchableOpacity
              style={styles.iconActionBtn}
              onPress={handleDetectCurrentPickup}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              {(isDetectingGps || isAutoPinpointing) ? (
                <ActivityIndicator size="small" color="#F59E0B" />
              ) : (
                <LocateFixed size={17} color={gpsMeta ? '#059669' : '#525252'} />
              )}
            </TouchableOpacity>
          </View>
        </View>

        {/* Centered Floating Swap Button */}
        <TouchableOpacity
          style={styles.swapCircleBtn}
          onPress={handleSwapLocations}
          activeOpacity={0.85}
        >
          <ArrowUpDown size={15} color="#525252" />
        </TouchableOpacity>

        {/* Drop Location Input Box */}
        <View style={styles.inputBox}>
          <TouchableOpacity
            style={styles.inputLeftTouch}
            onPress={() => onOpenLocationPicker('drop')}
            activeOpacity={0.8}
          >
            <View style={styles.pinCircle}>
              <View style={styles.pinOuterDot}>
                <View style={styles.pinInnerDot} />
              </View>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.fieldLabel}>Drop Location</Text>
              <Text
                style={[
                  styles.fieldValue,
                  !bookingState.dropAddress && styles.placeholderText,
                ]}
                numberOfLines={1}
              >
                {bookingState.dropAddress || 'Enter destination'}
              </Text>
            </View>
          </TouchableOpacity>

          {Boolean(bookingState.dropAddress) && (
            <TouchableOpacity
              style={styles.iconActionBtn}
              onPress={() => updateBookingState({ dropAddress: '' })}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <X size={15} color="#737373" />
            </TouchableOpacity>
          )}
        </View>

        {/* Combined Start Date & Pickup Time (IST) Field matching reference UI */}
        <View style={styles.startDateWrapper}>
          <Text style={styles.tripTypeTopLabel}>START DATE (IST)</Text>
          <TouchableOpacity
            style={styles.tripTypeTrigger}
            onPress={openDateTimePicker}
            activeOpacity={0.85}
          >
            <Calendar size={17} color="#0A0A0A" />
            <Text style={styles.tripTypeValue} numberOfLines={1}>
              {displayDateTime}
            </Text>
            <ChevronDown size={17} color="#525252" />
          </TouchableOpacity>
        </View>

        {/* Optional compact fare hint only after user chooses a destination */}
        {Boolean(bookingState.dropAddress) && (
          <View style={styles.routeSummaryRow}>
            <Text style={styles.routeSummaryText}>
              {estimate.distanceKm} km • ~{estimate.durationMin} min • Est. ₹{estimate.fare}
            </Text>
          </View>
        )}

        {/* Primary CTA Button */}
        <TouchableOpacity style={styles.ctaButton} onPress={onBookNow} activeOpacity={0.88}>
          <Text style={styles.ctaText}>Book Your Driver</Text>
          <ArrowRight size={18} color="#0A0A0A" strokeWidth={2.3} />
        </TouchableOpacity>
      </View>

      {/* Combined Pickup Date & Time (IST) 4-Column Wheel Modal */}
      <Modal
        visible={isDateTimeModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setIsDateTimeModalOpen(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.wheelCard}>
            <Text style={styles.wheelHeaderTitle}>
              Pickup Time (IST){' '}
              <Text style={styles.wheelHeaderBold}>{draftHeaderPreview}</Text>
            </Text>

            <View style={styles.wheelsRow}>
              {/* Column 1: Date */}
              <View style={[styles.wheelCol, { flex: 2.1 }]}>
                <View pointerEvents="none" style={styles.wheelHighlightBars} />
                <ScrollView
                  ref={dateScrollRef}
                  showsVerticalScrollIndicator={false}
                  snapToInterval={PICKER_ITEM_HEIGHT}
                  decelerationRate="fast"
                  contentContainerStyle={{ paddingVertical: PICKER_ITEM_HEIGHT }}
                  onMomentumScrollEnd={(e) => {
                    const idx = Math.round(e.nativeEvent.contentOffset.y / PICKER_ITEM_HEIGHT);
                    const picked = upcomingDays[Math.max(0, Math.min(upcomingDays.length - 1, idx))];
                    if (picked) setDraftDateIso(picked.iso);
                  }}
                >
                  {upcomingDays.map((item, idx) => {
                    const active = item.iso === draftDateIso;
                    return (
                      <TouchableOpacity
                        key={item.iso}
                        style={styles.wheelItem}
                        onPress={() => {
                          setDraftDateIso(item.iso);
                          dateScrollRef.current?.scrollTo({ y: idx * PICKER_ITEM_HEIGHT, animated: true });
                        }}
                      >
                        <Text style={[styles.wheelItemText, active && styles.wheelItemTextActive]} numberOfLines={1}>
                          {item.wheelLabel}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>
              </View>

              {/* Column 2: Hour */}
              <View style={[styles.wheelCol, { flex: 0.9 }]}>
                <View pointerEvents="none" style={styles.wheelHighlightBars} />
                <ScrollView
                  ref={hourScrollRef}
                  showsVerticalScrollIndicator={false}
                  snapToInterval={PICKER_ITEM_HEIGHT}
                  decelerationRate="fast"
                  contentContainerStyle={{ paddingVertical: PICKER_ITEM_HEIGHT }}
                  onMomentumScrollEnd={(e) => {
                    const idx = Math.round(e.nativeEvent.contentOffset.y / PICKER_ITEM_HEIGHT);
                    const picked = HOURS_LIST[Math.max(0, Math.min(HOURS_LIST.length - 1, idx))];
                    if (picked) setDraftHour(picked);
                  }}
                >
                  {HOURS_LIST.map((hr, idx) => {
                    const active = hr === draftHour;
                    return (
                      <TouchableOpacity
                        key={hr}
                        style={styles.wheelItem}
                        onPress={() => {
                          setDraftHour(hr);
                          hourScrollRef.current?.scrollTo({ y: idx * PICKER_ITEM_HEIGHT, animated: true });
                        }}
                      >
                        <Text style={[styles.wheelItemText, active && styles.wheelItemTextActive]}>{hr}</Text>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>
              </View>

              <Text style={styles.wheelColon}>:</Text>

              {/* Column 3: Minute */}
              <View style={[styles.wheelCol, { flex: 0.9 }]}>
                <View pointerEvents="none" style={styles.wheelHighlightBars} />
                <ScrollView
                  ref={minScrollRef}
                  showsVerticalScrollIndicator={false}
                  snapToInterval={PICKER_ITEM_HEIGHT}
                  decelerationRate="fast"
                  contentContainerStyle={{ paddingVertical: PICKER_ITEM_HEIGHT }}
                  onMomentumScrollEnd={(e) => {
                    const idx = Math.round(e.nativeEvent.contentOffset.y / PICKER_ITEM_HEIGHT);
                    const picked = MINUTES_LIST[Math.max(0, Math.min(MINUTES_LIST.length - 1, idx))];
                    if (picked) setDraftMinute(picked);
                  }}
                >
                  {MINUTES_LIST.map((min, idx) => {
                    const active = min === draftMinute;
                    return (
                      <TouchableOpacity
                        key={min}
                        style={styles.wheelItem}
                        onPress={() => {
                          setDraftMinute(min);
                          minScrollRef.current?.scrollTo({ y: idx * PICKER_ITEM_HEIGHT, animated: true });
                        }}
                      >
                        <Text style={[styles.wheelItemText, active && styles.wheelItemTextActive]}>{min}</Text>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>
              </View>

              {/* Column 4: AM/PM */}
              <View style={[styles.wheelCol, { flex: 0.95 }]}>
                <View pointerEvents="none" style={styles.wheelHighlightBars} />
                <ScrollView
                  ref={periodScrollRef}
                  showsVerticalScrollIndicator={false}
                  snapToInterval={PICKER_ITEM_HEIGHT}
                  decelerationRate="fast"
                  contentContainerStyle={{ paddingVertical: PICKER_ITEM_HEIGHT }}
                  onMomentumScrollEnd={(e) => {
                    const idx = Math.round(e.nativeEvent.contentOffset.y / PICKER_ITEM_HEIGHT);
                    const picked = PERIODS_LIST[Math.max(0, Math.min(PERIODS_LIST.length - 1, idx))];
                    if (picked) setDraftPeriod(picked);
                  }}
                >
                  {PERIODS_LIST.map((per, idx) => {
                    const active = per === draftPeriod;
                    return (
                      <TouchableOpacity
                        key={per}
                        style={styles.wheelItem}
                        onPress={() => {
                          setDraftPeriod(per);
                          periodScrollRef.current?.scrollTo({ y: idx * PICKER_ITEM_HEIGHT, animated: true });
                        }}
                      >
                        <Text style={[styles.wheelItemText, active && styles.wheelItemTextActive]}>{per}</Text>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>
              </View>
            </View>

            <TouchableOpacity
              style={styles.wheelSelectBtn}
              onPress={() => {
                updateBookingState({
                  date: draftDateIso,
                  time: `${draftHour}:${draftMinute} ${draftPeriod}`,
                  scheduleType: draftDateIso === todayStr ? 'now' : 'later',
                });
                setIsDateTimeModalOpen(false);
              }}
              activeOpacity={0.88}
            >
              <Text style={styles.wheelSelectBtnText}>Select</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  cardWrapper: {
    paddingHorizontal: 16,
    marginTop: 14,
  },
  warningBanner: {
    marginBottom: 12,
    padding: 12,
    backgroundColor: '#FFFBEB',
    borderWidth: 1,
    borderColor: '#FDE68A',
    borderRadius: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  warningTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: '#78350F',
  },
  switchBtn: {
    marginTop: 2,
  },
  switchBtnText: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#B45309',
  },
  mainCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 28,
    borderWidth: 1,
    borderColor: 'rgba(229, 229, 229, 0.95)',
    padding: 16,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.06,
    shadowRadius: 24,
    elevation: 4,
    position: 'relative',
    zIndex: 20,
  },
  tripTypeWrapper: {
    marginBottom: 12,
    position: 'relative',
    zIndex: 30,
  },
  tripTypeTopLabel: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#737373',
    letterSpacing: 0.7,
    marginBottom: 5,
    marginLeft: 2,
  },
  tripTypeTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFBEB',
    borderWidth: 1,
    borderColor: '#FDE68A',
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 11,
    gap: 9,
  },
  tripTypeValue: {
    flex: 1,
    fontSize: 14,
    fontWeight: '600',
    color: '#0A0A0A',
  },
  tripTypeDropdown: {
    position: 'absolute',
    top: 64,
    left: 0,
    right: 0,
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#FDE68A',
    padding: 8,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.14,
    shadowRadius: 20,
    elevation: 12,
    zIndex: 50,
  },
  tripTypeOption: {
    paddingVertical: 11,
    paddingHorizontal: 14,
    borderRadius: 10,
    marginVertical: 1,
  },
  tripTypeOptionActive: {
    backgroundColor: '#FBBF24',
  },
  tripTypeOptionText: {
    fontSize: 14.5,
    fontWeight: '500',
    color: '#171717',
  },
  tripTypeOptionTextActive: {
    color: '#0A0A0A',
    fontWeight: '800',
  },
  inputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E5E5E5',
    borderRadius: 16,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 12,
    paddingVertical: 11,
  },
  inputLeftTouch: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
  },
  pinCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#F5F5F5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pinOuterDot: {
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: '#262626',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pinInnerDot: {
    width: 4.5,
    height: 4.5,
    borderRadius: 2.25,
    backgroundColor: '#FFFFFF',
  },
  fieldLabel: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#525252',
    marginBottom: 1,
  },
  fieldValue: {
    fontSize: 14.5,
    fontWeight: '500',
    color: '#171717',
  },
  placeholderText: {
    color: '#A3A3A3',
  },
  gpsPinText: {
    fontSize: 10.5,
    fontWeight: '600',
    color: '#059669',
    marginTop: 2,
  },
  gpsErrText: {
    fontSize: 10.5,
    fontWeight: '600',
    color: '#DC2626',
    marginTop: 2,
  },
  inputRightActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginLeft: 6,
  },
  iconActionBtn: {
    padding: 4,
  },
  swapCircleBtn: {
    alignSelf: 'center',
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5E5E5',
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: -11,
    zIndex: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 3,
  },
  sectionBox: {
    marginTop: 12,
    borderWidth: 1,
    borderColor: '#E5E5E5',
    borderRadius: 16,
    backgroundColor: '#FFFFFF',
    padding: 12,
  },
  dateTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  dateTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  dateTitleText: {
    fontSize: 13.5,
    fontWeight: '600',
    color: '#404040',
  },
  dateBadge: {
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  dateBadgeText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#92400E',
  },
  segmentedTrack: {
    flexDirection: 'row',
    backgroundColor: '#F5F5F5',
    borderRadius: 12,
    padding: 3,
    gap: 3,
  },
  segmentBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 8,
    borderRadius: 9,
  },
  segmentBtnActive: {
    backgroundColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 3,
    elevation: 2,
  },
  segmentText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#525252',
  },
  segmentTextActive: {
    color: '#0A0A0A',
    fontWeight: '700',
  },
  timeBox: {
    marginTop: 12,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E5E5E5',
    borderRadius: 16,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 12,
    paddingVertical: 11,
    gap: 11,
  },
  routeSummaryRow: {
    marginTop: 10,
    alignItems: 'center',
  },
  routeSummaryText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#78350F',
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 999,
  },
  ctaButton: {
    marginTop: 14,
    height: 52,
    borderRadius: 16,
    backgroundColor: '#FBBF24',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    shadowColor: '#F59E0B',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.22,
    shadowRadius: 8,
    elevation: 3,
  },
  ctaText: {
    fontSize: 15.5,
    fontWeight: '800',
    color: '#0A0A0A',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'center',
    paddingHorizontal: 22,
  },
  pickerSheet: {
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    padding: 18,
  },
  pickerSheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  pickerSheetTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0A0A0A',
  },
  pickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderRadius: 12,
    marginBottom: 4,
  },
  pickerRowActive: {
    backgroundColor: '#FEF3C7',
  },
  pickerRowText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#171717',
  },
  pickerRowTextActive: {
    color: '#92400E',
    fontWeight: '800',
  },
  pickerRowSub: {
    fontSize: 12,
    color: '#737373',
  },
  startDateWrapper: {
    marginTop: 12,
  },
  wheelCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    paddingHorizontal: 18,
    paddingTop: 18,
    paddingBottom: 16,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.16,
    shadowRadius: 24,
    elevation: 10,
  },
  wheelHeaderTitle: {
    fontSize: 15,
    fontWeight: '500',
    color: '#374151',
    textAlign: 'center',
    marginBottom: 14,
  },
  wheelHeaderBold: {
    fontWeight: '800',
    color: '#111827',
  },
  wheelsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    height: PICKER_ITEM_HEIGHT * 3,
    marginBottom: 18,
  },
  wheelCol: {
    height: PICKER_ITEM_HEIGHT * 3,
    position: 'relative',
  },
  wheelHighlightBars: {
    position: 'absolute',
    top: PICKER_ITEM_HEIGHT,
    left: 0,
    right: 0,
    height: PICKER_ITEM_HEIGHT,
    borderTopWidth: 2,
    borderBottomWidth: 2,
    borderColor: '#F59E0B',
  },
  wheelItem: {
    height: PICKER_ITEM_HEIGHT,
    alignItems: 'center',
    justifyContent: 'center',
  },
  wheelItemText: {
    fontSize: 15,
    fontWeight: '500',
    color: '#9CA3AF',
  },
  wheelItemTextActive: {
    fontSize: 16,
    fontWeight: '700',
    color: '#111827',
  },
  wheelColon: {
    fontSize: 18,
    fontWeight: '700',
    color: '#111827',
    marginHorizontal: -2,
  },
  wheelSelectBtn: {
    backgroundColor: '#FBBF24',
    height: 46,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  wheelSelectBtnText: {
    color: '#0A0A0A',
    fontSize: 15.5,
    fontWeight: '800',
  },
});
