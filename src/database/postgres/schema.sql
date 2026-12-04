-- ============================================================================
-- DriverBee Authoritative PostgreSQL Schema
-- Financial & Transactional Source of Truth
-- ============================================================================

-- 1. EXTENSIONS & MIGRATION TRACKING
CREATE TABLE IF NOT EXISTS _migrations (
  id SERIAL PRIMARY KEY,
  name VARCHAR(255) NOT NULL UNIQUE,
  executed_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 2. ROLES & PERMISSIONS
CREATE TABLE IF NOT EXISTS roles (
  id VARCHAR(50) PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  description TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS permissions (
  id VARCHAR(50) PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  description TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 3. USERS & IDENTITY
CREATE TABLE IF NOT EXISTS users (
  id VARCHAR(64) PRIMARY KEY,
  phone VARCHAR(20) UNIQUE,
  email VARCHAR(255) UNIQUE,
  full_name VARCHAR(150),
  password_hash TEXT,
  google_id VARCHAR(128) UNIQUE,
  avatar_url TEXT,
  referral_code VARCHAR(32) UNIQUE,
  referred_by VARCHAR(64),
  role VARCHAR(50) NOT NULL DEFAULT 'customer',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  is_verified BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_users_phone ON users(phone);
CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
CREATE INDEX IF NOT EXISTS idx_users_role ON users(role);

CREATE TABLE IF NOT EXISTS user_roles (
  user_id VARCHAR(64) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role_id VARCHAR(50) NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id, role_id)
);

CREATE TABLE IF NOT EXISTS customer_profiles (
  id VARCHAR(64) PRIMARY KEY,
  user_id VARCHAR(64) NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  emergency_contact_name VARCHAR(150),
  emergency_contact_phone VARCHAR(20),
  preferred_car_types TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS driver_profiles (
  id VARCHAR(64) PRIMARY KEY,
  user_id VARCHAR(64) NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  badge VARCHAR(50) DEFAULT 'BRONZE',
  rating NUMERIC(3, 2) DEFAULT 5.00,
  trips_count INT DEFAULT 0,
  is_on_duty BOOLEAN DEFAULT FALSE,
  area VARCHAR(100) DEFAULT 'Warangal Tri-City',
  experience_years INT DEFAULT 2,
  vehicle_classes TEXT DEFAULT 'Sedan, SUV, Luxury',
  today_earnings NUMERIC(12, 2) DEFAULT 0.00,
  lifetime_earnings NUMERIC(12, 2) DEFAULT 0.00,
  photo_url TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_driver_profiles_duty ON driver_profiles(is_on_duty);

CREATE TABLE IF NOT EXISTS user_sessions (
  id VARCHAR(64) PRIMARY KEY,
  user_id VARCHAR(64) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL,
  ip_address VARCHAR(50),
  user_agent TEXT,
  expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS refresh_tokens (
  id VARCHAR(64) PRIMARY KEY,
  user_id VARCHAR(64) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  is_revoked BOOLEAN NOT NULL DEFAULT FALSE,
  expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS addresses (
  id VARCHAR(64) PRIMARY KEY,
  user_id VARCHAR(64) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  label VARCHAR(50) DEFAULT 'Home',
  address_line TEXT NOT NULL,
  city VARCHAR(100) NOT NULL,
  state VARCHAR(100),
  postal_code VARCHAR(20),
  latitude NUMERIC(10, 7),
  longitude NUMERIC(10, 7),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS emergency_contacts (
  id VARCHAR(64) PRIMARY KEY,
  user_id VARCHAR(64) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name VARCHAR(150) NOT NULL,
  phone VARCHAR(20) NOT NULL,
  relationship VARCHAR(50),
  is_primary BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS family_members (
  id VARCHAR(64) PRIMARY KEY,
  user_id VARCHAR(64) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name VARCHAR(150) NOT NULL,
  phone VARCHAR(20) NOT NULL,
  relation VARCHAR(50) NOT NULL,
  is_notified_on_trip BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 4. SERVICE CATEGORIES & PRICING RULES
CREATE TABLE IF NOT EXISTS service_categories (
  id VARCHAR(50) PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  code VARCHAR(50) NOT NULL UNIQUE,
  description TEXT,
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS pricing_rules (
  id VARCHAR(64) PRIMARY KEY,
  service_category VARCHAR(50) NOT NULL,
  trip_type VARCHAR(50) NOT NULL,
  base_fare NUMERIC(10, 2) NOT NULL,
  base_hours NUMERIC(5, 2) NOT NULL DEFAULT 2.0,
  per_km_rate NUMERIC(10, 2) NOT NULL DEFAULT 12.0,
  per_hour_rate NUMERIC(10, 2) NOT NULL DEFAULT 150.0,
  night_surcharge_percent NUMERIC(5, 2) NOT NULL DEFAULT 20.0,
  platform_fee_percent NUMERIC(5, 2) NOT NULL DEFAULT 15.0,
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 5. BOOKINGS & TRIPS
CREATE TABLE IF NOT EXISTS bookings (
  id VARCHAR(64) PRIMARY KEY, -- e.g. 'DB-8842'
  customer_id VARCHAR(64) NOT NULL REFERENCES users(id),
  driver_id VARCHAR(64) REFERENCES users(id),
  customer_name VARCHAR(150) NOT NULL,
  customer_phone VARCHAR(20),
  customer_email VARCHAR(255),
  trip_type VARCHAR(50) NOT NULL, -- 'city', 'outside', 'intercity', 'oneway'
  status VARCHAR(50) NOT NULL DEFAULT 'pending', -- 'pending','assigned','accepted','active','completed','cancelled'
  pickup_address TEXT NOT NULL,
  drop_address TEXT,
  pickup_lat NUMERIC(10, 7),
  pickup_lng NUMERIC(10, 7),
  drop_lat NUMERIC(10, 7),
  drop_lng NUMERIC(10, 7),
  pickup_date VARCHAR(20) NOT NULL,
  pickup_time VARCHAR(20) NOT NULL,
  estimated_duration_hours NUMERIC(5, 2) DEFAULT 4.0,
  estimated_distance_km NUMERIC(8, 2) DEFAULT 8.0,
  estimated_duration_minutes INT DEFAULT 25,
  vehicle_category VARCHAR(50) DEFAULT 'sedan',
  car_type VARCHAR(50) DEFAULT 'Manual / Automatic',
  estimated_fare NUMERIC(12, 2) NOT NULL,
  actual_fare NUMERIC(12, 2),
  ride_otp VARCHAR(6),
  otp_verified BOOLEAN DEFAULT FALSE,
  otp_verified_at TIMESTAMP WITH TIME ZONE,
  driver_provider VARCHAR(50) DEFAULT 'driverbee',
  driver_lat NUMERIC(10, 7),
  driver_lng NUMERIC(10, 7),
  driver_eta_minutes INT DEFAULT 8,
  started_at TIMESTAMP WITH TIME ZONE,
  completed_at TIMESTAMP WITH TIME ZONE,
  payment_status VARCHAR(50) NOT NULL DEFAULT 'pending', -- 'pending','paid','failed','refunded'
  payment_method VARCHAR(50) DEFAULT 'cash',
  special_instructions TEXT,
  cancellation_reason TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_bookings_customer ON bookings(customer_id);
CREATE INDEX IF NOT EXISTS idx_bookings_driver ON bookings(driver_id);
CREATE INDEX IF NOT EXISTS idx_bookings_status ON bookings(status);
CREATE INDEX IF NOT EXISTS idx_bookings_created ON bookings(created_at);

CREATE TABLE IF NOT EXISTS booking_status_history (
  id VARCHAR(64) PRIMARY KEY,
  booking_id VARCHAR(64) NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
  from_status VARCHAR(50),
  to_status VARCHAR(50) NOT NULL,
  changed_by VARCHAR(64),
  notes TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS trips (
  id VARCHAR(64) PRIMARY KEY,
  booking_id VARCHAR(64) NOT NULL UNIQUE REFERENCES bookings(id) ON DELETE CASCADE,
  driver_id VARCHAR(64) NOT NULL REFERENCES users(id),
  started_at TIMESTAMP WITH TIME ZONE,
  completed_at TIMESTAMP WITH TIME ZONE,
  start_odometer NUMERIC(10, 2),
  end_odometer NUMERIC(10, 2),
  total_kms NUMERIC(10, 2),
  duration_minutes INT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS trip_locations (
  id VARCHAR(64) PRIMARY KEY,
  trip_id VARCHAR(64) NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  latitude NUMERIC(10, 7) NOT NULL,
  longitude NUMERIC(10, 7) NOT NULL,
  speed NUMERIC(6, 2),
  recorded_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS trip_status_history (
  id VARCHAR(64) PRIMARY KEY,
  trip_id VARCHAR(64) NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  status VARCHAR(50) NOT NULL,
  notes TEXT,
  recorded_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS driver_availability (
  id VARCHAR(64) PRIMARY KEY,
  driver_id VARCHAR(64) NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  is_online BOOLEAN NOT NULL DEFAULT FALSE,
  last_location_lat NUMERIC(10, 7),
  last_location_lng NUMERIC(10, 7),
  last_heartbeat_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS driver_service_areas (
  id VARCHAR(64) PRIMARY KEY,
  driver_id VARCHAR(64) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  city VARCHAR(100) NOT NULL,
  zone_name VARCHAR(100) NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS trusted_drivers (
  id VARCHAR(64) PRIMARY KEY,
  customer_id VARCHAR(64) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  driver_id VARCHAR(64) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  is_preferred BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(customer_id, driver_id)
);

CREATE TABLE IF NOT EXISTS driver_ratings (
  id VARCHAR(64) PRIMARY KEY,
  booking_id VARCHAR(64) NOT NULL UNIQUE REFERENCES bookings(id) ON DELETE CASCADE,
  customer_id VARCHAR(64) NOT NULL REFERENCES users(id),
  driver_id VARCHAR(64) NOT NULL REFERENCES users(id),
  rating INT NOT NULL CHECK (rating >= 1 AND rating <= 5),
  punctuality_rating INT,
  behavior_rating INT,
  driving_skill_rating INT,
  feedback TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS reviews (
  id VARCHAR(64) PRIMARY KEY,
  booking_id VARCHAR(64) NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
  reviewer_id VARCHAR(64) NOT NULL REFERENCES users(id),
  reviewee_id VARCHAR(64) NOT NULL REFERENCES users(id),
  rating INT NOT NULL CHECK (rating >= 1 AND rating <= 5),
  comment TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS cancellations (
  id VARCHAR(64) PRIMARY KEY,
  booking_id VARCHAR(64) NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
  cancelled_by VARCHAR(64) NOT NULL REFERENCES users(id),
  reason TEXT NOT NULL,
  fee_applied NUMERIC(10, 2) DEFAULT 0.00,
  refund_initiated BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS support_tickets (
  id VARCHAR(64) PRIMARY KEY,
  ticket_number VARCHAR(50) NOT NULL UNIQUE,
  user_id VARCHAR(64) NOT NULL REFERENCES users(id),
  booking_id VARCHAR(64) REFERENCES bookings(id),
  subject VARCHAR(200) NOT NULL,
  status VARCHAR(50) DEFAULT 'open', -- 'open','in_progress','resolved','closed'
  priority VARCHAR(50) DEFAULT 'medium', -- 'low','medium','high','urgent'
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 6. DRIVER VERIFICATION & ONBOARDING
CREATE TABLE IF NOT EXISTS driver_applications (
  id VARCHAR(64) PRIMARY KEY,
  user_id VARCHAR(64) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  full_name VARCHAR(150) NOT NULL,
  phone VARCHAR(20) NOT NULL,
  email VARCHAR(255),
  city VARCHAR(100) NOT NULL,
  state VARCHAR(100) NOT NULL,
  experience_years INT DEFAULT 1,
  vehicle_types TEXT[] DEFAULT ARRAY['Hatchback','Sedan'],
  service_areas TEXT,
  languages TEXT[] DEFAULT ARRAY['Telugu','English'],
  drive_customer_cars BOOLEAN DEFAULT TRUE,
  has_own_vehicle BOOLEAN DEFAULT FALSE,
  vehicle_details JSONB,
  bank_account_number VARCHAR(100),
  bank_ifsc VARCHAR(50),
  upi_id VARCHAR(100),
  emergency_contact VARCHAR(50),
  profile_score INT DEFAULT 20,
  status VARCHAR(50) DEFAULT 'APPLICATION_STARTED', -- 'APPLICATION_STARTED','SUBMITTED','UNDER_REVIEW','DOCUMENTS_REQUIRED','APPROVED','REJECTED','SUSPENDED','EXPIRED'
  rejection_reason TEXT,
  reviewed_by VARCHAR(64),
  reviewed_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS driver_documents (
  id VARCHAR(64) PRIMARY KEY,
  driver_id VARCHAR(64) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  document_type VARCHAR(50) NOT NULL, -- 'aadhaar','pan','driving_license','vehicle_rc','insurance','vehicle_photos','police_clearance'
  document_number VARCHAR(100),
  file_path TEXT NOT NULL,
  mime_type VARCHAR(50) DEFAULT 'image/jpeg',
  file_size_bytes BIGINT,
  verification_status VARCHAR(50) NOT NULL DEFAULT 'pending', -- 'pending','verified','rejected','resubmission_required'
  rejection_reason TEXT,
  verified_by VARCHAR(64),
  verified_at TIMESTAMP WITH TIME ZONE,
  expiry_date DATE,
  is_expired BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS driver_verification_checks (
  id VARCHAR(64) PRIMARY KEY,
  driver_id VARCHAR(64) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  check_type VARCHAR(50) NOT NULL,
  provider VARCHAR(50) NOT NULL,
  check_status VARCHAR(50) NOT NULL,
  check_reference VARCHAR(150),
  result_data JSONB,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS driver_approval_history (
  id VARCHAR(64) PRIMARY KEY,
  driver_id VARCHAR(64) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  previous_status VARCHAR(50),
  new_status VARCHAR(50) NOT NULL,
  reviewed_by VARCHAR(64) NOT NULL,
  comments TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 7. FINANCIAL ARCHITECTURE & TRANSACTIONAL LEDGER
CREATE TABLE IF NOT EXISTS payment_orders (
  id VARCHAR(64) PRIMARY KEY,
  user_id VARCHAR(64) NOT NULL REFERENCES users(id),
  booking_id VARCHAR(64) REFERENCES bookings(id),
  amount NUMERIC(12, 2) NOT NULL,
  currency VARCHAR(10) NOT NULL DEFAULT 'INR',
  status VARCHAR(50) NOT NULL DEFAULT 'created', -- 'created','attempted','paid','failed','cancelled'
  gateway_order_id VARCHAR(100) UNIQUE,
  idempotency_key VARCHAR(100) UNIQUE,
  metadata JSONB,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_payment_orders_user ON payment_orders(user_id);
CREATE INDEX IF NOT EXISTS idx_payment_orders_booking ON payment_orders(booking_id);

CREATE TABLE IF NOT EXISTS payments (
  id VARCHAR(64) PRIMARY KEY,
  order_id VARCHAR(64) NOT NULL REFERENCES payment_orders(id),
  booking_id VARCHAR(64) REFERENCES bookings(id),
  user_id VARCHAR(64) NOT NULL REFERENCES users(id),
  amount NUMERIC(12, 2) NOT NULL,
  currency VARCHAR(10) NOT NULL DEFAULT 'INR',
  status VARCHAR(50) NOT NULL, -- 'success','failed','pending','refunded','partially_refunded'
  gateway_payment_id VARCHAR(100) UNIQUE,
  payment_method VARCHAR(50),
  gateway_signature TEXT,
  metadata JSONB,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_payments_order ON payments(order_id);
CREATE INDEX IF NOT EXISTS idx_payments_status ON payments(status);

CREATE TABLE IF NOT EXISTS payment_attempts (
  id VARCHAR(64) PRIMARY KEY,
  order_id VARCHAR(64) NOT NULL REFERENCES payment_orders(id) ON DELETE CASCADE,
  attempt_number INT NOT NULL DEFAULT 1,
  status VARCHAR(50) NOT NULL,
  error_code VARCHAR(100),
  error_message TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS refunds (
  id VARCHAR(64) PRIMARY KEY,
  payment_id VARCHAR(64) REFERENCES payments(id),
  booking_id VARCHAR(64) REFERENCES bookings(id),
  amount NUMERIC(12, 2) NOT NULL,
  reason TEXT NOT NULL,
  status VARCHAR(50) NOT NULL DEFAULT 'pending', -- 'pending','processed','failed'
  gateway_refund_id VARCHAR(100) UNIQUE,
  idempotency_key VARCHAR(100) UNIQUE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS wallets (
  id VARCHAR(64) PRIMARY KEY,
  user_id VARCHAR(64) NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  balance NUMERIC(12, 2) NOT NULL DEFAULT 0.00 CHECK (balance >= 0.00),
  currency VARCHAR(10) NOT NULL DEFAULT 'INR',
  is_frozen BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_wallets_user ON wallets(user_id);

CREATE TABLE IF NOT EXISTS wallet_transactions (
  id VARCHAR(64) PRIMARY KEY,
  wallet_id VARCHAR(64) NOT NULL REFERENCES wallets(id) ON DELETE CASCADE,
  user_id VARCHAR(64) NOT NULL REFERENCES users(id),
  booking_id VARCHAR(64) REFERENCES bookings(id),
  amount NUMERIC(12, 2) NOT NULL,
  transaction_type VARCHAR(20) NOT NULL, -- 'credit' or 'debit'
  category VARCHAR(50) NOT NULL, -- 'trip_earning','trip_fare','top_up','payout','refund','commission'
  balance_after NUMERIC(12, 2) NOT NULL,
  idempotency_key VARCHAR(100) UNIQUE,
  description TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_wallet_tx_wallet ON wallet_transactions(wallet_id);
CREATE INDEX IF NOT EXISTS idx_wallet_tx_user ON wallet_transactions(user_id);
CREATE INDEX IF NOT EXISTS idx_wallet_tx_idem ON wallet_transactions(idempotency_key);

CREATE TABLE IF NOT EXISTS commissions (
  id VARCHAR(64) PRIMARY KEY,
  booking_id VARCHAR(64) NOT NULL UNIQUE REFERENCES bookings(id) ON DELETE CASCADE,
  total_fare NUMERIC(12, 2) NOT NULL,
  platform_rate NUMERIC(5, 4) NOT NULL DEFAULT 0.1500, -- 15%
  platform_fee NUMERIC(12, 2) NOT NULL,
  driver_rate NUMERIC(5, 4) NOT NULL DEFAULT 0.8500, -- 85%
  driver_amount NUMERIC(12, 2) NOT NULL,
  tax_amount NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
  status VARCHAR(50) NOT NULL DEFAULT 'settled',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS driver_earnings (
  id VARCHAR(64) PRIMARY KEY,
  driver_id VARCHAR(64) NOT NULL REFERENCES users(id),
  booking_id VARCHAR(64) NOT NULL UNIQUE REFERENCES bookings(id) ON DELETE CASCADE,
  gross_fare NUMERIC(12, 2) NOT NULL,
  platform_commission NUMERIC(12, 2) NOT NULL,
  net_earning NUMERIC(12, 2) NOT NULL,
  settled_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  status VARCHAR(50) NOT NULL DEFAULT 'completed',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS driver_payouts (
  id VARCHAR(64) PRIMARY KEY,
  driver_id VARCHAR(64) NOT NULL REFERENCES users(id),
  amount NUMERIC(12, 2) NOT NULL,
  payout_method VARCHAR(50) NOT NULL DEFAULT 'upi', -- 'upi','bank_transfer'
  payout_account VARCHAR(100) NOT NULL,
  status VARCHAR(50) NOT NULL DEFAULT 'requested', -- 'requested','processing','completed','failed'
  gateway_payout_id VARCHAR(100),
  failure_reason TEXT,
  processed_by VARCHAR(64),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS payment_webhook_events (
  id VARCHAR(64) PRIMARY KEY,
  event_id VARCHAR(150) NOT NULL UNIQUE,
  event_type VARCHAR(100) NOT NULL,
  payload JSONB NOT NULL,
  status VARCHAR(50) NOT NULL DEFAULT 'received', -- 'received','processed','failed'
  error_log TEXT,
  processed_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS invoices (
  id VARCHAR(64) PRIMARY KEY,
  booking_id VARCHAR(64) NOT NULL UNIQUE REFERENCES bookings(id) ON DELETE CASCADE,
  customer_id VARCHAR(64) NOT NULL REFERENCES users(id),
  invoice_number VARCHAR(100) NOT NULL UNIQUE,
  total_amount NUMERIC(12, 2) NOT NULL,
  tax_breakdown JSONB,
  pdf_url TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS financial_audit_logs (
  id VARCHAR(64) PRIMARY KEY,
  actor_id VARCHAR(64),
  actor_role VARCHAR(50),
  action VARCHAR(100) NOT NULL,
  target_table VARCHAR(100) NOT NULL,
  target_id VARCHAR(64) NOT NULL,
  before_state JSONB,
  after_state JSONB,
  ip_address VARCHAR(50),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 8. NOTIFICATIONS & PLATFORM MANAGEMENT
CREATE TABLE IF NOT EXISTS notification_jobs (
  id VARCHAR(64) PRIMARY KEY,
  user_id VARCHAR(64) REFERENCES users(id),
  channel VARCHAR(50) NOT NULL, -- 'sms','whatsapp','email','push'
  template_name VARCHAR(100) NOT NULL,
  payload JSONB NOT NULL,
  status VARCHAR(50) NOT NULL DEFAULT 'pending', -- 'pending','sent','failed'
  attempts INT NOT NULL DEFAULT 0,
  next_retry_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS notification_delivery_logs (
  id VARCHAR(64) PRIMARY KEY,
  job_id VARCHAR(64) REFERENCES notification_jobs(id) ON DELETE CASCADE,
  channel VARCHAR(50) NOT NULL,
  recipient VARCHAR(150) NOT NULL,
  provider_message_id VARCHAR(150),
  delivery_status VARCHAR(50) NOT NULL,
  response_body JSONB,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS admin_audit_logs (
  id VARCHAR(64) PRIMARY KEY,
  admin_id VARCHAR(64) NOT NULL REFERENCES users(id),
  action VARCHAR(100) NOT NULL,
  resource_type VARCHAR(100) NOT NULL,
  resource_id VARCHAR(64) NOT NULL,
  details JSONB,
  ip_address VARCHAR(50),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS system_settings (
  key VARCHAR(100) PRIMARY KEY,
  value JSONB NOT NULL,
  description TEXT,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 9. TRANSACTIONAL OUTBOX FOR CROSS-DATABASE RELIABILITY
CREATE TABLE IF NOT EXISTS outbox_events (
  id VARCHAR(64) PRIMARY KEY,
  aggregate_type VARCHAR(100) NOT NULL, -- 'booking','payment','driver_application'
  aggregate_id VARCHAR(64) NOT NULL,
  event_type VARCHAR(100) NOT NULL,
  payload JSONB NOT NULL,
  status VARCHAR(50) NOT NULL DEFAULT 'pending', -- 'pending','published','failed'
  attempts INT NOT NULL DEFAULT 0,
  error_message TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  published_at TIMESTAMP WITH TIME ZONE
);

-- 10. BINARY FILE STORAGE (Zero Cloud Storage Dependency)
CREATE TABLE IF NOT EXISTS stored_files (
  id VARCHAR(64) PRIMARY KEY,
  file_name VARCHAR(255) NOT NULL,
  mime_type VARCHAR(100) NOT NULL DEFAULT 'application/octet-stream',
  file_size BIGINT NOT NULL DEFAULT 0,
  file_bytes BYTEA NOT NULL,
  uploaded_by VARCHAR(64) REFERENCES users(id),
  is_public BOOLEAN NOT NULL DEFAULT FALSE,
  checksum VARCHAR(64),
  metadata JSONB,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_stored_files_uploader ON stored_files(uploaded_by);

-- 11. COMMUNICATION: CHAT CONVERSATIONS & MESSAGES
CREATE TABLE IF NOT EXISTS conversations (
  id VARCHAR(64) PRIMARY KEY,
  booking_id VARCHAR(64) REFERENCES bookings(id) ON DELETE SET NULL,
  created_by VARCHAR(64) REFERENCES users(id),
  title VARCHAR(150),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_conversations_booking ON conversations(booking_id);

CREATE TABLE IF NOT EXISTS conversation_participants (
  conversation_id VARCHAR(64) NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  user_id VARCHAR(64) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role VARCHAR(50) NOT NULL DEFAULT 'participant',
  joined_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (conversation_id, user_id)
);

CREATE TABLE IF NOT EXISTS chat_messages (
  id VARCHAR(64) PRIMARY KEY,
  conversation_id VARCHAR(64) NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  sender_id VARCHAR(64) NOT NULL REFERENCES users(id),
  recipient_id VARCHAR(64) REFERENCES users(id),
  content TEXT NOT NULL,
  message_type VARCHAR(50) NOT NULL DEFAULT 'text', -- 'text', 'image', 'system'
  attachment_id VARCHAR(64) REFERENCES stored_files(id) ON DELETE SET NULL,
  is_delivered BOOLEAN NOT NULL DEFAULT FALSE,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  read_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_chat_messages_conv ON chat_messages(conversation_id, created_at);

CREATE TABLE IF NOT EXISTS chat_message_receipts (
  id VARCHAR(64) PRIMARY KEY,
  message_id VARCHAR(64) NOT NULL REFERENCES chat_messages(id) ON DELETE CASCADE,
  user_id VARCHAR(64) NOT NULL REFERENCES users(id),
  status VARCHAR(50) NOT NULL DEFAULT 'delivered', -- 'delivered', 'read'
  read_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 12. CALL SESSIONS & SIGNALING EVENTS
CREATE TABLE IF NOT EXISTS call_sessions (
  id VARCHAR(64) PRIMARY KEY,
  booking_id VARCHAR(64) REFERENCES bookings(id) ON DELETE SET NULL,
  caller_id VARCHAR(64) NOT NULL REFERENCES users(id),
  receiver_id VARCHAR(64) NOT NULL REFERENCES users(id),
  call_type VARCHAR(50) NOT NULL DEFAULT 'voice', -- 'voice', 'video'
  status VARCHAR(50) NOT NULL DEFAULT 'initiating', -- 'initiating', 'ringing', 'connected', 'ended', 'rejected', 'missed'
  duration_seconds INT DEFAULT 0,
  started_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  ended_at TIMESTAMP WITH TIME ZONE,
  end_reason VARCHAR(100),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_call_sessions_booking ON call_sessions(booking_id);
CREATE INDEX IF NOT EXISTS idx_call_sessions_caller ON call_sessions(caller_id);
CREATE INDEX IF NOT EXISTS idx_call_sessions_receiver ON call_sessions(receiver_id);

CREATE TABLE IF NOT EXISTS call_events (
  id VARCHAR(64) PRIMARY KEY,
  session_id VARCHAR(64) NOT NULL REFERENCES call_sessions(id) ON DELETE CASCADE,
  event_type VARCHAR(100) NOT NULL,
  payload JSONB,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 13. DEFAULT SEED DATA
INSERT INTO roles (id, name, description) VALUES
  ('customer', 'Customer', 'DriverBee Customer booking rides'),
  ('driver', 'Driver', 'DriverBee Verified Chauffeur'),
  ('admin', 'Admin', 'Platform Administrator')
ON CONFLICT (id) DO NOTHING;

INSERT INTO service_categories (id, name, code, description) VALUES
  ('cat_city', 'City Drive', 'city', 'Hourly chauffeur for intra-city trips in your car'),
  ('cat_outside', 'Outstation', 'outside', 'Round-trip and one-way chauffeur for outstation journeys'),
  ('cat_safe_ride', 'Safe Ride Home', 'safe_ride', 'Late night safe return chauffeur after events or parties')
ON CONFLICT (id) DO NOTHING;

INSERT INTO pricing_rules (id, service_category, trip_type, base_fare, base_hours, per_km_rate, per_hour_rate, night_surcharge_percent, platform_fee_percent) VALUES
  ('pr_city_std', 'cat_city', 'city', 299.00, 2.0, 0.0, 149.00, 20.0, 15.0),
  ('pr_outside_std', 'cat_outside', 'outside', 1499.00, 8.0, 12.0, 100.0, 20.0, 15.0),
  ('pr_safe_ride', 'cat_safe_ride', 'city', 399.00, 1.5, 0.0, 199.00, 25.0, 15.0)
ON CONFLICT (id) DO NOTHING;



-- ============================================================================
-- 14. ADVANCED MOBILITY ENGINE & STATE MACHINES (Phase 1 to Phase 5 Extensions)
-- ============================================================================

-- Multi-Stop Rides
CREATE TABLE IF NOT EXISTS ride_stops (
  id VARCHAR(64) PRIMARY KEY,
  booking_id VARCHAR(64) NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
  stop_sequence INT NOT NULL DEFAULT 1,
  address TEXT NOT NULL,
  latitude NUMERIC(10, 7),
  longitude NUMERIC(10, 7),
  status VARCHAR(50) NOT NULL DEFAULT 'pending', -- 'pending','arrived','completed','skipped'
  arrived_at TIMESTAMP WITH TIME ZONE,
  completed_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_ride_stops_booking ON ride_stops(booking_id, stop_sequence);

-- Scheduled Rides
CREATE TABLE IF NOT EXISTS scheduled_rides (
  id VARCHAR(64) PRIMARY KEY,
  booking_id VARCHAR(64) NOT NULL UNIQUE REFERENCES bookings(id) ON DELETE CASCADE,
  customer_id VARCHAR(64) NOT NULL REFERENCES users(id),
  scheduled_for TIMESTAMP WITH TIME ZONE NOT NULL,
  advance_notice_minutes INT NOT NULL DEFAULT 30,
  status VARCHAR(50) NOT NULL DEFAULT 'SCHEDULED', -- 'SCHEDULED','DISPATCHING','ASSIGNED','CANCELLED','COMPLETED'
  reminder_sent_at TIMESTAMP WITH TIME ZONE,
  dispatched_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_scheduled_rides_time ON scheduled_rides(scheduled_for, status);

-- Centralized Fare & Pricing Configurations
CREATE TABLE IF NOT EXISTS pricing_configurations (
  id VARCHAR(64) PRIMARY KEY,
  service_category VARCHAR(50) NOT NULL,
  base_fare NUMERIC(10, 2) NOT NULL DEFAULT 199.00,
  base_distance_km NUMERIC(5, 2) NOT NULL DEFAULT 4.0,
  base_time_minutes INT NOT NULL DEFAULT 30,
  per_km_rate NUMERIC(10, 2) NOT NULL DEFAULT 15.00,
  per_minute_rate NUMERIC(10, 2) NOT NULL DEFAULT 2.00,
  waiting_charge_per_minute NUMERIC(10, 2) NOT NULL DEFAULT 3.00,
  booking_fee NUMERIC(10, 2) NOT NULL DEFAULT 25.00,
  tax_percent NUMERIC(5, 2) NOT NULL DEFAULT 5.00,
  night_surge_multiplier NUMERIC(3, 2) NOT NULL DEFAULT 1.25,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Real-time Demand Zones & Surge Pricing Rules
CREATE TABLE IF NOT EXISTS demand_zones (
  id VARCHAR(64) PRIMARY KEY,
  zone_name VARCHAR(100) NOT NULL,
  state VARCHAR(50) NOT NULL, -- 'Telangana', 'Andhra Pradesh'
  district VARCHAR(100) NOT NULL,
  center_lat NUMERIC(10, 7) NOT NULL,
  center_lng NUMERIC(10, 7) NOT NULL,
  radius_km NUMERIC(5, 2) NOT NULL DEFAULT 10.0,
  demand_level VARCHAR(20) NOT NULL DEFAULT 'MEDIUM', -- 'LOW', 'MEDIUM', 'HIGH', 'SURGE'
  surge_multiplier NUMERIC(3, 2) NOT NULL DEFAULT 1.00,
  active_drivers_count INT DEFAULT 0,
  active_requests_count INT DEFAULT 0,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS surge_rules (
  id VARCHAR(64) PRIMARY KEY,
  zone_id VARCHAR(64) REFERENCES demand_zones(id) ON DELETE CASCADE,
  trigger_type VARCHAR(50) NOT NULL DEFAULT 'demand_ratio', -- 'demand_ratio', 'time_window', 'event', 'weather'
  multiplier NUMERIC(3, 2) NOT NULL DEFAULT 1.2,
  min_demand_supply_ratio NUMERIC(5, 2) DEFAULT 1.5,
  start_time TIME,
  end_time TIME,
  reason VARCHAR(150),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Driver Matching & Dispatch Logs
CREATE TABLE IF NOT EXISTS driver_matching_logs (
  id VARCHAR(64) PRIMARY KEY,
  booking_id VARCHAR(64) NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
  driver_id VARCHAR(64) NOT NULL REFERENCES users(id),
  matching_score NUMERIC(6, 2) NOT NULL,
  distance_km NUMERIC(6, 2) NOT NULL,
  eta_minutes INT NOT NULL,
  driver_rating NUMERIC(3, 2) NOT NULL,
  acceptance_rate NUMERIC(5, 2) NOT NULL,
  rank_order INT NOT NULL DEFAULT 1,
  status VARCHAR(50) NOT NULL DEFAULT 'OFFERED', -- 'OFFERED','ACCEPTED','REJECTED','EXPIRED','CANCELLED'
  offered_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  responded_at TIMESTAMP WITH TIME ZONE
);

CREATE INDEX IF NOT EXISTS idx_driver_matching_booking ON driver_matching_logs(booking_id, status);

-- Driver Performance Metrics
CREATE TABLE IF NOT EXISTS driver_performance_metrics (
  driver_id VARCHAR(64) PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  total_rides_offered INT DEFAULT 0,
  total_rides_accepted INT DEFAULT 0,
  total_rides_completed INT DEFAULT 0,
  total_rides_cancelled INT DEFAULT 0,
  acceptance_rate NUMERIC(5, 2) DEFAULT 95.00,
  cancellation_rate NUMERIC(5, 2) DEFAULT 2.00,
  average_rating NUMERIC(3, 2) DEFAULT 4.90,
  on_time_pickup_rate NUMERIC(5, 2) DEFAULT 98.00,
  safety_score NUMERIC(5, 2) DEFAULT 99.00,
  performance_tier VARCHAR(50) DEFAULT 'PLATINUM', -- 'SILVER', 'GOLD', 'PLATINUM', 'DIAMOND'
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Driver Incentives & Daily Challenges
CREATE TABLE IF NOT EXISTS driver_incentives (
  id VARCHAR(64) PRIMARY KEY,
  driver_id VARCHAR(64) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title VARCHAR(150) NOT NULL,
  incentive_type VARCHAR(50) NOT NULL, -- 'daily_target','peak_hour','weekend_bonus','streak'
  target_rides INT NOT NULL DEFAULT 10,
  completed_rides INT NOT NULL DEFAULT 0,
  reward_amount NUMERIC(10, 2) NOT NULL,
  status VARCHAR(50) NOT NULL DEFAULT 'ACTIVE', -- 'ACTIVE','CLAIMED','EXPIRED'
  valid_from TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  valid_until TIMESTAMP WITH TIME ZONE NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_driver_incentives_driver ON driver_incentives(driver_id, status);

-- Trip Sharing
CREATE TABLE IF NOT EXISTS trip_shares (
  id VARCHAR(64) PRIMARY KEY,
  booking_id VARCHAR(64) NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
  share_token VARCHAR(64) NOT NULL UNIQUE,
  created_by_user_id VARCHAR(64) NOT NULL REFERENCES users(id),
  recipient_phone VARCHAR(20),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_trip_shares_token ON trip_shares(share_token);

-- Safety Center & SOS Events
CREATE TABLE IF NOT EXISTS safety_events (
  id VARCHAR(64) PRIMARY KEY,
  booking_id VARCHAR(64) REFERENCES bookings(id) ON DELETE SET NULL,
  user_id VARCHAR(64) NOT NULL REFERENCES users(id),
  user_role VARCHAR(50) NOT NULL DEFAULT 'customer',
  event_type VARCHAR(50) NOT NULL, -- 'SOS_TRIGGERED', 'ROUTE_DEVIATION', 'LONG_STOP', 'COLLISION_ALERT'
  latitude NUMERIC(10, 7),
  longitude NUMERIC(10, 7),
  status VARCHAR(50) NOT NULL DEFAULT 'OPEN', -- 'OPEN', 'INVESTIGATING', 'RESOLVED', 'FALSE_ALARM'
  emergency_contacts_alerted BOOLEAN NOT NULL DEFAULT FALSE,
  admin_notes TEXT,
  resolved_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_safety_events_status ON safety_events(status, created_at);

-- Categorized Ratings & Reviews
CREATE TABLE IF NOT EXISTS ride_ratings (
  id VARCHAR(64) PRIMARY KEY,
  booking_id VARCHAR(64) NOT NULL UNIQUE REFERENCES bookings(id) ON DELETE CASCADE,
  customer_id VARCHAR(64) NOT NULL REFERENCES users(id),
  driver_id VARCHAR(64) NOT NULL REFERENCES users(id),
  rating INT NOT NULL CHECK (rating >= 1 AND rating <= 5),
  driving_rating INT DEFAULT 5,
  cleanliness_rating INT DEFAULT 5,
  behaviour_rating INT DEFAULT 5,
  safety_rating INT DEFAULT 5,
  comment TEXT,
  tags TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Customer Saved Places
CREATE TABLE IF NOT EXISTS customer_saved_places (
  id VARCHAR(64) PRIMARY KEY,
  user_id VARCHAR(64) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  label VARCHAR(50) NOT NULL, -- 'Home', 'Work', 'Gym', 'Airport', 'Custom'
  custom_name VARCHAR(100),
  address TEXT NOT NULL,
  latitude NUMERIC(10, 7),
  longitude NUMERIC(10, 7),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Fleet Operators & Fleet Vehicles
CREATE TABLE IF NOT EXISTS fleet_operators (
  id VARCHAR(64) PRIMARY KEY,
  user_id VARCHAR(64) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  company_name VARCHAR(150) NOT NULL,
  tax_id VARCHAR(50),
  commission_percentage NUMERIC(5, 2) DEFAULT 12.00,
  status VARCHAR(50) DEFAULT 'ACTIVE',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS fleet_vehicles (
  id VARCHAR(64) PRIMARY KEY,
  fleet_operator_id VARCHAR(64) REFERENCES fleet_operators(id) ON DELETE SET NULL,
  assigned_driver_id VARCHAR(64) REFERENCES users(id) ON DELETE SET NULL,
  registration_number VARCHAR(50) NOT NULL UNIQUE,
  make_model VARCHAR(100) NOT NULL,
  category VARCHAR(50) DEFAULT 'Sedan', -- 'Sedan','SUV','Hatchback','Luxury'
  car_category VARCHAR(50) DEFAULT 'Sedan',
  fuel_type VARCHAR(50) DEFAULT 'Petrol/Diesel',
  year INT DEFAULT 2023,
  color VARCHAR(50) DEFAULT 'White',
  capacity INT DEFAULT 4,
  rc_number VARCHAR(100),
  rc_expiry_date DATE,
  insurance_policy_number VARCHAR(100),
  insurance_expiry_date DATE,
  pollution_cert_number VARCHAR(100),
  pollution_expiry_date DATE,
  fitness_cert_expiry_date DATE,
  status VARCHAR(50) DEFAULT 'ACTIVE', -- 'ACTIVE','INACTIVE','MAINTENANCE','SUSPENDED','EXPIRED'
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS vehicle_maintenance_records (
  id VARCHAR(64) PRIMARY KEY,
  vehicle_id VARCHAR(64) NOT NULL REFERENCES fleet_vehicles(id) ON DELETE CASCADE,
  service_type VARCHAR(100) NOT NULL, -- 'TYRE_REPLACEMENT','BRAKE_SERVICE','ENGINE_OIL','GENERAL_MAINTENANCE','PERIODIC_INSPECTION'
  service_category VARCHAR(100) DEFAULT 'GENERAL_MAINTENANCE',
  odometer_reading INT NOT NULL,
  cost NUMERIC(10, 2) NOT NULL DEFAULT 0.00,
  service_date DATE NOT NULL,
  next_service_due_date DATE,
  next_service_odometer INT,
  service_center VARCHAR(150),
  notes TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS vehicle_maintenance_alerts (
  id VARCHAR(64) PRIMARY KEY,
  vehicle_id VARCHAR(64) NOT NULL REFERENCES fleet_vehicles(id) ON DELETE CASCADE,
  alert_type VARCHAR(50) NOT NULL, -- 'INSURANCE_EXPIRING','POLLUTION_EXPIRING','RC_EXPIRING','SERVICE_DUE'
  severity VARCHAR(20) DEFAULT 'WARNING', -- 'WARNING','CRITICAL'
  due_date DATE NOT NULL,
  message TEXT NOT NULL,
  is_resolved BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Corporate Accounts & Corporate Employees
CREATE TABLE IF NOT EXISTS corporate_accounts (
  id VARCHAR(64) PRIMARY KEY,
  company_name VARCHAR(150) NOT NULL,
  billing_email VARCHAR(255) NOT NULL UNIQUE,
  contact_phone VARCHAR(20) NOT NULL,
  credit_limit NUMERIC(12, 2) DEFAULT 100000.00,
  current_balance NUMERIC(12, 2) DEFAULT 0.00,
  billing_cycle VARCHAR(50) DEFAULT 'MONTHLY',
  status VARCHAR(50) DEFAULT 'ACTIVE',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS corporate_employees (
  id VARCHAR(64) PRIMARY KEY,
  corporate_id VARCHAR(64) NOT NULL REFERENCES corporate_accounts(id) ON DELETE CASCADE,
  user_id VARCHAR(64) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  employee_id VARCHAR(50),
  department VARCHAR(100),
  monthly_budget NUMERIC(10, 2) DEFAULT 10000.00,
  spent_this_month NUMERIC(10, 2) DEFAULT 0.00,
  status VARCHAR(50) DEFAULT 'ACTIVE',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Promo Coupons & Loyalty
CREATE TABLE IF NOT EXISTS promo_coupons (
  id VARCHAR(64) PRIMARY KEY,
  code VARCHAR(50) NOT NULL UNIQUE,
  discount_type VARCHAR(20) NOT NULL DEFAULT 'PERCENT', -- 'PERCENT', 'FLAT'
  discount_value NUMERIC(10, 2) NOT NULL,
  max_discount NUMERIC(10, 2),
  min_order_amount NUMERIC(10, 2) DEFAULT 0.00,
  valid_from TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  valid_until TIMESTAMP WITH TIME ZONE NOT NULL,
  usage_limit INT DEFAULT 1000,
  times_used INT DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS loyalty_accounts (
  user_id VARCHAR(64) PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  points_balance INT DEFAULT 0,
  tier VARCHAR(20) DEFAULT 'BRONZE', -- 'BRONZE', 'SILVER', 'GOLD', 'PLATINUM'
  lifetime_points INT DEFAULT 0,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Fraud Detection & Anti-Abuse Alerts
CREATE TABLE IF NOT EXISTS fraud_alerts (
  id VARCHAR(64) PRIMARY KEY,
  user_id VARCHAR(64) REFERENCES users(id) ON DELETE SET NULL,
  booking_id VARCHAR(64) REFERENCES bookings(id) ON DELETE SET NULL,
  fraud_type VARCHAR(100) NOT NULL, -- 'EXCESSIVE_CANCELLATIONS', 'GPS_SPOOFING', 'DUPLICATE_ACCOUNTS', 'DISCOUNT_ABUSE'
  risk_score INT NOT NULL DEFAULT 50, -- 1-100
  evidence JSONB NOT NULL,
  action_taken VARCHAR(100) DEFAULT 'FLAGGED', -- 'FLAGGED', 'WARNING_ISSUED', 'SUSPENDED', 'BLOCKED'
  status VARCHAR(50) DEFAULT 'PENDING_REVIEW', -- 'PENDING_REVIEW', 'CONFIRMED', 'DISMISSED'
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- AI Assistant Conversations
CREATE TABLE IF NOT EXISTS ai_conversations (
  id VARCHAR(64) PRIMARY KEY,
  user_id VARCHAR(64) REFERENCES users(id) ON DELETE CASCADE,
  prompt TEXT NOT NULL,
  ai_intent VARCHAR(100),
  parsed_booking_data JSONB,
  response_text TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Seed Initial Demand Zones for Telangana and Andhra Pradesh
INSERT INTO demand_zones (id, zone_name, state, district, center_lat, center_lng, radius_km, demand_level, surge_multiplier) VALUES
  ('zone_wgl_01', 'Warangal Tri-City Central', 'Telangana', 'Warangal', 17.9689, 79.5941, 15.0, 'HIGH', 1.25),
  ('zone_hyd_01', 'Hitec City & Gachibowli', 'Telangana', 'Hyderabad', 17.4435, 78.3772, 12.0, 'SURGE', 1.40),
  ('zone_hyd_02', 'Secunderabad & Central Hyd', 'Telangana', 'Hyderabad', 17.4399, 78.4983, 10.0, 'MEDIUM', 1.10),
  ('zone_vja_01', 'Vijayawada MG Road & Benz Circle', 'Andhra Pradesh', 'NTR', 16.5062, 80.6480, 10.0, 'HIGH', 1.20),
  ('zone_vskp_01', 'Visakhapatnam Beach Road & Siripuram', 'Andhra Pradesh', 'Visakhapatnam', 17.7231, 83.3212, 14.0, 'HIGH', 1.25),
  ('zone_tir_01', 'Tirupati Alipiri & Bus Station', 'Andhra Pradesh', 'Tirupati', 13.6288, 79.4192, 8.0, 'MEDIUM', 1.15)
ON CONFLICT (id) DO NOTHING;

-- Seed Default Pricing Configurations
INSERT INTO pricing_configurations (id, service_category, base_fare, base_distance_km, base_time_minutes, per_km_rate, per_minute_rate, waiting_charge_per_minute, booking_fee, tax_percent, night_surge_multiplier) VALUES
  ('price_city', 'city', 199.00, 4.0, 30, 14.00, 2.00, 3.00, 25.00, 5.00, 1.25),
  ('price_outside', 'outside', 1499.00, 50.0, 360, 12.00, 1.50, 2.50, 50.00, 5.00, 1.20),
  ('price_safe_ride', 'safe_ride', 299.00, 5.0, 45, 16.00, 2.50, 4.00, 30.00, 5.00, 1.35)
ON CONFLICT (id) DO NOTHING;

-- ============================================================================
-- DRIVERBEE PHASE 3 — MILESTONE 2: B2B CORPORATE MOBILITY PLATFORM SCHEMA
-- ============================================================================

CREATE TABLE IF NOT EXISTS corporate_organizations (
  id VARCHAR(64) PRIMARY KEY,
  name VARCHAR(150) NOT NULL,
  legal_name VARCHAR(200),
  business_email VARCHAR(255) NOT NULL UNIQUE,
  business_phone VARCHAR(20) NOT NULL,
  tax_id VARCHAR(50), -- GSTIN / PAN
  billing_address TEXT,
  billing_contact_name VARCHAR(150),
  billing_contact_phone VARCHAR(20),
  status VARCHAR(50) NOT NULL DEFAULT 'PENDING', -- 'PENDING', 'ACTIVE', 'SUSPENDED', 'CLOSED', 'REJECTED'
  plan_tier VARCHAR(50) NOT NULL DEFAULT 'BUSINESS', -- 'STARTER', 'BUSINESS', 'ENTERPRISE'
  monthly_spending_limit NUMERIC(12, 2) DEFAULT 100000.00,
  current_spend NUMERIC(12, 2) DEFAULT 0.00,
  rejection_reason TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS corporate_users (
  id VARCHAR(64) PRIMARY KEY,
  organization_id VARCHAR(64) NOT NULL REFERENCES corporate_organizations(id) ON DELETE CASCADE,
  user_id VARCHAR(64) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role VARCHAR(50) NOT NULL DEFAULT 'EMPLOYEE', -- 'OWNER', 'ADMIN', 'TRAVEL_MANAGER', 'FINANCE', 'EMPLOYEE', 'APPROVER'
  status VARCHAR(50) NOT NULL DEFAULT 'ACTIVE', -- 'ACTIVE', 'INACTIVE', 'SUSPENDED'
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS corporate_departments (
  id VARCHAR(64) PRIMARY KEY,
  organization_id VARCHAR(64) NOT NULL REFERENCES corporate_organizations(id) ON DELETE CASCADE,
  name VARCHAR(100) NOT NULL,
  code VARCHAR(50),
  monthly_budget NUMERIC(12, 2) DEFAULT 50000.00,
  current_spend NUMERIC(12, 2) DEFAULT 0.00,
  status VARCHAR(50) NOT NULL DEFAULT 'ACTIVE', -- 'ACTIVE', 'INACTIVE'
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS corporate_cost_centers (
  id VARCHAR(64) PRIMARY KEY,
  organization_id VARCHAR(64) NOT NULL REFERENCES corporate_organizations(id) ON DELETE CASCADE,
  code VARCHAR(50) NOT NULL, -- e.g. 'CC-ENG-001'
  name VARCHAR(100) NOT NULL,
  department_id VARCHAR(64) REFERENCES corporate_departments(id) ON DELETE SET NULL,
  status VARCHAR(50) NOT NULL DEFAULT 'ACTIVE',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS corporate_policies (
  id VARCHAR(64) PRIMARY KEY,
  organization_id VARCHAR(64) NOT NULL REFERENCES corporate_organizations(id) ON DELETE CASCADE,
  name VARCHAR(100) NOT NULL,
  description TEXT,
  max_fare_per_ride NUMERIC(10, 2) DEFAULT 1500.00,
  allowed_categories JSONB DEFAULT '["Hatchback","Sedan","SUV"]',
  allowed_hours_start VARCHAR(10) DEFAULT '06:00',
  allowed_hours_end VARCHAR(10) DEFAULT '23:00',
  allowed_zones JSONB DEFAULT '[]',
  blocked_zones JSONB DEFAULT '[]',
  max_rides_per_day INT DEFAULT 4,
  max_rides_per_month INT DEFAULT 50,
  require_approval_above_fare NUMERIC(10, 2),
  requires_approval_always BOOLEAN DEFAULT false,
  is_default BOOLEAN DEFAULT false,
  status VARCHAR(50) DEFAULT 'ACTIVE',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS corporate_approvals (
  id VARCHAR(64) PRIMARY KEY,
  organization_id VARCHAR(64) NOT NULL REFERENCES corporate_organizations(id) ON DELETE CASCADE,
  booking_id VARCHAR(64) NOT NULL,
  employee_id VARCHAR(64) NOT NULL,
  approver_id VARCHAR(64),
  status VARCHAR(50) NOT NULL DEFAULT 'PENDING_APPROVAL', -- 'PENDING_APPROVAL', 'APPROVED', 'REJECTED', 'EXPIRED', 'CANCELLED'
  estimated_fare NUMERIC(10, 2) NOT NULL,
  policy_reason TEXT,
  rejection_reason TEXT,
  decision_notes TEXT,
  decided_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS corporate_rides (
  id VARCHAR(64) PRIMARY KEY,
  organization_id VARCHAR(64) NOT NULL REFERENCES corporate_organizations(id) ON DELETE CASCADE,
  booking_id VARCHAR(64) NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
  employee_id VARCHAR(64) NOT NULL,
  department_id VARCHAR(64),
  cost_center_id VARCHAR(64),
  policy_id VARCHAR(64),
  approval_id VARCHAR(64),
  gross_fare NUMERIC(10, 2) NOT NULL,
  tax_amount NUMERIC(10, 2) DEFAULT 0.00,
  discount_amount NUMERIC(10, 2) DEFAULT 0.00,
  final_corporate_charge NUMERIC(10, 2) NOT NULL,
  billing_status VARCHAR(50) NOT NULL DEFAULT 'PENDING', -- 'PENDING', 'INVOICED', 'PAID', 'CANCELLED', 'REFUNDED'
  invoice_id VARCHAR(64),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS corporate_invoices (
  id VARCHAR(64) PRIMARY KEY,
  organization_id VARCHAR(64) NOT NULL REFERENCES corporate_organizations(id) ON DELETE CASCADE,
  invoice_number VARCHAR(100) NOT NULL UNIQUE,
  billing_period_start DATE NOT NULL,
  billing_period_end DATE NOT NULL,
  subtotal NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
  tax_amount NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
  discount_amount NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
  total_amount NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
  status VARCHAR(50) NOT NULL DEFAULT 'PENDING', -- 'PENDING', 'PROCESSING', 'PAID', 'OVERDUE', 'CANCELLED', 'REFUNDED'
  due_date DATE NOT NULL,
  paid_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS corporate_invoice_items (
  id VARCHAR(64) PRIMARY KEY,
  invoice_id VARCHAR(64) NOT NULL REFERENCES corporate_invoices(id) ON DELETE CASCADE,
  organization_id VARCHAR(64) NOT NULL,
  ride_id VARCHAR(64) NOT NULL,
  booking_id VARCHAR(64) NOT NULL,
  employee_name VARCHAR(150),
  department_name VARCHAR(100),
  cost_center_code VARCHAR(50),
  pickup_address TEXT,
  drop_address TEXT,
  trip_date DATE,
  vehicle_category VARCHAR(50),
  fare NUMERIC(10, 2) NOT NULL,
  tax NUMERIC(10, 2) NOT NULL DEFAULT 0.00,
  total NUMERIC(10, 2) NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS corporate_audit_logs (
  id VARCHAR(64) PRIMARY KEY,
  organization_id VARCHAR(64) NOT NULL,
  actor_id VARCHAR(64),
  actor_role VARCHAR(50),
  action VARCHAR(100) NOT NULL,
  target_type VARCHAR(100) NOT NULL,
  target_id VARCHAR(64) NOT NULL,
  details JSONB,
  ip_address VARCHAR(50),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS corporate_support_tickets (
  id VARCHAR(64) PRIMARY KEY,
  organization_id VARCHAR(64) NOT NULL,
  user_id VARCHAR(64) NOT NULL,
  category VARCHAR(50) NOT NULL,
  subject VARCHAR(200) NOT NULL,
  description TEXT NOT NULL,
  priority VARCHAR(20) DEFAULT 'MEDIUM',
  status VARCHAR(50) DEFAULT 'OPEN',
  assigned_admin_id VARCHAR(64),
  resolution_notes TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- ============================================================================
-- DRIVERBEE PHASE 3 — MILESTONE 3: AUTHORITATIVE FINANCIAL LEDGER & ADVANCED DISPATCH
-- ============================================================================

CREATE TABLE IF NOT EXISTS authoritative_ledger (
  id VARCHAR(64) PRIMARY KEY,
  booking_id VARCHAR(64) REFERENCES bookings(id) ON DELETE SET NULL,
  organization_id VARCHAR(64) REFERENCES corporate_organizations(id) ON DELETE SET NULL,
  user_id VARCHAR(64) REFERENCES users(id) ON DELETE SET NULL,
  driver_id VARCHAR(64) REFERENCES users(id) ON DELETE SET NULL,
  account_type VARCHAR(50) NOT NULL, -- 'CUSTOMER_ACCOUNTS_RECEIVABLE','DRIVER_ACCOUNTS_PAYABLE','PLATFORM_REVENUE','TAX_LIABILITY','BOOKING_FEE_REVENUE','DISCOUNT_EXPENSE','CORPORATE_ACCOUNTS_RECEIVABLE','REFUND_EXPENSE','WALLET_HOLDING'
  entry_type VARCHAR(50) NOT NULL, -- 'FARE_CHARGE','BOOKING_FEE','TAX','DISCOUNT','PROMOTION','DRIVER_EARNING','DRIVER_COMMISSION','CORPORATE_CHARGE','REFUND','PARTIAL_REFUND','CANCELLATION_FEE','PAYOUT','PAYOUT_REVERSAL','ADJUSTMENT','WALLET_CREDIT','WALLET_DEBIT'
  direction VARCHAR(10) NOT NULL, -- 'DEBIT' or 'CREDIT'
  amount NUMERIC(12, 2) NOT NULL CHECK (amount >= 0.00),
  currency VARCHAR(10) NOT NULL DEFAULT 'INR',
  status VARCHAR(50) NOT NULL DEFAULT 'FINALIZED', -- 'FINALIZED','PENDING','REVERSED'
  idempotency_key VARCHAR(100) UNIQUE,
  reference_id VARCHAR(100),
  period_code VARCHAR(20) NOT NULL DEFAULT '2026-11',
  description TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  finalized_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_ledger_booking ON authoritative_ledger(booking_id);
CREATE INDEX IF NOT EXISTS idx_ledger_period ON authoritative_ledger(period_code);
CREATE INDEX IF NOT EXISTS idx_ledger_entry_type ON authoritative_ledger(entry_type);

CREATE TABLE IF NOT EXISTS financial_accounting_periods (
  id VARCHAR(64) PRIMARY KEY,
  period_code VARCHAR(20) NOT NULL UNIQUE, -- e.g. '2026-11'
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'OPEN', -- 'OPEN','CLOSED'
  closed_at TIMESTAMP WITH TIME ZONE,
  closed_by VARCHAR(64),
  reopened_at TIMESTAMP WITH TIME ZONE,
  reopened_by VARCHAR(64),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS financial_reconciliation_runs (
  id VARCHAR(64) PRIMARY KEY,
  run_type VARCHAR(50) NOT NULL DEFAULT 'AUTOMATED_DAILY',
  total_bookings_checked INT NOT NULL DEFAULT 0,
  total_gmv_checked NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
  balanced_count INT NOT NULL DEFAULT 0,
  exception_count INT NOT NULL DEFAULT 0,
  status VARCHAR(50) NOT NULL DEFAULT 'COMPLETED',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS financial_exceptions (
  id VARCHAR(64) PRIMARY KEY,
  booking_id VARCHAR(64) REFERENCES bookings(id) ON DELETE CASCADE,
  reconciliation_run_id VARCHAR(64) REFERENCES financial_reconciliation_runs(id) ON DELETE SET NULL,
  exception_type VARCHAR(50) NOT NULL, -- 'AMOUNT_MISMATCH','MISSING_LEDGER_ENTRY','DUPLICATE_ENTRY','ORPHAN_PAYMENT','PAYOUT_DISCREPANCY','INVOICE_MISMATCH','OVER_REFUND'
  expected_amount NUMERIC(12, 2),
  actual_amount NUMERIC(12, 2),
  discrepancy_amount NUMERIC(12, 2),
  severity VARCHAR(20) NOT NULL DEFAULT 'MEDIUM', -- 'LOW','MEDIUM','HIGH','CRITICAL'
  status VARCHAR(50) NOT NULL DEFAULT 'OPEN', -- 'OPEN','INVESTIGATING','RESOLVED','IGNORED_WITH_REASON'
  resolution_notes TEXT,
  resolved_by VARCHAR(64),
  resolved_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS dispatch_offers (
  id VARCHAR(64) PRIMARY KEY,
  booking_id VARCHAR(64) NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
  driver_id VARCHAR(64) NOT NULL REFERENCES users(id),
  candidate_rank INT NOT NULL DEFAULT 1,
  matching_score NUMERIC(5, 2) NOT NULL,
  distance_km NUMERIC(6, 2) NOT NULL,
  eta_minutes INT NOT NULL,
  status VARCHAR(50) NOT NULL DEFAULT 'OFFERED', -- 'OFFERED','ACCEPTED','REJECTED','TIMED_OUT','CANCELLED'
  offered_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  responded_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS dispatch_scoring_configs (
  id VARCHAR(64) PRIMARY KEY,
  config_name VARCHAR(100) NOT NULL UNIQUE,
  distance_weight NUMERIC(4, 2) DEFAULT 0.35,
  eta_weight NUMERIC(4, 2) DEFAULT 0.25,
  rating_weight NUMERIC(4, 2) DEFAULT 0.20,
  acceptance_weight NUMERIC(4, 2) DEFAULT 0.15,
  workload_penalty NUMERIC(4, 2) DEFAULT 0.05,
  is_active BOOLEAN DEFAULT true,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS zone_demand_metrics (
  id VARCHAR(64) PRIMARY KEY,
  zone_id VARCHAR(64) NOT NULL,
  zone_name VARCHAR(150) NOT NULL,
  active_requests INT NOT NULL DEFAULT 0,
  available_drivers INT NOT NULL DEFAULT 0,
  demand_supply_ratio NUMERIC(5, 2) NOT NULL DEFAULT 1.00,
  status_level VARCHAR(20) NOT NULL DEFAULT 'NORMAL', -- 'LOW','NORMAL','HIGH','CRITICAL'
  recommended_repositioning TEXT,
  timestamp TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Seed Default Active Period and Dispatch Config
INSERT INTO financial_accounting_periods (id, period_code, start_date, end_date, status)
VALUES ('period_2026_11', '2026-11', '2026-11-01', '2026-11-30', 'OPEN')
ON CONFLICT (period_code) DO NOTHING;

INSERT INTO dispatch_scoring_configs (id, config_name, distance_weight, eta_weight, rating_weight, acceptance_weight, workload_penalty, is_active)
VALUES ('config_default', 'DriverBee Master Dynamic Dispatch', 0.35, 0.25, 0.20, 0.15, 0.05, true)
ON CONFLICT (config_name) DO NOTHING;

-- ============================================================================
-- 15. COMPLETE RIDE-BOOKING EXPERIENCE EXTENSIONS
--     (Vehicle Categories, Scrolling Banners, Referrals, Recent Places, Notifications)
-- ============================================================================

CREATE TABLE IF NOT EXISTS vehicle_categories (
  id VARCHAR(64) PRIMARY KEY,
  code VARCHAR(50) NOT NULL UNIQUE, -- 'bike','auto','sedan','suv'
  name VARCHAR(100) NOT NULL,
  description TEXT,
  icon_name VARCHAR(50) DEFAULT 'car',
  base_fare NUMERIC(10, 2) NOT NULL DEFAULT 199.00,
  per_km_rate NUMERIC(10, 2) NOT NULL DEFAULT 14.00,
  per_minute_rate NUMERIC(10, 2) NOT NULL DEFAULT 2.00,
  per_hour_rate NUMERIC(10, 2) NOT NULL DEFAULT 150.00,
  capacity INT NOT NULL DEFAULT 4,
  eta_offset_min INT NOT NULL DEFAULT 5,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order INT NOT NULL DEFAULT 1,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS promotional_banners (
  id VARCHAR(64) PRIMARY KEY,
  title VARCHAR(150) NOT NULL,
  subtitle TEXT NOT NULL,
  badge_text VARCHAR(60) DEFAULT 'OFFER',
  cta_text VARCHAR(60) DEFAULT 'Explore',
  action_type VARCHAR(50) DEFAULT 'promo', -- 'promo','outstation','referral','service'
  action_target VARCHAR(150),
  bg_color VARCHAR(30) DEFAULT '#FFFBEB',
  accent_color VARCHAR(30) DEFAULT '#D97706',
  image_url TEXT,
  sort_order INT NOT NULL DEFAULT 1,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS referral_configs (
  id VARCHAR(64) PRIMARY KEY,
  referrer_reward NUMERIC(10, 2) NOT NULL DEFAULT 100.00,
  referee_discount NUMERIC(10, 2) NOT NULL DEFAULT 50.00,
  min_rides_required INT NOT NULL DEFAULT 1,
  max_referrals_per_user INT NOT NULL DEFAULT 50,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS referrals (
  id VARCHAR(64) PRIMARY KEY,
  referrer_user_id VARCHAR(64) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  referred_user_id VARCHAR(64) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  referral_code VARCHAR(32) NOT NULL,
  status VARCHAR(40) NOT NULL DEFAULT 'PENDING', -- 'PENDING','COMPLETED','REWARDED'
  reward_amount NUMERIC(10, 2) NOT NULL DEFAULT 100.00,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  completed_at TIMESTAMP WITH TIME ZONE,
  UNIQUE(referred_user_id)
);

CREATE TABLE IF NOT EXISTS recent_locations (
  id VARCHAR(64) PRIMARY KEY,
  user_id VARCHAR(64) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  address TEXT NOT NULL,
  city VARCHAR(100),
  latitude NUMERIC(10, 7),
  longitude NUMERIC(10, 7),
  use_count INT NOT NULL DEFAULT 1,
  last_used_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS in_app_notifications (
  id VARCHAR(64) PRIMARY KEY,
  user_id VARCHAR(64) NOT NULL,
  role VARCHAR(30) NOT NULL DEFAULT 'customer', -- 'customer','driver','admin'
  booking_id VARCHAR(64),
  title VARCHAR(150) NOT NULL,
  message TEXT NOT NULL,
  event_type VARCHAR(60) NOT NULL,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_notifications_user ON in_app_notifications(user_id, created_at);

-- Seed Default Configurable Vehicle Categories
INSERT INTO vehicle_categories (id, code, name, description, icon_name, base_fare, per_km_rate, per_minute_rate, per_hour_rate, capacity, eta_offset_min, is_active, sort_order) VALUES
  ('vcat_bike', 'bike', 'Bike Express', 'Quick solo city commute', 'bike', 39.00, 6.00, 1.00, 75.00, 1, 3, true, 1),
  ('vcat_auto', 'auto', 'Auto Ride', 'Everyday local short trips', 'auto', 59.00, 9.00, 1.25, 99.00, 3, 4, true, 2),
  ('vcat_sedan', 'sedan', 'Sedan Chauffeur', 'Verified driver for sedans & hatchbacks', 'car', 199.00, 14.00, 2.00, 150.00, 4, 6, true, 3),
  ('vcat_suv', 'suv', 'SUV & Family', 'Experienced highway & SUV chauffeurs', 'suv', 299.00, 18.00, 2.50, 199.00, 7, 7, true, 4)
ON CONFLICT (code) DO NOTHING;

-- Seed Default Promotional Banners (Admin Controlled)
INSERT INTO promotional_banners (id, title, subtitle, badge_text, cta_text, action_type, action_target, bg_color, accent_color, sort_order, is_active) VALUES
  ('banner_1', 'Flat ₹50 Off First City Ride', 'Use code BEESAVE50 on city chauffeur rides across Telangana & AP', 'CITY OFFER', 'Apply BEESAVE50', 'promo', 'BEESAVE50', '#FFFBEB', '#D97706', 1, true),
  ('banner_2', 'Outstation Packages from ₹1,500', 'Warangal ⇄ Hyderabad, Vijayawada, Vizag & Tirupati round trips', 'OUTSTATION', 'Book Outstation', 'outstation', 'outside', '#EFF6FF', '#2563EB', 2, true),
  ('banner_3', 'Refer & Earn ₹100 Wallet Cash', 'Invite friends and get ₹100 instantly when they complete their first ride', 'REFER & EARN', 'Invite Friends', 'referral', 'referral', '#ECFDF5', '#059669', 3, true),
  ('banner_4', '24x7 Verified Chauffeurs', '100% Aadhaar & DL background checked drivers with live trip sharing', 'SAFETY FIRST', 'Learn More', 'service', 'city', '#F5F3FF', '#7C3AED', 4, true)
ON CONFLICT (id) DO NOTHING;

-- Seed Default Referral Config
INSERT INTO referral_configs (id, referrer_reward, referee_discount, min_rides_required, max_referrals_per_user, is_active)
VALUES ('ref_cfg_default', 100.00, 50.00, 1, 50, true)
ON CONFLICT (id) DO NOTHING;

-- ============================================================================
-- 16. UBER/RAPIDO NEARBY DRIVER DISPATCH & RIDE REQUEST EXTENSIONS
-- ============================================================================

ALTER TABLE driver_availability ADD COLUMN IF NOT EXISTS is_available BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE driver_availability ADD COLUMN IF NOT EXISTS vehicle_type VARCHAR(50) DEFAULT 'sedan';
ALTER TABLE driver_availability ADD COLUMN IF NOT EXISTS status VARCHAR(30) DEFAULT 'ACTIVE';
ALTER TABLE driver_availability ADD COLUMN IF NOT EXISTS push_token TEXT;

ALTER TABLE bookings ADD COLUMN IF NOT EXISTS dispatch_round INT DEFAULT 1;
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS search_radius_km NUMERIC(6, 2) DEFAULT 2.00;
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS assigned_at TIMESTAMP WITH TIME ZONE;

CREATE INDEX IF NOT EXISTS idx_driver_avail_geo ON driver_availability(is_online, is_available, last_location_lat, last_location_lng);
CREATE INDEX IF NOT EXISTS idx_driver_avail_heartbeat ON driver_availability(last_heartbeat_at);

CREATE TABLE IF NOT EXISTS ride_driver_requests (
  id VARCHAR(64) PRIMARY KEY,
  ride_id VARCHAR(64) NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
  driver_id VARCHAR(64) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status VARCHAR(30) NOT NULL DEFAULT 'PENDING', -- 'PENDING','ACCEPTED','REJECTED','EXPIRED','CANCELLED'
  dispatch_round INT NOT NULL DEFAULT 1,
  distance_km NUMERIC(7, 3) NOT NULL DEFAULT 0.000,
  sent_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
  responded_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(ride_id, driver_id)
);

CREATE INDEX IF NOT EXISTS idx_rdr_ride ON ride_driver_requests(ride_id);
CREATE INDEX IF NOT EXISTS idx_rdr_driver ON ride_driver_requests(driver_id);
CREATE INDEX IF NOT EXISTS idx_rdr_status ON ride_driver_requests(status);
CREATE INDEX IF NOT EXISTS idx_rdr_expires ON ride_driver_requests(expires_at);




