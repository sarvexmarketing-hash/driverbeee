# DRIVERBEE PHASE 3 — MILESTONE 2: B2B CORPORATE MOBILITY AUDIT

**Generated:** 2026-11-26  
**Auditor:** Senior Mobility Platform Architect & Security Engineer  
**Objective:** Transform DriverBee into a multi-tenant, enterprise-grade B2B corporate mobility platform without breaking any existing Phase 1, Phase 2, or Milestone 1 capabilities.

---

## 1. Executive Summary

Milestone 1 established Driver KYC verification, vehicle lifecycle management, Fleet Management 2.0, and automated maintenance alert pipelines with 49/49 automated tests passing.

Milestone 2 addresses the enterprise B2B corporate mobility requirements:
- Multi-tenant corporate organization lifecycle & approval workflow
- Corporate RBAC (OWNER, ADMIN, TRAVEL_MANAGER, FINANCE, EMPLOYEE, APPROVER)
- Department management & Enterprise Cost Centers (e.g. CC-ENG-001)
- Comprehensive ride policy engine (max fare, categories, time windows, geo-fences, frequency)
- Server-side approval workflows with anti-self-approval enforcement
- Atomic corporate budget verification and concurrency protections
- Corporate invoicing engine, line-item billing ledger, and CSV exports
- Dedicated Corporate Portal / Enterprise Dashboard & Customer Mobile App corporate toggle

---

## 2. Existing Reusable Components & Baseline Audit

| Component | Status in Codebase | Reusability in Milestone 2 |
| :--- | :--- | :--- |
| **PostgreSQL Engine & Migrations** (`src/database/postgres/`) | Production-ready (in-memory + PG pool) | Directly extend schema with new corporate tables and relational constraints |
| **Ride State Machine** (`src/services/rideStateMachine.ts`) | Fully tested & active | Reuse core state machine; corporate rides plug in at REQUESTED / DISPATCH |
| **Driver Matching Engine** (`src/services/driverMatchingEngine.ts`) | Fully tested & active | Reuse dispatch engine; driver receives standard trip info without leaking corporate billing data |
| **Fare Engine** (`src/services/fareEngine.ts`, `pricingService.ts`) | Active | Authoritative calculation of base fare, distance, duration, and GST |
| **Payment Service** (`src/services/paymentService.ts`, `invoices`) | Active | Extend to support Corporate Credit Ledger and monthly consolidated invoicing |
| **Authentication & RBAC** (`src/services/authService.ts`) | Active JWT & OTP | Add corporate context and role-based permissions (`organization_id`, corporate roles) |
| **Admin Command Center** (`src/pages/AdminDashboard.tsx`) | Active with corporate tab | Upgrade corporate section to full enterprise organization management |
| **Customer Booking UI** (`BookingModal.tsx`, Mobile HomeScreen) | Active | Add Corporate Ride toggle, cost center selection, and approval status tracker |

---

## 3. Existing Corporate Prototype vs Missing Enterprise Requirements

### Existing Prototype (Phase 1 Baseline)
- `corporate_accounts` table: basic columns (`company_name`, `billing_email`, `contact_phone`, `credit_limit`, `current_balance`, `status`).
- `corporate_employees` table: basic columns (`corporate_id`, `user_id`, `employee_id`, `department`, `monthly_budget`, `spent_this_month`, `status`).
- `api/corporate.ts`: Basic CRUD without RBAC, policies, approval workflows, or invoices.

### Missing Enterprise Capabilities (To Build in Milestone 2)
1. **Corporate Organization Model**:
   - Legal name, GSTIN, PAN, billing address, registered address, tier (`STARTER`, `BUSINESS`, `ENTERPRISE`), status lifecycle (`PENDING`, `ACTIVE`, `SUSPENDED`, `CLOSED`).
2. **Corporate RBAC & Security**:
   - Roles: `OWNER`, `ADMIN`, `TRAVEL_MANAGER`, `FINANCE`, `EMPLOYEE`, `APPROVER`.
   - Multi-tenant tenant isolation: Every query scoped strictly by `organization_id`. Prevent IDOR across tenants.
3. **Corporate Onboarding Pipeline**:
   - `APPLICATION_STARTED` -> `BUSINESS_DETAILS` -> `DOCUMENT_SUBMISSION` -> `UNDER_REVIEW` -> `APPROVED` -> `ACTIVE`.
   - Admin approval, rejection with reason, suspension, reactivation.
4. **Departments & Cost Centers**:
   - Department budgets and spending tracking.
   - Cost centers (`corporate_cost_centers`) for ERP integration (e.g. `CC-ENG-001`, `CC-OPS-002`).
5. **Ride Policy Engine**:
   - Maximum fare per ride (e.g. ₹1,500).
   - Allowed vehicle categories (Hatchback, Sedan, SUV, Luxury).
   - Time window restrictions (e.g. allowed 06:00 to 23:00, blocked night hours without approval).
   - Geo-fencing & office zones.
   - Frequency limits (rides per day/week/month).
6. **Approval Workflow Engine**:
   - `PENDING_APPROVAL`, `APPROVED`, `REJECTED`, `EXPIRED`, `CANCELLED`.
   - Anti-self-approval protection.
   - Concurrency protections against double-approval.
7. **Corporate Billing & Invoicing Ledger**:
   - Atomic budget deduction with lock (prevents negative balances).
   - Line-item invoice generation (`corporate_invoices` & `corporate_invoice_items`).
   - Unique concurrency-safe invoice numbering.
   - CSV export capability.
8. **Corporate UI**:
   - Corporate Enterprise Dashboard for corporate travel managers and admins.
   - Employee portal with Personal vs Corporate ride toggle.
   - Admin Command Center corporate management upgrades.

---

## 4. Database Schema Design (Milestone 2 Extensions)

The following tables will be created/extended in `src/database/postgres/schema.sql`:

1. `corporate_organizations` (extends/replaces `corporate_accounts` with backward-compatible view)
2. `corporate_users` (associates `users.id` with `organization_id` and corporate roles)
3. `corporate_departments` (departments within each organization)
4. `corporate_cost_centers` (ERP cost centers)
5. `corporate_policies` (policy definition & configuration)
6. `corporate_policy_rules` (rules attached to policies)
7. `corporate_approvals` (workflow instances for rides requiring approval)
8. `corporate_budgets` (department and employee budget ledgers)
9. `corporate_rides` (links `bookings.id` to corporate billing metadata)
10. `corporate_invoices` (monthly and ride-level consolidated invoices)
11. `corporate_invoice_items` (individual ride line items on invoices)
12. `corporate_audit_logs` (tamper-evident audit trail of all corporate actions)

---

## 5. Security & Threat Modeling

- **Threat: Cross-Tenant Data Access (IDOR)**
  - *Mitigation:* Enforce `organization_id` in every SQL query. Authorization middleware extracts tenant ID from verified JWT session. Test cross-tenant access attacks explicitly in test suite.
- **Threat: Budget Overrun Race Condition**
  - *Mitigation:* Use atomic PostgreSQL update queries with condition (`balance_used + $fare <= credit_limit` and `spent_this_month + $fare <= monthly_budget`) with `RETURNING` checks.
- **Threat: Duplicate Concurrent Approval**
  - *Mitigation:* Atomic status transition (`UPDATE corporate_approvals SET status = 'APPROVED' WHERE id = $1 AND status = 'PENDING_APPROVAL'`).
- **Threat: Driver Privacy / Corporate Leakage**
  - *Mitigation:* Dispatch payload to driver contains only standard ride details (pickup, drop, customer name, fare); corporate billing metadata is stripped server-side.

---

## 6. Implementation Order

1. **Database Schema & Migrations:** Add corporate entities, indices, and foreign keys.
2. **Corporate Service Layer (`src/services/corporateService.ts`):**
   - Organization CRUD, onboarding, admin approval/suspension.
   - Department & cost center management.
   - Employee invitation, assignment, budget tracking.
   - Policy engine (fare limits, category rules, time windows, zone validation).
   - Approval workflow engine (request, approve, reject, anti-self-approval).
   - Corporate billing ledger & invoice generation (with CSV export).
3. **API Routing (`api/corporate.ts`):** Clean REST endpoints for organizations, employees, departments, policies, approvals, rides, invoices, and reports.
4. **Booking Lifecycle Integration:** Hook corporate validation into `api/bookings.ts` and `src/services/rideStateMachine.ts`.
5. **Corporate Dashboard & UI Integration:**
   - Enterprise corporate dashboard in web frontend.
   - Mobile Customer App corporate ride selection and approval status.
   - Admin Command Center corporate management.
6. **Automated Testing Suite (`tests/phase3/milestone2-corporate.test.mjs`):**
   - Unit, integration, concurrency, security (cross-tenant), and E2E scenarios.
7. **Regression & Full Suite Execution:**
   - Verify 49/49 baseline tests + Milestone 2 tests = 100% green.
