import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Svg, { Path, Circle } from 'react-native-svg';
import { COLORS } from '../constants/theme';

interface LogoProps {
  height?: number;
  lightMode?: boolean;
}

export const DriverBeeLogo: React.FC<LogoProps> = ({ height = 32, lightMode = false }) => {
  const scale = height / 32;

  return (
    <View style={styles.container}>
      <View style={[styles.iconBox, { width: 32 * scale, height: 32 * scale, borderRadius: 8 * scale }]}>
        <Svg width={22 * scale} height={22 * scale} viewBox="0 0 24 24" fill="none">
          <Path
            d="M12 2C8.5 2 6 4.5 6 8C6 11 8.5 13 12 13C15.5 13 18 11 18 8C18 4.5 15.5 2 12 2Z"
            fill="#070B14"
          />
          <Path
            d="M9 13C7 13 5 15 5 17.5C5 20 7 22 10 22C11 22 11.5 21.5 12 21C12.5 21.5 13 22 14 22C17 22 19 20 19 17.5C19 15 17 13 15 13H9Z"
            fill="#F5B01E"
          />
          <Circle cx="9.5" cy="7" r="1.2" fill="#FFFFFF" />
          <Circle cx="14.5" cy="7" r="1.2" fill="#FFFFFF" />
          <Path d="M7 16H17" stroke="#070B14" strokeWidth="1.5" strokeLinecap="round" />
          <Path d="M8 18.5H16" stroke="#070B14" strokeWidth="1.5" strokeLinecap="round" />
        </Svg>
      </View>

      <View style={styles.textBox}>
        <Text style={[styles.brandFirst, { fontSize: 20 * scale, color: lightMode ? '#FFFFFF' : COLORS.navy[950] }]}>
          Driver<Text style={{ color: COLORS.bee[600] }}>Bee</Text>
        </Text>
        <View style={styles.partnerBadge}>
          <Text style={styles.partnerText}>PARTNER</Text>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  iconBox: {
    backgroundColor: COLORS.bee[400],
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#E89218',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 3,
  },
  textBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  brandFirst: {
    fontWeight: '900',
    letterSpacing: -0.5,
  },
  partnerBadge: {
    backgroundColor: COLORS.navy[950],
    paddingHorizontal: 5,
    paddingVertical: 1.5,
    borderRadius: 4,
  },
  partnerText: {
    fontSize: 8,
    fontWeight: '900',
    color: COLORS.bee[400],
    letterSpacing: 0.5,
  },
});
