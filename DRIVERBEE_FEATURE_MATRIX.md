# DriverBee — Comprehensive Feature Matrix
**Document:** `DRIVERBEE_FEATURE_MATRIX.md`  
**Date:** November 2026  
**Status:** Approved Master Specification  

### Priority Legend
- **P0 (Critical):** Core ride lifecycle, driver state, matching, live tracking, fare computation, safety.
- **P1 (High):** Earnings dashboard, wallet withdrawals, scheduled dispatch, chat, ratings, KYC.
- **P2 (Medium):** Multi-stop trips, incentives, demand heatmap, fleet management, corporate business.
- **P3 (Future/Intelligence):** AI assistant, demand forecasting, fraud risk scoring, churn analytics.

---

| # | Feature Domain | Existing | Partial | Missing | Backend | Frontend | Database | Admin | Tests | Priority |
|---|---|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|
| **1** | **Ride State Machine** | | ✅ | | `/api/rides`, state validator | Mobile/Web lifecycle steps | `booking_status_history` | Audit view | Unit/E2E | **P0** |
| **2** | **Driver State Machine** | | ✅ | | State transitions & lock | Duty toggle, arriving, trip | `driver_availability` | Fleet status | Unit/E2E | **P0** |
| **3** | **Smart Driver Matching** | | ✅ | | Multi-factor ranker | Incoming dispatch modal | Geospatial driver pool | Zone rules | Unit/E2E | **P0** |
| **4** | **Real-Time Location & Tracking** | | ✅ | | Location ingest & publish | Live coordinate emitter | `trip_locations` | Map overview | Unit | **P0** |
| **5** | **Live Map & Navigation** | | | ✅ | Polyline & ETA router | Interactive Map Component | Coordinate cache | Ops monitor | E2E | **P0** |
| **6** | **Smart Ride Booking** | ✅ | | | `/api/bookings` | City, Outstation, One-Way | `bookings` | Order view | Unit | **P0** |
| **7** | **Scheduled Rides Engine** | | ✅ | | Background scheduler cron | Date & Time picker | `scheduled_at`, cron log | Dispatch log | Unit | **P1** |
| **8** | **Multi-Stop Rides** | | | ✅ | Waypoint pricing engine | Multi-stop input field | `ride_stops` table | Route trace | Unit | **P2** |
| **9** | **Centralized Fare Engine** | | ✅ | | Formula pricing calculator | Live fare breakdown card | `pricing_rules` | Rates editor | Unit | **P0** |
| **10** | **Dynamic & Surge Pricing** | | | ✅ | Surge multiplier algorithm | Surge notice badge | `surge_rules` | Surge toggle | Unit | **P1** |
| **11** | **Driver Earnings Dashboard** | | ✅ | | Daily/Weekly/Monthly agg | Earnings screen & breakdown | `driver_earnings` | Payout review| Unit | **P1** |
| **12** | **Driver Wallet & Ledger** | ✅ | | | Idempotent double-entry | Wallet balance & withdraw | `wallets`, `wallet_tx` | Ledger audit | Unit/Stress | **P0** |
| **13** | **Driver Incentives Engine** | | | ✅ | Daily challenge rewarder | Gamified progress tracker | `driver_incentives` | Add incentive| Unit | **P2** |
| **14** | **Driver Demand Heatmap** | | | ✅ | Density zone aggregator | Map heat layer / zones | `demand_zones` | Density map | Unit | **P2** |
| **15** | **Driver KYC & Verification** | ✅ | | | Sharp optimizer, doc store | Multi-doc upload UI | `driver_documents` | Verification UI| Unit | **P1** |
| **16** | **Driver Performance Scoring** | | ✅ | | Performance score calc | Badge & rating summary | `driver_profiles` | Score rules | Unit | **P1** |
| **17** | **Customer Ride Rating** | | ✅ | | Categorized rating submit | Post-ride 5-star modal | `driver_ratings` | Review logs | Unit | **P1** |
| **18** | **Driver Reviews & History** | ✅ | | | Feedback aggregation | Profile rating stats | `reviews` | Mod filter | Unit | **P1** |
| **19** | **In-App Messaging (Chat)** | ✅ | | | `/api/chat` with receipts | Ride-bound chat window | MongoDB / PG | Mod review | Unit | **P1** |
| **20** | **Masked Communication** | | ✅ | | Virtual proxy / WebRTC | Call chauffeur button | `call_sessions` | Call logs | Unit | **P1** |
| **21** | **SOS & Safety Center** | | | ✅ | Emergency broadcast event | Floating SOS button | `safety_events` | Emergency desk| Unit | **P0** |
| **22** | **Trip Sharing Link** | | | ✅ | Secure token link generator| "Share Trip" CTA | `trip_shares` | Public view | Unit | **P1** |
| **23** | **Event Notification System** | ✅ | | | Event-driven outbox | In-app alert modals | `notification_jobs` | Push tester | Unit | **P0** |
| **24** | **Authoritative Payments** | ✅ | | | Razorpay/UPI server verify | Secure checkout sheet | `payment_orders` | Tx refund UI | Unit | **P0** |
| **25** | **Invoices & Receipts** | ✅ | | | Digital receipt breakdown | "View Receipt" modal | `invoices` | PDF export | Unit | **P1** |
| **26** | **Customer Wallet** | ✅ | | | Idempotent wallet balance | Customer wallet modal | `wallets` | Adjustment UI| Unit | **P1** |
| **27** | **Driver Referral System** | | | ✅ | Referral code attribution | "Invite Partner" card | `driver_referrals` | Bonus approval| Unit | **P2** |
| **28** | **Customer Referrals** | | | ✅ | Referral reward worker | "Invite Friends" card | `customer_referrals` | Rules config | Unit | **P2** |
| **29** | **Loyalty Rewards Program** | | | ✅ | Points accrual engine | Loyalty points pill | `loyalty_rewards` | Point catalog| Unit | **P2** |
| **30** | **Corporate DriverBee (B2B)** | | | ✅ | Corporate billing & limits | Corporate admin portal | `corporate_accounts` | B2B billing | Unit | **P2** |
| **31** | **Fleet Operator Management**| | | ✅ | Vehicle-to-driver bindings | Fleet owner console | `fleet_vehicles` | Fleet audit | Unit | **P2** |
| **32** | **Vehicle Maintenance Tracker**| | | ✅ | Maintenance reminder cron | Expiry alert banners | `vehicle_maintenance`| Alert log | Unit | **P2** |
| **33** | **Admin Command Center** | ✅ | | | Live metrics aggregator | Operations dashboard | `admin_audit_logs` | Command Hub | Unit | **P0** |
| **34** | **Admin Live Operations Map** | | | ✅ | Real-time vehicle positions | Interactive ops map | Active session cache| Live feed | Unit | **P1** |
| **35** | **Promo Codes & Coupons** | | ✅ | | Discount voucher validator | "Apply Coupon" input | `promo_codes` | Promo manager| Unit | **P1** |
| **36** | **Fraud Risk Detection** | | | ✅ | Suspicious activity scorer | Review flag indicator | `fraud_flags` | Risk dashboard| Unit | **P2** |
| **37** | **AI DriverBee Assistant** | | | ✅ | NLP booking & support bot | In-app AI chat drawer | `ai_conversations` | Prompt config| Unit | **P3** |
| **38** | **AI Demand Forecasting** | | | ✅ | Predictive volume model | Expected demand chart | `demand_forecasts` | Model metrics| Unit | **P3** |
| **39** | **Driver Churn Analytics** | | | ✅ | Inactivity risk classifier | Churn risk driver list | Churn signals | Action alerts| Unit | **P3** |
| **40** | **Platform Analytics & KPIs** | | ✅ | | Revenue & retention queries | Chart visualizations | Materialized metrics | Metrics export| Unit | **P1** |
| **41** | **Global Search & Filter** | | ✅ | | Multi-table lookup | Search bar & date pickers | Unified indexes | Admin search | Unit | **P1** |
| **42** | **Administrative Audit Trail**| ✅ | | | Structured actor logging | Change history view | `admin_audit_logs` | Audit viewer | Unit | **P0** |
| **43** | **Security & RBAC Enforcement**| ✅ | | | Session tokens & roles | Role-gated views | `roles`, `permissions`| RBAC manager | Unit | **P0** |
