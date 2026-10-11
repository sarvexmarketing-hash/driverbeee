import { getMongoDb } from '../connection.ts';
import type {
  DriverApplicationDoc,
  DriverDocumentDoc,
  DocumentAccessLogDoc,
  ApplicationStatus,
} from '../models.ts';
import { emitRealtimeEvent } from '../pubsub.ts';

export async function createApplicationInDb(
  app: DriverApplicationDoc
): Promise<DriverApplicationDoc> {
  const db = await getMongoDb();
  const coll = db.collection<DriverApplicationDoc>('driver_applications');

  const now = new Date().toISOString();
  const record: DriverApplicationDoc = {
    ...app,
    created_at: app.created_at || now,
    updated_at: now,
  };

  await coll.updateOne({ id: record.id }, { $set: record }, { upsert: true });
  emitRealtimeEvent('driver_applications', { eventType: 'INSERT', new: record });
  return record;
}

export async function getApplicationByIdFromDb(id: string): Promise<DriverApplicationDoc | null> {
  const db = await getMongoDb();
  const app = await db.collection<DriverApplicationDoc>('driver_applications').findOne({ id });
  if (!app) return null;

  const docs = await db
    .collection<DriverDocumentDoc>('driver_documents')
    .find({ driver_application_id: id })
    .toArray();
  app.documents = docs;
  return app;
}

export async function getApplicationByUserIdFromDb(userId: string): Promise<DriverApplicationDoc | null> {
  const db = await getMongoDb();
  const app = await db
    .collection<DriverApplicationDoc>('driver_applications')
    .find({ user_id: userId })
    .sort({ created_at: -1 })
    .limit(1)
    .next();

  if (!app) return null;

  const docs = await db
    .collection<DriverDocumentDoc>('driver_documents')
    .find({ driver_application_id: app.id })
    .toArray();
  app.documents = docs;
  return app;
}

export async function getAllApplicationsFromDb(
  statusFilter: ApplicationStatus | 'ALL' = 'ALL'
): Promise<DriverApplicationDoc[]> {
  const db = await getMongoDb();
  const query: any = {};
  if (statusFilter && statusFilter !== 'ALL') {
    query.status = statusFilter;
  }

  const apps = await db
    .collection<DriverApplicationDoc>('driver_applications')
    .find(query)
    .sort({ created_at: -1 })
    .toArray();

  const allDocs = await db.collection<DriverDocumentDoc>('driver_documents').find({}).toArray();
  const docsByAppId = new Map<string, DriverDocumentDoc[]>();
  for (const doc of allDocs) {
    if (!docsByAppId.has(doc.driver_application_id)) {
      docsByAppId.set(doc.driver_application_id, []);
    }
    docsByAppId.get(doc.driver_application_id)!.push(doc);
  }

  for (const app of apps) {
    app.documents = docsByAppId.get(app.id) || [];
  }

  return apps;
}

export async function updateApplicationStatusInDb(
  id: string,
  status: ApplicationStatus,
  reason?: string | null,
  reviewedBy?: string | null
): Promise<DriverApplicationDoc | null> {
  const db = await getMongoDb();
  const now = new Date().toISOString();

  const updates: any = {
    status,
    reviewed_at: now,
    reviewed_by: reviewedBy || 'admin',
    updated_at: now,
  };
  if (reason !== undefined) updates.rejection_reason = reason;

  const result = await db.collection<DriverApplicationDoc>('driver_applications').findOneAndUpdate(
    { id },
    { $set: updates },
    { returnDocument: 'after' }
  );

  if (result) {
    emitRealtimeEvent('driver_applications', { eventType: 'UPDATE', new: result });
  }

  return result;
}

export async function saveDriverDocumentInDb(doc: DriverDocumentDoc): Promise<DriverDocumentDoc> {
  const db = await getMongoDb();
  const coll = db.collection<DriverDocumentDoc>('driver_documents');

  const now = new Date().toISOString();
  const record: DriverDocumentDoc = {
    ...doc,
    created_at: doc.created_at || now,
    updated_at: now,
  };

  await coll.updateOne({ id: record.id }, { $set: record }, { upsert: true });
  return record;
}

export async function getDocumentByIdFromDb(id: string): Promise<DriverDocumentDoc | null> {
  const db = await getMongoDb();
  return db.collection<DriverDocumentDoc>('driver_documents').findOne({ id });
}

export async function updateDocumentVerificationInDb(
  documentId: string,
  status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'RESUBMISSION_REQUIRED',
  rejectionNote?: string | null,
  verifiedBy?: string | null
): Promise<DriverDocumentDoc | null> {
  const db = await getMongoDb();
  const now = new Date().toISOString();

  return db.collection<DriverDocumentDoc>('driver_documents').findOneAndUpdate(
    { id: documentId },
    {
      $set: {
        verification_status: status,
        rejection_note: rejectionNote || null,
        verified_by: verifiedBy || 'admin',
        verified_at: now,
        updated_at: now,
      },
    },
    { returnDocument: 'after' }
  );
}

export async function logDocumentAccessInDb(
  adminUserId: string,
  documentId: string,
  action: 'VIEW' | 'DOWNLOAD',
  ipAddress?: string | null,
  userAgent?: string | null
): Promise<void> {
  const db = await getMongoDb();
  const now = new Date().toISOString();
  const id = typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : 'log-' + Date.now();

  const logDoc: DocumentAccessLogDoc = {
    id,
    admin_user_id: adminUserId,
    document_id: documentId,
    action,
    ip_address: ipAddress || null,
    user_agent: userAgent || null,
    accessed_at: now,
  };

  await db.collection<DocumentAccessLogDoc>('document_access_logs').insertOne(logDoc as any);
}
