# DriverBee — Comprehensive Codebase & Architecture Audit
**Document:** `DRIVERBEE_CURRENT_STATE.md`  
**Date:** November 2026  
**Status:** Completed Audit  
**Author:** Mobility Platform Engineering Team

---

## 1. Executive Summary

**DriverBee** is an on-demand personal car chauffeur platform operating across Telangana and Andhra Pradesh ("Your Car, Our Driver"). Rather than providing cabs, DriverBee supplies verified professional drivers to operate customers' personal vehicles (sedans, SUVs, luxury automatics/manuals).

The platform consists of:
1. **Customer Web Application (`src/`)**: React 18, Vite, Tailwind CSS.
2. **Customer Mobile Application (`customer-app/`)**: React Native, Expo SDK 52, Android APK / iOS simulator ready.
3. **Driver Partner Mobile Application (`driver-app/`)**: React Native, Expo SDK 52, Android APK / iOS simulator ready.
4. **Backend API (`api/`)**: TypeScript serverless API endpoints running in Vite/Node.js.
5. **Hybrid Storage Layer**:
   - **PostgreSQL** (`src/database/postgres/`): Financial ledger, authoritative bookings, 85/15 commission accounting, driver profiles, wallets, audit logs.
   - **MongoDB** (`src/database/mongodb/`): Real-time chat messages, call signaling sessions, outbox events, document metadata.
   - **Internal File Store (`stored_files`)**: Binary file storage in PostgreSQL bytea, eliminating cloud S3 dependencies.

---

## 2. Existing Features (Audited & Working)

| Domain | Implemented Functionality | Files / Modules |
|---|---|---|
| **Customer Web & Mobile** | Hourly City, Outstation & One-Way booking configurations. Transmission type (Auto/Manual). Date/Time scheduling. | `customer-app/src/screens/HomeScreen.tsx`, `src/components/BookingCard.tsx` |
| **Regional Coverage** | All 33 districts of Telangana and 26 districts of Andhra Pradesh enabled with active dispatch hubs. | `customer-app/src/utils/location.ts`, `customer-app/src/components/LocationModal.tsx` |
| **Rapido/Uber Incoming Dispatch** | 30s countdown bar, vibration patterns, pickup/destination, vehicle info, and driver net earnings (85%). | `driver-app/src/components/IncomingJobModal.tsx` |
| **Driver Acceptance & Assignment** | Atomic transition to `accepted`, row-locking concurrency, immediate customer-side chauffeur assignment card. | `api/bookings.ts`, `bookingRepository.ts` |
| **Financial Ledger & Commissions** | Double-entry wallet ledger with idempotency keys, strict 85% driver / 15% platform commission settlement. | `src/database/postgres/repositories/walletRepository.ts` |
| **Authentication & Profiles** | Indian phone number normalization (+91), OTP verification, user profile synchronization, role protection. | `src/services/authService.ts`, `tests/phone-auth.test.mjs` |
| **Driver Onboarding & KYC** | Multi-step document upload (Aadhaar, DL, PAN), Sharp image compression/exif-stripping, admin approval workflow. | `src/services/driverOnboarding.service.ts`, `api/driver-applications/` |
| **In-App Chat & Calling Foundations** | Realtime SSE polling, conversation model, call signaling tables. | `api/chat.ts`, `api/calls.ts`, `api/realtime.ts` |

---

## 3. Incomplete & Missing Functionality (Gap Analysis)

1. **Granular Ride State Machine**:
   - *Current:* Only uses `pending`, `assigned`, `accepted`, `active`, `completed`, `cancelled`.
   - *Missing:* `REQUESTED` → `SEARCHING_DRIVER` → `DRIVER_ASSIGNED` → `DRIVER_ACCEPTED` → `DRIVER_ARRIVING` → `DRIVER_ARRIVED` → `RIDE_STARTED` → `RIDE_IN_PROGRESS` → `RIDE_COMPLETED` → `PAYMENT_COMPLETED` → `RATED`, plus failure states (`NO_DRIVER_FOUND`, `EXPIRED`, `DISPUTED`).
2. **Driver State Machine**:
   - *Current:* Boolean `is_on_duty` flag.
   - *Missing:* `OFFLINE`, `ONLINE`, `AVAILABLE`, `RIDE_REQUESTED`, `ACCEPTED`, `ARRIVING`, `ARRIVED`, `ON_TRIP`, `COMPLETED`.
3. **Smart Driver Matching Engine**:
   - *Current:* Simple broadcast to all idle on-duty drivers in the zone.
   - *Missing:* Multi-factor ranking algorithm (distance, ETA, rating, acceptance rate, cancellation rate, performance score, current workload), and sequential fallback timer.
4. **Live Map & Real-Time Driver Tracking**:
   - *Current:* Static mock addresses and radar sweep visualization.
   - *Missing:* Live driver GPS coordinate publishing, smooth map polyline routing, driver marker animation, and customer ETA countdown.
5. **Centralized Dynamic & Surge Pricing Engine**:
   - *Current:* Hardcoded duration slabs in `BookingModal`.
   - *Missing:* Formula `(Base + Distance + Time + Waiting + Booking Fee + Taxes) * Surge - Discount`, configurable from the Admin Portal.
6. **Multi-Stop & Scheduled Ride Workers**:
   - *Current:* Scheduled date/time saved in database row.
   - *Missing:* Background dispatcher that triggers matching 30 minutes before scheduled pickup time, and multi-stop waypoint route calculation.
7. **Driver Incentives & Gamification**:
   - *Current:* Flat earnings summary.
   - *Missing:* Daily ride targets (e.g., "Complete 15 rides for ₹500 bonus"), peak-hour multipliers, and performance streak trackers.
8. **Safety Center & SOS**:
   - *Current:* Emergency contact fields in database.
   - *Missing:* Active ride SOS button, 1-click location SMS broadcast to family members, and secure temporary live-trip sharing token (`/track/:token`).
9. **Corporate DriverBee & Fleet Management**:
   - *Missing:* Corporate billing accounts, employee ride policies, fleet owner vehicle-to-driver binding, and vehicle maintenance expiry alerts.
10. **Intelligence & AI Modules**:
    - *Missing:* Natural language booking assistant, demand forecasting, automated fraud detection risk scoring (abnormal cancellations, referral abuse).

---

## 4. Architectural Analysis & Technical Debt

- **State Gating Duplication:** Previously, city filtering was fragmented across multiple components with hardcoded strings. Centralized in `location.ts` but needs uniform service-zone database records.
- **Polling vs WebSockets:** Real-time mobile channel currently polls HTTP every 1.5–2s. While reliable in emulators, high concurrency requires WebSocket/SSE with resilient backoff to minimize device battery and server network overhead.
- **In-Memory Testing vs Production Storage:** Local tests leverage `pg-mem` and `mongodb-memory-server`. While fast, foreign keys and constraints behave differently in `pg-mem` (e.g. unique constraint indexing), requiring defensive upsert patterns.
- **Pricing Logic Spread:** Pricing rules exist in `schema.sql`, `telanganaPricing.ts`, and frontend modal switches. All pricing calculations must pass through a single authoritative backend `pricingEngine.ts`.

---

## 5. Security Audit Findings

| Area | Status | Recommendation |
|---|---|---|
| **SQL Injection** | **Protected** | Parameterized queries (`$1, $2`) used across repositories. |
| **Authentication** | **Protected** | Phone OTP normalized; JWT sessions verified. |
| **IDOR & Role Tampering** | **Partial** | Some PATCH endpoints rely on payload user ID without validating caller session token. Enforce strict authorization middleware. |
| **Data Privacy (PII)** | **Partial** | Driver phone numbers displayed directly on trip cards. Implement virtual masking and in-app WebRTC call proxying. |
| **Financial Ledger** | **Protected** | PostgreSQL transactions with `SELECT ... FOR UPDATE` row-level locks and idempotency keys prevent double debits. |

---

## 6. Recommended Target Architecture

```text
┌─────────────────────────────────────────────────────────────┐
│                 DriverBee Mobility Platform                 │
├──────────────────────────────┬──────────────────────────────┤
│  Customer Mobile (Expo RN)   │   Driver Partner Mobile      │
│  Customer Web (React 18)     │   Admin Command Center       │
├──────────────────────────────┴──────────────────────────────┤
│               API Gateway & Real-Time Dispatch              │
│       - Route Authentication & RBAC Middleware              │
│       - Ride State Machine & Driver State Machine           │
│       - Centralized Fare Calculation & Dynamic Surge Engine │
│       - Smart Driver Ranking & Dispatch Engine              │
│       - Event-Driven Notifications (SSE / WebSockets)       │
├──────────────────────────────┬──────────────────────────────┤
│     PostgreSQL (ACID)        │       MongoDB (Event)        │
│  - Financial Ledger & Wallet │  - In-App Chat Messages      │
│  - Authoritative Bookings    │  - Call Signaling Sessions   │
│  - Users, KYC & Fleets       │  - Real-Time Location Feeds  │
│  - Corporate Accounts & Logs │  - Demand Heatmap Aggregates │
└──────────────────────────────┴──────────────────────────────┘
```
