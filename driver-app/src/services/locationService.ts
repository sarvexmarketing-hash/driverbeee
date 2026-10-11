import * as Location from 'expo-location';
import { supabase } from './supabase';

export interface DriverCoordinates {
  latitude: number;
  longitude: number;
  heading?: number | null;
  speed?: number | null;
}

let locationSubscription: Location.LocationSubscription | null = null;

export async function requestDriverLocationPermissions(): Promise<boolean> {
  try {
    const { status: fgStatus } = await Location.requestForegroundPermissionsAsync();
    if (fgStatus !== 'granted') return false;

    const { status: bgStatus } = await Location.requestBackgroundPermissionsAsync();
    return fgStatus === 'granted';
  } catch (e) {
    console.warn('Error requesting driver location permissions:', e);
    return false;
  }
}

export async function startDriverLocationTracking(
  driverId: string,
  onLocationUpdate?: (coords: DriverCoordinates) => void
): Promise<void> {
  const hasPermission = await requestDriverLocationPermissions();
  if (!hasPermission) return;

  if (locationSubscription) {
    locationSubscription.remove();
  }

  locationSubscription = await Location.watchPositionAsync(
    {
      accuracy: Location.Accuracy.High,
      timeInterval: 10000, // 10 seconds
      distanceInterval: 15, // 15 meters
    },
    async (location) => {
      const coords: DriverCoordinates = {
        latitude: location.coords.latitude,
        longitude: location.coords.longitude,
        heading: location.coords.heading,
        speed: location.coords.speed,
      };

      if (onLocationUpdate) {
        onLocationUpdate(coords);
      }

      // Sync position to Supabase backend driver_profiles
      try {
        await supabase
          .from('driver_profiles')
          .update({
            area: `GPS: ${coords.latitude.toFixed(4)}, ${coords.longitude.toFixed(4)}`,
          })
          .eq('id', driverId);
      } catch (err) {
        // Silent update failure fallback
      }
    }
  );
}

export function stopDriverLocationTracking(): void {
  if (locationSubscription) {
    locationSubscription.remove();
    locationSubscription = null;
  }
}
