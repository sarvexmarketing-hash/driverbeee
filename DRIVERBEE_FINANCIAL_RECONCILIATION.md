# DRIVERBEE FINANCIAL RECONCILIATION ENGINE
## Automated Auditing, Inconsistency Detection & Resolution Queue

### 1. Reconciliation Overview
The **Financial Reconciliation Engine** (`financialReconciliationService.ts`) runs automated audits comparing operational mobility events against financial accounting records:
1. **Bookings vs. Authoritative Ledger**: Flags completed rides with missing ledger journal entries (`MISSING_LEDGER_ENTRY`).
2. **Gross Fare vs. Customer Charge**: Flags discrepancies between actual booking fares and recorded customer receivables exceeding threshold buffers (`AMOUNT_MISMATCH`).
3. **Corporate Ride Charges vs. Invoices**: Verifies B2B rides reconcile against corporate account line items (`INVOICE_MISMATCH`).
4. **Driver Wallet Payouts vs. Bank Status**: Validates driver payout withdrawals against completed payout records (`PAYOUT_DISCREPANCY`).
5. **Refunds vs. Net Payment**: Enforces the anti-over-refund invariant preventing refunds from exceeding net customer collections (`OVER_REFUND`).

---

### 2. Reconciliation Execution Flow
```
                     Automated Daily Cron / Admin Trigger
                                       │
                                       ▼
                       runFinancialReconciliation()
                                       │
                  ┌────────────────────┴────────────────────┐
                  ▼                                         ▼
         Fetch Completed Rides                     Verify Active Period
                  │                                         │
                  ▼                                         ▼
         For Each Booking:                         Period Closed Check:
         1. Check Ledger Records                   Block if Period Locked
         2. Check Customer Charge Mismatch
         3. Check Corporate Reconciliation
                  │
                  ▼
         Discrepancy Found?
         ├── YES ──> Insert into `financial_exceptions` (OPEN)
         │           with Expected, Actual, Discrepancy Amount
         │           and Severity (HIGH, MEDIUM, LOW)
         └── NO  ──> Increment Balanced Count
                  │
                  ▼
         Persist Reconciliation Run Record (`financial_reconciliation_runs`)
```

---

### 3. Financial Exceptions Management
When discrepancies are flagged, operations and finance teams review them through the **Admin Financial Exceptions Queue**:

```typescript
export interface FinancialException {
  id: string;
  booking_id: string;
  reconciliation_run_id: string;
  exception_type: 'AMOUNT_MISMATCH' | 'MISSING_LEDGER_ENTRY' | 'DUPLICATE_ENTRY' | 'ORPHAN_PAYMENT' | 'PAYOUT_DISCREPANCY' | 'INVOICE_MISMATCH' | 'OVER_REFUND';
  expected_amount: number;
  actual_amount: number;
  discrepancy_amount: number;
  severity: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';
  status: 'OPEN' | 'UNDER_REVIEW' | 'RESOLVED' | 'IGNORED_WITH_REASON';
  resolution_notes?: string;
  resolved_by?: string;
  resolved_at?: string;
}
```

- **Audited Resolution**: Resolving an exception requires a mandatory minimum 5-character written justification (`resolveFinancialException`), permanently linking the resolving admin ID and timestamp.
