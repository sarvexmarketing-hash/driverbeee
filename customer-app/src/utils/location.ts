import * as Location from 'expo-location';

// Warangal Center Coordinates (Hanumakonda / Warangal Tri-City)
export const WARANGAL_CENTER = {
  lat: 17.9689,
  lon: 79.5941,
  radiusKm: 60, // 60 km operating radius
};

// Known Warangal Landmark & Area Names for local fuzzy matching
export const WARANGAL_KEYWORDS = [
  'warangal',
  'hanamkonda',
  'hanumakonda',
  'kazipet',
  'subedari',
  'nakkalagutta',
  'hunter road',
  'ramnagar',
  'balasamudram',
  'pochamma maidan',
  'waddepally',
  'kishanpura',
  'kakatiya university',
  'mandi bazar',
  'adalath circle',
  'bheemaram',
  'madikonda',
  'fatima nagar',
  'alankar',
  'lashkar bazar',
  'deshaipet',
  'mulugu road',
  'narsampet road',
  'rampally',
  'hasanparthy',
  'peddammagadda',
  'somidi',
  'shambunipet',
  'under bridge',
  'ku cross road',
  'ashoknagar',
  'bapuji nagar',
  'reddy colony',
  'vishnupuri',
  'railway gate',
  'diesel colony',
  'mamnoor',
  'dharmasagar',
  'inamguda',
  'girmajipet',
  'thimmapur',
  'urukonda',
  'rangampet',
  'geesugonda',
  'athmakur',
  'shayampet',
];

export function haversineDistanceKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const toRad = (x: number) => (x * Math.PI) / 180;
  const R = 6371; // Earth radius in km

  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

export function isWithin60kmOfWarangal(lat: number, lon: number): boolean {
  const dist = haversineDistanceKm(
    lat,
    lon,
    WARANGAL_CENTER.lat,
    WARANGAL_CENTER.lon
  );
  return dist <= WARANGAL_CENTER.radiusKm;
}

export function isWarangalLocation(cityNameOrAddress: string): boolean {
  if (!cityNameOrAddress) return false;
  const lower = cityNameOrAddress.toLowerCase();
  return WARANGAL_KEYWORDS.some((kw) => lower.includes(kw));
}

export function getCityDisplayName(cityStr: string): string {
  if (!cityStr) return 'Warangal';
  return cityStr.split(',')[0].trim();
}

export interface AccurateLocationResult {
  cityName: string;
  formattedAddress: string;
  coords: { lat: number; lon: number };
  isWarangal: boolean;
}

export async function detectAccurateLocation(): Promise<AccurateLocationResult> {
  try {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status === 'granted') {
      const location = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });

      const { latitude, longitude } = location.coords;
      const reverse = await Location.reverseGeocodeAsync({
        latitude,
        longitude,
      });

      let cityName = 'Warangal, Telangana';
      let formattedAddress = 'Hanamkonda, Warangal';

      if (reverse && reverse.length > 0) {
        const item = reverse[0];
        const city = item.city || item.subregion || item.district || 'Warangal';
        const region = item.region || 'Telangana';
        const street = item.street || item.name || '';
        cityName = `${city}, ${region}`;
        formattedAddress = [street, city, region].filter(Boolean).join(', ');
      }

      const inRadius = isWithin60kmOfWarangal(latitude, longitude);

      return {
        cityName: inRadius ? 'Warangal, Telangana' : cityName,
        formattedAddress,
        coords: { lat: latitude, lon: longitude },
        isWarangal: inRadius || isWarangalLocation(cityName),
      };
    }
  } catch (e) {
    console.warn('[DriverBee] Location detection fallback:', e);
  }

  return {
    cityName: 'Warangal, Telangana',
    formattedAddress: 'Hanamkonda, Warangal, Telangana',
    coords: { lat: WARANGAL_CENTER.lat, lon: WARANGAL_CENTER.lon },
    isWarangal: true,
  };
}
