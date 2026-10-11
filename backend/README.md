# DriverBee Unified Backend & APIs

The backend serves as the single source of truth for all client platforms:
1. **Customer Mobile App** (Android + iOS)
2. **Driver Mobile App** (Android + iOS)
3. **Admin Website** (Web)
4. **Customer Website** (Web)

## Architecture
```text
Customer Mobile App (React Native)   Driver Mobile App (React Native)   Admin Website (Vite + React)
            │                                       │                                   │
            └───────────────────────────────┬───────────────────────────────────────────┘
                                            ▼
                           Supabase & Vercel Serverless APIs
                                            │
                                            ▼
                              PostgreSQL Database & Storage
```

## Backend Services & Endpoints
- **Supabase PostgreSQL & Auth**:
  - `public.profiles`: Customer, Driver, and Admin profiles linked to Supabase Auth (`auth.users`) and Firebase UIDs.
  - `public.bookings`: Realtime-published table for ride bookings, dispatches, fares, and statuses.
  - `public.driver_profiles`: Driver ratings, duty states (`is_on_duty`), trips counts, and earnings.
  - `public.driver_applications`: Multi-step KYC applications (`PENDING`, `UNDER_REVIEW`, `APPROVED`, `REJECTED`, `RESUBMISSION_REQUIRED`).
  - `public.driver_documents`: Secure driver KYC verification documents with encrypted storage paths.
  - `public.family_members`: Emergency contacts and passenger safety records.
  - `public.wallet_transactions`: Contactless wallet credits and booking fare debits.
  - `public.document_access_logs`: Audit trail for compliance document views.
  - `public.whatsapp_notifications`: Message audit log for Meta Cloud API integration.
- **Serverless API Routes (`/api`)**:
  - `/api/driver-applications`: Driver KYC submission and status retrieval.
  - `/api/driver-applications/upload-document`: Multi-part KYC image compression and private storage upload.
  - `/api/admin/driver-applications`: Admin application approval, rejection, and 300s TTL signed URL generation.
  - `/api/notify-booking`: Resend email confirmation and notification dispatch.
  - `/api/webhooks/whatsapp`: Meta WhatsApp Cloud API status webhooks and interactive message responses.
