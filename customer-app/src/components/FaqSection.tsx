import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
} from 'react-native';
import { HelpCircle, ChevronDown, ChevronUp } from 'lucide-react-native';

interface FaqItem {
  q: string;
  a: string;
}

export const FaqSection: React.FC = () => {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  const faqs: FaqItem[] = [
    {
      q: 'How does DriverBee work? Do you provide the car?',
      a: 'DriverBee is strictly a driver-on-demand service for your OWN car. You have the vehicle, and we provide a background-checked, polite professional driver who drives your car safely. This gives you the comfort and hygiene of your personal vehicle without the fatigue of driving.',
    },
    {
      q: 'Are all DriverBee drivers verified and licensed?',
      a: 'Yes, 100%. Every driver undergoes our stringent 7-point verification process, which includes criminal record checks, Aadhaar identity validation, physical address verification, court record checks, and a rigorous driving test across manual, automatic, and luxury vehicles.',
    },
    {
      q: 'What if an incident occurs during the trip?',
      a: 'DriverBee drivers are highly trained professionals tested across diverse vehicles and traffic scenarios. In the rare event of an issue, our dedicated 24/7 support team assists you immediately with trusted assistance.',
    },
    {
      q: 'How quickly does a driver arrive when I choose "Schedule for Right Now"?',
      a: 'Our drivers are positioned across major hubs in Warangal (Hanamkonda, Kazipet, Subedari, Nakkalagutta, Hunter Road, Waddepally). An assigned driver typically arrives at your doorstep in 12 to 18 minutes.',
    },
    {
      q: 'Can I book a driver for my elderly parents, spouse, or children?',
      a: 'Absolutely. DriverBee has dedicated Family Booking controls. You can add family members to your account, track their journey live via GPS on Google Maps, receive SMS trip alerts, and set up 24/7 SOS emergency contacts.',
    },
    {
      q: 'Can I save a driver I like and rebook them later?',
      a: 'Yes! After any trip, tap the heart icon to save the driver to your favourites. When making future bookings, you can request your preferred driver directly.',
    },
    {
      q: 'How are tolls, fuel, and parking handled?',
      a: 'Since the trip takes place in your personal vehicle, fuel, FASTag tolls, and parking charges are covered by you just as during your regular driving. DriverBee charges only for the driver’s professional time.',
    },
    {
      q: 'What are the timing, overtime, and night stay policies for 1-Day outside city trips?',
      a: 'A 1-Day outside city package covers 12 hours from 8:00 AM to 8:00 PM. If the trip extends beyond 12 hours, an overtime fee of ₹100 per hour applies. If the trip includes a night stay, the client is requested to provide food and stay allowance/arrangements for the driver.',
    },
  ];

  const toggleFaq = (index: number) => {
    setOpenIndex(openIndex === index ? null : index);
  };

  return (
    <View style={styles.section}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.badge}>
          <HelpCircle size={13} color="#D97706" />
          <Text style={styles.badgeText}>FREQUENTLY ASKED QUESTIONS</Text>
        </View>

        <Text style={styles.title}>Got Questions? We’ve Got Answers.</Text>

        <Text style={styles.subtitle}>
          Everything you need to know about hiring professional drivers for your own car.
        </Text>
      </View>

      {/* Accordion */}
      <View style={styles.accordionList}>
        {faqs.map((faq, idx) => {
          const isOpen = openIndex === idx;
          return (
            <View key={idx} style={[styles.faqCard, isOpen && styles.faqCardOpen]}>
              <TouchableOpacity
                style={styles.faqHeader}
                onPress={() => toggleFaq(idx)}
                activeOpacity={0.8}
              >
                <Text style={[styles.faqQuestion, isOpen && styles.faqQuestionActive]}>
                  {faq.q}
                </Text>
                {isOpen ? (
                  <ChevronUp size={18} color="#EA580C" />
                ) : (
                  <ChevronDown size={18} color="#64748B" />
                )}
              </TouchableOpacity>

              {isOpen && (
                <View style={styles.faqBody}>
                  <Text style={styles.faqAnswer}>{faq.a}</Text>
                </View>
              )}
            </View>
          );
        })}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  section: {
    paddingVertical: 36,
    paddingHorizontal: 16,
    backgroundColor: '#FFFFFF',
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
    fontSize: 9.5,
    fontWeight: '800',
    color: '#B45309',
    letterSpacing: 0.6,
  },
  title: {
    fontSize: 22,
    fontWeight: '900',
    color: '#070B14',
    textAlign: 'center',
    letterSpacing: -0.5,
  },
  subtitle: {
    fontSize: 12,
    color: '#475569',
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 17,
    maxWidth: 320,
  },
  accordionList: {
    gap: 10,
  },
  faqCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    overflow: 'hidden',
  },
  faqCardOpen: {
    borderColor: '#FDE68A',
    backgroundColor: '#FFFDF5',
  },
  faqHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
  },
  faqQuestion: {
    flex: 1,
    fontSize: 13,
    fontWeight: '800',
    color: '#070B14',
    marginRight: 10,
    lineHeight: 18,
  },
  faqQuestionActive: {
    color: '#EA580C',
  },
  faqBody: {
    paddingHorizontal: 16,
    paddingBottom: 16,
    paddingTop: 4,
  },
  faqAnswer: {
    fontSize: 12,
    color: '#475569',
    lineHeight: 18,
  },
});
