import React, { useEffect, useRef } from 'react';
import {
  Animated,
  Easing,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Car } from 'lucide-react-native';
import Svg, { Circle } from 'react-native-svg';

interface SplashIntroOverlayProps {
  onFinish: () => void;
}

export const SplashIntroOverlay: React.FC<SplashIntroOverlayProps> = ({ onFinish }) => {
  const containerOpacity = useRef(new Animated.Value(1)).current;
  const containerScale = useRef(new Animated.Value(1)).current;

  const badgeScale = useRef(new Animated.Value(0.55)).current;
  const badgeOpacity = useRef(new Animated.Value(0)).current;
  const badgeRotate = useRef(new Animated.Value(0)).current;

  const titleTranslateY = useRef(new Animated.Value(20)).current;
  const titleOpacity = useRef(new Animated.Value(0)).current;

  const subtitleTranslateY = useRef(new Animated.Value(14)).current;
  const subtitleOpacity = useRef(new Animated.Value(0)).current;

  const ring1Scale = useRef(new Animated.Value(0.75)).current;
  const ring1Opacity = useRef(new Animated.Value(0.5)).current;
  const ring2Scale = useRef(new Animated.Value(0.6)).current;
  const ring2Opacity = useRef(new Animated.Value(0.35)).current;

  const carTranslateX = useRef(new Animated.Value(-48)).current;
  const carOpacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.parallel([
      // Expanding golden ambient pulse rings
      Animated.timing(ring1Scale, {
        toValue: 1.35,
        duration: 1100,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(ring1Opacity, {
        toValue: 0,
        duration: 1100,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }),
      Animated.timing(ring2Scale, {
        toValue: 1.65,
        duration: 1300,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(ring2Opacity, {
        toValue: 0,
        duration: 1300,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }),

      // Badge spring entrance
      Animated.spring(badgeScale, {
        toValue: 1,
        tension: 68,
        friction: 7,
        useNativeDriver: true,
      }),
      Animated.timing(badgeOpacity, {
        toValue: 1,
        duration: 320,
        useNativeDriver: true,
      }),
      Animated.timing(badgeRotate, {
        toValue: 1,
        duration: 520,
        easing: Easing.out(Easing.back(1.4)),
        useNativeDriver: true,
      }),

      // Title + Subtitle staggered slide-up
      Animated.sequence([
        Animated.delay(140),
        Animated.parallel([
          Animated.timing(titleOpacity, {
            toValue: 1,
            duration: 340,
            useNativeDriver: true,
          }),
          Animated.timing(titleTranslateY, {
            toValue: 0,
            duration: 380,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }),
        ]),
      ]),
      Animated.sequence([
        Animated.delay(260),
        Animated.parallel([
          Animated.timing(subtitleOpacity, {
            toValue: 1,
            duration: 340,
            useNativeDriver: true,
          }),
          Animated.timing(subtitleTranslateY, {
            toValue: 0,
            duration: 380,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }),
        ]),
      ]),

      // Smooth car glide across bottom track
      Animated.sequence([
        Animated.delay(220),
        Animated.parallel([
          Animated.timing(carOpacity, {
            toValue: 1,
            duration: 240,
            useNativeDriver: true,
          }),
          Animated.timing(carTranslateX, {
            toValue: 48,
            duration: 850,
            easing: Easing.inOut(Easing.cubic),
            useNativeDriver: true,
          }),
        ]),
      ]),
    ]).start();

    const exitTimer = setTimeout(() => {
      Animated.parallel([
        Animated.timing(containerOpacity, {
          toValue: 0,
          duration: 340,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(containerScale, {
          toValue: 1.05,
          duration: 340,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      ]).start(({ finished }) => {
        if (finished) onFinish();
      });
    }, 1150);

    return () => clearTimeout(exitTimer);
  }, []);

  const spin = badgeRotate.interpolate({
    inputRange: [0, 1],
    outputRange: ['-14deg', '0deg'],
  });

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.overlay,
        {
          opacity: containerOpacity,
          transform: [{ scale: containerScale }],
        },
      ]}
    >
      {/* Concentric Golden Pulse Rings */}
      <Animated.View
        style={[
          styles.pulseRing,
          {
            opacity: ring1Opacity,
            transform: [{ scale: ring1Scale }],
          },
        ]}
      />
      <Animated.View
        style={[
          styles.pulseRingOuter,
          {
            opacity: ring2Opacity,
            transform: [{ scale: ring2Scale }],
          },
        ]}
      />

      {/* Brand Emblem */}
      <Animated.View
        style={[
          styles.logoBadge,
          {
            opacity: badgeOpacity,
            transform: [{ scale: badgeScale }, { rotate: spin }],
          },
        ]}
      >
        <Svg width={44} height={44} viewBox="0 0 40 40" fill="none">
          <Circle cx="20" cy="20" r="18" stroke="#0A0A0A" strokeWidth="3.2" />
          <Circle cx="20" cy="20" r="5" fill="#0A0A0A" />
          <Circle cx="20" cy="7.5" r="2.2" fill="#0A0A0A" />
          <Circle cx="9" cy="24" r="2.2" fill="#0A0A0A" />
          <Circle cx="31" cy="24" r="2.2" fill="#0A0A0A" />
        </Svg>
      </Animated.View>

      {/* Brand Wordmark */}
      <Animated.Text
        style={[
          styles.brandTitle,
          {
            opacity: titleOpacity,
            transform: [{ translateY: titleTranslateY }],
          },
        ]}
      >
        DRIVERBEE
      </Animated.Text>

      <Animated.Text
        style={[
          styles.brandSub,
          {
            opacity: subtitleOpacity,
            transform: [{ translateY: subtitleTranslateY }],
          },
        ]}
      >
        Your car. Your route. Your driver.
      </Animated.Text>

      {/* Moving Car Indicator */}
      <View style={styles.trackBox}>
        <View style={styles.trackLine} />
        <Animated.View
          style={[
            styles.carPill,
            {
              opacity: carOpacity,
              transform: [{ translateX: carTranslateX }],
            },
          ]}
        >
          <Car size={16} color="#0A0A0A" />
        </Animated.View>
      </View>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: '#FFFDF5',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 999,
  },
  pulseRing: {
    position: 'absolute',
    width: 170,
    height: 170,
    borderRadius: 85,
    borderWidth: 2,
    borderColor: '#FBBF24',
    backgroundColor: 'rgba(251, 191, 36, 0.12)',
  },
  pulseRingOuter: {
    position: 'absolute',
    width: 230,
    height: 230,
    borderRadius: 115,
    borderWidth: 1.5,
    borderColor: '#F59E0B',
  },
  logoBadge: {
    width: 82,
    height: 82,
    borderRadius: 26,
    backgroundColor: '#FBBF24',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 18,
    shadowColor: '#F59E0B',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.35,
    shadowRadius: 18,
    elevation: 8,
  },
  brandTitle: {
    fontSize: 28,
    fontWeight: '900',
    letterSpacing: 2.2,
    color: '#0A0A0A',
  },
  brandSub: {
    fontSize: 13.5,
    fontWeight: '600',
    color: '#78350F',
    marginTop: 6,
  },
  trackBox: {
    marginTop: 28,
    width: 140,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  trackLine: {
    position: 'absolute',
    left: 8,
    right: 8,
    height: 3,
    borderRadius: 2,
    backgroundColor: '#FDE68A',
  },
  carPill: {
    width: 32,
    height: 26,
    borderRadius: 13,
    backgroundColor: '#FEF3C7',
    borderWidth: 1,
    borderColor: '#F59E0B',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
