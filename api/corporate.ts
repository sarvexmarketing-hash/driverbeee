import { pgQuery } from '../src/database/postgres/connection.ts';
import {
  createCorporateOrganization,
  getCorporateOrganizationById,
  updateOrganizationStatus,
  listCorporateOrganizations,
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
  decideCorporateApproval,
  listCorporateApprovals,
  generateCorporateInvoice,
  getCorporateInvoiceById,
  listCorporateInvoices,
  exportCorporateInvoiceCsv,
  getCorporateDashboardMetrics,
} from '../src/services/corporateService.ts';
import { enforceRole } from '../src/services/authMiddleware.ts';

export default async function handler(req: any, res: any) {
  const auth = enforceRole(req, res, ['customer', 'admin']);
  if (!auth.authorized) return;
  const sendJson = (status: number, data: any) => {
    if (typeof res.status === 'function') res.status(status);
    else res.statusCode = status;
    if (typeof res.json === 'function') res.json(data);
    else {
      if (!res.getHeader || !res.getHeader('Content-Type')) {
        res.setHeader('Content-Type', 'application/json');
      }
      res.end(JSON.stringify(data));
    }
  };

  const method = req.method || 'GET';
  const urlObj = new URL(req.url || '/', `http://${req.headers?.host || 'localhost'}`);
  const query = Object.fromEntries(urlObj.searchParams.entries());
  const body = req.body || {};
  const action = query.action || body.action;

  try {
    // ─────────────────────────────────────────────────────────────────────────
    // GET ACTIONS
    // ─────────────────────────────────────────────────────────────────────────
    if (method === 'GET') {
      // 1. Dashboard Metrics
      if (action === 'dashboard' && query.orgId) {
        const metrics = await getCorporateDashboardMetrics(query.orgId);
        return sendJson(200, { success: true, ...metrics });
      }

      // 2. Organization Detail
      if (action === 'organization' && query.orgId) {
        const org = await getCorporateOrganizationById(query.orgId);
        if (!org) return sendJson(404, { success: false, error: 'Organization not found' });
        return sendJson(200, { success: true, organization: org });
      }

      // 3. Departments List
      if (action === 'departments' && query.orgId) {
        const depts = await listCorporateDepartments(query.orgId);
        return sendJson(200, { success: true, departments: depts });
      }

      // 4. Cost Centers List
      if (action === 'cost-centers' && query.orgId) {
        const ccs = await listCorporateCostCenters(query.orgId);
        return sendJson(200, { success: true, costCenters: ccs });
      }

      // 5. Employees List
      if (action === 'employees' && query.orgId) {
        const result = await listCorporateEmployees(query.orgId, {
          department: query.department,
          search: query.search,
          limit: query.limit ? parseInt(query.limit, 10) : undefined,
          offset: query.offset ? parseInt(query.offset, 10) : undefined,
        });
        return sendJson(200, { success: true, ...result });
      }

      // 6. Policies List
      if (action === 'policies' && query.orgId) {
        const policies = await getCorporatePolicies(query.orgId);
        return sendJson(200, { success: true, policies });
      }

      // 7. Approvals List
      if (action === 'approvals' && query.orgId) {
        const approvals = await listCorporateApprovals(query.orgId, query.status);
        return sendJson(200, { success: true, approvals });
      }

      // 8. Invoices List
      if (action === 'invoices' && query.orgId) {
        const invoices = await listCorporateInvoices(query.orgId);
        return sendJson(200, { success: true, invoices });
      }

      // 9. Invoice Detail
      if (action === 'invoice-detail' && query.orgId && query.invoiceId) {
        const invoice = await getCorporateInvoiceById(query.orgId, query.invoiceId);
        if (!invoice) return sendJson(404, { success: false, error: 'Invoice not found' });
        return sendJson(200, { success: true, invoice });
      }

      // 10. Export Invoice CSV
      if (action === 'invoice-csv' && query.orgId && query.invoiceId) {
        const csv = await exportCorporateInvoiceCsv(query.orgId, query.invoiceId);
        res.setHeader('Content-Type', 'text/csv');
        res.setHeader('Content-Disposition', `attachment; filename="invoice_${query.invoiceId}.csv"`);
        return res.end(csv);
      }

      // 11. Legacy support: query.corporateId -> return employees
      if (query.corporateId) {
        const emp = await pgQuery(`
          SELECT ce.*, u.full_name, u.phone, u.email
          FROM corporate_employees ce
          JOIN users u ON u.id = ce.user_id
          WHERE ce.corporate_id = $1;
        `, [query.corporateId]);
        return sendJson(200, { success: true, employees: emp.rows });
      }

      // 12. Default Organizations list
      const listRes = await listCorporateOrganizations({
        status: query.status,
        search: query.search,
      });

      return sendJson(200, {
        success: true,
        corporateAccounts: listRes.organizations, // Legacy key
        organizations: listRes.organizations,
        total: listRes.total,
      });
    }

    // ─────────────────────────────────────────────────────────────────────────
    // POST ACTIONS
    // ─────────────────────────────────────────────────────────────────────────
    if (method === 'POST') {
      // 1. Create Organization
      if (action === 'create-organization' || (!action && body.companyName)) {
        const name = body.name || body.companyName;
        const email = body.businessEmail || body.billingEmail;
        const phone = body.businessPhone || body.contactPhone;

        if (!name || !email || !phone) {
          return sendJson(400, { success: false, error: 'Name, email, and phone are required' });
        }

        const org = await createCorporateOrganization({
          name,
          legalName: body.legalName,
          businessEmail: email,
          businessPhone: phone,
          taxId: body.taxId,
          billingAddress: body.billingAddress,
          billingContactName: body.billingContactName,
          billingContactPhone: body.billingContactPhone,
          planTier: body.planTier || 'BUSINESS',
          monthlySpendingLimit: body.monthlySpendingLimit || body.creditLimit,
        });

        return sendJson(201, {
          success: true,
          corporateAccount: org, // Legacy key
          organization: org,
        });
      }

      // 2. Update Organization Status (Approve / Reject / Suspend)
      if (action === 'update-org-status') {
        const { orgId, status, rejectionReason, adminId } = body;
        if (!orgId || !status) {
          return sendJson(400, { success: false, error: 'orgId and status are required' });
        }
        const updated = await updateOrganizationStatus(orgId, status, { rejectionReason, adminId });
        return sendJson(200, { success: true, organization: updated });
      }

      // 3. Create Department
      if (action === 'create-department') {
        const { orgId, name, code, monthlyBudget } = body;
        if (!orgId || !name) {
          return sendJson(400, { success: false, error: 'orgId and department name are required' });
        }
        const dept = await createCorporateDepartment(orgId, { name, code, monthlyBudget });
        return sendJson(201, { success: true, department: dept });
      }

      // 4. Create Cost Center
      if (action === 'create-cost-center') {
        const { orgId, code, name, departmentId } = body;
        if (!orgId || !code || !name) {
          return sendJson(400, { success: false, error: 'orgId, code, and name are required' });
        }
        const cc = await createCorporateCostCenter(orgId, { code, name, departmentId });
        return sendJson(201, { success: true, costCenter: cc });
      }

      // 5. Add Employee
      if (action === 'add-employee') {
        const { orgId, userId, employeeId, department, monthlyBudget, designation, role } = body;
        if (!orgId || !userId) {
          return sendJson(400, { success: false, error: 'orgId and userId are required' });
        }
        const emp = await addCorporateEmployee(orgId, {
          userId,
          employeeId,
          department,
          monthlyBudget,
          designation,
          role,
        });
        return sendJson(201, { success: true, employee: emp });
      }

      // 6. Deactivate Employee
      if (action === 'deactivate-employee') {
        const { orgId, employeeRecordId } = body;
        if (!orgId || !employeeRecordId) {
          return sendJson(400, { success: false, error: 'orgId and employeeRecordId are required' });
        }
        const success = await deactivateCorporateEmployee(orgId, employeeRecordId);
        return sendJson(200, { success });
      }

      // 7. Create Policy
      if (action === 'create-policy') {
        const { orgId, policy } = body;
        if (!orgId || !policy || !policy.name) {
          return sendJson(400, { success: false, error: 'orgId and valid policy object required' });
        }
        const created = await createCorporatePolicy(orgId, policy);
        return sendJson(201, { success: true, policy: created });
      }

      // 8. Validate Policy & Budget
      if (action === 'validate-ride') {
        const { orgId, employeeUserId, category, estimatedFare, rideTimeString, zoneName } = body;
        if (!orgId || !employeeUserId || estimatedFare === undefined) {
          return sendJson(400, { success: false, error: 'orgId, employeeUserId, and estimatedFare required' });
        }

        const policyCheck = await validateRideAgainstPolicy({
          orgId,
          employeeUserId,
          category: category || 'Sedan',
          estimatedFare: Number(estimatedFare),
          rideTimeString,
          zoneName,
        });

        const budgetCheck = await checkBudgetAvailability(orgId, employeeUserId, Number(estimatedFare));

        return sendJson(200, {
          success: true,
          policy: policyCheck,
          budget: budgetCheck,
          eligibleForImmediateBooking: policyCheck.allowed && budgetCheck.available && !policyCheck.requiresApproval,
        });
      }

      // 9. Decide Approval
      if (action === 'decide-approval') {
        const { orgId, approvalId, approverUserId, decision, notes } = body;
        if (!orgId || !approvalId || !approverUserId || !decision) {
          return sendJson(400, { success: false, error: 'orgId, approvalId, approverUserId, decision required' });
        }
        const appr = await decideCorporateApproval({
          orgId,
          approvalId,
          approverUserId,
          decision,
          notes,
        });
        return sendJson(200, { success: true, approval: appr });
      }

      // 10. Generate Invoice
      if (action === 'generate-invoice') {
        const { orgId, billingPeriodStart, billingPeriodEnd } = body;
        if (!orgId || !billingPeriodStart || !billingPeriodEnd) {
          return sendJson(400, { success: false, error: 'orgId, billingPeriodStart, billingPeriodEnd required' });
        }
        const invResult = await generateCorporateInvoice(orgId, billingPeriodStart, billingPeriodEnd);
        return sendJson(201, { success: true, ...invResult });
      }

      return sendJson(400, { success: false, error: `Unknown corporate action: ${action}` });
    }

    return sendJson(405, { success: false, error: `Method ${method} not allowed` });
  } catch (err: any) {
    console.error('[DriverBee Corporate API] Error:', err);
    return sendJson(500, { success: false, error: err.message });
  }
}
