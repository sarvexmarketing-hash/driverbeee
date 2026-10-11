import React from 'react';
import {
  View,
  Text,
  StyleSheet,
} from 'react-native';
import { Star, Quote, CheckCircle2 } from 'lucide-react-native';

interface Review {
  name: string;
  role: string;
  car: string;
  rating: number;
  comment: string;
  locality: string;
}

export const CustomerStories: React.FC = () => {
  const reviews: Review[] = [
    {
      name: 'Naveen Ramachandran',
      role: 'Tech VP, IT Corridor',
      car: 'BMW 3 Series Gran Limousine',
      rating: 5,
      comment:
        'Warangal traffic on Hunter Road used to leave me mentally drained before my morning meetings. With DriverBee, I sit in the back of my own car, review slides, and arrive refreshed. Driver Rajesh is exceptional.',
      locality: 'Hanamkonda',
    },
    {
      name: 'Deepa & Harish Murthy',
      role: 'Retired School Principals',
      car: 'Honda City Automatic',
      rating: 5,
      comment:
        'Our son booked DriverBee for our weekly visits to the hospital and Thousand Pillar temple. The driver handles parking patiently, holds the door open, and drives so gently. It feels like family.',
      locality: 'Kazipet',
    },
    {
      name: 'Shreya Sengupta',
      role: 'Founder & Angel Investor',
      car: 'Hyundai Creta Turbo',
      rating: 5,
      comment:
        'Airport drops to Hyderabad used to cost a fortune in parking fees. Now DriverBee drops me off and drives my Creta back home safely. Absolute no-brainer.',
      locality: 'Subedari',
    },
  ];

  return (
    <View style={styles.section}>
      {/* Section Header */}
      <View style={styles.header}>
        <View style={styles.badge}>
          <Text style={styles.badgeText}>REAL WARANGAL STORIES</Text>
        </View>

        <Text style={styles.title}>Loved by 10,000+ Car Owners</Text>

        <Text style={styles.subtitle}>
          Hear why Warangal executives, families, and seniors rely on DriverBee daily.
        </Text>
      </View>

      {/* Review Cards */}
      <View style={styles.cardsList}>
        {reviews.map((rev, idx) => (
          <View key={idx} style={styles.card}>
            {/* Top Stars & Quote icon */}
            <View style={styles.cardTopRow}>
              <View style={styles.starsRow}>
                {[...Array(rev.rating)].map((_, i) => (
                  <Star key={i} size={14} color="#F59E0B" fill="#F59E0B" />
                ))}
              </View>
              <Quote size={20} color="#FCD34D" style={{ opacity: 0.7 }} />
            </View>

            {/* Comment */}
            <Text style={styles.commentText}>"{rev.comment}"</Text>

            {/* Card Footer: Author + Locality */}
            <View style={styles.cardFooter}>
              <View style={{ flex: 1 }}>
                <View style={styles.nameRow}>
                  <Text style={styles.authorName}>{rev.name}</Text>
                  <CheckCircle2 size={13} color="#059669" />
                </View>
                <Text style={styles.authorRole}>{rev.role}</Text>
                <Text style={styles.authorCar}>{rev.car}</Text>
              </View>

              <View style={styles.localityBadge}>
                <Text style={styles.localityText}>{rev.locality}</Text>
              </View>
            </View>
          </View>
        ))}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  section: {
    paddingVertical: 36,
    paddingHorizontal: 16,
    backgroundColor: '#FAFBFD',
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
  },
  header: {
    alignItems: 'center',
    marginBottom: 24,
  },
  badge: {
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
  cardsList: {
    gap: 14,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 18,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.04,
    shadowRadius: 10,
    elevation: 2,
  },
  cardTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  starsRow: {
    flexDirection: 'row',
    gap: 3,
  },
  commentText: {
    fontSize: 12.5,
    color: '#334155',
    lineHeight: 18,
    fontStyle: 'italic',
    marginBottom: 16,
  },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  authorName: {
    fontSize: 13,
    fontWeight: '800',
    color: '#070B14',
  },
  authorRole: {
    fontSize: 10.5,
    color: '#64748B',
    marginTop: 1,
  },
  authorCar: {
    fontSize: 10,
    fontWeight: '700',
    color: '#EA580C',
    marginTop: 2,
  },
  localityBadge: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  localityText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#475569',
  },
});
