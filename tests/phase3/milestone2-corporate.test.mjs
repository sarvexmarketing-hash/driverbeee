import { test, describe, before } from 'node:test';
import assert from 'node:assert/strict';
import { getPostgresPool, pgQuery } from '../../src/database/postgres/connection.ts';
import {
  createCorporateOrganization,
  getCorporateOrganizationById,
  updateOrganizationStatus,
  listCorporateOrganizations,
  assignCorporateUser,
  verifyCorporatePermission,
  createCorporateDepartment,
  listCorporateDepartments,
  createCorporateCostCenter,
  listCorporateCostCenters,
  addCorporateEmployee,
  listCorporateEmployees,
  deactivateCorporateEmployee,
  createCorporatePolicy,
  getCorporatePolicies,
  validateRideAgainstPolicy,
  checkBudgetAvailability,
  deductCorporateBudgetAtomic,
  createCorporateApprovalRequest,
  decideCorporateApproval,
  listCorporateApprovals,
  linkCorporateRide,
  generateCorporateInvoice,
  getCorporateInvoiceById,
  exportCorporateInvoiceCsv,
  getCorporateDashboardMetrics,
} from '../../src/services/corporateService.ts';
import { createBooking, acceptBookingByDriver, updateBookingStatus, getBookingById } from '../../src/database/postgres/repositories/bookingRepository.ts';

describe('DriverBee Phase 3 — Milestone 2: Corporate DriverBee (B2B Mobility Platform)', () => {
  let orgA;
  let orgB;

  before(async () => {
    await getPostgresPool();

    // Seed test users for corporate scenarios
    await pgQuery(`
      INSERT INTO users (id, full_name, phone, email, role)
      VALUES 
        ('m2_corp_owner', 'Vikramaditya Varma', '+91 98480 11001', 'owner@kakatiyatech.com', 'customer'),
        ('m2_travel_mgr', 'Srinivas Murthy', '+91 98480 11002', 'travel@kakatiyatech.com', 'customer'),
        ('m2_employee_1', 'Kavya Reddy', '+91 98480 11003', 'kavya@kakatiyatech.com', 'customer'),
        ('m2_employee_2', 'Rahul Nair', '+91 98480 11004', 'rahul@kakatiyatech.com', 'customer'),
        ('m2_driver_1', 'Mahesh Chauffeur', '+91 98480 11005', 'mahesh@driverbee.in', 'driver'),
        ('m2_tenant_b_user', 'Ramesh Rao', '+91 98480 22001', 'ramesh@telanganaretail.com', 'customer')
      ON CONFLICT (id) DO UPDATE SET full_name = EXCLUDED.full_name;
    `);
  });

  // ───────────────────────────────────────────────────────────────────────────
  // 1. CORPORATE ORGANIZATION MODEL & ONBOARDING
  // ───────────────────────────────────────────────────────────────────────────
  describe('1. Corporate Organization Model & Onboarding', () => {
    test('creates organization in PENDING status with default department & policy', async () => {
      orgA = await createCorporateOrganization({
        name: 'Kakatiya Tech Solutions',
        legalName: 'Kakatiya Technology Solutions Pvt Ltd',
        businessEmail: 'accounts@kakatiyatech.com',
        businessPhone: '+91 98480 11000',
        taxId: '36AABCK1234F1Z8',
        billingAddress: 'IT Tower, Kazipet Road, Warangal, Telangana',
        billingContactName: 'Vikramaditya Varma',
        billingContactPhone: '+91 98480 11001',
        planTier: 'BUSINESS',
        monthlySpendingLimit: 150000.00,
      });

      assert.ok(orgA.id.startsWith('org_'));
      assert.equal(orgA.name, 'Kakatiya Tech Solutions');
      assert.equal(orgA.status, 'PENDING');
      assert.equal(Number(orgA.monthly_spending_limit), 150000.00);

      // Verify default department 'General' was auto-created
      const depts = await listCorporateDepartments(orgA.id);
      assert.ok(depts.length >= 1);
      assert.equal(depts[0].name, 'General');

      // Verify default travel policy was auto-created
      const policies = await getCorporatePolicies(orgA.id);
      assert.ok(policies.length >= 1);
      assert.equal(policies[0].is_default, true);
    });

    test('admin approves corporate organization into ACTIVE status', async () => {
      const approved = await updateOrganizationStatus(orgA.id, 'ACTIVE', { adminId: 'admin_super' });
      assert.equal(approved.status, 'ACTIVE');

      const fetched = await getCorporateOrganizationById(orgA.id);
      assert.equal(fetched.status, 'ACTIVE');
    });

    test('admin can reject or suspend organization with audit trail', async () => {
      orgB = await createCorporateOrganization({
        name: 'Suspicious Mobility Logistics',
        businessEmail: 'fraud@suspicious.xyz',
        businessPhone: '+91 98480 99999',
        planTier: 'STARTER',
        monthlySpendingLimit: 25000.00,
      });

      const rejected = await updateOrganizationStatus(orgB.id, 'REJECTED', {
        rejectionReason: 'Invalid GSTIN documentation',
        adminId: 'admin_compliance',
      });

      assert.equal(rejected.status, 'REJECTED');
      assert.equal(rejected.rejection_reason, 'Invalid GSTIN documentation');
    });
  });

  // ───────────────────────────────────────────────────────────────────────────
  // 2. CORPORATE RBAC & TENANT ISOLATION
  // ───────────────────────────────────────────────────────────────────────────
  describe('2. Corporate RBAC & Permissions', () => {
    test('assigns corporate roles and verifies permissions', async () => {
      await assignCorporateUser(orgA.id, { userId: 'm2_corp_owner', role: 'OWNER' });
      await assignCorporateUser(orgA.id, { userId: 'm2_travel_mgr', role: 'TRAVEL_MANAGER' });
      await assignCorporateUser(orgA.id, { userId: 'm2_employee_1', role: 'EMPLOYEE' });

      // Owner has universal permissions
      const ownerCanManage = await verifyCorporatePermission(orgA.id, 'm2_corp_owner', ['ADMIN', 'FINANCE']);
      assert.equal(ownerCanManage, true);

      // Travel manager has approver/manager rights
      const mgrCanApprove = await verifyCorporatePermission(orgA.id, 'm2_travel_mgr', ['TRAVEL_MANAGER', 'APPROVER']);
      assert.equal(mgrCanApprove, true);

      // Standard employee cannot access finance operations
      const empCanFinance = await verifyCorporatePermission(orgA.id, 'm2_employee_1', ['FINANCE']);
      assert.equal(empCanFinance, false);
    });

    test('enforces strict multi-tenant isolation across organizations', async () => {
      // User belongs to orgA, verify they have zero permissions in orgB
      const crossTenantCheck = await verifyCorporatePermission(orgB.id, 'm2_employee_1', ['EMPLOYEE', 'OWNER']);
      assert.equal(crossTenantCheck, false);
    });
  });

  // ───────────────────────────────────────────────────────────────────────────
  // 3. DEPARTMENTS & COST CENTERS
  // ───────────────────────────────────────────────────────────────────────────
  describe('3. Departments & Cost Centers', () => {
    let engDept;
    let salesDept;

    test('creates corporate departments with departmental budgets', async () => {
      engDept = await createCorporateDepartment(orgA.id, {
        name: 'Engineering',
        code: 'ENG',
        monthlyBudget: 80000.00,
      });

      salesDept = await createCorporateDepartment(orgA.id, {
        name: 'Enterprise Sales',
        code: 'SALES',
        monthlyBudget: 50000.00,
      });

      assert.equal(engDept.name, 'Engineering');
      assert.equal(Number(engDept.monthly_budget), 80000.00);

      const list = await listCorporateDepartments(orgA.id);
      assert.ok(list.some(d => d.code === 'ENG'));
      assert.ok(list.some(d => d.code === 'SALES'));
    });

    test('creates cost centers linked to departments', async () => {
      const cc1 = await createCorporateCostCenter(orgA.id, {
        code: 'CC-ENG-001',
        name: 'Backend Platform Infrastructure',
        departmentId: engDept.id,
      });

      const cc2 = await createCorporateCostCenter(orgA.id, {
        code: 'CC-SALES-001',
        name: 'Telangana Enterprise Client Acquisition',
        departmentId: salesDept.id,
      });

      assert.equal(cc1.code, 'CC-ENG-001');
      assert.equal(cc2.code, 'CC-SALES-001');

      const ccs = await listCorporateCostCenters(orgA.id);
      assert.ok(ccs.length >= 2);
    });
  });

  // ───────────────────────────────────────────────────────────────────────────
  // 4. EMPLOYEE MANAGEMENT & BUDGET ALLOCATION
  // ───────────────────────────────────────────────────────────────────────────
  describe('4. Employee Management & Budgets', () => {
    let empRecord1;

    test('adds employees with monthly allowances and department mappings', async () => {
      empRecord1 = await addCorporateEmployee(orgA.id, {
        userId: 'm2_employee_1',
        employeeId: 'KTS-1042',
        department: 'Engineering',
        monthlyBudget: 15000.00,
        designation: 'Senior Lead Architect',
        role: 'EMPLOYEE',
      });

      await addCorporateEmployee(orgA.id, {
        userId: 'm2_employee_2',
        employeeId: 'KTS-1043',
        department: 'Enterprise Sales',
        monthlyBudget: 20000.00,
        designation: 'Account Executive',
        role: 'EMPLOYEE',
      });

      assert.equal(empRecord1.employee_id, 'KTS-1042');
      assert.equal(Number(empRecord1.monthly_budget), 15000.00);

      const res = await listCorporateEmployees(orgA.id);
      assert.equal(res.total >= 2, true);
    });

    test('deactivates corporate employee correctly', async () => {
      const ok = await deactivateCorporateEmployee(orgA.id, empRecord1.id);
      assert.equal(ok, true);

      // Reactivate for subsequent tests
      await pgQuery(`UPDATE corporate_employees SET status = 'ACTIVE' WHERE id = $1;`, [empRecord1.id]);
      await pgQuery(`UPDATE corporate_users SET status = 'ACTIVE' WHERE organization_id = $1 AND user_id = $2;`, [orgA.id, 'm2_employee_1']);
    });
  });

  // ───────────────────────────────────────────────────────────────────────────
  // 5. RIDE POLICY ENGINE
  // ───────────────────────────────────────────────────────────────────────────
  describe('5. Ride Policy Engine', () => {
    test('enforces category, fare ceiling, and business hours restrictions', async () => {
      // 1. Vehicle category check
      const invalidCatCheck = await validateRideAgainstPolicy({
        orgId: orgA.id,
        employeeUserId: 'm2_employee_1',
        category: 'SuperLuxury',
        estimatedFare: 800.00,
        rideTimeString: '14:00',
      });
      assert.equal(invalidCatCheck.allowed, false);
      assert.ok(invalidCatCheck.reasons.some(r => r.includes('prohibited under corporate policy')));

      // 2. Maximum fare cap check
      const excessiveFareCheck = await validateRideAgainstPolicy({
        orgId: orgA.id,
        employeeUserId: 'm2_employee_1',
        category: 'Sedan',
        estimatedFare: 2200.00, // Exceeds default ₹1500 cap
        rideTimeString: '14:00',
      });
      assert.equal(excessiveFareCheck.allowed, false);
      assert.ok(excessiveFareCheck.reasons.some(r => r.includes('exceeds maximum policy ceiling')));

      // 3. Business hours check (night travel requires approval)
      const nightTravelCheck = await validateRideAgainstPolicy({
        orgId: orgA.id,
        employeeUserId: 'm2_employee_1',
        category: 'Sedan',
        estimatedFare: 750.00,
        rideTimeString: '02:30', // 2:30 AM outside 06:00-23:00
      });
      assert.equal(nightTravelCheck.allowed, true);
      assert.equal(nightTravelCheck.requiresApproval, true);
      assert.ok(nightTravelCheck.reasons.some(r => r.includes('falls outside standard corporate business hours')));

      // 4. Fully compliant daytime ride
      const compliantCheck = await validateRideAgainstPolicy({
        orgId: orgA.id,
        employeeUserId: 'm2_employee_1',
        category: 'Sedan',
        estimatedFare: 650.00,
        rideTimeString: '11:00',
      });
      assert.equal(compliantCheck.allowed, true);
      assert.equal(compliantCheck.requiresApproval, false);
    });
  });

  // ───────────────────────────────────────────────────────────────────────────
  // 6. CORPORATE APPROVAL SYSTEM & ANTI-SELF-APPROVAL
  // ───────────────────────────────────────────────────────────────────────────
  describe('6. Corporate Approval System', () => {
    let approvalRequest;

    test('creates approval request for out-of-policy ride', async () => {
      approvalRequest = await createCorporateApprovalRequest({
        orgId: orgA.id,
        bookingId: 'DB-TEST-APPR-1',
        employeeUserId: 'm2_employee_1',
        estimatedFare: 1200.00,
        policyReason: 'Late evening executive return from Hyderabad airport',
      });

      assert.ok(approvalRequest.id.startsWith('appr_'));
      assert.equal(approvalRequest.status, 'PENDING_APPROVAL');

      const pending = await listCorporateApprovals(orgA.id, 'PENDING_APPROVAL');
      assert.ok(pending.some(a => a.id === approvalRequest.id));
    });

    test('strictly prohibits employee from approving their own ride request', async () => {
      await assert.rejects(
        async () => {
          await decideCorporateApproval({
            orgId: orgA.id,
            approvalId: approvalRequest.id,
            approverUserId: 'm2_employee_1', // Same user as requester
            decision: 'APPROVED',
          });
        },
        /Employees are strictly prohibited from approving their own corporate travel requests/
      );
    });

    test('authorized manager approves ride successfully', async () => {
      const approved = await decideCorporateApproval({
        orgId: orgA.id,
        approvalId: approvalRequest.id,
        approverUserId: 'm2_travel_mgr',
        decision: 'APPROVED',
        notes: 'Approved for urgent client presentation return',
      });

      assert.equal(approved.status, 'APPROVED');
      assert.equal(approved.approver_id, 'm2_travel_mgr');
    });

    test('prevents duplicate state transitions on already resolved approvals', async () => {
      await assert.rejects(
        async () => {
          await decideCorporateApproval({
            orgId: orgA.id,
            approvalId: approvalRequest.id,
            approverUserId: 'm2_corp_owner',
            decision: 'APPROVED',
          });
        },
        /Approval decision race condition: Request has already been resolved/
      );
    });
  });

  // ───────────────────────────────────────────────────────────────────────────
  // 7. CONCURRENCY-SAFE CORPORATE BUDGET DEDUCTION
  // ───────────────────────────────────────────────────────────────────────────
  describe('7. Concurrency-Safe Budget Engine', () => {
    test('checks budget availability accurately', async () => {
      const check = await checkBudgetAvailability(orgA.id, 'm2_employee_1', 800.00);
      assert.equal(check.available, true);
      assert.ok(check.remainingOrgBudget >= 800.00);
      assert.ok((check.remainingEmployeeBudget || 0) >= 800.00);
    });

    test('atomically deducts budget without allowing negative balance', async () => {
      const ok = await deductCorporateBudgetAtomic(orgA.id, 'm2_employee_1', 500.00);
      assert.equal(ok, true);

      // Verify organization spend increased by 500
      const org = await getCorporateOrganizationById(orgA.id);
      assert.equal(Number(org.current_spend), 500.00);

      // Attempt huge deduction exceeding remaining budget -> must safely fail
      const failed = await deductCorporateBudgetAtomic(orgA.id, 'm2_employee_1', 9999999.00);
      assert.equal(failed, false);

      // Ensure spend was NOT corrupted
      const orgAfter = await getCorporateOrganizationById(orgA.id);
      assert.equal(Number(orgAfter.current_spend), 500.00);
    });
  });

  // ───────────────────────────────────────────────────────────────────────────
  // 8. BILLING, CONSOLIDATED INVOICES & CSV EXPORT
  // ───────────────────────────────────────────────────────────────────────────
  describe('8. Corporate Billing & Invoices', () => {
    let invoiceData;

    test('generates monthly consolidated invoice with line items', async () => {
      // Create test booking in DB for invoice line items
      const bookingId = `DB-CORP-INV-${Math.floor(1000 + Math.random() * 9000)}`;
      await createBooking({
        id: bookingId,
        customer_id: 'm2_employee_1',
        customer_name: 'Kavya Reddy',
        customer_phone: '+91 98480 11003',
        trip_type: 'city',
        status: 'completed',
        pickup_address: 'Hanamkonda Bus Station, Warangal',
        drop_address: 'Kakatiya University Campus',
        pickup_date: '2026-11-26',
        pickup_time: '10:00 AM',
        estimated_fare: 450.00,
        payment_method: 'corporate_billing',
      });

      // Link corporate ride
      await linkCorporateRide({
        orgId: orgA.id,
        bookingId,
        employeeUserId: 'm2_employee_1',
        grossFare: 450.00,
        taxAmount: 22.50,
      });

      // Generate invoice
      invoiceData = await generateCorporateInvoice(orgA.id, '2026-11-01', '2026-11-30');
      assert.ok(invoiceData.invoice.id.startsWith('cinv_'));
      assert.ok(invoiceData.invoice.invoice_number.startsWith('INV-CORP-'));
      assert.equal(invoiceData.itemCount >= 1, true);
      assert.equal(Number(invoiceData.invoice.subtotal) >= 450.00, true);
    });

    test('exports corporate invoice to compliant CSV format', async () => {
      const csv = await exportCorporateInvoiceCsv(orgA.id, invoiceData.invoice.id);
      assert.ok(typeof csv === 'string');
      assert.ok(csv.includes('Booking ID'));
      assert.ok(csv.includes('Employee'));
      assert.ok(csv.includes('Gross Fare (INR)'));
      assert.ok(csv.includes('Kavya Reddy'));
    });
  });

  // ───────────────────────────────────────────────────────────────────────────
  // 9. REAL-WORLD CORPORATE E2E SCENARIO
  // ───────────────────────────────────────────────────────────────────────────
  describe('9. Complete Corporate Ride Real-World E2E Scenario', () => {
    test('executes end-to-end corporate employee journey with policy, dispatch, completion & billing', async () => {
      const e2eBookingId = `DB-B2B-E2E-${Math.floor(10000 + Math.random() * 90000)}`;

      // 1. Employee validates policy & budget
      const policyRes = await validateRideAgainstPolicy({
        orgId: orgA.id,
        employeeUserId: 'm2_employee_2',
        category: 'Sedan',
        estimatedFare: 650.00,
        rideTimeString: '14:30',
      });
      assert.equal(policyRes.allowed, true);

      const budgetRes = await checkBudgetAvailability(orgA.id, 'm2_employee_2', 650.00);
      assert.equal(budgetRes.available, true);

      // 2. Booking created with corporate billing
      const booking = await createBooking({
        id: e2eBookingId,
        customer_id: 'm2_employee_2',
        customer_name: 'Rahul Nair',
        customer_phone: '+91 98480 11004',
        customer_email: 'rahul@kakatiyatech.com',
        trip_type: 'city',
        status: 'pending',
        pickup_address: 'Subedari Court Complex, Warangal',
        drop_address: 'NIT Warangal Main Gate',
        pickup_date: '2026-11-26',
        pickup_time: '02:30 PM',
        estimated_duration_hours: 3.0,
        car_type: 'Sedan',
        estimated_fare: 650.00,
        payment_method: 'corporate_billing',
      });
      assert.equal(booking.id, e2eBookingId);

      // 3. Link into corporate ledger
      await linkCorporateRide({
        orgId: orgA.id,
        bookingId: e2eBookingId,
        employeeUserId: 'm2_employee_2',
        grossFare: 650.00,
      });

      // 4. Driver accepts booking
      const acceptRes = await acceptBookingByDriver(e2eBookingId, 'm2_driver_1');
      assert.equal(acceptRes.success, true);
      assert.equal(acceptRes.booking?.status, 'accepted');

      // 5. Driver arrives & starts trip
      await updateBookingStatus(e2eBookingId, 'ARRIVED', 'm2_driver_1');
      await updateBookingStatus(e2eBookingId, 'RIDE_STARTED', 'm2_driver_1');

      // 6. Ride completes & billing settles
      await updateBookingStatus(e2eBookingId, 'completed', 'm2_driver_1');
      const deductOk = await deductCorporateBudgetAtomic(orgA.id, 'm2_employee_2', 650.00);
      assert.equal(deductOk, true);

      // 7. Verify Corporate Dashboard KPIs updated
      const metrics = await getCorporateDashboardMetrics(orgA.id);
      assert.equal(metrics.metrics.totalEmployees >= 2, true);
      assert.ok(metrics.metrics.monthlySpend > 0);
    });
  });
});
