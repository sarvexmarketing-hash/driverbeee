# DRIVERBEE ADVANCED DISPATCH ARCHITECTURE
## Phase 3 — Milestone 3 Production Specification

### 1. Smart Dispatch Engine Overview
The **Advanced Dispatch Engine** (`advancedDispatchService.ts`) replaces legacy single-offer dispatching with a high-throughput, multi-factor scoring algorithm combined with automated waterfall failovers and server-side KYC verification gates.

---

### 2. Multi-Factor Driver Scoring Formulation
Candidates within the search radius (default 15 km) are ranked using configurable weights:

$$\text{Composite Score} = (w_{\text{dist}} \times S_{\text{dist}}) + (w_{\text{rating}} \times S_{\text{rating}}) + (w_{\text{acc}} \times S_{\text{acc}}) + (w_{\text{inc}} \times S_{\text{inc}})$$

Where:
- $S_{\text{dist}} = \max(0, 1 - \frac{\text{distance}}{15.0})$ (Closeness to customer pickup)
- $S_{\text{rating}} = \frac{\text{rating}}{5.0}$ (Historical chauffeur service rating)
- $S_{\text{acc}} = \text{acceptanceRate}$ (Reliability and responsiveness)
- $S_{\text{inc}} = 1.0$ if driver has an active daily incentive target pending, else $0.0$

**Default Configurable Weights**:
- `weight_distance`: $0.40$ (40%)
- `weight_rating`: $0.25$ (25%)
- `weight_acceptance_rate`: $0.20$ (20%)
- `weight_incentive_priority`: $0.15$ (15%)

---

### 3. Server-Side KYC Eligibility Gate
Before any driver is evaluated or offered a trip, the database strictly checks:
```sql
INNER JOIN driver_applications da ON da.user_id = u.id AND da.status = 'APPROVED'
```
Drivers with statuses `SUBMITTED`, `UNDER_REVIEW`, `DOCUMENTS_REQUIRED`, `REJECTED`, or `SUSPENDED` are filtered out server-side. Unverified drivers can never receive or accept trip offers.

---

### 4. Smart Waterfall Failover Flow
```
                          Customer Requests Booking
                                     │
                                     ▼
                    Rank Candidates via Composite Score
                    [ Candidate A, Candidate B, Candidate C ]
                                     │
                                     ▼
                      Dispatch Offer to Candidate A
                           (30-second Timer)
                                     │
                 ┌───────────────────┴───────────────────┐
                 ▼                                       ▼
             ACCEPTED?                             TIMEOUT / REJECTED?
                 │                                       │
                 ▼                                       ▼
        Assign Booking to A                     handleOfferTimeoutOrReject()
        Lock Booking Row                                 │
                                                         ▼
                                                Dispatch Offer to B
                                                (30-second Timer)
                                                         │
                                        ┌────────────────┴────────────────┐
                                        ▼                                 ▼
                                    ACCEPTED?                       TIMEOUT / REJECTED?
                                        │                                 │
                                        ▼                                 ▼
                               Assign Booking to B              Dispatch Offer to C ...
```
