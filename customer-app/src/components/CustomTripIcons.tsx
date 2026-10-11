import React from 'react';
import { View, Image, StyleSheet } from 'react-native';
import Svg, { Path, Circle, Rect, G } from 'react-native-svg';

export const CityIcon: React.FC<{ size?: number }> = ({ size = 36 }) => (
  <Image
    source={require('../../assets/images/within-the-city.png')}
    style={{ width: size, height: size, resizeMode: 'contain' }}
  />
);

export const OutsideCityIcon: React.FC<{ size?: number }> = ({ size = 36 }) => (
  <Image
    source={require('../../assets/images/outside-the-city.png')}
    style={{ width: size, height: size, resizeMode: 'contain' }}
  />
);

export const OneWayIcon: React.FC<{ size?: number }> = ({ size = 36 }) => (
  <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
    <Svg width={size} height={size} viewBox="0 0 48 48" fill="none">
      <Rect width="48" height="48" rx="14" fill="#FEF3C7" />
      <Path
        d="M11 34C15 34 17 26 23 26C29 26 31 16 37 16"
        stroke="#D97706"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeDasharray="3 3"
      />
      <Circle cx="11" cy="34" r="3.2" fill="#B45309" />
      <Circle cx="11" cy="34" r="1.5" fill="#FEF3C7" />
      <G transform="translate(32, 8)">
        <Path
          d="M5.5 0C2.46 0 0 2.46 0 5.5C0 9.6 5.5 14.5 5.5 14.5C5.5 14.5 11 9.6 11 5.5C11 2.46 8.54 0 5.5 0Z"
          fill="#D97706"
        />
        <Circle cx="5.5" cy="5.5" r="2" fill="#FFFFFF" />
      </G>
      <G transform="translate(16, 18)">
        <Rect x="1" y="4" width="13" height="6.5" rx="2" fill="#1E293B" />
        <Path d="M3.5 4L5.5 1.5H10L12 4H3.5Z" fill="#334155" />
        <Circle cx="4.5" cy="10.5" r="1.8" fill="#F59E0B" />
        <Circle cx="11" cy="10.5" r="1.8" fill="#F59E0B" />
        <Circle cx="4.5" cy="10.5" r="0.8" fill="#1E293B" />
        <Circle cx="11" cy="10.5" r="0.8" fill="#1E293B" />
      </G>
    </Svg>
  </View>
);
