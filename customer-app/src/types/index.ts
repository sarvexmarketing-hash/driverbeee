export type TripType = 'airport' | 'city' | 'outside' | 'intercity' | 'oneway';

export type DurationOption = 1 | 2 | 4 | 6 | 8;

export type ScheduleType = 'now' | 'later';

export type VehicleCategoryCode = 'bike' | 'auto' | 'sedan' | 'suv' | string;

export interface VehicleCategoryItem {
  id: string;
  code: string;
  name: string;
  description?: string;
  icon_name?: string;
  base_fare: number;
  per_km_rate: number;
  per_minute_rate: number;
  per_hour_rate: number;
  capacity: number;
  eta_offset_min: number;
  is_active: boolean;
}

export interface PromoBannerItem {
  id: string;
  title: string;
  subtitle: string;
  badge_text: string;
  cta_text: string;
  action_type: 'promo' | 'outstation' | 'referral' | 'service' | string;
  action_target?: string;
  bg_color?: string;
  accent_color?: string;
  sort_order?: number;
}

export interface SavedPlaceItem {
  id: string;
  label: string;
  custom_name?: string;
  address: string;
  latitude?: number;
  longitude?: number;
}

export interface InAppNotificationItem {
  id: string;
  user_id: string;
  role: string;
  booking_id?: string;
  title: string;
  message: string;
  event_type: string;
  is_read: boolean;
  created_at: string;
}

export interface TripConfig {
  id: TripType;
  title: string;
  subtitle: string;
  popular?: boolean;
}

export interface DurationConfig {
  hours: DurationOption;
  price: number;
  label: string;
  popular?: boolean;
}

export interface BookingState {
  tripType: TripType;
  duration: DurationOption;
  scheduleType: ScheduleType;
  date: string;
  time: string;
  carType: 'sedan' | 'suv' | 'hatchback' | 'luxury';
  vehicleCategory: VehicleCategoryCode;
  transmission: 'manual' | 'automatic';
  passengerType: 'self' | 'family';
  familyMemberName?: string;
  notes?: string;
  pickupAddress?: string;
  pickupLat?: number;
  pickupLng?: number;
  dropAddress?: string;
  dropLat?: number;
  dropLng?: number;
  estimatedDistanceKm?: number;
  estimatedDurationMinutes?: number;
  promoCode?: string;
  outstationMode?: 'district' | 'distance';
  outstationState?: 'telangana' | 'andhra';
  outstationDestinationId?: string;
  outstationDestinationName?: string;
  outstationDistrict?: string;
  outstationDistanceSlabId?: string;
  outstationDistanceRange?: string;
  outstationDays?: number;
  outstationPrice?: number;
  oneWayDays?: number;
  oneWayMode?: 'hours' | 'days';
}

export interface Driver {
  id: string;
  name: string;
  phone?: string;
  rating: number;
  tripsCount: number;
  experienceYears: number;
  languages: string[];
  photo: string;
  badge: string;
  verified: boolean;
  carSpecialty: string;
  vehicleNumber?: string;
  vehicleModel?: string;
  favorite?: boolean;
}

export interface FamilyMember {
  id: string;
  name: string;
  relation: 'Parent' | 'Grandparent' | 'Spouse' | 'Child' | 'Other';
  phone: string;
  emergencyContact: boolean;
  avatar: string;
}

export type BookingStatus =
  | 'pending'
  | 'REQUESTED'
  | 'SEARCHING_DRIVER'
  | 'assigned'
  | 'DRIVER_ASSIGNED'
  | 'accepted'
  | 'DRIVER_ACCEPTED'
  | 'DRIVER_ARRIVING'
  | 'DRIVER_ARRIVED'
  | 'DRIVER_AT_PICKUP'
  | 'OTP_VERIFIED'
  | 'RIDE_STARTED'
  | 'RIDE_IN_PROGRESS'
  | 'DRIVER_AT_DESTINATION'
  | 'active'
  | 'upcoming'
  | 'completed'
  | 'RIDE_COMPLETED'
  | 'PAYMENT_COMPLETED'
  | 'RATED'
  | 'ongoing'
  | 'cancelled'
  | 'CANCELLED_BY_CUSTOMER'
  | 'CANCELLED_BY_DRIVER'
  | 'NO_DRIVER_FOUND'
  | 'NO_DRIVER_AVAILABLE'
  | 'EXPIRED';

export interface BookingRecord {
  id: string;
  date: string;
  time: string;
  tripType: TripType;
  duration: number;
  amount: number;
  driver?: Driver | null;
  status: BookingStatus;
  forWhom: string;
  carName: string;
  vehicleCategory?: string;
  area?: string;
  notes?: string;
  pickupAddress?: string;
  dropAddress?: string;
  pickupLat?: number;
  pickupLng?: number;
  dropLat?: number;
  dropLng?: number;
  driverLat?: number;
  driverLng?: number;
  driverEtaMinutes?: number;
  estimatedDistanceKm?: number;
  estimatedDurationMinutes?: number;
  rideOtp?: string;
  otpVerified?: boolean;
  paymentStatus?: string;
  paymentMethod?: string;
  startedAt?: string;
  completedAt?: string;
  assignedDriverId?: string;
  assignedDriverName?: string;
  assignedDriverPhone?: string;
  dispatch_round?: number;
  search_radius_km?: number;
}

export function formatDisplayDate(dateStr: string): string {
  if (!dateStr) return '';
  const match = dateStr.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (match) {
    const [, year, monthNum, dayNum] = match;
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const month = months[parseInt(monthNum, 10) - 1] || monthNum;
    const day = parseInt(dayNum, 10);
    const shortYear = year.slice(-2);
    return `${day} ${month} ${shortYear}`;
  }
  return dateStr;
}

export function getTimeGreeting(date: Date = new Date()): string {
  const hour = date.getHours();
  if (hour >= 4 && hour < 12) {
    return 'Good Morning';
  } else if (hour >= 12 && hour < 17) {
    return 'Good Afternoon';
  } else {
    return 'Good Evening';
  }
}

export const DEFAULT_DRIVER_NO_PHOTO =
  'https://images.unsplash.com/photo-1633332755192-727a05c4013d?w=200&auto=format&fit=crop&q=80';
