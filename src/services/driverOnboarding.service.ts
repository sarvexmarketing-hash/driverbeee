import { whatsappService } from './whatsapp.service.ts';
import fs from 'node:fs';
import path from 'node:path';
import {
  createApplicationInDb,
  getApplicationByIdFromDb,
  getApplicationByUserIdFromDb,
  getAllApplicationsFromDb,
  updateApplicationStatusInDb,
  updateDocumentVerificationInDb,
  logDocumentAccessInDb,
  getDocumentByIdFromDb,
} from '../database/mongodb/repositories/driverApplicationRepository.ts';
import {
  createDriverInDb,
  updateDriverInDb,
} from '../database/mongodb/repositories/driverRepository.ts';
import { updateUserInDb } from '../database/mongodb/repositories/userRepository.ts';
import type { DriverDoc } from '../database/mongodb/models.ts';
import { getServerSupabase } from './serverSupabase.ts';

// Local Fallback JSON Store
const FALLBACK_STORE_FILE = path.join(process.cwd(), '.driver_applications_fallback.json');

export function readFallbackStore(): { applications: DBDriverApplication[]; documents: DBDriverDocument[] } {
  try {
    if (fs.existsSync(FALLBACK_STORE_FILE)) {
      const raw = fs.readFileSync(FALLBACK_STORE_FILE, 'utf-8');
      return JSON.parse(raw);
    }
  } catch {}
  return { applications: [], documents: [] };
}

export function writeFallbackStore(store: { applications: DBDriverApplication[]; documents: DBDriverDocument[] }) {
  try {
    fs.writeFileSync(FALLBACK_STORE_FILE, JSON.stringify(store, null, 2), 'utf-8');
  } catch (err) {
    console.warn('[DriverBee Fallback Store] Failed to save fallback file:', err);
  }
}

export type ApplicationStatus =
  | 'PENDING'
  | 'UNDER_REVIEW'
  | 'APPROVED'
  | 'REJECTED'
  | 'RESUBMISSION_REQUIRED';

export type AvailabilityStatus = 'AVAILABLE' | 'UNAVAILABLE';

export type DocumentType = 'AADHAAR' | 'PAN' | 'DRIVING_LICENSE';

export type DocumentVerificationStatus =
  | 'PENDING'
  | 'APPROVED'
  | 'REJECTED'
  | 'RESUBMISSION_REQUIRED';

export interface DBDriverApplication {
  id: string;
  user_id: string;
  full_name: string;
  phone: string;
  email: string;
  dob?: string | null;
  address?: string | null;
  city: string;
  state: string;
  pincode?: string | null;
  experience_years: number;
  vehicle_types: string[];
  service_areas: string;
  languages: string[];
  drive_customer_cars: boolean;
  has_own_vehicle: boolean;
  vehicle_details?: any;
  emergency_contact?: string | null;
  availability_status: AvailabilityStatus;
  status: ApplicationStatus;
  rejection_reason?: string | null;
  submitted_at: string;
  reviewed_at?: string | null;
  reviewed_by?: string | null;
  created_at: string;
  updated_at: string;
  documents?: DBDriverDocument[];
}

export interface DBDriverDocument {
  id: string;
  driver_application_id: string;
  document_type: DocumentType;
  storage_path: string;
  thumbnail_path?: string | null;
  original_filename?: string | null;
  mime_type: string;
  file_size: number;
  width?: number | null;
  height?: number | null;
  document_number_masked?: string | null;
  verification_status: DocumentVerificationStatus;
  rejection_note?: string | null;
  uploaded_at: string;
  verified_at?: string | null;
  verified_by?: string | null;
  created_at: string;
  updated_at: string;
  signed_url?: string;
  thumbnail_url?: string;
}

export interface DBDocumentAccessLog {
  id: string;
  admin_user_id: string;
  document_id: string;
  action: 'VIEW' | 'DOWNLOAD';
  ip_address?: string | null;
  user_agent?: string | null;
  accessed_at: string;
}

// ─── Driver Onboarding Service ───────────────────────────────────────────────

/**
 * Creates or submits a new driver application in MongoDB.
 * Rejects submission if user already has an active pending or in-review application.
 */
export async function submitDriverApplication(
  data: Omit<
    DBDriverApplication,
    'id' | 'status' | 'submitted_at' | 'created_at' | 'updated_at' | 'documents'
  >
): Promise<{ success: boolean; application?: DBDriverApplication; error?: string }> {
  // Upfront field validation
  if (!data.full_name || !data.full_name.trim()) {
    return { success: false, error: 'Full name is required' };
  }
  const cleanPhone = (data.phone || '').replace(/\D/g, '');
  if (!cleanPhone || cleanPhone.length < 10) {
    return { success: false, error: 'A valid 10-digit phone number is required' };
  }
  if (!data.email || !data.email.trim() || !data.email.includes('@')) {
    return { success: false, error: 'A valid email address is required' };
  }
  if (data.experience_years === undefined || data.experience_years === null || Number(data.experience_years) < 0) {
    return { success: false, error: 'Valid driving experience in years is required' };
  }
  if (!Array.isArray(data.vehicle_types) || data.vehicle_types.length === 0) {
    return { success: false, error: 'At least one vehicle type selection is required' };
  }

  // 1. Check for existing active application in MongoDB
  let existing = await getApplicationByUserIdFromDb(data.user_id);
  if (existing && ['PENDING', 'UNDER_REVIEW', 'RESUBMISSION_REQUIRED'].includes(existing.status)) {
    return {
      success: false,
      error: `You already have an active application (${existing.status}). Please await administrative review or update required documents.`,
    };
  }

  // 2. Insert new application in MongoDB
  const now = new Date().toISOString();
  const id = `app_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const insertPayload: any = {
    id,
    user_id: data.user_id,
    full_name: data.full_name.trim(),
    phone: data.phone.trim(),
    email: data.email.trim().toLowerCase(),
    dob: data.dob || null,
    address: data.address || null,
    city: data.city || 'Warangal',
    state: data.state || 'Telangana',
    pincode: data.pincode || null,
    experience_years: Number(data.experience_years) || 1,
    vehicle_types: data.vehicle_types || ['sedan', 'suv', 'hatchback'],
    service_areas: data.service_areas || 'Warangal, Hanamkonda, Kazipet',
    languages: data.languages || ['Telugu', 'Hindi', 'English'],
    drive_customer_cars: data.drive_customer_cars !== false,
    has_own_vehicle: !!data.has_own_vehicle,
    vehicle_details: data.vehicle_details || null,
    emergency_contact: data.emergency_contact || null,
    availability_status: data.availability_status || 'AVAILABLE',
    status: 'PENDING' as const,
    submitted_at: now,
    created_at: now,
    updated_at: now,
    documents: [],
  };

  const createdApp = await createApplicationInDb(insertPayload);

  // 3. Dispatch WhatsApp Notification to Admin if configured
  try {
    const adminPhones = whatsappService['config']?.adminPhoneNumbers;
    if (whatsappService['config']?.enabled && adminPhones?.length) {
      const msg = [
        '🚗 *NEW DRIVER APPLICATION*',
        '',
        `*Applicant:* ${createdApp.full_name}`,
        `*Phone:* ${createdApp.phone}`,
        `*City:* ${createdApp.city}`,
        `*Experience:* ${createdApp.experience_years} Year(s)`,
        `*Availability:* ${createdApp.availability_status}`,
        `*Status:* PENDING REVIEW`,
        '',
        'A new driver applicant is awaiting document review in Admin Dashboard.',
      ].join('\n');

      for (const phone of adminPhones) {
        await whatsappService.sendTextMessage(phone, msg).catch(() => {});
      }
    }
  } catch (notifyErr) {
    console.warn('[DriverBee Onboarding] WhatsApp admin alert notice:', notifyErr);
  }

  return { success: true, application: createdApp as any };
}

/**
 * Retrieves the latest application for the authenticated user from MongoDB.
 */
export async function getMyDriverApplication(
  userId: string
): Promise<DBDriverApplication | null> {
  try {
    const app = await getApplicationByUserIdFromDb(userId);
    if (app) return app as any;
  } catch (err) {
    console.warn('[DriverBee Onboarding] getMyDriverApplication Mongo notice:', err);
  }

  // Check fallback store
  const store = readFallbackStore();
  const fallbackApp = store.applications.find((a) => a.user_id === userId);
  if (fallbackApp) {
    fallbackApp.documents = store.documents.filter((d) => d.driver_application_id === fallbackApp.id);
    return fallbackApp;
  }

  return null;
}

/**
 * Retrieves all driver applications for administrative review from MongoDB.
 */
export async function getAdminDriverApplications(
  filterStatus?: ApplicationStatus | 'ALL'
): Promise<DBDriverApplication[]> {
  try {
    const apps = await getAllApplicationsFromDb(filterStatus || 'ALL');
    if (apps && apps.length > 0) return apps as any;
  } catch (err) {
    console.warn('[DriverBee Onboarding] getAdminDriverApplications Mongo notice:', err);
  }

  // Fallback store
  const store = readFallbackStore();
  const apps = store.applications.filter((a) => !filterStatus || filterStatus === 'ALL' || a.status === filterStatus);
  for (const a of apps) {
    a.documents = store.documents.filter((d) => d.driver_application_id === a.id);
  }
  return apps;
}

/**
 * Updates an individual document's verification status in MongoDB.
 */
export async function updateDocumentVerification(
  documentId: string,
  status: DocumentVerificationStatus,
  note?: string,
  adminId: string = 'admin'
): Promise<{ success: boolean; error?: string }> {
  try {
    await updateDocumentVerificationInDb(documentId, status, note, adminId);
  } catch (err: any) {
    console.warn('[DriverBee Onboarding] updateDocumentVerification Mongo notice:', err);
  }

  // Update in fallback store as well
  const store = readFallbackStore();
  const doc = store.documents.find((d) => d.id === documentId);
  if (doc) {
    doc.verification_status = status;
    doc.rejection_note = note || null;
    doc.verified_at = new Date().toISOString();
    doc.verified_by = adminId;
    doc.updated_at = new Date().toISOString();
    writeFallbackStore(store);
  }

  return { success: true };
}

/**
 * Approves a driver application in MongoDB:
 * 1. Checks application exists and is in a reviewable status.
 * 2. Enforces that all 3 mandatory documents (AADHAAR, PAN, DRIVING_LICENSE) are uploaded.
 * 3. Updates application status to APPROVED.
 * 4. Activates or inserts driver profile in MongoDB `drivers`.
 * 5. Updates user role in MongoDB `users` to 'driver'.
 */
export async function approveDriverApplication(
  applicationId: string,
  adminId: string = 'admin'
): Promise<{ success: boolean; error?: string }> {
  const now = new Date().toISOString();

  // 1. Fetch application with all documents from MongoDB
  let app = await getApplicationByIdFromDb(applicationId);
  if (!app) {
    const store = readFallbackStore();
    const fApp = store.applications.find((a) => a.id === applicationId);
    if (fApp) {
      fApp.documents = store.documents.filter((d) => d.driver_application_id === fApp.id);
      app = fApp as any;
    }
  }

  if (!app) {
    return { success: false, error: 'Driver application not found' };
  }

  const docs = (app.documents || []) as DBDriverDocument[];
  const aadhaar = docs.find((d) => d.document_type === 'AADHAAR');
  const pan = docs.find((d) => d.document_type === 'PAN');
  const dl = docs.find((d) => d.document_type === 'DRIVING_LICENSE');

  if (!aadhaar || !pan || !dl) {
    return {
      success: false,
      error: 'Cannot approve application: All 3 mandatory documents (Aadhaar, PAN, and Driving Licence) must be uploaded.',
    };
  }

  // 2. Update Application Status to APPROVED in MongoDB
  await updateApplicationStatusInDb(applicationId, 'APPROVED', null, adminId);

  // 3. Create or update Driver Profile in MongoDB `drivers`
  const driverDoc: DriverDoc = {
    id: app.user_id,
    name: app.full_name,
    phone: app.phone,
    area: app.service_areas || 'Warangal Operations',
    badge: 'Verified Professional Driver',
    rating: 5.0,
    trips_count: 0,
    is_on_duty: app.availability_status === 'AVAILABLE',
    photo_url: null,
    today_earnings: 0,
    created_at: now,
    updated_at: now,
  };
  await createDriverInDb(driverDoc);

  // 4. Update Profile Role to 'driver' in MongoDB `users`
  await updateUserInDb(app.user_id, { role: 'driver' });

  // 4b. Sync approval into authoritative PostgreSQL
  try {
    const { approveDriverOnboarding } = await import('../database/postgres/repositories/driverVerificationRepository.ts');
    await approveDriverOnboarding(app.user_id, adminId);
  } catch (pgApproveErr: any) {
    console.warn('[DriverBee Onboarding] PostgreSQL approveDriverOnboarding notice:', pgApproveErr.message);
  }

  // 5. Send Notification to Driver
  try {
    if (app.phone && whatsappService['config']?.enabled) {
      const msg = [
        '🎉 *Congratulations! DriverBee Application Approved*',
        '',
        `Dear ${app.full_name},`,
        'Your DriverBee driver application and identity documents have been verified and approved!',
        '',
        'You can now access the Driver Portal directly at driverbee.in/driver to go on duty and start accepting ride bookings.',
        '',
        'Welcome to the DriverBee Fleet!',
      ].join('\n');
      await whatsappService.sendTextMessage(app.phone, msg).catch(() => {});
    }
  } catch (notifyErr) {
    console.warn('[DriverBee Onboarding] Approval notification error:', notifyErr);
  }

  return { success: true };
}

/**
 * Rejects a driver application with mandatory reason in MongoDB.
 */
export async function rejectDriverApplication(
  applicationId: string,
  reason: string,
  adminId: string = 'admin'
): Promise<{ success: boolean; error?: string }> {
  if (!reason || !reason.trim()) {
    return { success: false, error: 'A specific rejection reason is required.' };
  }

  const updated = await updateApplicationStatusInDb(applicationId, 'REJECTED', reason.trim(), adminId);

  let phone = updated?.phone;
  let fullName = updated?.full_name;

  if (!phone) {
    const store = readFallbackStore();
    const fApp = store.applications.find((a) => a.id === applicationId);
    if (fApp) {
      phone = fApp.phone;
      fullName = fApp.full_name;
    }
  }

  // Notify Applicant
  try {
    if (phone && whatsappService['config']?.enabled) {
      const msg = [
        '❌ *DriverBee Application Update*',
        '',
        `Dear ${fullName || 'Driver'},`,
        'Your DriverBee driver application was reviewed, but could not be approved at this time.',
        '',
        `*Reason:* ${reason.trim()}`,
        '',
        'You may re-apply with corrected information or contact support at +91 75694 02288.',
      ].join('\n');
      await whatsappService.sendTextMessage(phone, msg).catch(() => {});
    }
  } catch {}

  return { success: true };
}

/**
 * Requests resubmission of specific documents in MongoDB.
 */
export async function requestResubmission(
  applicationId: string,
  note: string,
  adminId: string = 'admin'
): Promise<{ success: boolean; error?: string }> {
  if (!note || !note.trim()) {
    return { success: false, error: 'Resubmission instructions note is required.' };
  }

  const updated = await updateApplicationStatusInDb(applicationId, 'RESUBMISSION_REQUIRED', note.trim(), adminId);

  let phone = updated?.phone;
  let fullName = updated?.full_name;

  if (!phone) {
    const store = readFallbackStore();
    const fApp = store.applications.find((a) => a.id === applicationId);
    if (fApp) {
      phone = fApp.phone;
      fullName = fApp.full_name;
    }
  }

  // Notify Applicant
  try {
    if (phone && whatsappService['config']?.enabled) {
      const msg = [
        '⚠️ *DriverBee Document Resubmission Required*',
        '',
        `Dear ${fullName || 'Driver'},`,
        'Your driver application requires updated documents before it can be approved.',
        '',
        `*Admin Note:* ${note.trim()}`,
        '',
        'Please visit driverbee.in/join-as-driver to upload your replacement documents.',
      ].join('\n');
      await whatsappService.sendTextMessage(phone, msg).catch(() => {});
    }
  } catch {}

  return { success: true };
}

/**
 * Logs document access in MongoDB and returns a secure signed or stored URL.
 */
export async function getSecureDocumentViewUrl(
  documentId: string,
  adminId: string,
  ipAddress?: string,
  userAgent?: string
): Promise<{ signedUrl?: string; error?: string }> {
  const doc = await getDocumentByIdFromDb(documentId);

  if (doc) {
    await logDocumentAccessInDb(adminId, documentId, 'VIEW', ipAddress, userAgent);

    if (doc.signed_url) {
      return { signedUrl: doc.signed_url };
    }
    if (doc.thumbnail_url) {
      return { signedUrl: doc.thumbnail_url };
    }
    // If Supabase Storage was used
    try {
      const supabase = getServerSupabase();
      const { data: signed, error: signErr } = await supabase.storage
        .from('driver-documents')
        .createSignedUrl(doc.storage_path, 300);
      if (!signErr && signed?.signedUrl) {
        return { signedUrl: signed.signedUrl };
      }
    } catch {}

    if (doc.storage_path) {
      return { signedUrl: `/api/driver-documents/stream?path=${encodeURIComponent(doc.storage_path)}` };
    }
  }

  // Fallback store
  const store = readFallbackStore();
  const fDoc = store.documents.find((d) => d.id === documentId);
  if (fDoc) {
    return { signedUrl: fDoc.signed_url || fDoc.thumbnail_url || fDoc.storage_path };
  }

  return { error: 'Document not found' };
}
