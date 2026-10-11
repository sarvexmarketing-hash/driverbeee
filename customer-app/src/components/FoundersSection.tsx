import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
  Linking,
} from 'react-native';
import {
  Sparkles,
  Phone,
  Mail,
  MapPin,
  CheckCircle2,
  TrendingUp,
  Quote,
  ShieldCheck,
  Heart,
  ArrowRight,
} from 'lucide-react-native';

interface FoundersSectionProps {
  onJoinDriver?: () => void;
}

export const FoundersSection: React.FC<FoundersSectionProps> = ({ onJoinDriver }) => {
  const handleCall = () => {
    Linking.openURL('tel:+917569402288');
  };

  const handleEmail = () => {
    Linking.openURL('mailto:officialdriverbee@gmail.com');
  };

  return (
    <View style={styles.section}>
      {/* Section Header */}
      <View style={styles.header}>
        <View style={styles.badge}>
          <Sparkles size={13} color="#D97706" />
          <Text style={styles.badgeText}>LEADERSHIP & VISION</Text>
        </View>

        <Text style={styles.title}>
          Meet the Mind Behind{'\n'}
          <Text style={styles.titleHighlight}>DriverBee</Text>
        </Text>

        <Text style={styles.subtitle}>
          Driven by a commitment to safety, driver dignity, and seamless mobility for every car owner.
        </Text>
      </View>

      {/* Main Founder Card */}
      <View style={styles.card}>
        {/* Founder Portrait with Floating Badges */}
        <View style={styles.imageWrapper}>
          <View style={styles.imageContainer}>
            <Image
              source={require('../../assets/images/viswa-teja.jpg')}
              style={styles.portrait}
              resizeMode="cover"
            />

            {/* Top Right Floating Chip: Visionary Leader */}
            <View style={styles.visionaryChip}>
              <View style={styles.pulseDot} />
              <Text style={styles.visionaryText}>Visionary Leader</Text>
            </View>

            {/* Bottom Floating Glass Badge */}
            <View style={styles.founderBottomBadge}>
              <View>
                <View style={styles.founderNameRow}>
                  <Text style={styles.founderName}>Mr. Viswa Teja</Text>
                  <CheckCircle2 size={15} color="#10B981" />
                </View>
                <Text style={styles.founderRole}>Founder & CEO, DriverBee</Text>
              </View>

              <View style={styles.locationRow}>
                <MapPin size={13} color="#EA580C" />
                <Text style={styles.locationText}>Warangal</Text>
              </View>
            </View>
          </View>
        </View>

        {/* Contact Quick Links */}
        <View style={styles.contactRow}>
          <TouchableOpacity style={styles.contactButton} onPress={handleCall} activeOpacity={0.8}>
            <Phone size={13} color="#059669" />
            <Text style={styles.phoneText}>+91 75694 02288</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.contactButton} onPress={handleEmail} activeOpacity={0.8}>
            <Mail size={13} color="#EA580C" />
            <Text style={styles.emailText}>officialdriverbee@gmail.com</Text>
          </TouchableOpacity>
        </View>

        {/* Drive with DriverBee Mini-Banner */}
        <View style={styles.driverHiringCard}>
          <View style={styles.hiringTopRow}>
            <View style={styles.carEmojiBox}>
              <Text style={styles.carEmoji}>🚕</Text>
            </View>
            <View style={{ flex: 1 }}>
              <View style={styles.hiringTitleRow}>
                <Text style={styles.hiringTitle}>Drive with DriverBee</Text>
                <View style={styles.hiringPill}>
                  <Text style={styles.hiringPillText}>HIRING NOW</Text>
                </View>
              </View>
              <Text style={styles.hiringSubtitle}>
                Earn steady daily payouts driving customer cars in Warangal. No car ownership required.
              </Text>
            </View>
          </View>

          <View style={styles.hiringBottomRow}>
            <Text style={styles.payoutText}>₹25,000+ / mo</Text>
            <TouchableOpacity
              style={styles.joinBtn}
              onPress={onJoinDriver}
              activeOpacity={0.85}
            >
              <Text style={styles.joinBtnText}>Join as Driver</Text>
              <ArrowRight size={12} color="#FFFFFF" />
            </TouchableOpacity>
          </View>
        </View>

        {/* Founder's Perspective Letter */}
        <View style={styles.perspectiveSection}>
          <View style={styles.perspectiveHeader}>
            <TrendingUp size={15} color="#EA580C" />
            <Text style={styles.perspectiveLabel}>FOUNDER'S PERSPECTIVE</Text>
          </View>

          <Text style={styles.quoteHeading}>
            "You worked hard to buy your car. You deserve to enjoy every journey in it."
          </Text>

          <View style={styles.letterBox}>
            <Quote size={24} color="#F59E0B" style={{ opacity: 0.4, marginBottom: 8 }} />

            <Text style={styles.letterParagraph}>
              When I observed the daily commuting challenges in both Telugu states (Andhra Pradesh and Telangana), one thing stood out: car owners love their vehicles, but chaotic traffic, parking headaches, late-night returns, and highway fatigue turn driving into a daily chore.
            </Text>

            <Text style={styles.letterParagraph}>
              At <Text style={styles.boldText}>DriverBee</Text>, we asked a fundamental question: <Text style={styles.italicHighlight}>Why buy a second car or hire expensive cabs when you can have a verified, courteous driver take the wheel of your own car?</Text>
            </Text>

            <Text style={styles.letterParagraph}>
              We built this platform with unbending pillars of trust, strict 7-point driver verification, and authentic respect for our driver partners. Thank you for welcoming DriverBee into your daily lives and trusting us with your family.
            </Text>

            {/* Signature Block */}
            <View style={styles.signatureRow}>
              <View>
                <Text style={styles.signatureName}>Mr. Viswa Teja</Text>
                <Text style={styles.signatureRole}>Founder & CEO, DriverBee Technologies</Text>
              </View>

              <Text style={styles.handwrittenSignature}>Viswa{'\n'}Teja</Text>
            </View>
          </View>
        </View>

        {/* 3 Core Commitments */}
        <View style={styles.commitmentsList}>
          {/* 1. Zero Compromise */}
          <View style={styles.commitmentCard}>
            <View style={[styles.commitmentIconBox, { backgroundColor: '#FFFBEB' }]}>
              <ShieldCheck size={18} color="#EA580C" />
            </View>
            <Text style={styles.commitmentTitle}>Zero Compromise on Safety</Text>
            <Text style={styles.commitmentDesc}>
              Official background clearances, biometric checks, and 5+ years of verified clean records.
            </Text>
          </View>

          {/* 2. Family-Centric Care */}
          <View style={styles.commitmentCard}>
            <View style={[styles.commitmentIconBox, { backgroundColor: '#ECFDF5' }]}>
              <Heart size={18} color="#10B981" />
            </View>
            <Text style={styles.commitmentTitle}>Family-Centric Care</Text>
            <Text style={styles.commitmentDesc}>
              Gentle drivers trained in senior citizen courtesy & child commute safety.
            </Text>
          </View>

          {/* 3. Driver Dignity & Growth */}
          <View style={styles.commitmentCard}>
            <View style={[styles.commitmentIconBox, { backgroundColor: '#EFF6FF' }]}>
              <TrendingUp size={18} color="#2563EB" />
            </View>
            <Text style={styles.commitmentTitle}>Driver Dignity & Growth</Text>
            <Text style={styles.commitmentDesc}>
              Fair, instant payouts, professional onboarding, and respect for every driver.
            </Text>
            <TouchableOpacity
              style={styles.cardActionLink}
              onPress={onJoinDriver}
              activeOpacity={0.8}
            >
              <Text style={styles.cardActionText}>Join as Driver</Text>
              <ArrowRight size={12} color="#EA580C" />
            </TouchableOpacity>
          </View>
        </View>

        {/* Dedicated Driver Recruitment Dark Banner */}
        <View style={styles.darkOnboardingBanner}>
          <View style={styles.onboardingHeaderRow}>
            <View style={styles.onboardingBadge}>
              <Text style={styles.onboardingBadgeText}>DRIVER ONBOARDING</Text>
            </View>
            <View style={styles.onboardingStatus}>
              <View style={styles.greenPulse} />
              <Text style={styles.onboardingStatusText}>Now Onboarding in Warangal</Text>
            </View>
          </View>

          <Text style={styles.darkBannerTitle}>
            Want to Earn as a Professional Driver? Join DriverBee
          </Text>

          <Text style={styles.darkBannerDesc}>
            Earn competitive daily income driving verified customer-owned vehicles across Warangal & Telangana. Zero car investment required, doorstep drives, flexible shifts, insurance safety, and mutual dignity.
          </Text>

          <TouchableOpacity
            style={styles.darkBannerButton}
            onPress={onJoinDriver}
            activeOpacity={0.85}
          >
            <Text style={styles.darkBannerButtonText}>Join as Driver</Text>
            <ArrowRight size={14} color="#070B14" />
          </TouchableOpacity>
        </View>

        {/* Bottom Founder Stats Grid */}
        <View style={styles.statsGrid}>
          <View style={styles.statBox}>
            <Text style={styles.statValue}>10,000+</Text>
            <Text style={styles.statLabel}>Trips Safely Executed</Text>
          </View>

          <View style={styles.statBox}>
            <Text style={[styles.statValue, { color: '#EA580C' }]}>4.9 ★</Text>
            <Text style={styles.statLabel}>Average Customer Rating</Text>
          </View>

          <View style={styles.statBox}>
            <Text style={[styles.statValue, { color: '#059669' }]}>100%</Text>
            <Text style={styles.statLabel}>Background Verified Drivers</Text>
          </View>

          <View style={styles.statBox}>
            <Text style={[styles.statValue, { color: '#2563EB' }]}>30 Min</Text>
            <Text style={styles.statLabel}>Average Express Dispatch</Text>
          </View>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  section: {
    paddingVertical: 36,
    paddingHorizontal: 16,
    backgroundColor: '#F8FAFC',
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
  },
  header: {
    alignItems: 'center',
    marginBottom: 24,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#FFFBEB',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#FDE68A',
    marginBottom: 10,
  },
  badgeText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#B45309',
    letterSpacing: 0.6,
  },
  title: {
    fontSize: 24,
    fontWeight: '900',
    color: '#070B14',
    textAlign: 'center',
    letterSpacing: -0.5,
    lineHeight: 30,
  },
  titleHighlight: {
    color: '#EA580C',
  },
  subtitle: {
    fontSize: 12.5,
    color: '#475569',
    textAlign: 'center',
    marginTop: 8,
    lineHeight: 18,
    maxWidth: 320,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 28,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 16,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 12,
    elevation: 3,
  },
  imageWrapper: {
    alignItems: 'center',
    marginBottom: 16,
  },
  imageContainer: {
    width: '100%',
    aspectRatio: 1,
    borderRadius: 24,
    overflow: 'hidden',
    position: 'relative',
    borderWidth: 3,
    borderColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.12,
    shadowRadius: 10,
    elevation: 6,
    backgroundColor: '#F1F5F9',
  },
  portrait: {
    width: '100%',
    height: '100%',
  },
  visionaryChip: {
    position: 'absolute',
    top: 12,
    right: 12,
    backgroundColor: '#070B14',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderColor: '#334155',
  },
  pulseDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: '#F59E0B',
  },
  visionaryText: {
    color: '#FFFFFF',
    fontSize: 10.5,
    fontWeight: '800',
  },
  founderBottomBadge: {
    position: 'absolute',
    bottom: 12,
    left: 12,
    right: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.95)',
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.6)',
  },
  founderNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  founderName: {
    fontSize: 13,
    fontWeight: '900',
    color: '#070B14',
  },
  founderRole: {
    fontSize: 10,
    fontWeight: '700',
    color: '#EA580C',
    marginTop: 1,
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  locationText: {
    fontSize: 10.5,
    fontWeight: '600',
    color: '#334155',
  },
  contactRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    justifyContent: 'center',
    marginBottom: 16,
  },
  contactButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  phoneText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#0F172A',
  },
  emailText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#334155',
  },
  driverHiringCard: {
    backgroundColor: '#FFFBEB',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#FDE68A',
    padding: 14,
    marginBottom: 20,
  },
  hiringTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  carEmojiBox: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#EA580C',
    alignItems: 'center',
    justifyContent: 'center',
  },
  carEmoji: {
    fontSize: 18,
  },
  hiringTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  hiringTitle: {
    fontSize: 12.5,
    fontWeight: '900',
    color: '#070B14',
  },
  hiringPill: {
    backgroundColor: '#D1FAE5',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 10,
  },
  hiringPillText: {
    fontSize: 8.5,
    fontWeight: '900',
    color: '#065F46',
  },
  hiringSubtitle: {
    fontSize: 11,
    color: '#475569',
    marginTop: 2,
    lineHeight: 15,
  },
  hiringBottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#FDE68A',
  },
  payoutText: {
    fontSize: 12,
    fontWeight: '900',
    color: '#047857',
  },
  joinBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#EA580C',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
  },
  joinBtnText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  perspectiveSection: {
    marginBottom: 20,
  },
  perspectiveHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 6,
  },
  perspectiveLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: '#EA580C',
    letterSpacing: 0.5,
  },
  quoteHeading: {
    fontSize: 18,
    fontWeight: '900',
    color: '#070B14',
    lineHeight: 24,
    marginBottom: 12,
  },
  letterBox: {
    backgroundColor: '#F8FAFC',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 16,
  },
  letterParagraph: {
    fontSize: 12,
    color: '#334155',
    lineHeight: 18,
    marginBottom: 10,
  },
  boldText: {
    fontWeight: '800',
    color: '#070B14',
  },
  italicHighlight: {
    fontStyle: 'italic',
    fontWeight: '600',
    color: '#C2410C',
  },
  signatureRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 12,
    marginTop: 6,
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
  },
  signatureName: {
    fontSize: 13,
    fontWeight: '900',
    color: '#070B14',
  },
  signatureRole: {
    fontSize: 10,
    color: '#64748B',
    marginTop: 1,
  },
  handwrittenSignature: {
    fontSize: 18,
    fontWeight: '700',
    fontStyle: 'italic',
    color: '#0F172A',
    textAlign: 'right',
    transform: [{ rotate: '-4deg' }],
  },
  commitmentsList: {
    gap: 10,
    marginBottom: 20,
  },
  commitmentCard: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 18,
    padding: 14,
  },
  commitmentIconBox: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  commitmentTitle: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#070B14',
    marginBottom: 3,
  },
  commitmentDesc: {
    fontSize: 11,
    color: '#475569',
    lineHeight: 15,
  },
  cardActionLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 10,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  cardActionText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#EA580C',
  },
  darkOnboardingBanner: {
    backgroundColor: '#070B14',
    borderRadius: 22,
    borderWidth: 1,
    borderColor: '#1E293B',
    padding: 18,
    marginBottom: 20,
  },
  onboardingHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 10,
  },
  onboardingBadge: {
    backgroundColor: 'rgba(234, 88, 12, 0.15)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(234, 88, 12, 0.4)',
  },
  onboardingBadgeText: {
    fontSize: 8.5,
    fontWeight: '900',
    color: '#FB923C',
    letterSpacing: 0.5,
  },
  onboardingStatus: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  greenPulse: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#34D399',
  },
  onboardingStatusText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#34D399',
  },
  darkBannerTitle: {
    fontSize: 15,
    fontWeight: '900',
    color: '#FFFFFF',
    lineHeight: 20,
    marginBottom: 6,
  },
  darkBannerDesc: {
    fontSize: 11,
    color: '#94A3B8',
    lineHeight: 16,
    marginBottom: 14,
  },
  darkBannerButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#F59E0B',
    paddingVertical: 10,
    borderRadius: 14,
  },
  darkBannerButtonText: {
    fontSize: 12,
    fontWeight: '900',
    color: '#070B14',
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    paddingTop: 16,
  },
  statBox: {
    width: '50%',
    alignItems: 'center',
    paddingVertical: 8,
  },
  statValue: {
    fontSize: 20,
    fontWeight: '900',
    color: '#070B14',
  },
  statLabel: {
    fontSize: 10,
    fontWeight: '600',
    color: '#64748B',
    marginTop: 2,
    textAlign: 'center',
  },
});
