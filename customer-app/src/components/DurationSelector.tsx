import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Clock } from 'lucide-react-native';
import { DurationOption, TripType } from '../types';
import { COLORS } from '../constants/theme';

interface DurationSelectorProps {
  selectedDuration: DurationOption;
  onSelectDuration: (duration: DurationOption) => void;
  tripType?: TripType;
  oneWayDays?: number;
  oneWayMode?: 'hours' | 'days';
  onSelectOneWayDays?: (days: number) => void;
  onSelectOneWayMode?: (mode: 'hours' | 'days') => void;
}

export const DurationSelector: React.FC<DurationSelectorProps> = ({
  selectedDuration,
  onSelectDuration,
  tripType = 'city',
}) => {
  const durations: { hours: DurationOption; price: number; perLabel: string }[] = [
    { hours: 2, price: 300, perLabel: '(per 2 hours)' },
    { hours: 4, price: 600, perLabel: '(per 4 hours)' },
    { hours: 6, price: 900, perLabel: '(per 6 hours)' },
    { hours: 8, price: 1200, perLabel: tripType === 'oneway' ? '(Full Day / 8h)' : '(per 8 hours)' },
  ];

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.sectionTitle}>Select Duration</Text>
        <Text style={styles.sectionSubtitle}>
          Choose how long you need the driver for (₹150/hr)
        </Text>
      </View>

      {/* 2x2 Grid */}
      <View style={styles.grid}>
        {durations.map((item) => {
          const isSelected = selectedDuration === item.hours;

          return (
            <TouchableOpacity
              key={item.hours}
              style={[styles.card, isSelected ? styles.cardSelected : styles.cardUnselected]}
              onPress={() => onSelectDuration(item.hours)}
              activeOpacity={0.85}
            >
              {/* Top Row: Radio/Clock + Hours + Orange Dot */}
              <View style={styles.topRow}>
                <View style={styles.hoursGroup}>
                  {isSelected ? (
                    <View style={styles.radioOuter}>
                      <View style={styles.radioInner} />
                    </View>
                  ) : (
                    <View style={styles.clockIconWrap}>
                      <Clock size={14} color="#070B14" strokeWidth={1.8} />
                    </View>
                  )}
                  <Text style={[styles.hoursText, isSelected && styles.hoursTextSelected]}>
                    {item.hours} Hours
                  </Text>
                </View>

                {/* Orange Circle Dot when selected */}
                {isSelected && <View style={styles.topRightDot} />}
              </View>

              {/* Bottom Row: Price & perLabel */}
              <View style={styles.bottomRow}>
                <Text style={styles.priceText}>
                  ₹{item.price.toLocaleString('en-IN')}
                </Text>
                <Text style={styles.perLabelText}>{item.perLabel}</Text>
              </View>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginVertical: 6,
  },
  header: {
    marginBottom: 10,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#070B14',
    letterSpacing: -0.3,
  },
  sectionSubtitle: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    justifyContent: 'space-between',
  },
  card: {
    width: '48.5%',
    borderRadius: 18,
    padding: 12,
    minHeight: 88,
    justifyContent: 'space-between',
  },
  cardSelected: {
    backgroundColor: '#FFFFFF',
    borderWidth: 2,
    borderColor: '#E89218',
    shadowColor: '#E89218',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 6,
    elevation: 3,
  },
  cardUnselected: {
    backgroundColor: '#F6F4EE',
    borderWidth: 1,
    borderColor: 'transparent',
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  hoursGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  radioOuter: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 2,
    borderColor: '#E89218',
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioInner: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#E89218',
  },
  clockIconWrap: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: '#070B14',
    alignItems: 'center',
    justifyContent: 'center',
  },
  hoursText: {
    fontSize: 15,
    fontWeight: '800',
    color: '#070B14',
    letterSpacing: -0.2,
  },
  hoursTextSelected: {
    color: '#070B14',
  },
  topRightDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#E89218',
  },
  bottomRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: 'rgba(11, 16, 32, 0.08)',
  },
  priceText: {
    fontSize: 16,
    fontWeight: '800',
    color: '#070B14',
    letterSpacing: -0.3,
  },
  perLabelText: {
    fontSize: 9.5,
    color: '#64748B',
    fontWeight: '500',
  },
});
