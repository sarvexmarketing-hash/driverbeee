import { pgQuery, withPgTransaction } from '../database/postgres/connection.ts';
import type { TransactionClient } from '../database/postgres/connection.ts';
import crypto from 'crypto';

export type DriverKycStatus =
  | 'APPLICATION_STARTED'
  | 'SUBMITTED'
  | 'UNDER_REVIEW'
  | 'DOCUMENTS_REQUIRED'
  | 'APPROVED'
  | 'REJECTED'
  | 'SUSPENDED'
  | 'EXPIRED';

export interface ProfileScoreBreakdown {
  driverId: string;
  score: number; // 0 - 100%
  breakdown: {
    identity: { completed: boolean; points: number; weight: number };
    license: { completed: boolean; points: number; weight: number };
    vehicleRc: { completed: boolean; points: number; weight: number };
    insurance: { completed: boolean; points: number; weight: number };
    vehiclePhotos: { completed: boolean; points: number; weight: number };
    bankDetails: { completed: boolean; points: number; weight: number };
  };
  completedPillars: string[];
  missingPillars: string[];
  status: DriverKycStatus;
  isEligibleToDrive: boolean;
  expiringDocuments?: Array<{ type: string; expiryDate: string; daysRemaining: number }>;
}

export const ALLOWED_STATUS_TRANSITIONS: Record<DriverKycStatus, DriverKycStatus[]> = {
  APPLICATION_STARTED: ['SUBMITTED', 'DOCUMENTS_REQUIRED'],
  SUBMITTED: ['UNDER_REVIEW', 'DOCUMENTS_REQUIRED', 'REJECTED'],
  UNDER_REVIEW: ['APPROVED', 'DOCUMENTS_REQUIRED', 'REJECTED'],
  DOCUMENTS_REQUIRED: ['SUBMITTED', 'UNDER_REVIEW'],
  APPROVED: ['SUSPENDED', 'EXPIRED'],
  SUSPENDED: ['APPROVED', 'REJECTED'],
  EXPIRED: ['DOCUMENTS_REQUIRED', 'APPROVED'],
  REJECTED: ['APPLICATION_STARTED', 'UNDER_REVIEW'],
};

/**
 * Calculate the Driver Profile Completeness Score (0 - 100%)
 * Break down across:
 * 1. Identity (Aadhaar / PAN) - 20 pts
 * 2. Driving License - 20 pts
 * 3. Vehicle RC / Chauffeur willingness - 15 pts
 * 4. Insurance - 15 pts
 * 5. Vehicle / Driver Photos - 15 pts
 * 6. Bank / UPI Details - 15 pts
 */
export async function calculateDriverProfileScore(driverId: string): Promise<ProfileScoreBreakdown> {
  // Query driver application
  const appRes = await pgQuery(
    `SELECT * FROM driver_applications WHERE user_id = $1 OR id = $1;`,
    [driverId]
  );
  const app = appRes.rows[0];

  // Query driver documents
  const docsRes = await pgQuery(
    `SELECT * FROM driver_documents WHERE driver_id = $1;`,
    [app ? app.user_id : driverId]
  );
  const docs = docsRes.rows;

  const hasDoc = (types: string[]) => {
    return docs.some((d: any) =>
      types.some((t) => (d.document_type || '').toLowerCase().includes(t.toLowerCase())) &&
      d.verification_status !== 'rejected' &&
      !d.is_expired
    );
  };

  const identityCompleted = hasDoc(['aadhaar', 'pan']);
  const licenseCompleted = hasDoc(['driving_license', 'license']);
  const rcCompleted = hasDoc(['vehicle_rc', 'rc']) || Boolean(app?.drive_customer_cars);
  const insuranceCompleted = hasDoc(['insurance', 'policy']);
  const photosCompleted = hasDoc(['vehicle_photos', 'photo', 'avatar']) || docs.length >= 3;
  const bankCompleted = Boolean(app?.bank_account_number || app?.upi_id);

  let score = 0;
  if (identityCompleted) score += 20;
  if (licenseCompleted) score += 20;
  if (rcCompleted) score += 15;
  if (insuranceCompleted) score += 15;
  if (photosCompleted) score += 15;
  if (bankCompleted) score += 15;

  const completedPillars: string[] = [];
  const missingPillars: string[] = [];

  if (identityCompleted) completedPillars.push('Government Identity (Aadhaar/PAN)');
  else missingPillars.push('Government Identity (Aadhaar/PAN)');

  if (licenseCompleted) completedPillars.push('Commercial Driving License');
  else missingPillars.push('Commercial Driving License');

  if (rcCompleted) completedPillars.push('Vehicle RC / Chauffeur Consent');
  else missingPillars.push('Vehicle Registration Certificate (RC)');

  if (insuranceCompleted) completedPillars.push('Comprehensive Vehicle Insurance');
  else missingPillars.push('Comprehensive Vehicle Insurance');

  if (photosCompleted) completedPillars.push('Driver & Vehicle Inspection Photos');
  else missingPillars.push('Driver & Vehicle Inspection Photos');

  if (bankCompleted) completedPillars.push('Bank Account / UPI Payout Details');
  else missingPillars.push('Bank Account / UPI Payout Details');

  const currentStatus: DriverKycStatus = (app?.status as DriverKycStatus) || 'APPLICATION_STARTED';
  const isEligibleToDrive = currentStatus === 'APPROVED' && score >= 70;

  // Check document expiries
  const expiringDocuments: Array<{ type: string; expiryDate: string; daysRemaining: number }> = [];
  const now = new Date();

  for (const doc of docs) {
    if (doc.expiry_date) {
      const exp = new Date(doc.expiry_date);
      const diffMs = exp.getTime() - now.getTime();
      const daysRemaining = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
      if (daysRemaining <= 30) {
        expiringDocuments.push({
          type: doc.document_type,
          expiryDate: exp.toISOString().split('T')[0],
          daysRemaining,
        });
      }
    }
  }

  // Update profile_score in DB if app exists
  if (app && app.profile_score !== score) {
    await pgQuery(`UPDATE driver_applications SET profile_score = $1 WHERE id = $2;`, [score, app.id]);
  }

  return {
    driverId,
    score,
    breakdown: {
      identity: { completed: identityCompleted, points: identityCompleted ? 20 : 0, weight: 20 },
      license: { completed: licenseCompleted, points: licenseCompleted ? 20 : 0, weight: 20 },
      vehicleRc: { completed: rcCompleted, points: rcCompleted ? 15 : 0, weight: 15 },
      insurance: { completed: insuranceCompleted, points: insuranceCompleted ? 15 : 0, weight: 15 },
      vehiclePhotos: { completed: photosCompleted, points: photosCompleted ? 15 : 0, weight: 15 },
      bankDetails: { completed: bankCompleted, points: bankCompleted ? 15 : 0, weight: 15 },
    },
    completedPillars,
    missingPillars,
    status: currentStatus,
    isEligibleToDrive,
    expiringDocuments,
  };
}

/**
 * Submit or update driver onboarding application
 */
export async function submitDriverApplication(data: {
  userId: string;
  fullName: string;
  phone: string;
  email?: string;
  city: string;
  state: string;
  experienceYears?: number;
  vehicleTypes?: string[];
  serviceAreas?: string;
  languages?: string[];
  driveCustomerCars?: boolean;
  hasOwnVehicle?: boolean;
  bankAccountNumber?: string;
  bankIfsc?: string;
  upiId?: string;
}): Promise<{ success: boolean; application: any; profileScore: number }> {
  const existing = await pgQuery(
    `SELECT * FROM driver_applications WHERE user_id = $1;`,
    [data.userId]
  );

  let app: any;
  if (existing.rows.length > 0) {
    const res = await pgQuery(
      `UPDATE driver_applications
       SET full_name = $1, phone = $2, email = $3, city = $4, state = $5,
           experience_years = $6, vehicle_types = $7, service_areas = $8,
           languages = $9, drive_customer_cars = $10, has_own_vehicle = $11,
           bank_account_number = $12, bank_ifsc = $13, upi_id = $14,
           status = 'SUBMITTED', updated_at = CURRENT_TIMESTAMP
       WHERE user_id = $15
       RETURNING *;`,
      [
        data.fullName,
        data.phone,
        data.email || null,
        data.city,
        data.state,
        data.experienceYears || 1,
        data.vehicleTypes || ['Sedan'],
        data.serviceAreas || data.city,
        data.languages || ['Telugu', 'English'],
        data.driveCustomerCars ?? true,
        data.hasOwnVehicle ?? false,
        data.bankAccountNumber || null,
        data.bankIfsc || null,
        data.upiId || null,
        data.userId,
      ]
    );
    app = res.rows[0];
  } else {
    const id = `app_${crypto.randomUUID()}`;
    const res = await pgQuery(
      `INSERT INTO driver_applications (
        id, user_id, full_name, phone, email, city, state, experience_years,
        vehicle_types, service_areas, languages, drive_customer_cars, has_own_vehicle,
        bank_account_number, bank_ifsc, upi_id, status
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, 'SUBMITTED')
      RETURNING *;`,
      [
        id,
        data.userId,
        data.fullName,
        data.phone,
        data.email || null,
        data.city,
        data.state,
        data.experienceYears || 1,
        data.vehicleTypes || ['Sedan'],
        data.serviceAreas || data.city,
        data.languages || ['Telugu', 'English'],
        data.driveCustomerCars ?? true,
        data.hasOwnVehicle ?? false,
        data.bankAccountNumber || null,
        data.bankIfsc || null,
        data.upiId || null,
      ]
    );
    app = res.rows[0];
  }

  const scoreData = await calculateDriverProfileScore(data.userId);

  return {
    success: true,
    application: app,
    profileScore: scoreData.score,
  };
}

/**
 * Authoritative State Transition for Driver KYC Status
 */
export async function updateDriverKycStatus(
  applicationOrUserId: string,
  newStatus: DriverKycStatus,
  reason?: string,
  adminId: string = 'admin'
): Promise<{ success: boolean; application?: any; error?: string }> {
  const appRes = await pgQuery(
    `SELECT * FROM driver_applications WHERE id = $1 OR user_id = $1;`,
    [applicationOrUserId]
  );

  if (appRes.rows.length === 0) {
    return { success: false, error: 'Driver application not found' };
  }

  const current = appRes.rows[0];
  const currentStatus: DriverKycStatus = (current.status as DriverKycStatus) || 'APPLICATION_STARTED';

  // Validate allowed state transitions
  const allowed = ALLOWED_STATUS_TRANSITIONS[currentStatus] || [];
  if (!allowed.includes(newStatus)) {
    return {
      success: false,
      error: `Illegal KYC status transition from ${currentStatus} to ${newStatus}. Allowed: [${allowed.join(', ')}]`,
    };
  }

  // Update status in driver_applications
  const updateRes = await pgQuery(
    `UPDATE driver_applications
     SET status = $1, rejection_reason = $2, reviewed_by = $3, reviewed_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP
     WHERE id = $4
     RETURNING *;`,
    [newStatus, reason || null, adminId, current.id]
  );
  const updatedApp = updateRes.rows[0];

  // Log to driver_approval_history
  const histId = `dah_${crypto.randomUUID()}`;
  await pgQuery(
    `INSERT INTO driver_approval_history (id, driver_id, previous_status, new_status, reviewed_by, comments)
     VALUES ($1, $2, $3, $4, $5, $6);`,
    [histId, current.user_id, currentStatus, newStatus, adminId, reason || `Transitioned to ${newStatus}`]
  );

  // If APPROVED, promote user to driver role and create/update driver_profiles
  if (newStatus === 'APPROVED') {
    await pgQuery(`UPDATE users SET role = 'driver' WHERE id = $1;`, [current.user_id]);
    await pgQuery(
      `INSERT INTO driver_profiles (id, user_id, is_on_duty, rating, trips_count)
       VALUES ($1, $1, true, 4.90, 0)
       ON CONFLICT (id) DO UPDATE SET is_on_duty = true;`,
      [current.user_id]
    );
  }

  // If SUSPENDED, set driver profile status to inactive
  if (newStatus === 'SUSPENDED') {
    await pgQuery(
      `UPDATE driver_profiles SET is_on_duty = false WHERE user_id = $1 OR id = $1;`,
      [current.user_id]
    );
  }

  return { success: true, application: updatedApp };
}

/**
 * Check if driver is eligible to accept rides
 * Rule: Unverified, suspended, or expired drivers cannot accept rides.
 */
export async function isDriverEligibleForDispatch(
  driverId: string
): Promise<{ eligible: boolean; status?: string; reason?: string }> {
  const appRes = await pgQuery(
    `SELECT * FROM driver_applications WHERE user_id = $1 OR id = $1;`,
    [driverId]
  );

  if (appRes.rows.length === 0) {
    // If no application record exists, check users and driver_profiles for legacy/test drivers
    const userRes = await pgQuery(`SELECT * FROM users WHERE id = $1;`, [driverId]);
    if (userRes.rows.length > 0 && userRes.rows[0].role === 'driver') {
      return { eligible: true, status: 'APPROVED' };
    }
    return { eligible: false, status: 'UNREGISTERED', reason: 'Driver profile does not exist' };
  }

  const app = appRes.rows[0];
  const status: DriverKycStatus = app.status;

  if (status === 'SUSPENDED') {
    return { eligible: false, status, reason: 'Driver account is currently suspended by administration' };
  }
  if (status === 'REJECTED') {
    return { eligible: false, status, reason: 'Driver onboarding application was rejected' };
  }
  if (status === 'EXPIRED') {
    return { eligible: false, status, reason: 'Mandatory driver verification documents have expired' };
  }
  if (status !== 'APPROVED') {
    return { eligible: false, status, reason: `Driver KYC verification is incomplete (${status})` };
  }

  // Check document expiry
  const expiredDocs = await pgQuery(
    `SELECT * FROM driver_documents WHERE driver_id = $1 AND (is_expired = true OR expiry_date < CURRENT_DATE);`,
    [app.user_id]
  );
  if (expiredDocs.rows.length > 0) {
    return { eligible: false, status: 'EXPIRED', reason: 'Driving license or insurance policy has expired' };
  }

  return { eligible: true, status: 'APPROVED' };
}
