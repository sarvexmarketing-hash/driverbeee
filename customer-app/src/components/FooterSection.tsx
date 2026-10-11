import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
  Linking,
} from 'react-native';
import { ShieldCheck, Heart, MapPin, Phone, Mail } from 'lucide-react-native';
import { DriverBeeLogo } from './DriverBeeLogo';

export const FooterSection: React.FC = () => {
  const localities = [
    'Hanamkonda',
    'Kazipet',
    'Subedari',
    'Nakkalagutta',
    'Hunter Road',
    'Waddepally',
    'Kishanpura',
    'Ramnagar',
    'Warangal Fort Area',
    'Kakatiya Colony',
  ];

  return (
    <View style={styles.footer}>
      {/* Brand Info */}
      <View style={styles.brandRow}>
        <View style={{ marginBottom: 12 }}>
          <DriverBeeLogo height={28} />
        </View>
        <Text style={styles.brandDescription}>
          DriverBee is Warangal's premier driver-on-demand technology platform. We provide verified, background-checked professional drivers to drive your personal car safely.
        </Text>

        <View style={styles.trustPillsRow}>
          <View style={styles.trustPill}>
            <ShieldCheck size={14} color="#059669" />
            <Text style={styles.trustPillText}>Verified Drivers</Text>
          </View>
          <Text style={styles.dotSeparator}>•</Text>
          <View style={styles.trustPill}>
            <Heart size={14} color="#E11D48" fill="#E11D48" />
            <Text style={styles.trustPillText}>Family Safe</Text>
          </View>
        </View>
      </View>

      {/* Contact & Support */}
      <View style={styles.contactCard}>
        <Text style={styles.contactTitle}>CONTACT & SUPPORT</Text>

        <View style={styles.contactItem}>
          <MapPin size={15} color="#EA580C" style={styles.contactIcon} />
          <Text style={styles.contactItemText}>
            DriverBee Mobility, Main Road, Hanamkonda, Warangal, TS 506001
          </Text>
        </View>

        <TouchableOpacity
          style={styles.contactItem}
          onPress={() => Linking.openURL('tel:+917569402288')}
          activeOpacity={0.8}
        >
          <Phone size={15} color="#059669" style={styles.contactIcon} />
          <Text style={[styles.contactItemText, styles.contactBold]}>
            +91 75694 02288 <Text style={styles.contactDim}>(Call / WhatsApp)</Text>
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.contactItem}
          onPress={() => Linking.openURL('mailto:officialdriverbee@gmail.com')}
          activeOpacity={0.8}
        >
          <Mail size={15} color="#EA580C" style={styles.contactIcon} />
          <Text style={styles.contactItemText}>officialdriverbee@gmail.com</Text>
        </TouchableOpacity>
      </View>

      {/* Active Hubs */}
      <View style={styles.hubsSection}>
        <Text style={styles.hubsTitle}>ACTIVE DRIVER HUBS IN WARANGAL</Text>
        <View style={styles.hubsList}>
          {localities.map((loc) => (
            <View key={loc} style={styles.hubPill}>
              <Text style={styles.hubPillText}>{loc}</Text>
            </View>
          ))}
        </View>
      </View>

      {/* Copyright & Disclaimer */}
      <View style={styles.bottomBar}>
        <Text style={styles.copyrightText}>
          © 2026 DriverBee Technologies Pvt. Ltd. All rights reserved.
        </Text>
        <Text style={styles.legalLinks}>
          Privacy Policy • Terms of Service • Safety Standards
        </Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  footer: {
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
    paddingTop: 32,
    paddingBottom: 40,
    paddingHorizontal: 16,
  },
  brandRow: {
    marginBottom: 24,
  },
  brandDescription: {
    fontSize: 12,
    color: '#475569',
    lineHeight: 18,
    marginBottom: 12,
  },
  trustPillsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  trustPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  trustPillText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#0F172A',
  },
  dotSeparator: {
    color: '#CBD5E1',
  },
  contactCard: {
    backgroundColor: '#F8FAFC',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 16,
    marginBottom: 24,
    gap: 12,
  },
  contactTitle: {
    fontSize: 10,
    fontWeight: '800',
    color: '#070B14',
    letterSpacing: 0.6,
    marginBottom: 2,
  },
  contactItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  contactIcon: {
    marginTop: 2,
  },
  contactItemText: {
    flex: 1,
    fontSize: 11.5,
    color: '#334155',
    lineHeight: 16,
  },
  contactBold: {
    fontWeight: '800',
    color: '#070B14',
  },
  contactDim: {
    fontWeight: '500',
    color: '#64748B',
    fontSize: 10,
  },
  hubsSection: {
    marginBottom: 24,
  },
  hubsTitle: {
    fontSize: 9.5,
    fontWeight: '800',
    color: '#64748B',
    letterSpacing: 0.6,
    marginBottom: 10,
  },
  hubsList: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  hubPill: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
  },
  hubPillText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#334155',
  },
  bottomBar: {
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    alignItems: 'center',
    gap: 6,
  },
  copyrightText: {
    fontSize: 11,
    color: '#64748B',
    textAlign: 'center',
  },
  legalLinks: {
    fontSize: 10.5,
    color: '#94A3B8',
    textAlign: 'center',
  },
});
