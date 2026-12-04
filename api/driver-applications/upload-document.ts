import {
  optimizeDocumentImage,
  generateSecureStoragePath,
  maskDocumentNumber,
} from '../../src/services/imageOptimizer.service.ts';

export default async function handler(req: any, res: any) {
  const method = req.method || 'POST';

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

  if (method !== 'POST') {
    return sendJson(405, { error: 'Method not allowed. Use POST.' });
  }

  const {
    applicationId,
    documentType,
    fileBase64,
    originalFilename,
    documentNumber,
  } = req.body || {};

  if (!applicationId || !documentType || !fileBase64) {
    return sendJson(400, {
      error: 'Missing required parameters: applicationId, documentType, and fileBase64 are required.',
    });
  }

  if (!['AADHAAR', 'PAN', 'DRIVING_LICENSE'].includes(documentType)) {
    return sendJson(400, { error: 'Invalid documentType. Must be AADHAAR, PAN, or DRIVING_LICENSE.' });
  }

  try {
    // 1. Decode incoming base64 buffer
    const base64Clean = fileBase64.replace(/^data:[^;]+;base64,/, '');
    const rawBuffer = Buffer.from(base64Clean, 'base64');

    // 2. Execute Image Optimization Pipeline (Validation -> Decode -> Resize -> Compress -> Strip Metadata)
    const optimized = await optimizeDocumentImage(rawBuffer);

    // 3. Generate Opaque Server-Side Storage Paths (never use user's original filename)
    const storagePath = generateSecureStoragePath(applicationId, documentType, false);
    const thumbnailPath = generateSecureStoragePath(applicationId, documentType, true);

    // 4. Save to local persistent storage (uploads directory)
    try {
      const fs = await import('node:fs');
      const path = await import('node:path');
      const localTargetDir = path.join(process.cwd(), 'uploads', path.dirname(storagePath));
      if (!fs.existsSync(localTargetDir)) {
        fs.mkdirSync(localTargetDir, { recursive: true });
      }
      fs.writeFileSync(path.join(process.cwd(), 'uploads', storagePath), optimized.verificationBuffer);
      fs.writeFileSync(path.join(process.cwd(), 'uploads', thumbnailPath), optimized.thumbnailBuffer);
    } catch (diskErr) {
      console.warn('[DriverBee Storage] Local disk storage notice:', diskErr);
    }

    // 5. Save binary file directly into PostgreSQL stored_files
    let storedFileId = '';
    try {
      const { saveFile } = await import('../../src/database/postgres/repositories/fileRepository.ts');
      const fileRecord = await saveFile({
        fileName: originalFilename || `${documentType.toLowerCase()}.jpg`,
        mimeType: 'image/jpeg',
        buffer: optimized.verificationBuffer,
        uploadedBy: applicationId,
        isPublic: false,
        metadata: {
          documentType,
          storagePath,
          width: optimized.width,
          height: optimized.height,
        },
      });
      storedFileId = fileRecord.id;

      const { saveDriverDocument } = await import('../../src/database/postgres/repositories/driverVerificationRepository.ts');
      const docTypeMap: Record<string, 'aadhaar' | 'pan' | 'driving_license'> = {
        AADHAAR: 'aadhaar',
        PAN: 'pan',
        DRIVING_LICENSE: 'driving_license',
      };
      await saveDriverDocument({
        driverId: applicationId,
        documentType: docTypeMap[documentType] || 'driving_license',
        documentNumber: documentNumber ? maskDocumentNumber(documentType, documentNumber) : null,
        filePath: `/api/files?id=${storedFileId}`,
        mimeType: 'image/jpeg',
        fileSizeBytes: optimized.verificationSize,
      });
    } catch (pgErr: any) {
      console.warn('[DriverBee Storage] PostgreSQL file save notice:', pgErr.message);
    }

    // 5. Delete previous document record for this type if resubmission in MongoDB
    try {
      const { getMongoDb } = await import('../../src/database/mongodb/connection.ts');
      const db = await getMongoDb();
      await db.collection('driver_documents').deleteMany({
        driver_application_id: applicationId,
        document_type: documentType,
      });
    } catch {}

    // 6. Record metadata in MongoDB
    const maskedNumber = maskDocumentNumber(documentType, documentNumber);
    const docId = `doc_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const nowIso = new Date().toISOString();

    const docRecord = {
      id: docId,
      driver_application_id: applicationId,
      document_type: documentType,
      storage_path: storagePath,
      thumbnail_path: thumbnailPath,
      original_filename: (originalFilename || `${documentType.toLowerCase()}.jpg`).slice(0, 100),
      mime_type: 'image/jpeg',
      file_size: optimized.verificationSize,
      width: optimized.width,
      height: optimized.height,
      document_number_masked: maskedNumber,
      verification_status: 'PENDING' as const,
      uploaded_at: nowIso,
      created_at: nowIso,
      updated_at: nowIso,
      thumbnail_url: `data:image/jpeg;base64,${optimized.thumbnailBuffer.toString('base64')}`,
      signed_url: `data:image/jpeg;base64,${optimized.verificationBuffer.toString('base64')}`,
    };

    const { saveDriverDocumentInDb, updateApplicationStatusInDb } = await import(
      '../../src/database/mongodb/repositories/driverApplicationRepository.ts'
    );
    await saveDriverDocumentInDb(docRecord as any);

    // 7. If application was RESUBMISSION_REQUIRED, reset status to PENDING in MongoDB
    try {
      await updateApplicationStatusInDb(applicationId, 'PENDING');
    } catch {}

    return sendJson(201, {
      success: true,
      document: docRecord,
      metrics: {
        originalKB: (rawBuffer.length / 1024).toFixed(1),
        optimizedKB: (optimized.verificationSize / 1024).toFixed(1),
        savingsPercent: `${optimized.savingsPercent}%`,
        dimensions: `${optimized.width}x${optimized.height}`,
      },
    });
  } catch (err: any) {
    console.error('[DriverBee Document Upload] Processing error:', err.message || err);
    return sendJson(400, { error: err.message || 'Image optimization or upload error' });
  }
}
