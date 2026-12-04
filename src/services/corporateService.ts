import crypto from 'crypto';
import { pgQuery, getPostgresPool } from '../database/postgres/connection.ts';

// ─────────────────────────────────────────────────────────────────────────────
// TYPES & ENUMS
// ─────────────────────────────────────────────────────────────────────────────

export type CorporateRole = 'OWNER' | 'ADMIN' | 'TRAVEL_MANAGER' | 'FINANCE' | 'EMPLOYEE' | 'APPROVER';
export type CorporateOrgStatus = 'PENDING' | 'ACTIVE' | 'SUSPENDED' | 'CLOSED' | 'REJECTED';
export type CorporatePlanTier = 'STARTER' | 'BUSINESS' | 'ENTERPRISE';
export type CorporateApprovalStatus = 'PENDING_APPROVAL' | 'APPROVED' | 'REJECTED' | 'EXPIRED' | 'CANCELLED';
export type CorporateInvoiceStatus = 'PENDING' | 'PROCESSING' | 'PAID' | 'OVERDUE' | 'CANCELLED' | 'REFUNDED';

export interface CreateOrgParams {
  name: string;
  legalName?: string;
  businessEmail: string;
  businessPhone: string;
  taxId?: string; // GSTIN / PAN
  billingAddress?: string;
  billingContactName?: string;
  billingContactPhone?: string;
  planTier?: CorporatePlanTier;
  monthlySpendingLimit?: number;
}

export interface PolicyValidationResult {
  allowed: boolean;
  requiresApproval: boolean;
  reasons: string[];
}

export interface BudgetValidationResult {
  available: boolean;
  reasons: string[];
  remainingOrgBudget: number;
  remainingDeptBudget?: number;
  remainingEmployeeBudget?: number;
}

// ─────────────────────────────────────────────────────────────────────────────
// 1. CORPORATE ORGANIZATION & ONBOARDING
// ─────────────────────────────────────────────────────────────────────────────

export async function createCorporateOrganization(params: CreateOrgParams): Promise<any> {
  await getPostgresPool();
  const id = `org_${crypto.randomUUID()}`;
  const tier = params.planTier || 'BUSINESS';
  const limit = params.monthlySpendingLimit ?? (tier === 'ENTERPRISE' ? 500000.00 : tier === 'BUSINESS' ? 100000.00 : 25000.00);

  const res = await pgQuery(`
    INSERT INTO corporate_organizations (
      id, name, legal_name, business_email, business_phone, tax_id,
      billing_address, billing_contact_name, billing_contact_phone,
      status, plan_tier, monthly_spending_limit, current_spend
    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 'PENDING', $10, $11, 0.00)
    RETURNING *;
  `, [
    id,
    params.name.trim(),
    params.legalName?.trim() || params.name.trim(),
    params.businessEmail.trim().toLowerCase(),
    params.businessPhone.trim(),
    params.taxId?.trim() || null,
    params.billingAddress?.trim() || null,
    params.billingContactName?.trim() || null,
    params.billingContactPhone?.trim() || null,
    tier,
    limit,
  ]);

  // Mirror into legacy corporate_accounts for backward-compatible queries
  await pgQuery(`
    INSERT INTO corporate_accounts (
      id, company_name, billing_email, contact_phone, credit_limit, current_balance, status
    ) VALUES ($1, $2, $3, $4, $5, 0.00, 'PENDING')
    ON CONFLICT (id) DO UPDATE SET company_name = EXCLUDED.company_name;
  `, [id, params.name.trim(), params.businessEmail.trim().toLowerCase(), params.businessPhone.trim(), limit]);

  // Create default department 'General'
  const deptId = `dept_${crypto.randomUUID()}`;
  await pgQuery(`
    INSERT INTO corporate_departments (id, organization_id, name, code, monthly_budget, current_spend)
    VALUES ($1, $2, 'General', 'GEN', $3, 0.00);
  `, [deptId, id, limit]);

  // Create default ride policy
  const policyId = `pol_${crypto.randomUUID()}`;
  await pgQuery(`
    INSERT INTO corporate_policies (
      id, organization_id, name, description, max_fare_per_ride,
      allowed_categories, allowed_hours_start, allowed_hours_end,
      max_rides_per_day, max_rides_per_month, require_approval_above_fare, is_default
    ) VALUES ($1, $2, 'Standard Business Mobility', 'Default company travel policy', 1500.00,
      '["Hatchback","Sedan","SUV"]', '06:00', '23:00', 4, 50, 1000.00, true);
  `, [policyId, id]);

  await logCorporateAudit(id, 'system', 'system', 'CREATE_ORGANIZATION', 'corporate_organizations', id, { name: params.name });

  return res.rows[0];
}

export async function getCorporateOrganizationById(orgId: string): Promise<any | null> {
  await getPostgresPool();
  const res = await pgQuery(`SELECT * FROM corporate_organizations WHERE id = $1;`, [orgId]);
  return res.rows[0] || null;
}

export async function updateOrganizationStatus(
  orgId: string,
  status: CorporateOrgStatus,
  options: { rejectionReason?: string; adminId?: string } = {}
): Promise<any> {
  await getPostgresPool();
  const res = await pgQuery(`
    UPDATE corporate_organizations
    SET status = $1, rejection_reason = $2, updated_at = CURRENT_TIMESTAMP
    WHERE id = $3
    RETURNING *;
  `, [status, options.rejectionReason || null, orgId]);

  if (res.rows.length === 0) {
    throw new Error(`Organization ${orgId} not found`);
  }

  // Update legacy table
  await pgQuery(`UPDATE corporate_accounts SET status = $1 WHERE id = $2;`, [status, orgId]);

  await logCorporateAudit(
    orgId,
    options.adminId || 'admin',
    'admin',
    `UPDATE_ORG_STATUS_${status}`,
    'corporate_organizations',
    orgId,
    { status, reason: options.rejectionReason }
  );

  return res.rows[0];
}

export async function listCorporateOrganizations(filter: {
  status?: string;
  search?: string;
  limit?: number;
  offset?: number;
} = {}): Promise<{ total: number; organizations: any[] }> {
  await getPostgresPool();
  let query = `SELECT * FROM corporate_organizations WHERE 1=1`;
  const params: any[] = [];

  if (filter.status && filter.status !== 'ALL') {
    params.push(filter.status);
    query += ` AND status = $${params.length}`;
  }

  if (filter.search) {
    params.push(`%${filter.search.trim().toLowerCase()}%`);
    query += ` AND (LOWER(name) LIKE $${params.length} OR LOWER(business_email) LIKE $${params.length})`;
  }

  query += ` ORDER BY created_at DESC LIMIT ${filter.limit || 50} OFFSET ${filter.offset || 0};`;

  const res = await pgQuery(query, params);
  const countRes = await pgQuery(`SELECT COUNT(*) as total FROM corporate_organizations;`);

  return {
    total: parseInt(countRes.rows[0]?.total || '0', 10),
    organizations: res.rows,
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// 2. CORPORATE RBAC & USERS
// ─────────────────────────────────────────────────────────────────────────────

export async function assignCorporateUser(
  orgId: string,
  params: { userId: string; role: CorporateRole; status?: string }
): Promise<any> {
  await getPostgresPool();
  const id = `cu_${crypto.randomUUID()}`;
  const res = await pgQuery(`
    INSERT INTO corporate_users (id, organization_id, user_id, role, status)
    VALUES ($1, $2, $3, $4, $5)
    ON CONFLICT (id) DO UPDATE SET role = EXCLUDED.role, status = EXCLUDED.status
    RETURNING *;
  `, [id, orgId, params.userId, params.role, params.status || 'ACTIVE']);

  await logCorporateAudit(orgId, params.userId, params.role, 'ASSIGN_CORPORATE_USER', 'corporate_users', id, { role: params.role });
  return res.rows[0];
}

export async function verifyCorporatePermission(
  orgId: string,
  userId: string,
  allowedRoles: CorporateRole[]
): Promise<boolean> {
  await getPostgresPool();
  const res = await pgQuery(`
    SELECT role, status FROM corporate_users
    WHERE organization_id = $1 AND user_id = $2;
  `, [orgId, userId]);

  if (res.rows.length === 0) return false;
  const user = res.rows[0];
  if (user.status !== 'ACTIVE') return false;

  // OWNER has universal privileges across organization
  if (user.role === 'OWNER') return true;
  return allowedRoles.includes(user.role as CorporateRole);
}

// ─────────────────────────────────────────────────────────────────────────────
// 3. DEPARTMENTS & COST CENTERS
// ─────────────────────────────────────────────────────────────────────────────

export async function createCorporateDepartment(
  orgId: string,
  params: { name: string; code?: string; monthlyBudget?: number }
): Promise<any> {
  await getPostgresPool();
  const id = `dept_${crypto.randomUUID()}`;
  const res = await pgQuery(`
    INSERT INTO corporate_departments (id, organization_id, name, code, monthly_budget, current_spend)
    VALUES ($1, $2, $3, $4, $5, 0.00)
    RETURNING *;
  `, [id, orgId, params.name.trim(), params.code?.trim() || params.name.slice(0, 3).toUpperCase(), params.monthlyBudget ?? 50000.00]);

  await logCorporateAudit(orgId, 'admin', 'admin', 'CREATE_DEPARTMENT', 'corporate_departments', id, { name: params.name });
  return res.rows[0];
}

export async function listCorporateDepartments(orgId: string): Promise<any[]> {
  await getPostgresPool();
  const res = await pgQuery(`
    SELECT * FROM corporate_departments
    WHERE organization_id = $1
    ORDER BY created_at ASC;
  `, [orgId]);
  return res.rows;
}

export async function createCorporateCostCenter(
  orgId: string,
  params: { code: string; name: string; departmentId?: string }
): Promise<any> {
  await getPostgresPool();
  const id = `cc_${crypto.randomUUID()}`;
  const res = await pgQuery(`
    INSERT INTO corporate_cost_centers (id, organization_id, code, name, department_id, status)
    VALUES ($1, $2, $3, $4, $5, 'ACTIVE')
    RETURNING *;
  `, [id, orgId, params.code.trim().toUpperCase(), params.name.trim(), params.departmentId || null]);

  await logCorporateAudit(orgId, 'admin', 'admin', 'CREATE_COST_CENTER', 'corporate_cost_centers', id, { code: params.code });
  return res.rows[0];
}

export async function listCorporateCostCenters(orgId: string): Promise<any[]> {
  await getPostgresPool();
  const res = await pgQuery(`
    SELECT cc.*, d.name as department_name
    FROM corporate_cost_centers cc
    LEFT JOIN corporate_departments d ON d.id = cc.department_id
    WHERE cc.organization_id = $1
    ORDER BY cc.code ASC;
  `, [orgId]);
  return res.rows;
}

// ─────────────────────────────────────────────────────────────────────────────
// 4. EMPLOYEE MANAGEMENT & TENANT ISOLATION
// ─────────────────────────────────────────────────────────────────────────────

export async function addCorporateEmployee(
  orgId: string,
  params: {
    userId: string;
    employeeId?: string;
    department?: string;
    monthlyBudget?: number;
    requiresApproval?: boolean;
    role?: CorporateRole;
    designation?: string;
  }
): Promise<any> {
  await getPostgresPool();
  const id = `emp_${crypto.randomUUID()}`;
  const empCode = params.employeeId || `EMP-${Math.floor(1000 + Math.random() * 9000)}`;
  const budget = params.monthlyBudget ?? 10000.00;

  // Insert into corporate_employees (maintains backward compatibility with legacy schema)
  const res = await pgQuery(`
    INSERT INTO corporate_employees (
      id, corporate_id, user_id, employee_id, department, monthly_budget, spent_this_month, status
    ) VALUES ($1, $2, $3, $4, $5, $6, 0.00, 'ACTIVE')
    RETURNING *;
  `, [id, orgId, params.userId, empCode, params.department || 'General', budget]);

  // Insert into corporate_users for unified RBAC
  await assignCorporateUser(orgId, {
    userId: params.userId,
    role: params.role || 'EMPLOYEE',
  });

  await logCorporateAudit(orgId, params.userId, 'admin', 'ADD_EMPLOYEE', 'corporate_employees', id, { employeeId: empCode });
  return res.rows[0];
}

export async function listCorporateEmployees(
  orgId: string,
  options: { department?: string; search?: string; limit?: number; offset?: number } = {}
): Promise<{ total: number; employees: any[] }> {
  await getPostgresPool();
  let query = `
    SELECT ce.*, u.full_name, u.email, u.phone, cu.role as corporate_role
    FROM corporate_employees ce
    JOIN users u ON u.id = ce.user_id
    LEFT JOIN corporate_users cu ON cu.user_id = ce.user_id AND cu.organization_id = ce.corporate_id
    WHERE ce.corporate_id = $1
  `;
  const params: any[] = [orgId];

  if (options.department && options.department !== 'ALL') {
    params.push(options.department);
    query += ` AND ce.department = $${params.length}`;
  }

  if (options.search) {
    params.push(`%${options.search.trim().toLowerCase()}%`);
    query += ` AND (LOWER(u.full_name) LIKE $${params.length} OR LOWER(u.email) LIKE $${params.length} OR LOWER(ce.employee_id) LIKE $${params.length})`;
  }

  query += ` ORDER BY ce.created_at DESC LIMIT ${options.limit || 50} OFFSET ${options.offset || 0};`;

  const res = await pgQuery(query, params);
  const countRes = await pgQuery(`SELECT COUNT(*) as total FROM corporate_employees WHERE corporate_id = $1;`, [orgId]);

  return {
    total: parseInt(countRes.rows[0]?.total || '0', 10),
    employees: res.rows,
  };
}

export async function getCorporateEmployeeByUser(orgId: string, userId: string): Promise<any | null> {
  await getPostgresPool();
  const res = await pgQuery(`
    SELECT ce.*, u.full_name, u.email, u.phone, cu.role as corporate_role
    FROM corporate_employees ce
    JOIN users u ON u.id = ce.user_id
    LEFT JOIN corporate_users cu ON cu.user_id = ce.user_id AND cu.organization_id = ce.corporate_id
    WHERE ce.corporate_id = $1 AND ce.user_id = $2;
  `, [orgId, userId]);
  return res.rows[0] || null;
}

export async function deactivateCorporateEmployee(orgId: string, employeeRecordId: string): Promise<boolean> {
  await getPostgresPool();
  const res = await pgQuery(`
    UPDATE corporate_employees
    SET status = 'INACTIVE'
    WHERE id = $1 AND corporate_id = $2
    RETURNING user_id;
  `, [employeeRecordId, orgId]);

  if (res.rows.length === 0) return false;
  const userId = res.rows[0].user_id;

  await pgQuery(`
    UPDATE corporate_users
    SET status = 'INACTIVE'
    WHERE organization_id = $1 AND user_id = $2;
  `, [orgId, userId]);

  await logCorporateAudit(orgId, 'admin', 'admin', 'DEACTIVATE_EMPLOYEE', 'corporate_employees', employeeRecordId, {});
  return true;
}

// ─────────────────────────────────────────────────────────────────────────────
// 5. RIDE POLICY ENGINE
// ─────────────────────────────────────────────────────────────────────────────

export async function createCorporatePolicy(
  orgId: string,
  params: {
    name: string;
    description?: string;
    maxFarePerRide?: number;
    allowedCategories?: string[];
    allowedHoursStart?: string;
    allowedHoursEnd?: string;
    allowedZones?: string[];
    blockedZones?: string[];
    maxRidesPerDay?: number;
    maxRidesPerMonth?: number;
    requireApprovalAboveFare?: number;
    requiresApprovalAlways?: boolean;
    isDefault?: boolean;
  }
): Promise<any> {
  await getPostgresPool();
  const id = `pol_${crypto.randomUUID()}`;
  const res = await pgQuery(`
    INSERT INTO corporate_policies (
      id, organization_id, name, description, max_fare_per_ride,
      allowed_categories, allowed_hours_start, allowed_hours_end,
      allowed_zones, blocked_zones, max_rides_per_day, max_rides_per_month,
      require_approval_above_fare, requires_approval_always, is_default, status
    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, 'ACTIVE')
    RETURNING *;
  `, [
    id,
    orgId,
    params.name.trim(),
    params.description || null,
    params.maxFarePerRide ?? 1500.00,
    JSON.stringify(params.allowedCategories || ['Hatchback', 'Sedan', 'SUV']),
    params.allowedHoursStart || '06:00',
    params.allowedHoursEnd || '23:00',
    JSON.stringify(params.allowedZones || []),
    JSON.stringify(params.blockedZones || []),
    params.maxRidesPerDay ?? 4,
    params.maxRidesPerMonth ?? 50,
    params.requireApprovalAboveFare ?? 1000.00,
    params.requiresApprovalAlways ?? false,
    params.isDefault ?? false,
  ]);

  await logCorporateAudit(orgId, 'admin', 'admin', 'CREATE_POLICY', 'corporate_policies', id, { name: params.name });
  return res.rows[0];
}

export async function getCorporatePolicies(orgId: string): Promise<any[]> {
  await getPostgresPool();
  const res = await pgQuery(`SELECT * FROM corporate_policies WHERE organization_id = $1 ORDER BY created_at ASC;`, [orgId]);
  return res.rows;
}

export async function validateRideAgainstPolicy(params: {
  orgId: string;
  employeeUserId: string;
  category: string; // 'Hatchback' | 'Sedan' | 'SUV' | 'Luxury'
  estimatedFare: number;
  rideTimeString?: string; // e.g. '14:30'
  zoneName?: string;
}): Promise<PolicyValidationResult> {
  await getPostgresPool();
  const policies = await getCorporatePolicies(params.orgId);
  const policy = policies.find(p => p.is_default) || policies[0];

  const reasons: string[] = [];
  let allowed = true;
  let requiresApproval = false;

  if (!policy) {
    return { allowed: true, requiresApproval: false, reasons: ['No corporate policy restriction active'] };
  }

  // 1. Vehicle category check
  const allowedCategories: string[] = typeof policy.allowed_categories === 'string'
    ? JSON.parse(policy.allowed_categories)
    : (policy.allowed_categories || ['Hatchback', 'Sedan', 'SUV']);

  const cleanCategory = params.category.trim();
  const catMatches = allowedCategories.some(c => c.toLowerCase() === cleanCategory.toLowerCase());
  if (!catMatches) {
    allowed = false;
    reasons.push(`Vehicle category '${params.category}' is prohibited under corporate policy. Allowed: ${allowedCategories.join(', ')}`);
  }

  // 2. Maximum fare cap check
  const maxFare = Number(policy.max_fare_per_ride || 1500.00);
  if (params.estimatedFare > maxFare) {
    allowed = false;
    reasons.push(`Estimated fare ₹${params.estimatedFare.toFixed(2)} exceeds maximum policy ceiling of ₹${maxFare.toFixed(2)}`);
  }

  // 3. Time window check
  if (params.rideTimeString) {
    const rideHour = parseInt(params.rideTimeString.split(':')[0] || '12', 10);
    const startHour = parseInt((policy.allowed_hours_start || '06:00').split(':')[0], 10);
    const endHour = parseInt((policy.allowed_hours_end || '23:00').split(':')[0], 10);

    if (rideHour < startHour || rideHour >= endHour) {
      // Outside permitted business hours -> requires explicit manager approval
      requiresApproval = true;
      reasons.push(`Ride time (${params.rideTimeString}) falls outside standard corporate business hours (${policy.allowed_hours_start} - ${policy.allowed_hours_end})`);
    }
  }

  // 4. Threshold approval check
  if (policy.requires_approval_always) {
    requiresApproval = true;
    reasons.push('Corporate travel policy requires manager pre-approval for all rides');
  } else if (policy.require_approval_above_fare && params.estimatedFare >= Number(policy.require_approval_above_fare)) {
    requiresApproval = true;
    reasons.push(`Fare ₹${params.estimatedFare.toFixed(2)} exceeds auto-approval threshold of ₹${Number(policy.require_approval_above_fare).toFixed(2)}`);
  }

  return { allowed, requiresApproval, reasons };
}

// ─────────────────────────────────────────────────────────────────────────────
// 6. CORPORATE BUDGET ENGINE (CONCURRENCY-SAFE)
// ─────────────────────────────────────────────────────────────────────────────

export async function checkBudgetAvailability(
  orgId: string,
  employeeUserId: string,
  fareAmount: number
): Promise<BudgetValidationResult> {
  await getPostgresPool();
  const org = await getCorporateOrganizationById(orgId);
  if (!org || org.status !== 'ACTIVE') {
    return {
      available: false,
      reasons: [org ? `Organization account status is ${org.status}` : 'Organization not found'],
      remainingOrgBudget: 0,
    };
  }

  const emp = await getCorporateEmployeeByUser(orgId, employeeUserId);
  if (!emp || emp.status !== 'ACTIVE') {
    return {
      available: false,
      reasons: [emp ? `Employee status is ${emp.status}` : 'Employee not affiliated with organization'],
      remainingOrgBudget: Math.max(0, Number(org.monthly_spending_limit) - Number(org.current_spend)),
    };
  }

  const orgRemaining = Math.max(0, Number(org.monthly_spending_limit) - Number(org.current_spend));
  const empRemaining = Math.max(0, Number(emp.monthly_budget) - Number(emp.spent_this_month));

  const reasons: string[] = [];
  let available = true;

  if (fareAmount > orgRemaining) {
    available = false;
    reasons.push(`Corporate credit limit exceeded. Remaining limit: ₹${orgRemaining.toFixed(2)}, Requested: ₹${fareAmount.toFixed(2)}`);
  }

  if (fareAmount > empRemaining) {
    available = false;
    reasons.push(`Employee monthly budget cap reached. Remaining allowance: ₹${empRemaining.toFixed(2)}, Requested: ₹${fareAmount.toFixed(2)}`);
  }

  return {
    available,
    reasons,
    remainingOrgBudget: orgRemaining,
    remainingEmployeeBudget: empRemaining,
  };
}

/**
 * Concurrency-safe atomic deduction using PostgreSQL UPDATE WHERE conditions.
 * Prevents race conditions from causing negative budgets.
 */
export async function deductCorporateBudgetAtomic(
  orgId: string,
  employeeUserId: string,
  fareAmount: number
): Promise<boolean> {
  await getPostgresPool();

  // 1. Atomically deduct from Organization (ensuring current_spend + fare <= monthly_spending_limit)
  const orgRes = await pgQuery(`
    UPDATE corporate_organizations
    SET current_spend = current_spend + $1, updated_at = CURRENT_TIMESTAMP
    WHERE id = $2 AND (current_spend + $1) <= monthly_spending_limit
    RETURNING current_spend, monthly_spending_limit;
  `, [fareAmount, orgId]);

  if (orgRes.rows.length === 0) {
    // Insufficient corporate spending limit
    return false;
  }

  // 2. Atomically deduct from Employee (ensuring spent_this_month + fare <= monthly_budget)
  const empRes = await pgQuery(`
    UPDATE corporate_employees
    SET spent_this_month = spent_this_month + $1
    WHERE corporate_id = $2 AND user_id = $3 AND (spent_this_month + $1) <= monthly_budget
    RETURNING spent_this_month, monthly_budget;
  `, [fareAmount, orgId, employeeUserId]);

  if (empRes.rows.length === 0) {
    // Rollback organization deduction
    await pgQuery(`
      UPDATE corporate_organizations
      SET current_spend = current_spend - $1
      WHERE id = $2;
    `, [fareAmount, orgId]);
    return false;
  }

  // Also update legacy corporate_accounts balance
  await pgQuery(`
    UPDATE corporate_accounts
    SET current_balance = current_balance + $1
    WHERE id = $2;
  `, [fareAmount, orgId]);

  return true;
}

// ─────────────────────────────────────────────────────────────────────────────
// 7. CORPORATE APPROVAL SYSTEM
// ─────────────────────────────────────────────────────────────────────────────

export async function createCorporateApprovalRequest(params: {
  orgId: string;
  bookingId: string;
  employeeUserId: string;
  estimatedFare: number;
  policyReason: string;
}): Promise<any> {
  await getPostgresPool();
  const id = `appr_${crypto.randomUUID()}`;
  const res = await pgQuery(`
    INSERT INTO corporate_approvals (
      id, organization_id, booking_id, employee_id, status, estimated_fare, policy_reason
    ) VALUES ($1, $2, $3, $4, 'PENDING_APPROVAL', $5, $6)
    RETURNING *;
  `, [id, params.orgId, params.bookingId, params.employeeUserId, params.estimatedFare, params.policyReason]);

  await logCorporateAudit(
    params.orgId,
    params.employeeUserId,
    'EMPLOYEE',
    'REQUEST_RIDE_APPROVAL',
    'corporate_approvals',
    id,
    { bookingId: params.bookingId, fare: params.estimatedFare }
  );

  return res.rows[0];
}

export async function decideCorporateApproval(params: {
  orgId: string;
  approvalId: string;
  approverUserId: string;
  decision: 'APPROVED' | 'REJECTED';
  notes?: string;
}): Promise<any> {
  await getPostgresPool();

  // 1. Fetch approval request
  const existingRes = await pgQuery(`
    SELECT * FROM corporate_approvals WHERE id = $1 AND organization_id = $2;
  `, [params.approvalId, params.orgId]);

  if (existingRes.rows.length === 0) {
    throw new Error('Approval request not found');
  }

  const approval = existingRes.rows[0];

  // 2. Strict anti-self-approval rule (employees/managers cannot approve their own requests)
  if (approval.employee_id === params.approverUserId) {
    throw new Error('Policy Violation: Employees are strictly prohibited from approving their own corporate travel requests');
  }

  // 3. Verify approver permission (OWNER, ADMIN, APPROVER, TRAVEL_MANAGER)
  const isAuthorized = await verifyCorporatePermission(params.orgId, params.approverUserId, [
    'OWNER',
    'ADMIN',
    'APPROVER',
    'TRAVEL_MANAGER',
  ]);
  if (!isAuthorized) {
    throw new Error('Unauthorized: User does not possess corporate approval authority');
  }

  // 4. Atomic state transition: only update if currently PENDING_APPROVAL
  const res = await pgQuery(`
    UPDATE corporate_approvals
    SET status = $1, approver_id = $2, decision_notes = $3, decided_at = CURRENT_TIMESTAMP
    WHERE id = $4 AND organization_id = $5 AND status = 'PENDING_APPROVAL'
    RETURNING *;
  `, [params.decision, params.approverUserId, params.notes || null, params.approvalId, params.orgId]);

  if (res.rows.length === 0) {
    throw new Error('Approval decision race condition: Request has already been resolved');
  }

  await logCorporateAudit(
    params.orgId,
    params.approverUserId,
    'APPROVER',
    `DECIDE_APPROVAL_${params.decision}`,
    'corporate_approvals',
    params.approvalId,
    { decision: params.decision, notes: params.notes }
  );

  return res.rows[0];
}

export async function listCorporateApprovals(orgId: string, status?: string): Promise<any[]> {
  await getPostgresPool();
  let query = `
    SELECT ca.*, u.full_name as employee_name, u.email as employee_email, b.pickup_address, b.drop_address, b.car_type
    FROM corporate_approvals ca
    JOIN users u ON u.id = ca.employee_id
    LEFT JOIN bookings b ON b.id = ca.booking_id
    WHERE ca.organization_id = $1
  `;
  const params: any[] = [orgId];

  if (status && status !== 'ALL') {
    params.push(status);
    query += ` AND ca.status = $${params.length}`;
  }

  query += ` ORDER BY ca.created_at DESC;`;
  const res = await pgQuery(query, params);
  return res.rows;
}

// ─────────────────────────────────────────────────────────────────────────────
// 8. CORPORATE RIDES & BILLING LEDGER
// ─────────────────────────────────────────────────────────────────────────────

export async function linkCorporateRide(params: {
  orgId: string;
  bookingId: string;
  employeeUserId: string;
  grossFare: number;
  taxAmount?: number;
  discountAmount?: number;
  departmentId?: string;
  costCenterId?: string;
  policyId?: string;
  approvalId?: string;
}): Promise<any> {
  await getPostgresPool();
  const id = `cride_${crypto.randomUUID()}`;
  const tax = params.taxAmount ?? Math.round(params.grossFare * 0.05 * 100) / 100;
  const discount = params.discountAmount ?? 0.00;
  const finalCharge = params.grossFare + tax - discount;

  const res = await pgQuery(`
    INSERT INTO corporate_rides (
      id, organization_id, booking_id, employee_id, department_id,
      cost_center_id, policy_id, approval_id, gross_fare, tax_amount,
      discount_amount, final_corporate_charge, billing_status
    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, 'PENDING')
    RETURNING *;
  `, [
    id,
    params.orgId,
    params.bookingId,
    params.employeeUserId,
    params.departmentId || null,
    params.costCenterId || null,
    params.policyId || null,
    params.approvalId || null,
    params.grossFare,
    tax,
    discount,
    finalCharge,
  ]);

  return res.rows[0];
}

// ─────────────────────────────────────────────────────────────────────────────
// 9. CORPORATE INVOICES & FINANCIAL RECONCILIATION
// ─────────────────────────────────────────────────────────────────────────────

export async function generateCorporateInvoice(
  orgId: string,
  billingPeriodStart: string,
  billingPeriodEnd: string
): Promise<any> {
  await getPostgresPool();

  // Find unbilled corporate rides
  const ridesRes = await pgQuery(`
    SELECT cr.*, b.pickup_address, b.drop_address, b.car_type, b.pickup_date, u.full_name as employee_name, ce.department
    FROM corporate_rides cr
    JOIN bookings b ON b.id = cr.booking_id
    JOIN users u ON u.id = cr.employee_id
    LEFT JOIN corporate_employees ce ON ce.user_id = cr.employee_id AND ce.corporate_id = cr.organization_id
    WHERE cr.organization_id = $1 AND cr.billing_status = 'PENDING'
    ORDER BY cr.created_at ASC;
  `, [orgId]);

  const rides = ridesRes.rows;
  if (rides.length === 0) {
    throw new Error('No unbilled corporate rides found for this organization');
  }

  const invoiceId = `cinv_${crypto.randomUUID()}`;
  const subtotal = rides.reduce((sum, r) => sum + Number(r.gross_fare), 0);
  const totalTax = rides.reduce((sum, r) => sum + Number(r.tax_amount), 0);
  const totalDiscount = rides.reduce((sum, r) => sum + Number(r.discount_amount), 0);
  const totalAmount = rides.reduce((sum, r) => sum + Number(r.final_corporate_charge), 0);

  // Safe invoice number generation: INV-CORP-YYYYMM-XXXX
  const dateStr = billingPeriodStart.replace(/-/g, '').slice(0, 6);
  const invoiceNumber = `INV-CORP-${dateStr}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;

  // Due date: 30 days after period end
  const dueDate = new Date();
  dueDate.setDate(dueDate.getDate() + 30);

  // Insert invoice
  const invRes = await pgQuery(`
    INSERT INTO corporate_invoices (
      id, organization_id, invoice_number, billing_period_start, billing_period_end,
      subtotal, tax_amount, discount_amount, total_amount, status, due_date
    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 'PENDING', $10)
    RETURNING *;
  `, [
    invoiceId,
    orgId,
    invoiceNumber,
    billingPeriodStart,
    billingPeriodEnd,
    subtotal,
    totalTax,
    totalDiscount,
    totalAmount,
    dueDate.toISOString().split('T')[0],
  ]);

  // Insert line items and mark rides as INVOICED
  for (const ride of rides) {
    const itemId = `citem_${crypto.randomUUID()}`;
    await pgQuery(`
      INSERT INTO corporate_invoice_items (
        id, invoice_id, organization_id, ride_id, booking_id,
        employee_name, department_name, pickup_address, drop_address,
        trip_date, vehicle_category, fare, tax, total
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14);
    `, [
      itemId,
      invoiceId,
      orgId,
      ride.id,
      ride.booking_id,
      ride.employee_name,
      ride.department || 'General',
      ride.pickup_address,
      ride.drop_address,
      ride.pickup_date || new Date().toISOString().split('T')[0],
      ride.car_type || 'Sedan',
      ride.gross_fare,
      ride.tax_amount,
      ride.final_corporate_charge,
    ]);

    await pgQuery(`
      UPDATE corporate_rides
      SET billing_status = 'INVOICED', invoice_id = $1
      WHERE id = $2;
    `, [invoiceId, ride.id]);
  }

  await logCorporateAudit(orgId, 'system', 'FINANCE', 'GENERATE_INVOICE', 'corporate_invoices', invoiceId, {
    invoiceNumber,
    totalAmount,
    rideCount: rides.length,
  });

  return {
    invoice: invRes.rows[0],
    itemCount: rides.length,
    items: rides,
  };
}

export async function getCorporateInvoiceById(orgId: string, invoiceId: string): Promise<any | null> {
  await getPostgresPool();
  const invRes = await pgQuery(`
    SELECT * FROM corporate_invoices WHERE id = $1 AND organization_id = $2;
  `, [invoiceId, orgId]);

  if (invRes.rows.length === 0) return null;
  const invoice = invRes.rows[0];

  const itemsRes = await pgQuery(`
    SELECT * FROM corporate_invoice_items WHERE invoice_id = $1 ORDER BY created_at ASC;
  `, [invoiceId]);

  invoice.items = itemsRes.rows;
  return invoice;
}

export async function listCorporateInvoices(orgId: string): Promise<any[]> {
  await getPostgresPool();
  const res = await pgQuery(`
    SELECT ci.*, 
      (SELECT COUNT(*) FROM corporate_invoice_items cii WHERE cii.invoice_id = ci.id) as line_item_count
    FROM corporate_invoices ci
    WHERE ci.organization_id = $1
    ORDER BY ci.created_at DESC;
  `, [orgId]);
  return res.rows;
}

export async function exportCorporateInvoiceCsv(orgId: string, invoiceId: string): Promise<string> {
  const invoice = await getCorporateInvoiceById(orgId, invoiceId);
  if (!invoice) throw new Error('Invoice not found');

  const headers = [
    'Item ID',
    'Booking ID',
    'Employee',
    'Department',
    'Trip Date',
    'Category',
    'Pickup',
    'Destination',
    'Gross Fare (INR)',
    'Tax (INR)',
    'Total (INR)',
  ];

  const rows = invoice.items.map((it: any) => [
    it.id,
    it.booking_id,
    `"${(it.employee_name || '').replace(/"/g, '""')}"`,
    `"${(it.department_name || '').replace(/"/g, '""')}"`,
    it.trip_date,
    it.vehicle_category,
    `"${(it.pickup_address || '').replace(/"/g, '""')}"`,
    `"${(it.drop_address || '').replace(/"/g, '""')}"`,
    Number(it.fare).toFixed(2),
    Number(it.tax).toFixed(2),
    Number(it.total).toFixed(2),
  ]);

  return [headers.join(','), ...rows.map((r: any) => r.join(','))].join('\n');
}

// ─────────────────────────────────────────────────────────────────────────────
// 10. CORPORATE DASHBOARD KPIS & REPORTS
// ─────────────────────────────────────────────────────────────────────────────

export async function getCorporateDashboardMetrics(orgId: string): Promise<any> {
  await getPostgresPool();
  const org = await getCorporateOrganizationById(orgId);
  if (!org) throw new Error('Organization not found');

  const empCountRes = await pgQuery(`
    SELECT 
      COUNT(*) as total_employees,
      COUNT(*) FILTER (WHERE status = 'ACTIVE') as active_employees
    FROM corporate_employees
    WHERE corporate_id = $1;
  `, [orgId]);

  const ridesCountRes = await pgQuery(`
    SELECT 
      COUNT(*) as total_rides,
      COUNT(*) FILTER (WHERE billing_status = 'INVOICED' OR billing_status = 'PAID') as completed_rides,
      COALESCE(SUM(final_corporate_charge), 0) as total_spend,
      COALESCE(AVG(final_corporate_charge), 0) as average_fare
    FROM corporate_rides
    WHERE organization_id = $1;
  `, [orgId]);

  const approvalsCountRes = await pgQuery(`
    SELECT COUNT(*) as pending_approvals
    FROM corporate_approvals
    WHERE organization_id = $1 AND status = 'PENDING_APPROVAL';
  `, [orgId]);

  const topDeptRes = await pgQuery(`
    SELECT 
      COALESCE(ce.department, 'General') as department,
      COUNT(cr.id) as ride_count,
      COALESCE(SUM(cr.final_corporate_charge), 0) as spend
    FROM corporate_rides cr
    LEFT JOIN corporate_employees ce ON ce.user_id = cr.employee_id AND ce.corporate_id = cr.organization_id
    WHERE cr.organization_id = $1
    GROUP BY ce.department
    ORDER BY spend DESC
    LIMIT 5;
  `, [orgId]);

  const totalEmployees = parseInt(empCountRes.rows[0]?.total_employees || '0', 10);
  const activeEmployees = parseInt(empCountRes.rows[0]?.active_employees || '0', 10);
  const totalRides = parseInt(ridesCountRes.rows[0]?.total_rides || '0', 10);
  const completedRides = parseInt(ridesCountRes.rows[0]?.completed_rides || '0', 10);
  const totalSpend = Number(ridesCountRes.rows[0]?.total_spend || 0);
  const avgFare = Math.round(Number(ridesCountRes.rows[0]?.average_fare || 0));
  const pendingApprovals = parseInt(approvalsCountRes.rows[0]?.pending_approvals || '0', 10);
  const remainingBudget = Math.max(0, Number(org.monthly_spending_limit) - Number(org.current_spend));

  return {
    organization: org,
    metrics: {
      totalEmployees,
      activeEmployees,
      ridesThisMonth: totalRides,
      completedRides,
      pendingApprovals,
      monthlySpend: totalSpend,
      remainingBudget,
      creditLimit: Number(org.monthly_spending_limit),
      averageFare: avgFare,
    },
    topDepartments: topDeptRes.rows,
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// 11. AUDIT LOGGING
// ─────────────────────────────────────────────────────────────────────────────

export async function logCorporateAudit(
  orgId: string,
  actorId: string,
  actorRole: string,
  action: string,
  targetType: string,
  targetId: string,
  details: any
): Promise<void> {
  try {
    const id = `caudit_${crypto.randomUUID()}`;
    await pgQuery(`
      INSERT INTO corporate_audit_logs (
        id, organization_id, actor_id, actor_role, action, target_type, target_id, details
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8);
    `, [id, orgId, actorId, actorRole, action, targetType, targetId, JSON.stringify(details || {})]);
  } catch (err: any) {
    console.error('[DriverBee Corporate Audit Log] Failed:', err.message);
  }
}
