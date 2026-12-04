# DRIVERBEE PHASE 3 — MILESTONE 2: ARCHITECTURE SPECIFICATION
## Corporate DriverBee (B2B Mobility Platform)

**Document Version:** 3.2.0  
**Status:** IMPLEMENTED & PRODUCTION READY  
**Test Suite:** 68/68 Automated Tests Passing (Zero Regressions)

---

## 1. Architectural Overview

Corporate DriverBee transforms DriverBee into a multi-tenant enterprise B2B mobility platform. It allows businesses, corporations, institutions, and government bodies across Telangana and Andhra Pradesh to manage chauffeur and driver services with strict travel policy enforcement, budget caps, approval workflows, and centralized monthly billing.

```
+-----------------------------------------------------------------------------------+
|                            CORPORATE CLIENT PORTAL                                |
|  - Enterprise Dashboard      - Department & Cost Centers   - Monthly Invoicing    |
|  - Employee Directory        - Travel Policy Config        - Approval Inbox       |
+-----------------------------------------------------------------------------------+
                                        | (REST / WebSocket)
                                        v
+-----------------------------------------------------------------------------------+
|                        CORPORATE SERVICE LAYER (B2B ENGINE)                       |
|  - Corporate Org Lifecycle   - Policy Engine               - Concurrency Lock     |
|  - Multi-Tenant RBAC         - Approval State Machine      - Invoice Generator    |
+-----------------------------------------------------------------------------------+
                                        |
                 +----------------------+----------------------+
                 |                                             |
                 v                                             v
+---------------------------------+           +---------------------------------+
|   MOBILITY CORE DISPATCH ENGINE |           |   IMMUTABLE FINANCIAL LEDGER    |
|   - Driver Matching & Dispatch  |           |   - Atomic Budget Deduction     |
|   - Ride State Machine          |           |   - 85/15 Chauffeur Payouts     |
|   - Real-time GPS Tracking      |           |   - Line-Item GST Tax Breakdown |
+---------------------------------+           +---------------------------------+
```

---

## 2. Multi-Tenant Organization Hierarchy

Every corporate entity is strictly partitioned by `organization_id`:

```
Corporate Organization (e.g. Kakatiya Tech Solutions Pvt Ltd)
 │
 ├── Corporate Departments (e.g. Engineering, Enterprise Sales, Operations)
 │    │
 │    └── Cost Centers (e.g. CC-ENG-001, CC-SALES-001)
 │
 ├── Corporate Users & RBAC
 │    ├── OWNER (Universal organization administrative control)
 │    ├── ADMIN (Organization configuration, employee setup, policies)
 │    ├── TRAVEL_MANAGER (Trip approvals, policy oversight, reports)
 │    ├── FINANCE (Invoicing, payments, tax reconciliation, CSV export)
 │    ├── APPROVER (Departmental ride approvals)
 │    └── EMPLOYEE (Ride requests, corporate allowance booking)
 │
 ├── Corporate Travel Policies (Category limits, fare ceilings, time windows)
 │
 └── Invoicing & Corporate Billing Ledger
```

---

## 3. Authoritative Corporate Ride Lifecycle

```
[Employee Initiates Corporate Ride]
               │
               ▼
   [Server-Side Policy Check]
   - Category allowed? (Hatchback/Sedan/SUV)
   - Fare <= max policy ceiling?
   - Ride within business hours (06:00 - 23:00)?
               │
      +--------+--------+
      │                 │
 (Compliant)      (Requires Approval)
      │                 │
      │                 ▼
      │         [Approval Request Created: PENDING_APPROVAL]
      │                 │
      │                 ▼
      │         [Manager Approves with Anti-Self-Approval Check]
      │                 │
      +--------◄--------+
               │
               ▼
   [Server-Side Budget Verification]
   - Org credit limit available?
   - Employee monthly budget available?
               │
               ▼
[Ride Dispatched to Driver Matching Engine]
               │
               ▼
[Driver Accepts & Navigates: Chauffeur Privacy Preserved]
               │
               ▼
        [Trip Completed]
               │
               ▼
[Atomic Budget Deduction & Corporate Ledger Entry]
               │
               ▼
[Consolidated Monthly Invoice & GST Line-Item Breakdown]
```

---

## 4. Key Architectural Guarantees

1. **Multi-Tenant Isolation:** Zero data leakage across organizations. Every SQL query filters strictly by verified `organization_id`.
2. **Anti-Self-Approval:** Employees and managers are strictly blocked from approving their own ride requests regardless of administrative rank.
3. **Atomic Financial Safety:** PostgreSQL conditional update operations (`WHERE current_spend + $1 <= monthly_spending_limit`) prevent negative budget race conditions.
4. **Driver Privacy:** Chauffeurs receive clean pickup, destination, and fare information without exposure of confidential corporate account credit data.
