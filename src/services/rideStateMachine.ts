/**
 * DriverBee Authoritative Ride Lifecycle State Machine
 * Validates server-side transitions, prevents impossible transitions, and logs event history.
 */

export type RideState =
  | 'PENDING_APPROVAL'
  | 'REQUESTED'
  | 'SEARCHING_DRIVER'
  | 'DRIVER_ASSIGNED'
  | 'DRIVER_ACCEPTED'
  | 'DRIVER_ARRIVING'
  | 'DRIVER_ARRIVED'
  | 'DRIVER_AT_PICKUP'
  | 'OTP_VERIFIED'
  | 'RIDE_STARTED'
  | 'RIDE_IN_PROGRESS'
  | 'DRIVER_AT_DESTINATION'
  | 'RIDE_COMPLETED'
  | 'PAYMENT_COMPLETED'
  | 'RATED'
  | 'CANCELLED_BY_CUSTOMER'
  | 'CANCELLED_BY_DRIVER'
  | 'EXPIRED'
  | 'NO_DRIVER_FOUND'
  | 'NO_DRIVER_AVAILABLE'
  | 'PAYMENT_FAILED'
  | 'DISPUTED';

// Mapping from legacy status to authoritative RideState
export function normalizeRideState(rawStatus: string): RideState {
  const s = (rawStatus || '').toUpperCase();
  switch (s) {
    case 'PENDING_APPROVAL':
      return 'PENDING_APPROVAL';
    case 'PENDING':
    case 'REQUESTED':
      return 'REQUESTED';
    case 'SEARCHING':
    case 'SEARCHING_DRIVER':
      return 'SEARCHING_DRIVER';
    case 'ASSIGNED':
    case 'DRIVER_ASSIGNED':
      return 'DRIVER_ASSIGNED';
    case 'ACCEPTED':
    case 'DRIVER_ACCEPTED':
      return 'DRIVER_ACCEPTED';
    case 'ARRIVING':
    case 'DRIVER_ARRIVING':
      return 'DRIVER_ARRIVING';
    case 'ARRIVED':
    case 'DRIVER_ARRIVED':
      return 'DRIVER_ARRIVED';
    case 'DRIVER_AT_PICKUP':
      return 'DRIVER_AT_PICKUP';
    case 'OTP_VERIFIED':
      return 'OTP_VERIFIED';
    case 'STARTED':
    case 'RIDE_STARTED':
      return 'RIDE_STARTED';
    case 'ACTIVE':
    case 'IN_PROGRESS':
    case 'ONGOING':
    case 'RIDE_IN_PROGRESS':
      return 'RIDE_IN_PROGRESS';
    case 'DRIVER_AT_DESTINATION':
      return 'DRIVER_AT_DESTINATION';
    case 'COMPLETED':
    case 'RIDE_COMPLETED':
      return 'RIDE_COMPLETED';
    case 'PAID':
    case 'PAYMENT_COMPLETED':
      return 'PAYMENT_COMPLETED';
    case 'RATED':
      return 'RATED';
    case 'CANCELLED':
    case 'CANCELLED_BY_CUSTOMER':
      return 'CANCELLED_BY_CUSTOMER';
    case 'CANCELLED_BY_DRIVER':
      return 'CANCELLED_BY_DRIVER';
    case 'EXPIRED':
      return 'EXPIRED';
    case 'NO_DRIVER_FOUND':
      return 'NO_DRIVER_FOUND';
    case 'NO_DRIVER_AVAILABLE':
      return 'NO_DRIVER_AVAILABLE';
    case 'PAYMENT_FAILED':
      return 'PAYMENT_FAILED';
    case 'DISPUTED':
      return 'DISPUTED';
    default:
      return 'REQUESTED';
  }
}

// Authoritative Allowed Transitions
const ALLOWED_TRANSITIONS: Record<RideState, RideState[]> = {
  PENDING_APPROVAL: ['REQUESTED', 'SEARCHING_DRIVER', 'DRIVER_ASSIGNED', 'CANCELLED_BY_CUSTOMER', 'EXPIRED'],
  REQUESTED: ['SEARCHING_DRIVER', 'DRIVER_ASSIGNED', 'DRIVER_ACCEPTED', 'NO_DRIVER_FOUND', 'NO_DRIVER_AVAILABLE', 'CANCELLED_BY_CUSTOMER', 'EXPIRED'],
  SEARCHING_DRIVER: ['DRIVER_ASSIGNED', 'DRIVER_ACCEPTED', 'NO_DRIVER_FOUND', 'NO_DRIVER_AVAILABLE', 'CANCELLED_BY_CUSTOMER', 'EXPIRED'],
  DRIVER_ASSIGNED: ['DRIVER_ACCEPTED', 'SEARCHING_DRIVER', 'CANCELLED_BY_CUSTOMER', 'CANCELLED_BY_DRIVER', 'EXPIRED', 'NO_DRIVER_FOUND', 'NO_DRIVER_AVAILABLE'],
  DRIVER_ACCEPTED: ['DRIVER_ARRIVING', 'DRIVER_ARRIVED', 'DRIVER_AT_PICKUP', 'OTP_VERIFIED', 'RIDE_STARTED', 'RIDE_IN_PROGRESS', 'CANCELLED_BY_CUSTOMER', 'CANCELLED_BY_DRIVER'],
  DRIVER_ARRIVING: ['DRIVER_ARRIVED', 'DRIVER_AT_PICKUP', 'OTP_VERIFIED', 'RIDE_STARTED', 'RIDE_IN_PROGRESS', 'CANCELLED_BY_CUSTOMER', 'CANCELLED_BY_DRIVER'],
  DRIVER_ARRIVED: ['DRIVER_AT_PICKUP', 'OTP_VERIFIED', 'RIDE_STARTED', 'RIDE_IN_PROGRESS', 'CANCELLED_BY_CUSTOMER', 'CANCELLED_BY_DRIVER'],
  DRIVER_AT_PICKUP: ['OTP_VERIFIED', 'RIDE_STARTED', 'RIDE_IN_PROGRESS', 'CANCELLED_BY_CUSTOMER', 'CANCELLED_BY_DRIVER'],
  OTP_VERIFIED: ['RIDE_STARTED', 'RIDE_IN_PROGRESS', 'CANCELLED_BY_CUSTOMER', 'CANCELLED_BY_DRIVER'],
  RIDE_STARTED: ['RIDE_IN_PROGRESS', 'DRIVER_AT_DESTINATION', 'RIDE_COMPLETED', 'DISPUTED'],
  RIDE_IN_PROGRESS: ['DRIVER_AT_DESTINATION', 'RIDE_COMPLETED', 'DISPUTED'],
  DRIVER_AT_DESTINATION: ['RIDE_COMPLETED', 'PAYMENT_COMPLETED', 'DISPUTED'],
  RIDE_COMPLETED: ['PAYMENT_COMPLETED', 'PAYMENT_FAILED', 'RATED', 'DISPUTED'],
  PAYMENT_COMPLETED: ['RATED', 'DISPUTED'],
  RATED: ['DISPUTED'],
  CANCELLED_BY_CUSTOMER: [],
  CANCELLED_BY_DRIVER: ['SEARCHING_DRIVER'], // Driver cancellation can trigger auto-reassignment
  EXPIRED: ['SEARCHING_DRIVER'],
  NO_DRIVER_FOUND: ['SEARCHING_DRIVER'], // Customer retry
  NO_DRIVER_AVAILABLE: ['SEARCHING_DRIVER'],
  PAYMENT_FAILED: ['PAYMENT_COMPLETED', 'DISPUTED'],
  DISPUTED: ['PAYMENT_COMPLETED', 'RATED'],
};

export interface StateTransitionResult {
  valid: boolean;
  fromState: RideState;
  toState: RideState;
  reason?: string;
}

export function validateRideTransition(fromRaw: string, toRaw: string): StateTransitionResult {
  const fromState = normalizeRideState(fromRaw);
  const toState = normalizeRideState(toRaw);

  if (fromState === toState) {
    return { valid: true, fromState, toState };
  }

  const allowed = ALLOWED_TRANSITIONS[fromState] || [];
  if (allowed.includes(toState)) {
    return { valid: true, fromState, toState };
  }

  return {
    valid: false,
    fromState,
    toState,
    reason: `Illegal state transition from ${fromState} to ${toState}. Allowed transitions: [${allowed.join(', ')}]`,
  };
}

export function isRideActive(state: RideState): boolean {
  return [
    'DRIVER_ACCEPTED',
    'DRIVER_ARRIVING',
    'DRIVER_ARRIVED',
    'RIDE_STARTED',
    'RIDE_IN_PROGRESS',
  ].includes(state);
}

export function isRideTerminated(state: RideState): boolean {
  return [
    'RIDE_COMPLETED',
    'PAYMENT_COMPLETED',
    'RATED',
    'CANCELLED_BY_CUSTOMER',
    'CANCELLED_BY_DRIVER',
    'EXPIRED',
    'NO_DRIVER_FOUND',
  ].includes(state);
}
