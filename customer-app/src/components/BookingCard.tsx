import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { ArrowRight, Clock } from 'lucide-react-native';
import { TripSelector } from './TripSelector';
import { DurationSelector } from './DurationSelector';
import { ScheduleSelector } from './ScheduleSelector';
import { OutstationDestinationSelector } from './OutstationDestinationSelector';
import { BookingState, TripType, DurationOption, ScheduleType } from '../types';
import { COLORS } from '../constants/theme';
import { isWarangalLocation, getCityDisplayName } from '../utils/location';
import { ALL_OUTSTATION_PRICING, TELANGANA_DISTRICT_PRICING } from '../data/telanganaPricing';

interface BookingCardProps {
  bookingState: BookingState;
  updateBookingState: (updates: Partial<BookingState>) => void;
  onBookNow: () => void;
  selectedCity: string;
  onSwitchToWarangal: () => void;
}

export const BookingCard: React.FC<BookingCardProps> = ({
  bookingState,
  updateBookingState,
  onBookNow,
  selectedCity,
  onSwitchToWarangal,
}) => {
  const isWarangal = isWarangalLocation(selectedCity);
  const cityName = getCityDisplayName(selectedCity);

  return (
    <View style={styles.container}>
      {/* Non-Warangal Warning Banner matching Screenshot 1 */}
      {!isWarangal && (
        <View style={styles.warningBanner}>
          <View style={styles.clockCircle}>
            <Clock size={16} color="#B45309" strokeWidth={2.2} />
          </View>
          <View style={{ flex: 1 }}>
            <View style={styles.warningHeaderRow}>
              <Text style={styles.warningTitle}>DriverBee is Coming Soon to {cityName}!</Text>
              <View style={styles.warangalBadge}>
                <Text style={styles.warangalBadgeText}>WARANGAL ONLY</Text>
              </View>
            </View>
            <Text style={styles.warningDesc}>
              Driver bookings are currently available exclusively with pickup originating from <Text style={{ fontWeight: '700' }}>Warangal</Text> (Tri-City). Trips can travel anywhere across Telangana & AP, but driver pickup must start in Warangal.
            </Text>
            <TouchableOpacity onPress={onSwitchToWarangal} style={styles.switchBtn} activeOpacity={0.8}>
              <Text style={styles.switchBtnText}>Switch pickup location to Warangal</Text>
              <ArrowRight size={13} color="#B45309" strokeWidth={2.2} />
            </TouchableOpacity>
          </View>
        </View>
      )}

      {/* Transmission Preference Switcher matching Screenshot 1 */}
      <View style={styles.transmissionRow}>
        <View style={styles.prefLabelBox}>
          <View style={styles.dot} />
          <Text style={styles.prefLabel}>Transmission</Text>
        </View>

        <View style={styles.transToggle}>
          <TouchableOpacity
            style={[styles.transBtn, bookingState.transmission === 'automatic' && styles.transBtnActive]}
            onPress={() => updateBookingState({ transmission: 'automatic' })}
            activeOpacity={0.8}
          >
            <Text
              style={[
                styles.transBtnText,
                bookingState.transmission === 'automatic' && styles.transBtnTextActive,
              ]}
            >
              Automatic
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.transBtn, bookingState.transmission === 'manual' && styles.transBtnActive]}
            onPress={() => updateBookingState({ transmission: 'manual' })}
            activeOpacity={0.8}
          >
            <Text
              style={[
                styles.transBtnText,
                bookingState.transmission === 'manual' && styles.transBtnTextActive,
              ]}
            >
              Manual
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* SECTION 1: Trip Category Selector */}
      <TripSelector
        selectedTrip={bookingState.tripType}
        onSelectTrip={(tripType: TripType) => {
          if (tripType === 'outside') {
            const destId = bookingState.outstationDestinationId || 'hyderabad';
            const dest = ALL_OUTSTATION_PRICING.find((d) => d.id === destId) || TELANGANA_DISTRICT_PRICING[0];
            const days = bookingState.outstationDays || 1;
            const price = 1500 * days;
            updateBookingState({
              tripType,
              outstationState: bookingState.outstationState || 'telangana',
              outstationDestinationId: dest.id,
              outstationDestinationName: dest.destination,
              outstationDistrict: dest.district,
              outstationDays: days,
              outstationPrice: price,
            });
          } else {
            updateBookingState({ tripType });
          }
        }}
      />

      {/* SECTION 2: Duration / Outstation Selector */}
      {bookingState.tripType === 'outside' ? (
        <OutstationDestinationSelector
          selectedState={bookingState.outstationState || 'telangana'}
          onStateChange={(state) => updateBookingState({ outstationState: state })}
          selectedDestinationId={bookingState.outstationDestinationId || 'hyderabad'}
          selectedDays={bookingState.outstationDays || 1}
          onSelectDestination={(dest, opt) => {
            updateBookingState({
              outstationMode: 'district',
              outstationState: dest.state || (dest.id.startsWith('ap-') ? 'andhra' : 'telangana'),
              outstationDestinationId: dest.id,
              outstationDestinationName: dest.destination,
              outstationDistrict: dest.district,
              outstationDays: opt.days,
              outstationPrice: opt.price,
              duration: 8 as DurationOption,
            });
          }}
        />
      ) : (
        <DurationSelector
          selectedDuration={bookingState.duration}
          onSelectDuration={(duration: DurationOption) =>
            updateBookingState({ duration, oneWayMode: 'hours' })
          }
          tripType={bookingState.tripType}
          oneWayDays={bookingState.oneWayDays || 1}
          oneWayMode={bookingState.oneWayMode || 'hours'}
          onSelectOneWayDays={(days: number) =>
            updateBookingState({ oneWayDays: days, oneWayMode: 'days' })
          }
          onSelectOneWayMode={(mode: 'hours' | 'days') =>
            updateBookingState({ oneWayMode: mode })
          }
        />
      )}

      {/* SECTION 3: Schedule Timing Selector */}
      <ScheduleSelector
        scheduleType={bookingState.scheduleType}
        onSelectSchedule={(scheduleType: ScheduleType) => updateBookingState({ scheduleType })}
        date={bookingState.date}
        setDate={(date: string) => updateBookingState({ date })}
        time={bookingState.time}
        setTime={(time: string) => updateBookingState({ time })}
      />

      {/* SECTION 4: Primary CTA Button matching Screenshot 3 */}
      <View style={styles.ctaBox}>
        <TouchableOpacity
          style={styles.ctaButton}
          onPress={onBookNow}
          activeOpacity={0.88}
        >
          <Text style={styles.ctaText}>Book Driver Now</Text>
          <ArrowRight size={18} color="#FFFFFF" strokeWidth={2.5} />
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 24,
    backgroundColor: '#FFFFFF',
  },
  warningBanner: {
    backgroundColor: '#FFFBEB',
    borderWidth: 1,
    borderColor: '#FDE047',
    borderRadius: 16,
    padding: 12,
    flexDirection: 'row',
    gap: 10,
    marginBottom: 14,
  },
  clockCircle: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#FEF3C7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  warningHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexWrap: 'wrap',
  },
  warningTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: '#78350F',
  },
  warangalBadge: {
    backgroundColor: '#FDE68A',
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 4,
  },
  warangalBadgeText: {
    fontSize: 8.5,
    fontWeight: '900',
    color: '#78350F',
    letterSpacing: 0.5,
  },
  warningDesc: {
    fontSize: 11,
    color: '#92400E',
    marginTop: 4,
    lineHeight: 15,
  },
  switchBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 6,
  },
  switchBtnText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#B45309',
    textDecorationLine: 'underline',
  },
  transmissionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 10,
    marginBottom: 8,
  },
  prefLabelBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#E89218',
  },
  prefLabel: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#070B14',
  },
  transToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F1F5F9',
    padding: 3,
    borderRadius: 12,
    gap: 2,
  },
  transBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 9,
  },
  transBtnActive: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#E89218',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 2,
    elevation: 1,
  },
  transBtnText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#64748B',
  },
  transBtnTextActive: {
    color: '#070B14',
    fontWeight: '800',
  },
  ctaBox: {
    marginTop: 16,
  },
  ctaButton: {
    height: 52,
    borderRadius: 26,
    backgroundColor: '#E89218',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    shadowColor: '#E89218',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 8,
    elevation: 4,
  },
  ctaText: {
    fontSize: 16,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: -0.2,
  },
});
