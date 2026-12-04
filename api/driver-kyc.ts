import {
  calculateDriverProfileScore,
  submitDriverApplication,
  updateDriverKycStatus,
  isDriverEligibleForDispatch,
  type DriverKycStatus,
} from '../src/services/driverKycService.ts';
import { enforceRole, applySecurityHeaders } from '../src/services/authMiddleware.ts';

export default async function handler(req: any, res: any) {
  applySecurityHeaders(res);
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

  try {
    if (method === 'GET') {
      const auth = enforceRole(req, res, ['driver', 'admin']);
      if (!auth.authorized) return;
      const driverId = query.driverId || query.userId || 'drv-demo-1';
      const scoreData = await calculateDriverProfileScore(driverId);
      const eligibility = await isDriverEligibleForDispatch(driverId);

      return sendJson(200, {
        success: true,
        driverId,
        profileScore: scoreData.score,
        status: scoreData.status,
        isEligibleToDrive: eligibility.eligible,
        ineligibilityReason: eligibility.reason || null,
        breakdown: scoreData.breakdown,
        completedPillars: scoreData.completedPillars,
        missingPillars: scoreData.missingPillars,
        expiringDocuments: scoreData.expiringDocuments || [],
      });
    }

    if (method === 'POST') {
      const { action } = body;

      if (action === 'SUBMIT_APPLICATION') {
        const auth = enforceRole(req, res, ['driver', 'admin']);
        if (!auth.authorized) return;
        const {
          userId,
          fullName,
          phone,
          email,
          city,
          state,
          experienceYears,
          vehicleTypes,
          serviceAreas,
          languages,
          driveCustomerCars,
          hasOwnVehicle,
          bankAccountNumber,
          bankIfsc,
          upiId,
        } = body;

        if (!userId || !fullName || !phone) {
          return sendJson(400, { success: false, error: 'userId, fullName, and phone are required' });
        }

        const result = await submitDriverApplication({
          userId,
          fullName,
          phone,
          email,
          city: city || 'Warangal',
          state: state || 'Telangana',
          experienceYears: experienceYears || 2,
          vehicleTypes,
          serviceAreas,
          languages,
          driveCustomerCars,
          hasOwnVehicle,
          bankAccountNumber,
          bankIfsc,
          upiId,
        });

        return sendJson(201, result);
      }

      if (action === 'UPDATE_STATUS') {
        const auth = enforceRole(req, res, ['admin']);
        if (!auth.authorized) return;
        const { driverId, applicationId, status, reason, adminId } = body;
        const targetId = applicationId || driverId;
        if (!targetId || !status) {
          return sendJson(400, { success: false, error: 'targetId and status are required' });
        }

        const result = await updateDriverKycStatus(
          targetId,
          status as DriverKycStatus,
          reason,
          adminId || 'admin'
        );

        if (!result.success) {
          return sendJson(400, result);
        }

        return sendJson(200, result);
      }

      return sendJson(400, { success: false, error: `Unknown action: ${action}` });
    }

    return sendJson(405, { success: false, error: `Method ${method} not allowed` });
  } catch (err: any) {
    console.error('[DriverBee Driver KYC API] Error:', err);
    return sendJson(500, { success: false, error: err.message });
  }
}
