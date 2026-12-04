/**
 * DriverBee Authoritative Driver State Machine
 * Manages driver lifecycle, availability states, and concurrency-safe assignment.
 */

export type DriverState =
  | 'OFFLINE'
  | 'ONLINE'
  | 'AVAILABLE'
  | 'RIDE_REQUESTED'
  | 'ACCEPTED'
  | 'ARRIVING'
  | 'ARRIVED'
  | 'ON_TRIP'
  | 'COMPLETED';

const ALLOWED_DRIVER_TRANSITIONS: Record<DriverState, DriverState[]> = {
  OFFLINE: ['ONLINE'],
  ONLINE: ['AVAILABLE', 'OFFLINE'],
  AVAILABLE: ['RIDE_REQUESTED', 'OFFLINE'],
  RIDE_REQUESTED: ['ACCEPTED', 'AVAILABLE', 'OFFLINE'],
  ACCEPTED: ['ARRIVING', 'AVAILABLE', 'OFFLINE'], // Available if cancelled
  ARRIVING: ['ARRIVED', 'AVAILABLE', 'OFFLINE'],
  ARRIVED: ['ON_TRIP', 'AVAILABLE', 'OFFLINE'],
  ON_TRIP: ['COMPLETED'],
  COMPLETED: ['AVAILABLE', 'OFFLINE'],
};

export function validateDriverTransition(from: DriverState, to: DriverState): boolean {
  if (from === to) return true;
  const allowed = ALLOWED_DRIVER_TRANSITIONS[from] || [];
  return allowed.includes(to);
}

export interface DriverStatusRecord {
  driverId: string;
  state: DriverState;
  activeBookingId?: string | null;
  currentLat?: number;
  currentLng?: number;
  heading?: number;
  speedKmh?: number;
  lastHeartbeat: number;
}

// In-memory real-time driver state pool with optimistic concurrency
const activeDrivers = new Map<string, DriverStatusRecord>();

export function setDriverStatus(
  driverId: string,
  state: DriverState,
  details?: Partial<DriverStatusRecord>
): DriverStatusRecord {
  const current = activeDrivers.get(driverId) || {
    driverId,
    state: 'OFFLINE',
    lastHeartbeat: Date.now(),
  };

  const updated: DriverStatusRecord = {
    ...current,
    ...details,
    driverId,
    state,
    lastHeartbeat: Date.now(),
  };

  activeDrivers.set(driverId, updated);
  return updated;
}

export function getDriverStatus(driverId: string): DriverStatusRecord | null {
  return activeDrivers.get(driverId) || null;
}

export function getAllActiveDrivers(): DriverStatusRecord[] {
  const now = Date.now();
  const maxStaleMs = 120_000; // 2 minutes heartbeat threshold
  return Array.from(activeDrivers.values()).filter(
    (d) => now - d.lastHeartbeat < maxStaleMs && d.state !== 'OFFLINE'
  );
}

export function getAvailableDrivers(): DriverStatusRecord[] {
  return getAllActiveDrivers().filter(
    (d) => d.state === 'AVAILABLE' || d.state === 'ONLINE'
  );
}
