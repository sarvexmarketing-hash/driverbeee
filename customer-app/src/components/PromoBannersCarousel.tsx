import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Dimensions,
} from 'react-native';
import { Sparkles, ArrowRight } from 'lucide-react-native';
import { PromoBannerItem } from '../types';
import { apiRequest } from '../services/apiClient';

interface PromoBannersCarouselProps {
  onBannerAction?: (banner: PromoBannerItem) => void;
}

const CARD_WIDTH = Dimensions.get('window').width - 40;

export const PromoBannersCarousel: React.FC<PromoBannersCarouselProps> = ({ onBannerAction }) => {
  const [banners, setBanners] = useState<PromoBannerItem[]>([]);
  const [activeIndex, setActiveIndex] = useState(0);
  const scrollRef = useRef<ScrollView>(null);

  useEffect(() => {
    (async () => {
      try {
        const { ok, data } = await apiRequest('/api/banners');
        if (ok && data?.success && Array.isArray(data.banners) && data.banners.length > 0) {
          const filtered = data.banners.filter((b: PromoBannerItem) => {
            const txt = `${b.title || ''} ${b.subtitle || ''} ${b.action_type || ''}`.toLowerCase();
            return !txt.includes('24x7') && !txt.includes('chauffeur') && !txt.includes('refer');
          });
          setBanners(filtered);
        }
      } catch {}
    })();
  }, []);

  useEffect(() => {
    if (banners.length <= 1) return;
    const timer = setInterval(() => {
      setActiveIndex((prev) => {
        const next = (prev + 1) % banners.length;
        scrollRef.current?.scrollTo({ x: next * (CARD_WIDTH + 10), animated: true });
        return next;
      });
    }, 4500);
    return () => clearInterval(timer);
  }, [banners.length]);

  if (banners.length === 0) return null;

  return (
    <View style={styles.container}>
      <ScrollView
        ref={scrollRef}
        horizontal
        pagingEnabled={false}
        snapToInterval={CARD_WIDTH + 10}
        decelerationRate="fast"
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        onMomentumScrollEnd={(e) => {
          const idx = Math.round(e.nativeEvent.contentOffset.x / (CARD_WIDTH + 10));
          setActiveIndex(Math.max(0, Math.min(banners.length - 1, idx)));
        }}
      >
        {banners.map((banner) => (
          <TouchableOpacity
            key={banner.id}
            style={[
              styles.bannerCard,
              {
                width: CARD_WIDTH,
                backgroundColor: banner.bg_color || '#FFFBEB',
                borderColor: `${banner.accent_color || '#D97706'}44`,
              },
            ]}
            onPress={() => onBannerAction?.(banner)}
            activeOpacity={0.9}
          >
            <View style={styles.bannerTop}>
              <View style={[styles.badgePill, { backgroundColor: `${banner.accent_color || '#D97706'}22` }]}>
                <Sparkles size={10} color={banner.accent_color || '#D97706'} />
                <Text style={[styles.badgeText, { color: banner.accent_color || '#D97706' }]}>
                  {banner.badge_text}
                </Text>
              </View>
            </View>

            <Text style={styles.bannerTitle} numberOfLines={1}>
              {banner.title}
            </Text>
            <Text style={styles.bannerSub} numberOfLines={2}>
              {banner.subtitle}
            </Text>

            <View style={styles.ctaRow}>
              <Text style={[styles.ctaText, { color: banner.accent_color || '#D97706' }]}>
                {banner.cta_text || 'Explore'}
              </Text>
              <ArrowRight size={13} color={banner.accent_color || '#D97706'} />
            </View>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {banners.length > 1 && (
        <View style={styles.dotsRow}>
          {banners.map((b, i) => (
            <View
              key={b.id}
              style={[
                styles.dot,
                i === activeIndex ? styles.dotActive : styles.dotInactive,
              ]}
            />
          ))}
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginTop: 10,
    marginBottom: 6,
  },
  scrollContent: {
    paddingHorizontal: 16,
    gap: 10,
  },
  bannerCard: {
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
  },
  bannerTop: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6,
  },
  badgePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
  },
  badgeText: {
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 0.6,
  },
  bannerTitle: {
    fontSize: 15,
    fontWeight: '900',
    color: '#0F172A',
  },
  bannerSub: {
    fontSize: 11.5,
    color: '#475569',
    marginTop: 3,
    lineHeight: 16,
  },
  ctaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 8,
  },
  ctaText: {
    fontSize: 12,
    fontWeight: '800',
  },
  dotsRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
    marginTop: 8,
  },
  dot: {
    height: 5,
    borderRadius: 3,
  },
  dotActive: {
    width: 16,
    backgroundColor: '#E89218',
  },
  dotInactive: {
    width: 5,
    backgroundColor: '#CBD5E1',
  },
});
