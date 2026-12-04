import React, { useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Animated,
  TouchableOpacity,
  GestureResponderEvent,
} from 'react-native';
import Svg, { Path, Line, Rect, Circle } from 'react-native-svg';
import { Navigation, Clock } from 'lucide-react-native';

interface RouteMapPreviewProps {
  pickupLabel?: string;
  dropLabel?: string;
  pickupLat?: number;
  pickupLng?: number;
  dropLat?: number;
  dropLng?: number;
  driverLat?: number;
  driverLng?: number;
  etaMinutes?: number;
  distanceKm?: number;
  height?: number;
  interactivePinMode?: 'pickup' | 'drop' | null;
  onMapSelectCoords?: (coords: { lat: number; lng: number; label: string }) => void;
}

const WIDTH = 340;

function projectCoord(
  lat: number,
  lng: number,
  minLat: number,
  maxLat: number,
  minLng: number,
  maxLng: number,
  height: number
): { x: number; y: number } {
  const latSpan = Math.max(0.02, maxLat - minLat);
  const lngSpan = Math.max(0.02, maxLng - minLng);
  const normX = (lng - minLng) / lngSpan;
  const normY = 1 - (lat - minLat) / latSpan;
  return {
    x: 42 + normX * (WIDTH - 84),
    y: 28 + normY * (height - 56),
  };
}

export const RouteMapPreview: React.FC<RouteMapPreviewProps> = ({
  pickupLabel = 'Pickup',
  dropLabel,
  pickupLat = 17.9689,
  pickupLng = 79.5941,
  dropLat = 17.9985,
  dropLng = 79.5612,
  driverLat,
  driverLng,
  etaMinutes,
  distanceKm,
  height = 175,
  interactivePinMode = null,
  onMapSelectCoords,
}) => {
  const animX = useRef(new Animated.Value(WIDTH * 0.28)).current;
  const animY = useRef(new Animated.Value(height * 0.35)).current;

  const lats = [pickupLat, dropLat, ...(driverLat !== undefined ? [driverLat] : [])];
  const lngs = [pickupLng, dropLng, ...(driverLng !== undefined ? [driverLng] : [])];
  const minLat = Math.min(...lats) - 0.005;
  const maxLat = Math.max(...lats) + 0.005;
  const minLng = Math.min(...lngs) - 0.005;
  const maxLng = Math.max(...lngs) + 0.005;

  const pickupPt = projectCoord(pickupLat, pickupLng, minLat, maxLat, minLng, maxLng, height);
  const dropPt = projectCoord(dropLat, dropLng, minLat, maxLat, minLng, maxLng, height);
  const driverPt =
    driverLat !== undefined && driverLng !== undefined
      ? projectCoord(driverLat, driverLng, minLat, maxLat, minLng, maxLng, height)
      : null;

  // Smooth marker transition rather than jumping between coordinates
  useEffect(() => {
    if (!driverPt) return;
    Animated.parallel([
      Animated.timing(animX, {
        toValue: driverPt.x,
        duration: 900,
        useNativeDriver: false,
      }),
      Animated.timing(animY, {
        toValue: driverPt.y,
        duration: 900,
        useNativeDriver: false,
      }),
    ]).start();
  }, [driverPt?.x, driverPt?.y]);

  const handlePressMap = (e: GestureResponderEvent) => {
    if (!interactivePinMode || !onMapSelectCoords) return;
    const { locationX, locationY } = e.nativeEvent;
    const normX = Math.max(0, Math.min(1, (locationX - 24) / (WIDTH - 48)));
    const normY = Math.max(0, Math.min(1, (locationY - 24) / (height - 48)));
    const newLat = Number((maxLat - normY * (maxLat - minLat)).toFixed(4));
    const newLng = Number((minLng + normX * (maxLng - minLng)).toFixed(4));
    onMapSelectCoords({
      lat: newLat,
      lng: newLng,
      label: `Pinned Location (${newLat.toFixed(3)}, ${newLng.toFixed(3)})`,
    });
  };

  const midX = (pickupPt.x + dropPt.x) / 2;
  const midY = Math.min(pickupPt.y, dropPt.y) - 18;
  const pathD = `M ${pickupPt.x} ${pickupPt.y} Q ${midX} ${midY} ${dropPt.x} ${dropPt.y}`;

  return (
    <TouchableOpacity
      activeOpacity={interactivePinMode ? 0.9 : 1}
      onPress={handlePressMap}
      style={[styles.mapCard, { height }]}
    >
      <Svg width="100%" height={height} viewBox={`0 0 ${WIDTH} ${height}`}>
        <Rect x="0" y="0" width={WIDTH} height={height} fill="#EEF4FB" rx={16} />

        {/* Subtle road network grid */}
        <Line x1="0" y1={height * 0.25} x2={WIDTH} y2={height * 0.25} stroke="#DCE7F3" strokeWidth="6" />
        <Line x1="0" y1={height * 0.65} x2={WIDTH} y2={height * 0.65} stroke="#DCE7F3" strokeWidth="5" />
        <Line x1={WIDTH * 0.24} y1="0" x2={WIDTH * 0.24} y2={height} stroke="#DCE7F3" strokeWidth="5" />
        <Line x1={WIDTH * 0.68} y1="0" x2={WIDTH * 0.68} y2={height} stroke="#DCE7F3" strokeWidth="6" />
        <Path
          d={`M 0 ${height * 0.85} Q ${WIDTH * 0.45} ${height * 0.45} ${WIDTH} ${height * 0.2}`}
          stroke="#FFFFFF"
          strokeWidth="8"
          fill="none"
        />

        {/* Route polyline */}
        {dropLabel && (
          <>
            <Path d={pathD} stroke="#F59E0B" strokeWidth="4" strokeDasharray="6 4" fill="none" />
            <Circle cx={dropPt.x} cy={dropPt.y} r={9} fill="#7C3AED" opacity={0.2} />
            <Circle cx={dropPt.x} cy={dropPt.y} r={5} fill="#7C3AED" />
          </>
        )}

        {/* Pickup pin */}
        <Circle cx={pickupPt.x} cy={pickupPt.y} r={10} fill="#10B981" opacity={0.22} />
        <Circle cx={pickupPt.x} cy={pickupPt.y} r={5.5} fill="#059669" />
      </Svg>

      {/* Pickup & Drop labels */}
      <View style={styles.topPillsRow}>
        <View style={styles.coordPill}>
          <View style={[styles.pinDot, { backgroundColor: '#059669' }]} />
          <Text style={styles.coordPillText} numberOfLines={1}>
            {pickupLabel.split(',')[0]}
          </Text>
        </View>
        {dropLabel ? (
          <View style={styles.coordPill}>
            <View style={[styles.pinDot, { backgroundColor: '#7C3AED' }]} />
            <Text style={styles.coordPillText} numberOfLines={1}>
              {dropLabel.split(',')[0]}
            </Text>
          </View>
        ) : null}
      </View>

      {/* Live Animated Driver Marker */}
      {driverPt && (
        <Animated.View
          style={[
            styles.driverMarker,
            {
              left: Animated.subtract(animX, 14),
              top: Animated.subtract(animY, 14),
            },
          ]}
        >
          <Navigation size={14} color="#FFFFFF" />
        </Animated.View>
      )}

      {/* Bottom Live ETA / Distance Badge */}
      {(etaMinutes || distanceKm || interactivePinMode) && (
        <View style={styles.bottomBadge}>
          {interactivePinMode ? (
            <Text style={styles.bottomBadgeText}>
              Tap anywhere on map to move {interactivePinMode.toUpperCase()} pin
            </Text>
          ) : (
            <View style={styles.etaRow}>
              <Clock size={12} color="#D97706" />
              <Text style={styles.bottomBadgeText}>
                {etaMinutes ? `ETA ${etaMinutes} min` : 'Live Route'}
                {distanceKm ? ` • ${distanceKm} km` : ''}
              </Text>
            </View>
          )}
        </View>
      )}
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  mapCard: {
    borderRadius: 18,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    position: 'relative',
    backgroundColor: '#EEF4FB',
  },
  topPillsRow: {
    position: 'absolute',
    top: 10,
    left: 10,
    right: 10,
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
  },
  coordPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(255, 255, 255, 0.94)',
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 10,
    maxWidth: '48%',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  pinDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  coordPillText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#0F172A',
  },
  driverMarker: {
    position: 'absolute',
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#0F172A',
    borderWidth: 2.5,
    borderColor: '#F59E0B',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bottomBadge: {
    position: 'absolute',
    bottom: 10,
    alignSelf: 'center',
    backgroundColor: 'rgba(15, 23, 42, 0.9)',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 20,
  },
  etaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  bottomBadgeText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#FFFFFF',
  },
});
