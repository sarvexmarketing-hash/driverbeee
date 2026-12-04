import React, { useMemo, useRef, useState } from 'react';
import { BookingState, DurationOption, TripType, formatDisplayDate } from '../types';
import {
  ArrowLeftRight,
  ArrowRight,
  Calendar,
  Car,
  ChevronDown,
  Clock,
  Crosshair,
  Route,
  X,
  Zap,
} from 'lucide-react';
import { isWarangalLocation, getCityDisplayName } from '../utils/location';
import { usePricing } from '../context/PricingContext';
import { ALL_OUTSTATION_PRICING, TELANGANA_DISTRICT_PRICING } from '../data/telanganaPricing';
import { OutstationDestinationSelector } from './OutstationDestinationSelector';

interface BookingCardProps {
  bookingState: BookingState;
  updateBookingState: (updates: Partial<BookingState>) => void;
  onBookNow: () => void;
  selectedCity?: string;
  onSwitchToWarangal?: () => void;
  onDetectLocation?: () => void;
  isDetectingLocation?: boolean;
}

const POPULAR_LOCATIONS = [
  'Warangal, Telangana',
  'Hanamkonda, Warangal',
  'Kazipet, Warangal',
  'Subedari, Warangal',
  'Nakkalagutta, Warangal',
  'Hunter Road, Warangal',
  'Waddepally, Hanamkonda',
  'NIT Warangal, Kazipet',
  'Warangal Railway Station, Warangal',
  'Hyderabad, Telangana',
  'Karimnagar, Telangana',
  'Khammam, Telangana',
  'Vijayawada, Andhra Pradesh',
  'Visakhapatnam, Andhra Pradesh',
];

const TIME_SLOTS_15MIN: string[] = (() => {
  const slots: string[] = [];
  for (let h = 0; h < 24; h++) {
    const ampm = h >= 12 ? 'PM' : 'AM';
    const hour12 = String(h % 12 || 12).padStart(2, '0');
    for (const min of ['00', '15', '30', '45']) {
      slots.push(`${hour12}:${min} ${ampm}`);
    }
  }
  return slots;
})();

export const BookingCard: React.FC<BookingCardProps> = ({
  bookingState,
  updateBookingState,
  onBookNow,
  selectedCity = 'Warangal, Telangana',
  onSwitchToWarangal,
  onDetectLocation,
  isDetectingLocation = false,
}) => {
  const { getPriceForKm } = usePricing();
  const dateInputRef = useRef<HTMLInputElement>(null);

  const [showPickupSuggestions, setShowPickupSuggestions] = useState(false);
  const [showDropSuggestions, setShowDropSuggestions] = useState(false);
  const [showTimeMenu, setShowTimeMenu] = useState(false);

  const pickupText = bookingState.pickupAddress ?? selectedCity;
  const dropText = bookingState.dropAddress ?? '';

  const isWarangal =
    isWarangalLocation(selectedCity) || isWarangalLocation(pickupText);
  const cityName = getCityDisplayName(pickupText || selectedCity);

  const todayStr = useMemo(() => new Date().toISOString().split('T')[0], []);
  const tomorrowStr = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    return d.toISOString().split('T')[0];
  }, []);

  const dateBadgeText =
    bookingState.date === todayStr
      ? 'Today'
      : bookingState.date === tomorrowStr
      ? 'Tomorrow'
      : formatDisplayDate(bookingState.date);

  const filteredPickupSuggestions = useMemo(() => {
    const q = pickupText.trim().toLowerCase();
    if (!q) return POPULAR_LOCATIONS.slice(0, 6);
    return POPULAR_LOCATIONS.filter((loc) => loc.toLowerCase().includes(q)).slice(0, 6);
  }, [pickupText]);

  const filteredDropSuggestions = useMemo(() => {
    const q = dropText.trim().toLowerCase();
    if (!q) return POPULAR_LOCATIONS.slice(0, 6);
    return POPULAR_LOCATIONS.filter((loc) => loc.toLowerCase().includes(q)).slice(0, 6);
  }, [dropText]);

  const handleSwapLocations = () => {
    const nextPickup = dropText || 'Warangal, Telangana';
    const nextDrop = pickupText;
    updateBookingState({
      pickupAddress: nextPickup,
      dropAddress: nextDrop,
    });
  };

  const handleSelectTripType = (tripType: TripType) => {
    if (tripType === 'outside') {
      const destId = bookingState.outstationDestinationId || 'hyderabad';
      const dest =
        ALL_OUTSTATION_PRICING.find((d) => d.id === destId) ||
        TELANGANA_DISTRICT_PRICING[0];
      const days = bookingState.outstationDays || 1;
      const price = getPriceForKm(dest.distanceKm) * days;
      updateBookingState({
        tripType: 'outside',
        outstationState: bookingState.outstationState || 'telangana',
        outstationDestinationId: dest.id,
        outstationDestinationName: dest.destination,
        outstationDistrict: dest.district,
        outstationDays: days,
        outstationPrice: price,
      });
    } else {
      updateBookingState({ tripType: 'city' });
    }
  };

  return (
    <div
      id="booking-card-section"
      className="w-full max-w-[960px] mx-auto bg-white rounded-[26px] border border-gray-100 shadow-[0_14px_45px_rgba(15,23,42,0.06)] p-4 sm:p-7 relative z-20"
    >
      {/* Service Area Notice if user leaves TS & AP */}
      {!isWarangal && (
        <div className="mb-4 p-3.5 bg-amber-50 border border-amber-200 rounded-2xl flex items-start gap-3 text-xs text-amber-950">
          <div className="w-8 h-8 rounded-xl bg-amber-200/80 flex items-center justify-center flex-shrink-0 mt-0.5">
            <Clock className="w-4 h-4 text-amber-900" />
          </div>
          <div className="flex-1">
            <div className="flex items-center gap-1.5 font-black text-amber-950 flex-wrap">
              <span>DriverBee is Coming Soon to {cityName}!</span>
              <span className="text-[10px] uppercase tracking-wider px-1.5 py-0.5 bg-amber-200 text-amber-900 font-extrabold rounded">
                TS &amp; AP Active
              </span>
            </div>
            <p className="text-[11.5px] text-amber-900/90 mt-0.5 leading-relaxed">
              Driver bookings are active across Telangana &amp; Andhra Pradesh.
            </p>
            {onSwitchToWarangal && (
              <button
                type="button"
                onClick={() => {
                  onSwitchToWarangal();
                  updateBookingState({ pickupAddress: 'Warangal, Telangana' });
                }}
                className="mt-1.5 text-xs font-bold text-amber-800 underline hover:text-amber-950 inline-flex items-center gap-1 cursor-pointer"
              >
                <span>Switch pickup location to Warangal</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      )}

      {/* Row 1: Pickup Location + Swap + Drop Location */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center gap-2.5 sm:gap-3">
        {/* Pickup Location Input */}
        <div className="relative flex-1">
          <div className="flex items-center gap-3 px-4 py-3 rounded-2xl border border-gray-200 bg-white focus-within:border-amber-400 focus-within:ring-2 focus-within:ring-amber-100 transition-all">
            <span className="w-5 h-5 rounded-full border border-gray-300 flex items-center justify-center shrink-0">
              <span className="w-2 h-2 rounded-full bg-[#0A0A0A]" />
            </span>
            <div className="flex-1 min-w-0">
              <label
                htmlFor="pickup-location-input"
                className="block text-[11px] font-bold text-gray-800 leading-tight"
              >
                Pickup Location
              </label>
              <input
                id="pickup-location-input"
                type="text"
                value={pickupText}
                onFocus={() => setShowPickupSuggestions(true)}
                onBlur={() => setTimeout(() => setShowPickupSuggestions(false), 180)}
                onChange={(e) =>
                  updateBookingState({ pickupAddress: e.target.value })
                }
                placeholder="Enter pickup area"
                className="w-full text-sm font-semibold text-gray-900 placeholder:text-gray-400 bg-transparent focus:outline-none mt-0.5 truncate"
              />
            </div>
            {pickupText && (
              <button
                type="button"
                aria-label="Clear pickup location"
                onClick={() => updateBookingState({ pickupAddress: '' })}
                className="p-1 text-gray-400 hover:text-gray-700 rounded-full hover:bg-gray-100 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
            <button
              type="button"
              aria-label="Detect current pickup location"
              onClick={() => onDetectLocation?.()}
              title="Detect current GPS location"
              className="p-1 text-gray-600 hover:text-amber-600 rounded-full hover:bg-amber-50 transition-colors cursor-pointer"
            >
              <Crosshair
                className={`w-4 h-4 ${isDetectingLocation ? 'animate-spin text-amber-500' : ''}`}
              />
            </button>
          </div>

          {showPickupSuggestions && filteredPickupSuggestions.length > 0 && (
            <div className="absolute left-0 right-0 mt-1.5 bg-white border border-gray-200 rounded-2xl shadow-lg py-1.5 z-30">
              {filteredPickupSuggestions.map((area) => (
                <button
                  key={area}
                  type="button"
                  onMouseDown={() => {
                    updateBookingState({ pickupAddress: area });
                    setShowPickupSuggestions(false);
                  }}
                  className="w-full text-left px-4 py-2 text-xs font-semibold text-gray-800 hover:bg-amber-50 transition-colors cursor-pointer"
                >
                  {area}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Center Swap Button */}
        <button
          type="button"
          onClick={handleSwapLocations}
          aria-label="Swap pickup and drop locations"
          className="self-center w-9 h-9 rounded-full border border-gray-200 bg-white hover:bg-gray-50 flex items-center justify-center text-gray-700 shrink-0 shadow-2xs transition-colors cursor-pointer"
        >
          <ArrowLeftRight className="w-4 h-4" />
        </button>

        {/* Drop Location Input */}
        <div className="relative flex-1">
          <div className="flex items-center gap-3 px-4 py-3 rounded-2xl border border-gray-200 bg-white focus-within:border-amber-400 focus-within:ring-2 focus-within:ring-amber-100 transition-all">
            <span className="w-5 h-5 rounded-full border border-gray-300 flex items-center justify-center shrink-0">
              <span className="w-2 h-2 rounded-full bg-[#0A0A0A]" />
            </span>
            <div className="flex-1 min-w-0">
              <label
                htmlFor="drop-location-input"
                className="block text-[11px] font-bold text-gray-800 leading-tight"
              >
                Drop Location
              </label>
              <input
                id="drop-location-input"
                type="text"
                value={dropText}
                onFocus={() => setShowDropSuggestions(true)}
                onBlur={() => setTimeout(() => setShowDropSuggestions(false), 180)}
                onChange={(e) =>
                  updateBookingState({ dropAddress: e.target.value })
                }
                placeholder="Enter destination"
                className="w-full text-sm font-semibold text-gray-900 placeholder:text-gray-400 bg-transparent focus:outline-none mt-0.5 truncate"
              />
            </div>
            {dropText && (
              <button
                type="button"
                aria-label="Clear drop location"
                onClick={() => updateBookingState({ dropAddress: '' })}
                className="p-1 text-gray-400 hover:text-gray-700 rounded-full hover:bg-gray-100 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {showDropSuggestions && filteredDropSuggestions.length > 0 && (
            <div className="absolute left-0 right-0 mt-1.5 bg-white border border-gray-200 rounded-2xl shadow-lg py-1.5 z-30">
              {filteredDropSuggestions.map((area) => (
                <button
                  key={area}
                  type="button"
                  onMouseDown={() => {
                    updateBookingState({ dropAddress: area });
                    setShowDropSuggestions(false);
                  }}
                  className="w-full text-left px-4 py-2 text-xs font-semibold text-gray-800 hover:bg-amber-50 transition-colors cursor-pointer"
                >
                  {area}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Row 2: Date Selector + Time Selector + Primary Yellow CTA */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-3 mt-3.5 items-stretch">
        {/* Date Picker Card */}
        <div className="md:col-span-5 rounded-2xl border border-gray-200 bg-white px-4 py-2.5 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-gray-800">
              <Calendar className="w-3.5 h-3.5 text-gray-600" />
              <span>Date</span>
            </div>
            <span className="px-2.5 py-0.5 rounded-full bg-amber-50 border border-amber-200/80 text-[11px] font-bold text-amber-800">
              {dateBadgeText}
            </span>
          </div>

          <div className="mt-2 bg-gray-100/80 p-1 rounded-xl grid grid-cols-3 gap-1">
            <button
              type="button"
              onClick={() =>
                updateBookingState({ date: todayStr, scheduleType: 'now' })
              }
              className={`py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                bookingState.date === todayStr
                  ? 'bg-white text-gray-950 shadow-2xs'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              Today
            </button>
            <button
              type="button"
              onClick={() =>
                updateBookingState({ date: tomorrowStr, scheduleType: 'later' })
              }
              className={`py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                bookingState.date === tomorrowStr
                  ? 'bg-white text-gray-950 shadow-2xs'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              Tomorrow
            </button>
            <button
              type="button"
              onClick={() => {
                if (dateInputRef.current?.showPicker) {
                  dateInputRef.current.showPicker();
                } else {
                  dateInputRef.current?.focus();
                  dateInputRef.current?.click();
                }
              }}
              className={`py-1.5 rounded-lg text-xs font-bold transition-all inline-flex items-center justify-center gap-1 cursor-pointer ${
                bookingState.date !== todayStr && bookingState.date !== tomorrowStr
                  ? 'bg-white text-gray-950 shadow-2xs'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              <span>Calendar</span>
              <Calendar className="w-3 h-3" />
            </button>
            <input
              ref={dateInputRef}
              type="date"
              min={todayStr}
              value={bookingState.date}
              onChange={(e) => {
                if (e.target.value) {
                  updateBookingState({
                    date: e.target.value,
                    scheduleType:
                      e.target.value === todayStr ? 'now' : 'later',
                  });
                }
              }}
              className="sr-only"
              aria-label="Choose custom pickup date"
            />
          </div>
        </div>

        {/* Time Selector Card */}
        <div className="md:col-span-3 relative">
          <button
            type="button"
            onClick={() => setShowTimeMenu((v) => !v)}
            className="w-full h-full min-h-[76px] rounded-2xl border border-gray-200 bg-white hover:border-amber-300 px-4 py-3 flex items-center justify-between transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-3 text-left">
              <span className="w-8 h-8 rounded-full bg-gray-100 flex items-center justify-center shrink-0">
                <Clock className="w-4 h-4 text-gray-700" />
              </span>
              <div>
                <div className="text-[11px] font-semibold text-gray-500">Time</div>
                <div className="text-sm font-black text-gray-950 mt-0.5">
                  {bookingState.time}
                </div>
              </div>
            </div>
            <ChevronDown className="w-4 h-4 text-gray-400" />
          </button>

          {showTimeMenu && (
            <>
              <div
                className="fixed inset-0 z-20"
                onClick={() => setShowTimeMenu(false)}
              />
              <div className="absolute left-0 right-0 mt-1.5 max-h-60 overflow-y-auto bg-white border border-gray-200 rounded-2xl shadow-xl py-1.5 z-30">
                {TIME_SLOTS_15MIN.map((slot) => {
                  const selected = bookingState.time === slot;
                  return (
                    <button
                      key={slot}
                      type="button"
                      onClick={() => {
                        updateBookingState({ time: slot });
                        setShowTimeMenu(false);
                      }}
                      className={`w-full text-left px-4 py-2 text-xs font-bold transition-colors cursor-pointer ${
                        selected
                          ? 'bg-amber-50 text-amber-800'
                          : 'text-gray-700 hover:bg-gray-50'
                      }`}
                    >
                      {slot}
                    </button>
                  );
                })}
              </div>
            </>
          )}
        </div>

        {/* Yellow Primary CTA */}
        <div className="md:col-span-4">
          <button
            type="button"
            id="book-driver-cta-btn"
            onClick={onBookNow}
            className="w-full h-full min-h-[76px] rounded-2xl bg-[#FFC107] hover:bg-[#FFB300] active:scale-[0.99] text-[#0A0A0A] font-black text-base shadow-[0_8px_22px_rgba(255,193,7,0.3)] transition-all flex items-center justify-center gap-2 cursor-pointer"
          >
            <span>
              {isWarangal
                ? 'Book Your Driver'
                : `Coming Soon to ${cityName}`}
            </span>
            <ArrowRight className="w-4 h-4 stroke-[2.5]" />
          </button>
        </div>
      </div>

      {/* Popular Services Divider */}
      <div className="relative my-6 flex items-center justify-center">
        <div className="w-full border-t border-gray-100" />
        <span className="bg-white px-4 text-xs font-extrabold text-gray-900 shrink-0">
          Popular Services
        </span>
      </div>

      {/* Popular Services Two Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        <button
          type="button"
          onClick={() => handleSelectTripType('city')}
          className={`py-3.5 px-4 rounded-2xl border text-sm font-extrabold flex items-center justify-center gap-2.5 transition-all cursor-pointer ${
            bookingState.tripType !== 'outside'
              ? 'border-amber-400 bg-amber-50/40 text-gray-950 shadow-2xs'
              : 'border-gray-200 bg-white hover:border-gray-300 text-gray-800'
          }`}
        >
          <Car
            className={`w-4 h-4 ${
              bookingState.tripType !== 'outside'
                ? 'text-amber-600'
                : 'text-gray-600'
            }`}
          />
          <span>Local Ride (₹10/km)</span>
        </button>

        <button
          type="button"
          onClick={() => handleSelectTripType('outside')}
          className={`py-3.5 px-4 rounded-2xl border text-sm font-extrabold flex items-center justify-center gap-2.5 transition-all cursor-pointer ${
            bookingState.tripType === 'outside'
              ? 'border-amber-400 bg-amber-50/40 text-gray-950 shadow-2xs'
              : 'border-gray-200 bg-white hover:border-gray-300 text-gray-800'
          }`}
        >
          <Route
            className={`w-4 h-4 ${
              bookingState.tripType === 'outside'
                ? 'text-amber-600'
                : 'text-gray-600'
            }`}
          />
          <span>Outstation Round Trip</span>
        </button>
      </div>

      {/* Outstation Destination Picker when Outstation Round Trip is selected */}
      {bookingState.tripType === 'outside' && (
        <div className="mt-5 pt-4 border-t border-gray-100">
          <OutstationDestinationSelector
            selectedState={bookingState.outstationState || 'telangana'}
            onStateChange={(state) =>
              updateBookingState({ outstationState: state })
            }
            selectedDestinationId={
              bookingState.outstationDestinationId || 'hyderabad'
            }
            selectedDays={bookingState.outstationDays || 1}
            onSelectDestination={(dest, opt) => {
              const sName =
                dest.state === 'andhra' ? 'Andhra Pradesh' : 'Telangana';
              updateBookingState({
                outstationMode: 'district',
                outstationState:
                  dest.state ||
                  (dest.id.startsWith('ap-') ? 'andhra' : 'telangana'),
                outstationDestinationId: dest.id,
                outstationDestinationName: dest.destination,
                outstationDistrict: dest.district,
                outstationDays: opt.days,
                outstationPrice: opt.price,
                duration: 8 as DurationOption,
                dropAddress: `${dest.destination}, ${dest.district || ''}, ${sName}`,
              });
            }}
          />
        </div>
      )}

      {/* Bottom Pricing & Transmission Strip */}
      <div className="mt-5 pt-4 border-t border-gray-100 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 flex-wrap">
          <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-amber-100/80 text-amber-950 text-xs font-extrabold">
            <Zap className="w-3 h-3 text-amber-600 fill-amber-500" />
            <span>₹10 per km</span>
          </span>
          <span className="text-xs text-gray-500 font-medium">
            Flat distance pricing • Zero hourly charges
          </span>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs text-gray-500 font-medium">
            Transmission:
          </span>
          <div className="inline-flex items-center bg-gray-100 p-0.5 rounded-xl border border-gray-200/70">
            <button
              type="button"
              onClick={() => updateBookingState({ transmission: 'automatic' })}
              className={`px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                bookingState.transmission === 'automatic'
                  ? 'bg-white text-gray-950 shadow-2xs'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              Automatic
            </button>
            <button
              type="button"
              onClick={() => updateBookingState({ transmission: 'manual' })}
              className={`px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                bookingState.transmission === 'manual'
                  ? 'bg-white text-gray-950 shadow-2xs'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              Manual
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
