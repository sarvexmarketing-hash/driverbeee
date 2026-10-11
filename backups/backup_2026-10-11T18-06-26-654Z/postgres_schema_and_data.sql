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
  car_type VARCHAR(50) DEFAULT 'Manual / Automatic',
  estimated_fare NUMERIC(12, 2) NOT NULL,
  actual_fare NUMERIC(12, 2),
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
CREATE TABLE IF NOT EXISTS driver_documents (
  id VARCHAR(64) PRIMARY KEY,
  driver_id VARCHAR(64) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  document_type VARCHAR(50) NOT NULL, -- 'aadhaar','pan','driving_license','police_clearance'
  document_number VARCHAR(100),
  file_path TEXT NOT NULL,
  mime_type VARCHAR(50) DEFAULT 'image/jpeg',
  file_size_bytes BIGINT,
  verification_status VARCHAR(50) NOT NULL DEFAULT 'pending', -- 'pending','verified','rejected','resubmission_required'
  rejection_reason TEXT,
  verified_by VARCHAR(64),
  verified_at TIMESTAMP WITH TIME ZONE,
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
  payment_id VARCHAR(64) NOT NULL REFERENCES payments(id),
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

CREATE INDEX IF NOT EXISTS idx_outbox_pending ON outbox_events(status, created_at);

-- 10. DEFAULT SEED DATA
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

