/**
 * Centralized DriverBee Nearby Dispatch Configuration
 * Controlled via environment variables with safe production defaults.
 */

export const DISPATCH_CONFIG = {
  INITIAL_RADIUS_KM: Number(process.env.DISPATCH_INITIAL_RADIUS_KM || 2),
  SECOND_RADIUS_KM: Number(process.env.DISPATCH_SECOND_RADIUS_KM || 4),
  MAX_RADIUS_KM: Number(process.env.DISPATCH_MAX_RADIUS_KM || 6),
  EXTENDED_CITY_RADIUS_KM: Number(process.env.DISPATCH_CITY_FALLBACK_RADIUS_KM || 25),
  REQUEST_TIMEOUT_SECONDS: Number(process.env.DISPATCH_REQUEST_TIMEOUT_SECONDS || 10),
  ROUND_TIMEOUT_SECONDS: Number(process.env.DISPATCH_ROUND_TIMEOUT_SECONDS || 10),
  MAX_DISPATCH_ROUNDS: Number(process.env.DISPATCH_MAX_ROUNDS || 3),
  MAX_DRIVERS_PER_ROUND: Number(process.env.MAX_DRIVERS_PER_ROUND || 10),
  LOCATION_MAX_AGE_SECONDS: Number(process.env.DRIVER_LOCATION_MAX_AGE_SECONDS || 30),
  OUTSTATION_RADIUS_KM: Number(process.env.DISPATCH_OUTSTATION_RADIUS_KM || 50),
  POSTGIS_ENABLED: process.env.POSTGIS_ENABLED === 'true',
} as const;

export interface DispatchRoundSpec {
  round: number;
  radiusKm: number;
  timeoutSeconds: number;
}

export function getDispatchRounds(tripType: string = 'city'): DispatchRoundSpec[] {
  const isOutstation = tripType === 'outside' || tripType === 'intercity';
  const r1 = isOutstation ? Math.max(DISPATCH_CONFIG.INITIAL_RADIUS_KM, 10) : DISPATCH_CONFIG.INITIAL_RADIUS_KM;
  const r2 = isOutstation ? Math.max(DISPATCH_CONFIG.SECOND_RADIUS_KM, 25) : DISPATCH_CONFIG.SECOND_RADIUS_KM;
  const r3 = isOutstation ? DISPATCH_CONFIG.OUTSTATION_RADIUS_KM : DISPATCH_CONFIG.MAX_RADIUS_KM;

  const baseRounds: DispatchRoundSpec[] = [
    { round: 1, radiusKm: r1, timeoutSeconds: DISPATCH_CONFIG.REQUEST_TIMEOUT_SECONDS },
    { round: 2, radiusKm: r2, timeoutSeconds: DISPATCH_CONFIG.ROUND_TIMEOUT_SECONDS },
    { round: 3, radiusKm: r3, timeoutSeconds: Math.max(DISPATCH_CONFIG.ROUND_TIMEOUT_SECONDS, 15) },
  ];

  return baseRounds.slice(0, Math.max(1, DISPATCH_CONFIG.MAX_DISPATCH_ROUNDS));
}

export const DISPATCH_ERROR_CODES = {
  NO_AVAILABLE_DRIVER: 'NO_AVAILABLE_DRIVER',
  RIDE_ALREADY_ASSIGNED: 'RIDE_ALREADY_ASSIGNED',
  REQUEST_EXPIRED: 'REQUEST_EXPIRED',
  REQUEST_ALREADY_HANDLED: 'REQUEST_ALREADY_HANDLED',
  DRIVER_UNAVAILABLE: 'DRIVER_UNAVAILABLE',
  INVALID_RIDE_STATUS: 'INVALID_RIDE_STATUS',
  UNAUTHORIZED_REQUEST: 'UNAUTHORIZED_REQUEST',
  DRIVER_LOCATION_STALE: 'DRIVER_LOCATION_STALE',
  RIDE_CANCELLED: 'RIDE_CANCELLED',
} as const;

export type DispatchErrorCode = (typeof DISPATCH_ERROR_CODES)[keyof typeof DISPATCH_ERROR_CODES];
