import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { TripType } from '../types';
import { CityIcon, OutsideCityIcon, OneWayIcon } from './CustomTripIcons';
import { COLORS } from '../constants/theme';

interface TripSelectorProps {
  selectedTrip: TripType;
  onSelectTrip: (trip: TripType) => void;
  activeCount?: string;
}

export const TripSelector: React.FC<TripSelectorProps> = ({
  selectedTrip,
  onSelectTrip,
  activeCount = '1,250+',
}) => {
  const tripOptions = [
    {
      id: 'city' as TripType,
      title: 'Within the City',
      Icon: CityIcon,
    },
    {
      id: 'outside' as TripType,
      title: 'Outside City',
      Icon: OutsideCityIcon,
    },
    {
      id: 'oneway' as TripType,
      title: 'One Way',
      Icon: OneWayIcon,
    },
  ];

  return (
    <View style={styles.container}>
      {/* Header with Title and count on the right */}
      <View style={styles.headerRow}>
        <View>
          <Text style={styles.sectionTitle}>Select Your Trip</Text>
          <Text style={styles.sectionSubtitle}>Choose your destination type.</Text>
        </View>
        <Text style={styles.countText}>{activeCount}</Text>
      </View>

      {/* 3-card Row */}
      <View style={styles.grid}>
        {tripOptions.map((trip) => {
          const isSelected = selectedTrip === trip.id;
          const { Icon } = trip;

          return (
            <TouchableOpacity
              key={trip.id}
              style={[styles.card, isSelected ? styles.cardSelected : styles.cardUnselected]}
              onPress={() => onSelectTrip(trip.id)}
              activeOpacity={0.85}
            >
              <View style={styles.iconWrapper}>
                <Icon size={38} />
              </View>

              <Text style={[styles.cardTitle, isSelected && styles.cardTitleSelected]}>
                {trip.title}
              </Text>

              {/* Bottom orange dot indicator when selected */}
              {isSelected ? (
                <View style={styles.activeDot} />
              ) : (
                <View style={styles.activeDotPlaceholder} />
              )}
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
  headerRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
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
  countText: {
    fontSize: 16,
    fontWeight: '800',
    color: '#070B14',
  },
  grid: {
    flexDirection: 'row',
    gap: 8,
  },
  card: {
    flex: 1,
    borderRadius: 18,
    paddingVertical: 12,
    paddingHorizontal: 6,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 106,
  },
  cardSelected: {
    backgroundColor: '#FFFFFF',
    borderWidth: 2,
    borderColor: '#E89218',
    shadowColor: '#E89218',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 6,
    elevation: 3,
  },
  cardUnselected: {
    backgroundColor: '#F6F4EE',
    borderWidth: 1,
    borderColor: 'transparent',
  },
  iconWrapper: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardTitle: {
    fontSize: 11,
    fontWeight: '700',
    color: '#070B14',
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 14,
  },
  cardTitleSelected: {
    fontWeight: '800',
    color: '#070B14',
  },
  activeDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#E89218',
    marginTop: 6,
  },
  activeDotPlaceholder: {
    width: 6,
    height: 6,
    marginTop: 6,
  },
});
