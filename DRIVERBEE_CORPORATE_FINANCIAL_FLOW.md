# DRIVERBEE PHASE 3 — MILESTONE 2: FINANCIAL FLOW SPECIFICATION
## Corporate Mobility Billing, Driver Settlement & Invoicing

---

## 1. Unified Financial Architecture

Corporate DriverBee unifies enterprise corporate billing with DriverBee's authoritative immutable financial ledger:

```
[Customer / Employee Booking Request]
                 │
                 ▼
     [Authoritative Fare Engine]
     - Base fare + Per km + Duration
     - Applicable Night / Demand Surge
     - 5% GST calculation
                 │
                 ▼
    [Corporate Credit Pre-Check]
    - Verify monthly spending limit
    - Verify employee monthly allowance
                 │
                 ▼
       [Trip In Progress]
                 │
                 ▼
        [Trip Completed]
                 │
  +--------------+--------------+
  │                             │
  ▼                             ▼
[Driver Settlement (85/15)]   [Corporate Ledger Deduction]
- 85% credited to Driver      - Atomic budget deduction
- 15% platform commission     - `corporate_rides` record:
- Recorded in `commissions`     • Gross Fare
  & `wallet_transactions`       • Tax (5% GST)
                                • Corporate Charge
                                • Status: `PENDING`
                                │
                                ▼
                 [Monthly Billing Cycle Closure]
                                │
                                ▼
                 [Consolidated Corporate Invoice]
                 - Unique: `INV-CORP-YYYYMM-XXXX`
                 - Detailed ride line items
                 - Subtotal, Tax breakdown, Total
                 - Due Date: Net 30 days
                 - Exportable to standard CSV
```

---

## 2. Mathematical Consistency

At all stages, financial figures satisfy:

$$\text{Final Corporate Charge} = \text{Gross Fare} + \text{Tax Amount} - \text{Discount Amount}$$

$$\text{Driver Payout} = \text{Gross Fare} \times 0.85$$

$$\text{DriverBee Platform Margin} = \text{Gross Fare} \times 0.15$$

Every financial state transition produces a corresponding immutable row in `corporate_audit_logs` and `corporate_rides`.
