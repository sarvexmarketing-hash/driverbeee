import React from 'react';
import {
  View,
  Text,
  Modal,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
} from 'react-native';
import { X, MapPin, Check, Navigation, AlertCircle } from 'lucide-react-native';
import { COLORS } from '../constants/theme';

interface LocationModalProps {
  isOpen: boolean;
  onClose: () => void;
  selectedCity: string;
  onSelectCity: (city: string) => void;
  onDetectLocation: () => void;
}

const AVAILABLE_CITIES = [
  // Telangana Hubs
  { name: 'Hyderabad, Telangana', isOperating: true, tag: 'ACTIVE DISPATCH' },
  { name: 'Warangal, Telangana', isOperating: true, tag: 'ACTIVE DISPATCH' },
  { name: 'Hanamkonda, Warangal', isOperating: true, tag: 'ACTIVE DISPATCH' },
  { name: 'Kazipet, Warangal', isOperating: true, tag: 'ACTIVE DISPATCH' },
  { name: 'Karimnagar, Telangana', isOperating: true, tag: 'ACTIVE DISPATCH' },
  { name: 'Khammam, Telangana', isOperating: true, tag: 'ACTIVE DISPATCH' },
  { name: 'Nizamabad, Telangana', isOperating: true, tag: 'ACTIVE DISPATCH' },
  { name: 'Mahbubnagar, Telangana', isOperating: true, tag: 'ACTIVE DISPATCH' },
  { name: 'Nalgonda, Telangana', isOperating: true, tag: 'ACTIVE DISPATCH' },
  { name: 'Siddipet, Telangana', isOperating: true, tag: 'ACTIVE DISPATCH' },
  { name: 'Ramagundam, Telangana', isOperating: true, tag: 'ACTIVE DISPATCH' },
  { name: 'Suryapet, Telangana', isOperating: true, tag: 'ACTIVE DISPATCH' },

  // Andhra Pradesh Hubs
  { name: 'Vijayawada, Andhra Pradesh', isOperating: true, tag: 'ACTIVE DISPATCH' },
  { name: 'Visakhapatnam, Andhra Pradesh', isOperating: true, tag: 'ACTIVE DISPATCH' },
  { name: 'Guntur, Andhra Pradesh', isOperating: true, tag: 'ACTIVE DISPATCH' },
  { name: 'Tirupati, Andhra Pradesh', isOperating: true, tag: 'ACTIVE DISPATCH' },
  { name: 'Nellore, Andhra Pradesh', isOperating: true, tag: 'ACTIVE DISPATCH' },
  { name: 'Kurnool, Andhra Pradesh', isOperating: true, tag: 'ACTIVE DISPATCH' },
  { name: 'Rajahmundry, Andhra Pradesh', isOperating: true, tag: 'ACTIVE DISPATCH' },
  { name: 'Kakinada, Andhra Pradesh', isOperating: true, tag: 'ACTIVE DISPATCH' },
  { name: 'Kadapa, Andhra Pradesh', isOperating: true, tag: 'ACTIVE DISPATCH' },
  { name: 'Anantapur, Andhra Pradesh', isOperating: true, tag: 'ACTIVE DISPATCH' },
  { name: 'Eluru, Andhra Pradesh', isOperating: true, tag: 'ACTIVE DISPATCH' },
  { name: 'Ongole, Andhra Pradesh', isOperating: true, tag: 'ACTIVE DISPATCH' },

  // Neighboring Out-of-State Expansion
  { name: 'Bengaluru, Karnataka', isOperating: false, tag: 'COMING SOON' },
  { name: 'Chennai, Tamil Nadu', isOperating: false, tag: 'COMING SOON' },
  { name: 'Mumbai, Maharashtra', isOperating: false, tag: 'COMING SOON' },
];

export const LocationModal: React.FC<LocationModalProps> = ({
  isOpen,
  onClose,
  selectedCity,
  onSelectCity,
  onDetectLocation,
}) => {
  return (
    <Modal visible={isOpen} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={styles.card}>
          {/* Header */}
          <View style={styles.header}>
            <View>
              <Text style={styles.title}>Select City / Region</Text>
              <Text style={styles.subtitle}>Driver pickup origin service area</Text>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <X size={18} color={COLORS.navy[700]} />
            </TouchableOpacity>
          </View>

          {/* GPS Auto-detect Button */}
          <TouchableOpacity
            style={styles.gpsRow}
            onPress={() => {
              onDetectLocation();
              onClose();
            }}
            activeOpacity={0.8}
          >
            <View style={styles.gpsIconBox}>
              <Navigation size={16} color={COLORS.bee[700]} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.gpsTitle}>Use Current GPS Location</Text>
              <Text style={styles.gpsSub}>Active across Telangana & Andhra Pradesh</Text>
            </View>
          </TouchableOpacity>

          {/* City List */}
          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.list}>
            {AVAILABLE_CITIES.map((city) => {
              const isSelected = selectedCity.toLowerCase().includes(city.name.split(',')[0].toLowerCase());
              return (
                <TouchableOpacity
                  key={city.name}
                  style={[styles.cityItem, isSelected && styles.cityItemSelected]}
                  onPress={() => {
                    onSelectCity(city.name);
                    onClose();
                  }}
                  activeOpacity={0.8}
                >
                  <View style={styles.pinCircle}>
                    <MapPin size={15} color={isSelected ? COLORS.bee[700] : COLORS.navy[500]} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.cityName, isSelected && styles.cityNameSelected]}>
                      {city.name}
                    </Text>
                    <View style={styles.tagRow}>
                      <View
                        style={[
                          styles.tagPill,
                          city.isOperating ? styles.tagPillActive : styles.tagPillSoon,
                        ]}
                      >
                        <Text
                          style={[
                            styles.tagText,
                            city.isOperating ? styles.tagTextActive : styles.tagTextSoon,
                          ]}
                        >
                          {city.tag}
                        </Text>
                      </View>
                    </View>
                  </View>

                  {isSelected && <Check size={18} color={COLORS.bee[700]} />}
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(7, 11, 20, 0.65)',
    justifyContent: 'flex-end',
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    maxHeight: '80%',
    paddingBottom: 24,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.navy[100],
  },
  title: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.navy[950],
  },
  subtitle: {
    fontSize: 11,
    color: COLORS.navy[500],
    marginTop: 2,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: COLORS.navy[100],
    alignItems: 'center',
    justifyContent: 'center',
  },
  gpsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.bee[50],
    borderWidth: 1,
    borderColor: COLORS.bee[300],
    marginHorizontal: 20,
    marginTop: 14,
    marginBottom: 8,
    borderRadius: 16,
    padding: 12,
    gap: 12,
  },
  gpsIconBox: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: COLORS.bee[200],
    alignItems: 'center',
    justifyContent: 'center',
  },
  gpsTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.navy[950],
  },
  gpsSub: {
    fontSize: 11,
    color: COLORS.navy[600],
    marginTop: 2,
  },
  list: {
    paddingHorizontal: 20,
    paddingTop: 8,
  },
  cityItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.navy[100],
    gap: 12,
  },
  cityItemSelected: {
    backgroundColor: COLORS.bee[50],
    marginHorizontal: -8,
    paddingHorizontal: 8,
    borderRadius: 12,
    borderBottomWidth: 0,
  },
  pinCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: COLORS.navy[100],
    alignItems: 'center',
    justifyContent: 'center',
  },
  cityName: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.navy[900],
  },
  cityNameSelected: {
    color: COLORS.navy[950],
    fontWeight: '800',
  },
  tagRow: {
    flexDirection: 'row',
    marginTop: 3,
  },
  tagPill: {
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: 4,
  },
  tagPillActive: {
    backgroundColor: '#ECFDF5',
  },
  tagPillSoon: {
    backgroundColor: COLORS.navy[100],
  },
  tagText: {
    fontSize: 8,
    fontWeight: '900',
  },
  tagTextActive: {
    color: '#047857',
  },
  tagTextSoon: {
    color: COLORS.navy[500],
  },
});
