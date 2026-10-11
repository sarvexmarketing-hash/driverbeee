import React, { useEffect, useRef } from 'react';
import { View, StyleSheet, Animated, Easing } from 'react-native';
import Svg, { Rect, Path, Circle } from 'react-native-svg';
import { COLORS } from '../constants/theme';

export const RadarSearchVisual: React.FC = () => {
  const pulseAnim1 = useRef(new Animated.Value(0.5)).current;
  const pulseAnim2 = useRef(new Animated.Value(0.5)).current;
  const pulseAnim3 = useRef(new Animated.Value(0.5)).current;
  const rotateAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const createPulse = (anim: Animated.Value, delay: number) => {
      return Animated.loop(
        Animated.sequence([
          Animated.delay(delay),
          Animated.timing(anim, {
            toValue: 1.5,
            duration: 2000,
            easing: Easing.out(Easing.ease),
            useNativeDriver: true,
          }),
          Animated.timing(anim, {
            toValue: 0.5,
            duration: 0,
            useNativeDriver: true,
          }),
        ])
      );
    };

    const pulse1 = createPulse(pulseAnim1, 0);
    const pulse2 = createPulse(pulseAnim2, 600);
    const pulse3 = createPulse(pulseAnim3, 1200);

    const rotation = Animated.loop(
      Animated.timing(rotateAnim, {
        toValue: 1,
        duration: 3000,
        easing: Easing.linear,
        useNativeDriver: true,
      })
    );

    pulse1.start();
    pulse2.start();
    pulse3.start();
    rotation.start();

    return () => {
      pulse1.stop();
      pulse2.stop();
      pulse3.stop();
      rotation.stop();
    };
  }, []);

  const spin = rotateAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });

  return (
    <View style={styles.radarContainer}>
      {/* Background Stylized Map SVG */}
      <Svg width="180" height="180" viewBox="0 0 200 200" style={styles.svgMap}>
        <Rect width="200" height="200" fill="#f0ede6" />
        <Path d="M15 25 Q45 15 65 45 T25 110 Z" fill="#c8e6c9" opacity="0.9" />
        <Path d="M125 130 Q165 115 185 155 T135 190 Z" fill="#c8e6c9" opacity="0.9" />
        <Path d="M135 25 Q175 35 165 75 T115 55 Z" fill="#d1fae5" opacity="0.9" />
        <Path d="M-10 95 L210 105" stroke="#ffffff" strokeWidth="16" />
        <Path d="M-10 95 L210 105" stroke="#fef08a" strokeWidth="6" opacity="0.9" />
        <Path d="M95 -10 L105 210" stroke="#ffffff" strokeWidth="12" />
        <Path d="M95 -10 L105 210" stroke="#fef08a" strokeWidth="4" opacity="0.8" />
        <Path d="M15 45 L185 35" stroke="#ffffff" strokeWidth="6" />
        <Path d="M15 155 L185 165" stroke="#ffffff" strokeWidth="6" />
        <Circle cx="100" cy="100" r="32" fill="none" stroke="#059669" strokeWidth="1" strokeDasharray="3 3" opacity="0.45" />
        <Circle cx="100" cy="100" r="62" fill="none" stroke="#059669" strokeWidth="1" strokeDasharray="4 4" opacity="0.35" />
        <Circle cx="100" cy="100" r="88" fill="none" stroke="#059669" strokeWidth="1" strokeDasharray="4 4" opacity="0.25" />
      </Svg>

      {/* Sonar Ripple Pulse Circles */}
      <Animated.View style={[styles.pulseCircle, { transform: [{ scale: pulseAnim1 }], opacity: 0.6 }]} />
      <Animated.View style={[styles.pulseCircle, { transform: [{ scale: pulseAnim2 }], opacity: 0.4 }]} />
      <Animated.View style={[styles.pulseCircle, { transform: [{ scale: pulseAnim3 }], opacity: 0.2 }]} />

      {/* Rotating Radar Sweep Beam */}
      <Animated.View style={[styles.sweepContainer, { transform: [{ rotate: spin }] }]}>
        <View style={styles.sweepBeam} />
      </Animated.View>

      {/* Pulsing Nearby Driver Blips */}
      <View style={[styles.driverBlip, { top: 40, left: 120 }]} />
      <View style={[styles.driverBlip, { top: 125, left: 45 }]} />
      <View style={[styles.driverBlip, { top: 130, left: 135 }]} />

      {/* Center User Location Pin */}
      <View style={styles.centerPinOuter}>
        <View style={styles.centerPinInner} />
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  radarContainer: {
    width: 180,
    height: 180,
    borderRadius: 90,
    overflow: 'hidden',
    alignSelf: 'center',
    borderWidth: 4,
    borderColor: '#1E293B',
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#E8E6E1',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.2,
    shadowRadius: 10,
    elevation: 8,
  },
  svgMap: {
    position: 'absolute',
    top: 0,
    left: 0,
  },
  pulseCircle: {
    position: 'absolute',
    width: 120,
    height: 120,
    borderRadius: 60,
    borderWidth: 2,
    borderColor: '#10B981',
  },
  sweepContainer: {
    position: 'absolute',
    width: 180,
    height: 180,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sweepBeam: {
    position: 'absolute',
    top: 0,
    left: 90,
    width: 90,
    height: 90,
    backgroundColor: 'rgba(16, 185, 129, 0.18)',
    borderTopRightRadius: 90,
  },
  driverBlip: {
    position: 'absolute',
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#F59E0B',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.3,
    shadowRadius: 2,
    elevation: 3,
  },
  centerPinOuter: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#059669',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 4,
  },
  centerPinInner: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#059669',
  },
});
