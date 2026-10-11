import React, { useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ScrollView, Image } from 'react-native';
import { Building2, Briefcase, Compass, Moon, PartyPopper, Users2, Check, ArrowRight, Star } from 'lucide-react-native';
import { COLORS } from '../constants/theme';

interface Props {
  onBookClick?: () => void;
}

export const OneDriverEveryJourney: React.FC<Props> = ({ onBookClick }) => {
  const [activeTab, setActiveTab] = useState(0);

  const journeys = [
    {
      id: 'city',
      icon: Building2,
      label: 'City Rides',
      tagline: 'SKIP WARANGAL TRAFFIC EXHAUSTION',
      desc: 'Work on your laptop or take conference calls from the backseat while our professional driver maneuvers through Hanamkonda, Hunter Road, and Highway corridors.',
      image: 'https://images.unsplash.com/photo-1549317661-bd32c8ce0db2?auto=format&fit=crop&w=800&q=80',
      rate: 'Starting at ₹300 for 2 Hours',
      highlights: ['No parking hunting stress', 'Hands-free calls & work', 'Flexible waiting time'],
    },
    {
      id: 'commute',
      icon: Briefcase,
      label: 'Daily Commute',
      tagline: 'STRESS-FREE WORKDAY TRAVEL',
      desc: 'Beat peak-hour traffic exhaustion. Focus on your work, calls, or unwind while our driver navigates busy corridors safely in your car.',
      image: 'https://images.unsplash.com/photo-1449965408869-eaa3f722e40d?auto=format&fit=crop&w=800&q=80',
      rate: 'Monthly packages & hourly blocks',
      highlights: ['Arrive refreshed at work', 'Zero parking hassle', 'Flexible pickup timings'],
    },
    {
      id: 'outstation',
      icon: Compass,
      label: 'Outstation',
      tagline: 'RELAXED OUTSTATION JOURNEYS',
      desc: 'Heading to Hyderabad, Amaravati, Guntur, Vizag, or Suryapet? Our highway-experienced drivers ensure smooth, safe expressway driving in your car.',
      image: 'https://images.unsplash.com/photo-1469854523086-cc02fe5d8800?auto=format&fit=crop&w=800&q=80',
      rate: 'Starting at ₹400 for 2 Hours (₹200/hr)',
      highlights: ['Highway & expressway experienced', 'Clear transparent hourly billing', 'Flexible return journey'],
    },
  ];

  const current = journeys[activeTab];
  const Icon = current.icon;

  return (
    <View style={styles.container}>
      {/* Badge */}
      <View style={styles.badgeWrapper}>
        <View style={styles.badge}>
          <Text style={styles.badgeText}>VERSATILE MOBILITY</Text>
        </View>
      </View>

      {/* Heading */}
      <Text style={styles.heading}>One Driver. Every Journey.</Text>
      <Text style={styles.subtitle}>
        From quick city errands to multi-day hill station trips, enjoy the freedom of having your personal driver whenever you need.
      </Text>

      {/* Tab Navigation Pill Bar */}
      <View style={styles.tabBar}>
        {journeys.map((item, idx) => {
          const { icon: TabIcon } = item;
          const isActive = activeTab === idx;
          return (
            <TouchableOpacity
              key={item.id}
              onPress={() => setActiveTab(idx)}
              style={[styles.tabBtn, isActive ? styles.tabBtnActive : styles.tabBtnInactive]}
              activeOpacity={0.8}
            >
              <TabIcon size={14} color={isActive ? '#FFFFFF' : '#334155'} />
              <Text style={[styles.tabBtnText, isActive ? styles.tabBtnTextActive : styles.tabBtnTextInactive]}>
                {item.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Journey Spotlight Card */}
      <View style={styles.spotlightCard}>
        {/* Tagline */}
        <View style={styles.taglineBox}>
          <Text style={styles.taglineText}>{current.tagline}</Text>
        </View>

        {/* Title & Desc */}
        <Text style={styles.spotlightTitle}>{current.label} in your own car</Text>
        <Text style={styles.spotlightDesc}>{current.desc}</Text>

        {/* Highlight Pricing Box */}
        <View style={styles.pricingBox}>
          <Text style={styles.pricingLabel}>Transparent Pricing</Text>
          <Text style={styles.pricingValue}>{current.rate}</Text>
        </View>

        {/* Checkmark Highlights */}
        <View style={styles.highlightsList}>
          {current.highlights.map((h, i) => (
            <View key={i} style={styles.highlightRow}>
              <View style={styles.checkCircle}>
                <Check size={11} color="#047857" strokeWidth={3} />
              </View>
              <Text style={styles.highlightText}>{h}</Text>
            </View>
          ))}
        </View>

        {/* Action Button */}
        <TouchableOpacity
          style={styles.bookActionBtn}
          onPress={onBookClick}
          activeOpacity={0.85}
        >
          <Text style={styles.bookActionBtnText}>Book for {current.label}</Text>
          <ArrowRight size={14} color="#FFFFFF" strokeWidth={2.5} />
        </TouchableOpacity>

        {/* Image with overlay badge */}
        <View style={styles.imageWrapper}>
          <Image
            source={{ uri: current.image }}
            style={styles.cardImage}
          />
          <View style={styles.imageOverlayBadge}>
            <View style={{ flex: 1 }}>
              <View style={styles.readyRow}>
                <View style={styles.greenPulse} />
                <Text style={styles.readyText}>Driver Ready In 30 Mins</Text>
              </View>
              <Text style={styles.readySubtext}>Available across all Warangal localities</Text>
            </View>
            <View style={styles.ratingBox}>
              <Text style={styles.ratingText}>4.9 ★</Text>
              <Text style={styles.ratedSubtext}>Rated</Text>
            </View>
          </View>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 16,
    paddingVertical: 24,
    backgroundColor: '#FAFBFD',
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
    marginBottom: 16,
    lineHeight: 17,
  },
  tabBar: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 16,
  },
  tabBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 20,
  },
  tabBtnActive: {
    backgroundColor: '#E89218',
    shadowColor: '#E89218',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 3,
  },
  tabBtnInactive: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  tabBtnText: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  tabBtnTextActive: {
    color: '#FFFFFF',
  },
  tabBtnTextInactive: {
    color: '#334155',
  },
  spotlightCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
  },
  taglineBox: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    alignSelf: 'flex-start',
    marginBottom: 10,
  },
  taglineText: {
    fontSize: 9.5,
    fontWeight: '800',
    color: '#475569',
    letterSpacing: 0.5,
  },
  spotlightTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#070B14',
    marginBottom: 8,
  },
  spotlightDesc: {
    fontSize: 12,
    color: '#64748B',
    lineHeight: 18,
    marginBottom: 14,
  },
  pricingBox: {
    backgroundColor: '#FFFBEB',
    borderWidth: 1,
    borderColor: '#FDE68A',
    borderRadius: 14,
    padding: 12,
    marginBottom: 14,
  },
  pricingLabel: {
    fontSize: 11,
    color: '#64748B',
    fontWeight: '600',
    marginBottom: 2,
  },
  pricingValue: {
    fontSize: 13,
    fontWeight: '800',
    color: '#B45309',
  },
  highlightsList: {
    gap: 8,
    marginBottom: 16,
  },
  highlightRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  checkCircle: {
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: '#D1FAE5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  highlightText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#334155',
  },
  bookActionBtn: {
    backgroundColor: '#070B14',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
    borderRadius: 22,
    marginBottom: 16,
  },
  bookActionBtnText: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 12.5,
  },
  imageWrapper: {
    borderRadius: 18,
    overflow: 'hidden',
    position: 'relative',
    height: 180,
  },
  cardImage: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  imageOverlayBadge: {
    position: 'absolute',
    bottom: 10,
    left: 10,
    right: 10,
    backgroundColor: 'rgba(255, 255, 255, 0.95)',
    borderRadius: 14,
    padding: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  readyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  greenPulse: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#10B981',
  },
  readyText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#070B14',
  },
  readySubtext: {
    fontSize: 9.5,
    color: '#64748B',
    marginTop: 1,
  },
  ratingBox: {
    alignItems: 'center',
    paddingLeft: 10,
    borderLeftWidth: 1,
    borderLeftColor: '#E2E8F0',
  },
  ratingText: {
    fontSize: 12,
    fontWeight: '900',
    color: '#B45309',
  },
  ratedSubtext: {
    fontSize: 9,
    color: '#64748B',
    fontWeight: '600',
  },
});
