import { ObjectId } from 'mongodb';

export type UserRole = 'customer' | 'admin' | 'driver';

export interface ProfileDoc {
  _id?: ObjectId | string;
  id: string; // Preserves UUID / Firebase UID compatibility
  firebase_uid?: string | null;
  email?: string | null;
  full_name: string | null;
  phone: string | null;
  role: UserRole;
  city: string | null;
  wallet_balance: number;
  avatar_url?: string | null;
  created_at: string;
  updated_at: string;
}

export interface DriverProfileDoc {
  _id?: ObjectId | string;
  id: string; // Preserves driver ID compatibility e.g. 'drv-1' or UUID
  user_id?: string | null;
  name: string;
  phone: string;
  badge: string;
  rating: number;
  trips_count: number;
  is_on_duty: boolean;
  area: string;
  photo_url?: string | null;
  today_earnings: number;
  assigned_booking_id?: string | null;
  current_location?: {
    type: 'Point';
    coordinates: [number, number]; // [longitude, latitude]
  };
  created_at: string;
  updated_at: string;
}

export type DriverDoc = DriverProfileDoc;

export type BookingStatus =
  | 'pending'
  | 'assigned'
  | 'accepted'
  | 'active'
  | 'completed'
  | 'cancelled';

export interface BookingDoc {
  _id?: ObjectId | string;
  id: string; // e.g. 'DB-8842'
  created_at: string;
  customer_id?: string | null;
  customer_name: string;
  customer_phone?: string | null;
  customer_email?: string | null;
  trip_type: 'city' | 'outside' | 'intercity' | 'oneway';
  duration: number;
  schedule_type: 'now' | 'later';
  scheduled_date?: string | null;
  scheduled_time?: string | null;
  transmission: 'automatic' | 'manual';
  car_model?: string | null;
  car_plate?: string | null;
  for_whom?: string | null;
  area?: string | null;
  pickup_address?: string | null;
  drop_address?: string | null;
  estimated_fare: number;
  status: BookingStatus;
  assigned_driver_id?: string | null;
  assigned_driver_name?: string | null;
  assigned_driver_phone?: string | null;
  notes?: string | null;
  completed_at?: string | null;
  accepted_at?: string | null;
  accepted_by?: string | null;
  rejected_at?: string | null;
  rejected_by?: string | null;
  rejection_reason?: string | null;
  updated_at: string;
}

export interface FamilyMemberDoc {
  _id?: ObjectId | string;
  id: string;
  user_id: string;
  name: string;
  relation: string;
  phone?: string | null;
  created_at: string;
}

export interface WalletTransactionDoc {
  _id?: ObjectId | string;
  id: string;
  user_id: string;
  type: 'credit' | 'debit';
  amount: number;
  description?: string | null;
  booking_id?: string | null;
  idempotency_key?: string | null;
  created_at: string;
}

export type ApplicationStatus =
  | 'PENDING'
  | 'UNDER_REVIEW'
  | 'APPROVED'
  | 'REJECTED'
  | 'RESUBMISSION_REQUIRED';

export interface DriverApplicationDoc {
  _id?: ObjectId | string;
  id: string;
  user_id: string;
  full_name: string;
  phone: string;
  email: string;
  dob?: string | null;
  address?: string | null;
  city: string;
  state: string;
  pincode?: string | null;
  experience_years: number;
  vehicle_types: string[];
  service_areas: string;
  languages: string[];
  drive_customer_cars: boolean;
  has_own_vehicle: boolean;
  vehicle_details?: any;
  emergency_contact?: string | null;
  availability_status: 'AVAILABLE' | 'UNAVAILABLE';
  status: ApplicationStatus;
  rejection_reason?: string | null;
  submitted_at: string;
  reviewed_at?: string | null;
  reviewed_by?: string | null;
  created_at: string;
  updated_at: string;
  documents?: DriverDocumentDoc[];
}

export interface DriverDocumentDoc {
  _id?: ObjectId | string;
  id: string;
  driver_application_id: string;
  document_type: 'AADHAAR' | 'PAN' | 'DRIVING_LICENSE';
  storage_path: string;
  thumbnail_path?: string | null;
  original_filename?: string | null;
  mime_type: string;
  file_size: number;
  width?: number | null;
  height?: number | null;
  document_number_masked?: string | null;
  verification_status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'RESUBMISSION_REQUIRED';
  rejection_note?: string | null;
  uploaded_at: string;
  verified_at?: string | null;
  verified_by?: string | null;
  created_at: string;
  updated_at: string;
  signed_url?: string;
  thumbnail_url?: string;
}

export interface DocumentAccessLogDoc {
  _id?: ObjectId | string;
  id: string;
  admin_user_id: string;
  document_id: string;
  action: 'VIEW' | 'DOWNLOAD';
  ip_address?: string | null;
  user_agent?: string | null;
  accessed_at: string;
}

export interface WhatsAppNotificationDoc {
  _id?: ObjectId | string;
  id: string;
  booking_id?: string | null;
  recipient_phone: string;
  message_type: string;
  provider_message_id?: string | null;
  status: 'sent' | 'delivered' | 'failed' | 'received' | 'processed';
  payload?: any;
  error_message?: string | null;
  sent_at?: string | null;
  created_at: string;
  updated_at: string;
}

// ─────────────────────────────────────────────────────────────────────────────
// CHAT SYSTEM MODELS (MongoDB High-Volume Store)
// ─────────────────────────────────────────────────────────────────────────────
export interface ConversationDoc {
  _id?: ObjectId | string;
  id: string;
  booking_id?: string | null;
  conversation_type: 'booking' | 'support';
  participants: Array<{
    user_id: string;
    role: 'customer' | 'driver' | 'admin';
    name: string;
  }>;
  last_message?: {
    id: string;
    sender_id: string;
    text: string;
    created_at: string;
  } | null;
  unread_counts: Record<string, number>;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface MessageDoc {
  _id?: ObjectId | string;
  id: string;
  conversation_id: string;
  booking_id?: string | null;
  sender_id: string;
  recipient_id?: string | null;
  message_type: 'text' | 'image' | 'location' | 'system';
  content: string;
  attachments?: Array<{
    file_name: string;
    file_url: string;
    mime_type: string;
    size: number;
  }>;
  status: 'sent' | 'delivered' | 'read';
  created_at: string;
}

export interface MessageReceiptDoc {
  _id?: ObjectId | string;
  id: string;
  message_id: string;
  conversation_id: string;
  user_id: string;
  status: 'delivered' | 'read';
  timestamp: string;
}

export interface TypingStatusDoc {
  _id?: ObjectId | string;
  conversation_id: string;
  user_id: string;
  is_typing: boolean;
  updated_at: string;
}

export interface ChatAttachmentDoc {
  _id?: ObjectId | string;
  id: string;
  message_id: string;
  uploader_id: string;
  file_path: string;
  file_size: number;
  mime_type: string;
  created_at: string;
}

// ─────────────────────────────────────────────────────────────────────────────
// CALLS SYSTEM MODELS (MongoDB Call Metadata)
// ─────────────────────────────────────────────────────────────────────────────
export type CallStatus =
  | 'initiating'
  | 'ringing'
  | 'connected'
  | 'ended'
  | 'missed'
  | 'rejected'
  | 'failed';

export interface CallSessionDoc {
  _id?: ObjectId | string;
  id: string;
  booking_id?: string | null;
  caller_id: string;
  receiver_id: string;
  call_type: 'voice' | 'video';
  status: CallStatus;
  started_at: string;
  connected_at?: string | null;
  ended_at?: string | null;
  duration_seconds: number;
  provider_call_id?: string | null;
  end_reason?: string | null;
  created_at: string;
  updated_at: string;
}

export interface CallEventDoc {
  _id?: ObjectId | string;
  id: string;
  call_session_id: string;
  event_type: 'offer' | 'answer' | 'ice_candidate' | 'state_change';
  payload: any;
  timestamp: string;
}

export interface CallQualityMetricDoc {
  _id?: ObjectId | string;
  id: string;
  call_session_id: string;
  packet_loss: number;
  jitter_ms: number;
  round_trip_time_ms: number;
  audio_bitrate: number;
  timestamp: string;
}

export interface CallAccessLogDoc {
  _id?: ObjectId | string;
  id: string;
  call_session_id: string;
  user_id: string;
  action: 'initiate' | 'join' | 'leave';
  ip_address?: string | null;
  timestamp: string;
}

// ─────────────────────────────────────────────────────────────────────────────
// OPERATIONAL COLLECTIONS (MongoDB)
// ─────────────────────────────────────────────────────────────────────────────
export interface UserActivityEventDoc {
  _id?: ObjectId | string;
  id: string;
  user_id: string;
  event_name: string;
  metadata?: any;
  ip_address?: string | null;
  timestamp: string;
}

export interface DeviceTokenDoc {
  _id?: ObjectId | string;
  id: string;
  user_id: string;
  device_type: 'android' | 'ios' | 'web';
  push_token: string;
  is_active: boolean;
  updated_at: string;
}

export interface RealtimePresenceDoc {
  _id?: ObjectId | string;
  user_id: string;
  status: 'online' | 'offline';
  last_seen: string;
  active_connections: number;
}

export interface SupportConversationMetadataDoc {
  _id?: ObjectId | string;
  conversation_id: string;
  ticket_id?: string | null;
  department: string;
  tags: string[];
  notes?: string | null;
}

export interface IntegrationEventLogDoc {
  _id?: ObjectId | string;
  id: string;
  integration_name: string;
  direction: 'inbound' | 'outbound';
  payload: any;
  response: any;
  success: boolean;
  timestamp: string;
}

