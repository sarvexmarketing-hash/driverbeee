export type TripType = 'city' | 'outside' | 'intercity' | 'oneway';

export type BookingStatus =
  | 'pending'
  | 'assigned'
  | 'accepted'
  | 'active'
  | 'completed'
  | 'cancelled';

export interface DriverBooking {
  id: string;
  customerName: string;
  customerPhone: string;
  tripType: TripType;
  duration: number;
  date: string;
  time: string;
  scheduleType: 'now' | 'later';
  carModel: string;
  carPlate: string;
  area: string;
  pickupAddress: string;
  destinationAddress?: string;
  estimatedFare: number;
  driverEarnings: number;
  forWhom: string;
  status: BookingStatus;
  notes?: string;
  completedAt?: string;
}

export type ApplicationStatus =
  | 'PENDING'
  | 'UNDER_REVIEW'
  | 'APPROVED'
  | 'REJECTED'
  | 'RESUBMISSION_REQUIRED';

export type DocumentType = 'AADHAAR' | 'PAN' | 'DRIVING_LICENSE';

export interface DriverDocument {
  id?: string;
  type: DocumentType;
  documentNumber: string;
  uri?: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'RESUBMISSION_REQUIRED';
  rejectionNote?: string;
}

export interface DriverApplication {
  id: string;
  userId: string;
  fullName: string;
  phone: string;
  email: string;
  dob: string;
  address: string;
  city: string;
  state: string;
  pincode: string;
  experienceYears: number;
  vehicleTypes: string[];
  serviceAreas: string;
  languages: string[];
  driveCustomerCars: boolean;
  hasOwnVehicle: boolean;
  emergencyContact: string;
  status: ApplicationStatus;
  rejectionReason?: string;
  documents: DriverDocument[];
  submittedAt: string;
}

export interface DriverProfile {
  id: string;
  name: string;
  phone: string;
  badge: string;
  rating: number;
  tripsCount: number;
  isOnDuty: boolean;
  area: string;
  photoUrl: string;
  todayEarnings: number;
  totalEarnings: number;
  acceptanceRate: number;
  currentBookingId?: string | null;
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

export const DEFAULT_DRIVER_NO_PHOTO =
  'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=200&auto=format&fit=crop&q=80';
