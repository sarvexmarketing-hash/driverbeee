import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Car, ShieldCheck, HeartHandshake, Zap, CheckCircle2, ArrowRight } from 'lucide-react-native';
import { COLORS } from '../constants/theme';

interface WhyProps {
  onBookClick?: () => void;
}

export const WhyChooseDriverBee: React.FC<WhyProps> = ({ onBookClick }) => {
  const pillars = [
    {
      Icon: Car,
      tag: 'CONTROL & COMFORT',
      title: 'Your Car. Your Control.',
      description:
        'Travel in the familiar comfort and hygiene of your own car. Adjust your own AC, listen to your playlist, and never worry about dirty cab interiors.',
      cardBorder: '#BFDBFE',
      cardBg: '#F8FAFC',
      tagBg: '#DBEAFE',
      tagText: '#1E40AF',
      iconColor: '#2563EB',
      iconBoxBg: '#EFF6FF',
      points: [
        'Familiar music & seat comfort',
        'No strange cab smells or dirt',
        'Keep your personal items inside',
      ],
    },
    {
      Icon: ShieldCheck,
      tag: '100% BACKGROUND CHECKED',
      title: 'Professional Verified Drivers.',
      description:
        'Only top 8% of applicants qualify. Every driver undergoes 7-point background checks, court record checks, address verification, and driving tests.',
      cardBorder: '#A7F3D0',
      cardBg: '#F0FDF4',
      tagBg: '#D1FAE5',
      tagText: '#065F46',
      iconColor: '#059669',
      iconBoxBg: '#ECFDF5',
      points: [
        '7-Point background verified',
        'Minimum 5+ years driving record',
        'Etiquette & hospitality trained',
      ],
    },
    {
      Icon: HeartHandshake,
      tag: 'CARE FOR LOVED ONES',
      title: 'Safe for Your Family.',
      description:
        'Need a driver to escort elderly parents to hospital or pick kids up from tuition? Our drivers are vetted for compassionate and safe driving.',
      cardBorder: '#FECDD3',
      cardBg: '#FFF1F2',
      tagBg: '#FFE4E6',
      tagText: '#9F1239',
      iconColor: '#E11D48',
      iconBoxBg: '#FFF1F2',
      points: [
        'Emergency SOS & live location',
        'Elderly assistance courteousness',
        'Zero rash driving tolerance',
      ],
    },
    {
      Icon: Zap,
      tag: 'INSTANT OR ADVANCE',
      title: 'Book Now or Later.',
      description:
        'Get a driver at your doorstep in Hanamkonda, Kazipet, or Subedari in 30 minutes, or reserve a trusted driver for an outstation trip next month.',
      cardBorder: '#FDE68A',
      cardBg: '#FFFBEB',
      tagBg: '#FEF3C7',
      tagText: '#92400E',
      iconColor: '#D97706',
      iconBoxBg: '#FFFBEB',
      points: [
        '30-minute express arrival',
        'Advance scheduled bookings',
        'Free cancellation up to 1 hr before',
      ],
    },
  ];

  return (
    <View style={styles.container}>
      {/* Badge */}
      <View style={styles.badgeWrapper}>
        <View style={styles.badge}>
          <Text style={styles.badgeText}>WHY CHOOSE DRIVERBEE</Text>
        </View>
      </View>

      {/* Heading */}
      <Text style={styles.heading}>
        We don't sell you a ride. We provide a verified driver for{' '}
        <Text style={{ color: '#E89218' }}>your car</Text>.
      </Text>

      {/* Subtitle */}
      <Text style={styles.subtitle}>
        Enjoy premium mobility without the hassle of heavy traffic, endless parking hunting, or tiring highway steering.
      </Text>

      {/* 4 Feature Cards */}
      <View style={styles.cardsList}>
        {pillars.map((item, idx) => {
          const { Icon } = item;
          return (
            <View
              key={idx}
              style={[
                styles.card,
                {
                  borderColor: item.cardBorder,
                  backgroundColor: item.cardBg,
                },
              ]}
            >
              {/* Top Row: Icon + Tag */}
              <View style={styles.cardTopRow}>
                <View style={[styles.iconBox, { backgroundColor: item.iconBoxBg }]}>
                  <Icon size={20} color={item.iconColor} />
                </View>
                <View style={[styles.tagPill, { backgroundColor: item.tagBg }]}>
                  <Text style={[styles.tagPillText, { color: item.tagText }]}>{item.tag}</Text>
                </View>
              </View>

              {/* Title & Description */}
              <Text style={styles.cardTitle}>{item.title}</Text>
              <Text style={styles.cardDesc}>{item.description}</Text>

              {/* Bullet Points */}
              <View style={styles.pointsList}>
                {item.points.map((pt, pIdx) => (
                  <View key={pIdx} style={styles.pointRow}>
                    <CheckCircle2 size={13} color="#059669" strokeWidth={2.2} />
                    <Text style={styles.pointText}>{pt}</Text>
                  </View>
                ))}
              </View>
            </View>
          );
        })}
      </View>

      {/* Value Proposition Dark Strip matching Screenshot 1 */}
      <View style={styles.darkBanner}>
        <Text style={styles.darkBannerSubtitle}>
          TELANGANA & ANDHRA PRADESH CHAUFFEUR NETWORK
        </Text>
        <Text style={styles.darkBannerTitle}>
          Over 20,000+ safe trips completed across Telangana & AP.
        </Text>
        <Text style={styles.darkBannerDesc}>
          Verified professional chauffeurs available across Hyderabad, Warangal, Vijayawada, Visakhapatnam, Guntur, and all regional districts in under 30 minutes.
        </Text>

        <TouchableOpacity
          style={styles.darkBannerBtn}
          onPress={onBookClick}
          activeOpacity={0.88}
        >
          <Text style={styles.darkBannerBtnText}>Book Your First Drive</Text>
          <ArrowRight size={15} color="#FFFFFF" strokeWidth={2.5} />
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 16,
    paddingTop: 28,
    paddingBottom: 16,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  badgeWrapper: {
    alignItems: 'center',
    marginBottom: 10,
  },
  badge: {
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 20,
  },
  badgeText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#B45309',
    letterSpacing: 0.8,
  },
  heading: {
    fontSize: 22,
    fontWeight: '900',
    color: '#070B14',
    textAlign: 'center',
    lineHeight: 28,
    letterSpacing: -0.4,
  },
  subtitle: {
    fontSize: 12.5,
    color: '#64748B',
    textAlign: 'center',
    marginTop: 8,
    marginBottom: 20,
    lineHeight: 18,
  },
  cardsList: {
    gap: 14,
  },
  card: {
    borderRadius: 20,
    borderWidth: 1.2,
    padding: 16,
  },
  cardTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  iconBox: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tagPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
  },
  tagPillText: {
    fontSize: 8.5,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#070B14',
    marginBottom: 6,
    letterSpacing: -0.2,
  },
  cardDesc: {
    fontSize: 12,
    color: '#475569',
    lineHeight: 17,
    marginBottom: 12,
  },
  pointsList: {
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: 'rgba(0, 0, 0, 0.05)',
    gap: 6,
  },
  pointRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  pointText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: '#334155',
  },
  darkBanner: {
    backgroundColor: '#070B14',
    borderRadius: 24,
    padding: 22,
    marginTop: 24,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.25,
    shadowRadius: 12,
    elevation: 6,
  },
  darkBannerSubtitle: {
    fontSize: 9.5,
    fontWeight: '900',
    color: '#F5B01E',
    letterSpacing: 1.2,
    marginBottom: 8,
    textAlign: 'center',
  },
  darkBannerTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#FFFFFF',
    textAlign: 'center',
    lineHeight: 24,
    letterSpacing: -0.3,
    marginBottom: 8,
  },
  darkBannerDesc: {
    fontSize: 11.5,
    color: '#94A3B8',
    textAlign: 'center',
    lineHeight: 16,
    marginBottom: 18,
  },
  darkBannerBtn: {
    backgroundColor: '#E89218',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 22,
    paddingVertical: 12,
    borderRadius: 25,
    shadowColor: '#E89218',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.35,
    shadowRadius: 6,
    elevation: 4,
  },
  darkBannerBtnText: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 13,
  },
});
