import { pgQuery, withPgTransaction, type TransactionClient } from '../connection.ts';
import crypto from 'crypto';

export interface DriverDocumentRow {
  id: string;
  driver_id: string;
  document_type: 'aadhaar' | 'pan' | 'driving_license' | 'police_clearance';
  document_number: string | null;
  file_path: string;
  mime_type: string;
  file_size_bytes: number;
  verification_status: 'pending' | 'verified' | 'rejected' | 'resubmission_required';
  rejection_reason: string | null;
  verified_by: string | null;
  verified_at: string | null;
  created_at: string;
  updated_at: string;
}

export async function saveDriverDocument(data: {
  driverId: string;
  documentType: 'aadhaar' | 'pan' | 'driving_license' | 'police_clearance';
  documentNumber?: string | null;
  filePath: string;
  mimeType?: string;
  fileSizeBytes?: number;
}): Promise<DriverDocumentRow> {
  const id = `doc_${crypto.randomUUID()}`;
  const res = await pgQuery<DriverDocumentRow>(
    `INSERT INTO driver_documents (
      id, driver_id, document_type, document_number, file_path, mime_type, file_size_bytes, verification_status
    ) VALUES ($1, $2, $3, $4, $5, $6, $7, 'pending')
    RETURNING *;`,
    [
      id,
      data.driverId,
      data.documentType,
      data.documentNumber || null,
      data.filePath,
      data.mimeType || 'image/jpeg',
      data.fileSizeBytes || 0,
    ]
  );
  return res.rows[0];
}

export async function getDriverDocuments(driverId: string): Promise<DriverDocumentRow[]> {
  const res = await pgQuery<DriverDocumentRow>(
    `SELECT * FROM driver_documents WHERE driver_id = $1 ORDER BY created_at DESC;`,
    [driverId]
  );
  return res.rows;
}

/**
 * Admin updates verification status of a document
 */
export async function updateDocumentVerificationStatus(
  documentId: string,
  status: 'verified' | 'rejected' | 'resubmission_required',
  verifiedBy: string,
  rejectionReason?: string
): Promise<DriverDocumentRow | null> {
  const res = await pgQuery<DriverDocumentRow>(
    `UPDATE driver_documents
     SET verification_status = $1, verified_by = $2, rejection_reason = $3,
         verified_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP
     WHERE id = $4
     RETURNING *;`,
    [status, verifiedBy, rejectionReason || null, documentId]
  );
  return res.rows[0] || null;
}

/**
 * Admin approves full driver application.
 * Transitions user role to 'driver', updates driver_profile, records approval history.
 */
export async function approveDriverOnboarding(
  driverId: string,
  adminId: string,
  comments?: string
): Promise<{ success: boolean; error?: string }> {
  return withPgTransaction(async (client: TransactionClient) => {
    // 1. Ensure user exists and has role 'driver'
    await client.query(
      `INSERT INTO users (id, role, is_verified)
       VALUES ($1, 'driver', true)
       ON CONFLICT (id) DO UPDATE SET role = 'driver', is_verified = true, updated_at = CURRENT_TIMESTAMP;`,
      [driverId]
    );

    // 2. Ensure driver_profiles exists and is activated
    await client.query(
      `INSERT INTO driver_profiles (id, user_id, is_on_duty)
       VALUES ($1, $2, false)
       ON CONFLICT (user_id) DO UPDATE SET updated_at = CURRENT_TIMESTAMP;`,
      [`drv_${crypto.randomUUID()}`, driverId]
    );

    // 3. Mark all pending documents as verified
    await client.query(
      `UPDATE driver_documents
       SET verification_status = 'verified', verified_by = $1, verified_at = CURRENT_TIMESTAMP
       WHERE driver_id = $2 AND verification_status = 'pending';`,
      [adminId, driverId]
    );

    // 4. Record approval history
    const histId = `dah_${crypto.randomUUID()}`;
    await client.query(
      `INSERT INTO driver_approval_history (id, driver_id, previous_status, new_status, reviewed_by, comments)
       VALUES ($1, $2, 'PENDING', 'APPROVED', $3, $4);`,
      [histId, driverId, adminId, comments || 'Approved by Admin']
    );

    // 5. Outbox event
    const outboxId = `out_${crypto.randomUUID()}`;
    await client.query(
      `INSERT INTO outbox_events (id, aggregate_type, aggregate_id, event_type, payload)
       VALUES ($1, 'driver_application', $2, 'DRIVER_APPROVED', $3);`,
      [outboxId, driverId, JSON.stringify({ driverId, adminId, status: 'APPROVED' })]
    );

    return { success: true };
  });
}
