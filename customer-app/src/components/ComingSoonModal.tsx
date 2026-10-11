import React from 'react';
import { View, Text, Modal, TouchableOpacity, StyleSheet } from 'react-native';
import { X, Clock, MapPin, ArrowRight } from 'lucide-react-native';
import { COLORS, SHADOWS } from '../constants/theme';
import { getCityDisplayName } from '../utils/location';

interface ComingSoonModalProps {
  isOpen: boolean;
  onClose: () => void;
  selectedCity: string;
  onSwitchToWarangal: () => void;
}

export const ComingSoonModal: React.FC<ComingSoonModalProps> = ({
  isOpen,
  onClose,
  selectedCity,
  onSwitchToWarangal,
}) => {
  const cityName = getCityDisplayName(selectedCity);

  return (
    <Modal visible={isOpen} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={styles.card}>
          <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
            <X size={18} color={COLORS.navy[700]} />
          </TouchableOpacity>

          <View style={styles.clockIconBox}>
            <Clock size={36} color={COLORS.bee[700]} />
          </View>

          <Text style={styles.title}>Coming Soon to {cityName}!</Text>
          <Text style={styles.desc}>
            DriverBee is expanding across Telangana and Andhra Pradesh soon! Currently, professional driver pickups are active exclusively with pickup originating from <Text style={{ fontWeight: '800', color: COLORS.navy[950] }}>Warangal (Tri-City)</Text>.
          </Text>

          <View style={styles.infoBox}>
            <MapPin size={16} color={COLORS.bee[600]} />
            <Text style={styles.infoText}>
              You can still book chauffeurs for outstation trips traveling to {cityName}, provided the journey starts in Warangal.
            </Text>
          </View>

          <TouchableOpacity
            style={styles.switchBtn}
            onPress={() => {
              onSwitchToWarangal();
              onClose();
            }}
            activeOpacity={0.85}
          >
            <Text style={styles.switchText}>Switch Pickup to Warangal</Text>
            <ArrowRight size={18} color="#FFFFFF" />
          </TouchableOpacity>

          <TouchableOpacity onPress={onClose} style={styles.cancelBtn}>
            <Text style={styles.cancelText}>I Understand</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(7, 11, 20, 0.7)',
    justifyContent: 'center',
    padding: 24,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 24,
    alignItems: 'center',
    position: 'relative',
    ...SHADOWS.modal,
  },
  closeBtn: {
    position: 'absolute',
    top: 16,
    right: 16,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: COLORS.navy[100],
    alignItems: 'center',
    justifyContent: 'center',
  },
  clockIconBox: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: COLORS.bee[100],
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  title: {
    fontSize: 18,
    fontWeight: '900',
    color: COLORS.navy[950],
    textAlign: 'center',
  },
  desc: {
    fontSize: 13,
    color: COLORS.navy[600],
    textAlign: 'center',
    marginTop: 8,
    lineHeight: 19,
  },
  infoBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.bee[50],
    borderWidth: 1,
    borderColor: COLORS.bee[200],
    borderRadius: 14,
    padding: 12,
    marginTop: 16,
    gap: 8,
  },
  infoText: {
    flex: 1,
    fontSize: 11,
    color: COLORS.bee[900],
    lineHeight: 16,
  },
  switchBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.bee[600],
    height: 48,
    borderRadius: 14,
    width: '100%',
    marginTop: 20,
    gap: 8,
    ...SHADOWS.cta,
  },
  switchText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
  },
  cancelBtn: {
    paddingVertical: 12,
  },
  cancelText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.navy[500],
  },
});
