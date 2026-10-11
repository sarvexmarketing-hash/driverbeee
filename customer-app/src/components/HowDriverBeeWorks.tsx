import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { MapPin, Clock, Calendar, ShieldCheck, Smile } from 'lucide-react-native';
import { COLORS } from '../constants/theme';

interface Props {
  onBookClick?: () => void;
}

export const HowDriverBeeWorks: React.FC<Props> = ({ onBookClick }) => {
  const steps = [
    {
      number: '01',
      Icon: MapPin,
      title: 'Choose your trip',
      description: 'Select Within City or Outside City based on your journey requirements.',
      iconColor: '#2563EB',
      iconBoxBg: '#EFF6FF',
    },
    {
      number: '02',
      Icon: Clock,
      title: 'Choose duration',
      description:
        'Select transparent hourly packages starting from ₹300 for 2 hours, or extend seamlessly at ₹150/hr on demand.',
      iconColor: '#D97706',
      iconBoxBg: '#FFFBEB',
    },
    {
      number: '03',
      Icon: Calendar,
      title: 'Choose when you need the driver',
      description:
        'Request instant dispatch within 30 minutes across Warangal, or schedule in advance for morning meetings or weekend trips.',
      iconColor: '#059669',
      iconBoxBg: '#ECFDF5',
    },
    {
      number: '04',
      Icon: ShieldCheck,
      title: 'Get matched with a verified driver',
      description:
        'Review your driver’s photo, official verification badge, ratings, and experience driving your exact car type.',
      iconColor: '#7C3AED',
      iconBoxBg: '#F5F3FF',
    },
    {
      number: '05',
      Icon: Smile,
      title: 'Enjoy the ride in YOUR car',
      description:
        'Hand over the keys with complete peace of mind. Relax in your own comfortable seats while our driver handles Warangal roads.',
      iconColor: '#D97706',
      iconBoxBg: '#FFFBEB',
    },
  ];

  return (
    <View style={styles.container}>
      {/* Badge */}
      <View style={styles.badgeWrapper}>
        <View style={styles.badge}>
          <Text style={styles.badgeText}>SIMPLE 5-STEP PROCESS</Text>
        </View>
      </View>

      {/* Heading */}
      <Text style={styles.heading}>How DriverBee Works</Text>
      <Text style={styles.subtitle}>
        Booking a professional driver for your personal car takes under 60 seconds.
      </Text>

      {/* 5 Step Cards */}
      <View style={styles.stepsList}>
        {steps.map((step, idx) => {
          const { Icon } = step;
          return (
            <View key={idx} style={styles.stepCard}>
              {/* Top Row: Number & Icon */}
              <View style={styles.stepTopRow}>
                <Text style={styles.stepNumber}>{step.number}</Text>
                <View style={[styles.iconBox, { backgroundColor: step.iconBoxBg }]}>
                  <Icon size={18} color={step.iconColor} />
                </View>
              </View>

              {/* Title & Description */}
              <Text style={styles.stepTitle}>{step.title}</Text>
              <Text style={styles.stepDesc}>{step.description}</Text>

              {/* Footer: Step of 5 */}
              <View style={styles.stepFooter}>
                <Text style={styles.stepFooterText}>Step {idx + 1} of 5</Text>
              </View>
            </View>
          );
        })}
      </View>

      {/* Bottom CTA Button matching Screenshot 5 */}
      <TouchableOpacity
        style={styles.ctaButton}
        onPress={onBookClick}
        activeOpacity={0.88}
      >
        <Text style={styles.ctaButtonText}>Try DriverBee Now • 30 Min Arrival</Text>
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 16,
    paddingVertical: 28,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  badgeWrapper: {
    alignItems: 'center',
    marginBottom: 8,
  },
  badge: {
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 20,
  },
  badgeText: {
    fontSize: 9.5,
    fontWeight: '800',
    color: '#B45309',
    letterSpacing: 0.8,
  },
  heading: {
    fontSize: 22,
    fontWeight: '900',
    color: '#070B14',
    textAlign: 'center',
    letterSpacing: -0.4,
  },
  subtitle: {
    fontSize: 12,
    color: '#64748B',
    textAlign: 'center',
    marginTop: 6,
    marginBottom: 20,
    lineHeight: 17,
  },
  stepsList: {
    gap: 12,
  },
  stepCard: {
    backgroundColor: '#FAFBFD',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 16,
  },
  stepTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  stepNumber: {
    fontSize: 24,
    fontWeight: '900',
    color: '#CBD5E1',
  },
  iconBox: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(0, 0, 0, 0.05)',
  },
  stepTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#070B14',
    marginBottom: 6,
  },
  stepDesc: {
    fontSize: 12,
    color: '#64748B',
    lineHeight: 17,
    marginBottom: 12,
  },
  stepFooter: {
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: 'rgba(0, 0, 0, 0.04)',
  },
  stepFooterText: {
    fontSize: 10.5,
    color: '#94A3B8',
    fontWeight: '600',
  },
  ctaButton: {
    backgroundColor: '#070B14',
    paddingVertical: 14,
    borderRadius: 25,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 22,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 4,
  },
  ctaButtonText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
});
