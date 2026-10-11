import React from 'react';
import { View, Text, Image, StyleSheet, TouchableOpacity } from 'react-native';
import { COLORS } from '../constants/theme';

interface LogoProps {
  height?: number;
  lightMode?: boolean;
  onPress?: () => void;
}

export const DriverBeeLogo: React.FC<LogoProps> = ({ height = 30, lightMode = false, onPress }) => {
  const content = (
    <View style={styles.container}>
      <Image
        source={require('../../assets/images/driverbee-logo.png')}
        style={{ height, width: height * 4.2, resizeMode: 'contain' }}
      />
    </View>
  );

  if (onPress) {
    return (
      <TouchableOpacity onPress={onPress} activeOpacity={0.8}>
        {content}
      </TouchableOpacity>
    );
  }

  return content;
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
  },
});
