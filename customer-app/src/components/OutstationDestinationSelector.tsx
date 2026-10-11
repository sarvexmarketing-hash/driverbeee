import React, { useState } from 'react';
import { View, Text, TouchableOpacity, TextInput, StyleSheet, ScrollView } from 'react-native';
import { MapPin, Search, Calendar, ChevronRight } from 'lucide-react-native';
import { TELANGANA_DISTRICT_PRICING, ALL_OUTSTATION_PRICING, OutstationDestination, OutstationOption } from '../data/telanganaPricing';
import { COLORS } from '../constants/theme';

interface OutstationDestinationSelectorProps {
  selectedState: 'telangana' | 'andhra';
  onStateChange: (state: 'telangana' | 'andhra') => void;
  selectedDestinationId: string;
  selectedDays: number;
  onSelectDestination: (dest: OutstationDestination, opt: OutstationOption) => void;
}

export const OutstationDestinationSelector: React.FC<OutstationDestinationSelectorProps> = ({
  selectedState,
  onStateChange,
  selectedDestinationId,
  selectedDays,
  onSelectDestination,
}) => {
  const [searchQuery, setSearchQuery] = useState('');

  const destinations = ALL_OUTSTATION_PRICING.filter((d) => {
    const matchesState = (d.state || 'telangana') === selectedState;
    if (!matchesState) return false;
    if (!searchQuery.trim()) return true;
    const query = searchQuery.toLowerCase().trim();
    return d.destination.toLowerCase().includes(query) || d.district.toLowerCase().includes(query);
  });

  return (
    <View style={styles.container}>
      <Text style={styles.sectionLabel}>OUTSTATION DESTINATION & PACKAGE</Text>

      {/* State Switcher Tabs */}
      <View style={styles.stateTabs}>
        <TouchableOpacity
          style={[styles.stateTab, selectedState === 'telangana' && styles.stateTabActive]}
          onPress={() => onStateChange('telangana')}
          activeOpacity={0.8}
        >
          <Text style={[styles.stateTabText, selectedState === 'telangana' && styles.stateTabTextActive]}>
            Telangana Districts
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.stateTab, selectedState === 'andhra' && styles.stateTabActive]}
          onPress={() => onStateChange('andhra')}
          activeOpacity={0.8}
        >
          <Text style={[styles.stateTabText, selectedState === 'andhra' && styles.stateTabTextActive]}>
            Andhra Pradesh
          </Text>
        </TouchableOpacity>
      </View>

      {/* Search Input */}
      <View style={styles.searchRow}>
        <Search size={16} color={COLORS.navy[400]} />
        <TextInput
          style={styles.searchInput}
          placeholder="Search district or town (e.g. Hyderabad, Karimnagar)"
          placeholderTextColor={COLORS.navy[400]}
          value={searchQuery}
          onChangeText={setSearchQuery}
        />
      </View>

      {/* Destination Cards */}
      <ScrollView style={styles.destList} nestedScrollEnabled showsVerticalScrollIndicator={false}>
        {destinations.slice(0, 10).map((dest) => {
          const isSelected = selectedDestinationId === dest.id;
          const defaultOpt = dest.options.find((o) => o.days === selectedDays) || dest.options[0];

          return (
            <View
              key={dest.id}
              style={[styles.destCard, isSelected && styles.destCardSelected]}
            >
              <View style={styles.destHeader}>
                <View style={styles.pinCircle}>
                  <MapPin size={14} color={isSelected ? COLORS.bee[700] : COLORS.navy[600]} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.destTitle}>{dest.destination}</Text>
                  <Text style={styles.destDistrict}>
                    {dest.district} • approx {dest.distanceKm} km from Warangal
                  </Text>
                </View>
              </View>

              {/* Day Options Buttons */}
              <View style={styles.optionsRow}>
                {dest.options.map((opt) => {
                  const isOptSelected = isSelected && selectedDays === opt.days;
                  return (
                    <TouchableOpacity
                      key={opt.days}
                      style={[styles.optChip, isOptSelected && styles.optChipSelected]}
                      onPress={() => onSelectDestination(dest, opt)}
                      activeOpacity={0.8}
                    >
                      <Text style={[styles.optDays, isOptSelected && styles.optTextSelected]}>
                        {opt.label}
                      </Text>
                      <Text style={[styles.optPrice, isOptSelected && styles.optPriceSelected]}>
                        ₹{opt.price}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          );
        })}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginVertical: 4,
  },
  sectionLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: COLORS.navy[400],
    letterSpacing: 0.8,
    marginBottom: 8,
  },
  stateTabs: {
    flexDirection: 'row',
    backgroundColor: COLORS.navy[100],
    borderRadius: 12,
    padding: 3,
    gap: 4,
    marginBottom: 10,
  },
  stateTab: {
    flex: 1,
    paddingVertical: 8,
    alignItems: 'center',
    borderRadius: 9,
  },
  stateTabActive: {
    backgroundColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 2,
    elevation: 2,
  },
  stateTabText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.navy[500],
  },
  stateTabTextActive: {
    color: COLORS.navy[950],
    fontWeight: '800',
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: COLORS.navy[200],
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 42,
    gap: 8,
    marginBottom: 10,
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
    color: COLORS.navy[950],
  },
  destList: {
    maxHeight: 280,
  },
  destCard: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: COLORS.navy[200],
    borderRadius: 16,
    padding: 12,
    marginBottom: 8,
  },
  destCardSelected: {
    borderColor: COLORS.bee[500],
    backgroundColor: COLORS.bee[50],
  },
  destHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 10,
  },
  pinCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: COLORS.navy[100],
    alignItems: 'center',
    justifyContent: 'center',
  },
  destTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.navy[950],
  },
  destDistrict: {
    fontSize: 11,
    color: COLORS.navy[500],
    marginTop: 1,
  },
  optionsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  optChip: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.navy[50],
    borderWidth: 1,
    borderColor: COLORS.navy[200],
    borderRadius: 10,
    paddingVertical: 7,
    paddingHorizontal: 10,
  },
  optChipSelected: {
    backgroundColor: COLORS.bee[500],
    borderColor: COLORS.bee[600],
  },
  optDays: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.navy[700],
  },
  optPrice: {
    fontSize: 12,
    fontWeight: '900',
    color: COLORS.bee[700],
  },
  optTextSelected: {
    color: '#FFFFFF',
  },
  optPriceSelected: {
    color: '#FFFFFF',
  },
});
