# DRIVERBEE AUTHORITATIVE FINANCIAL LEDGER ARCHITECTURE
## Phase 3 — Milestone 3 Production Specification

### 1. Architectural Overview & Source of Truth
The **Authoritative Financial Ledger** (`authoritative_ledger`) serves as the single source of truth for all monetary movements across the DriverBee platform. Prior to Milestone 3, financial calculations (driver earnings, platform commission, GST taxes, customer charges) were calculated ad-hoc across ride completion handlers, wallet balance updates, and corporate ride records. 

Under the Milestone 3 architecture:
1. Every monetary transaction creates an immutable, timestamped double-entry journal entry.
2. Direct balance mutations without an associated ledger journal entry are strictly prohibited.
3. Every journal entry enforces idempotent execution via unique `idempotency_key` constraints.
4. Refunds and adjustments are recorded strictly through compensating credit/debit entries; existing journal records are NEVER modified or deleted.

```
                     CUSTOMER PAYMENT / CORPORATE INVOICE
                                       │
                                       ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                       AUTHORITATIVE LEDGER ENTRY                            │
├───────────────────────────────┬─────────────────────────────────────────────┤
│ Gross Fare                    │ ₹500.00                                     │
│ Platform Booking Fee          │ ₹20.00                                      │
│ GST / Taxes (5%)              │ ₹25.00                                      │
│ Promotional Discount (Contra) │ -₹45.00                                     │
├───────────────────────────────┼─────────────────────────────────────────────┤
│ Net Customer Charge           │ ₹500.00 (DEBIT Customer Accounts Receivable)│
├───────────────────────────────┼─────────────────────────────────────────────┤
│ Driver Chauffeur Payout (85%) │ ₹425.00 (CREDIT Driver Payable Account)     │
│ Platform Commission Fee (15%) │ ₹75.00  (CREDIT Platform Revenue)           │
│ Booking Fee Revenue           │ ₹20.00  (CREDIT Platform Revenue)           │
│ Tax Payable (GST Outward)     │ ₹25.00  (CREDIT Tax Authority Liability)    │
└───────────────────────────────┴─────────────────────────────────────────────┘
```

---

### 2. Double-Entry Account Types
The ledger categorizes transactions across authoritative mobility accounts:

| Account Type | Category | Description |
| :--- | :--- | :--- |
| `CUSTOMER_ACCOUNTS_RECEIVABLE` | Asset | Receivables from customers for completed on-demand trips |
| `CORPORATE_ACCOUNTS_RECEIVABLE`| Asset | Monthly receivables from corporate organizations under B2B credit |
| `DRIVER_PAYABLE` | Liability | Chauffeur earnings payable to driver wallets |
| `PLATFORM_REVENUE` | Revenue | 15% platform commission + platform booking fees |
| `TAX_PAYABLE_GST` | Liability | 5% GST collected on ride services for statutory tax remittance |
| `PROMOTION_EXPENSE` | Expense | Platform discounts, marketing vouchers, and promotional subsides |
| `REFUND_EXPENSE` | Expense | Customer compensations, ride dispute refunds, and cancellations |
| `DRIVER_INCENTIVE_EXPENSE` | Expense | Daily streak bonuses, peak hour incentives, and driver rewards |

---

### 3. Settlement Lifecycle & Idempotency Guarantees
```
             Ride Completed
                   │
                   ▼
       finalizeRideFinancials()
                   │
       ┌───────────┴───────────┐
       ▼                       ▼
Already Finalized?        Fresh Ride?
       │                       │
      YES                      NO
       │                       │
  Return Existing       Record 4-Part Ledger
  Ledger Result         Transaction with UUID Idempotency:
  (No Duplication)      1. Customer Net Charge
                        2. Driver 85% Net Earning
                        3. Platform 15% Net Commission
                        4. Statutory Tax Liability
                               │
                               ▼
                        Atomically Credit
                        Driver Wallet Ledger
```

- **Idempotency Key Formulation**:
  `idem_finalize_<booking_id>` guarantees that duplicate webhooks, network retries, or reloaded completion screens produce zero duplicate wallet credits or financial records.

---

### 4. Accounting Period Controls
Financial periods follow monthly closing boundaries (`YYYY-MM`, e.g., `2026-11`):
1. **Closing a Period**: Administrators close a period using `closeAccountingPeriod(period, adminId)`. Once closed, no new mutations or back-dated bookings can insert transactions into that period.
2. **Reopening Audit Trail**: Reopening a closed period requires `reopenAccountingPeriod(period, reason, adminId)` with mandatory written audit justification recorded into `financial_accounting_periods`.
