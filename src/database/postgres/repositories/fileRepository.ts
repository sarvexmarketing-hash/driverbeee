import crypto from 'crypto';
import { pgQuery, withPgTransaction, type TransactionClient } from '../connection.ts';

export interface StoredFileRow {
  id: string;
  file_name: string;
  mime_type: string;
  file_size: number;
  file_bytes: Buffer;
  uploaded_by: string | null;
  is_public: boolean;
  checksum: string | null;
  metadata: any;
  created_at: string;
}

export interface StoredFileMetadata {
  id: string;
  file_name: string;
  mime_type: string;
  file_size: number;
  uploaded_by: string | null;
  is_public: boolean;
  checksum: string | null;
  created_at: string;
}

/**
 * Save binary file directly into PostgreSQL stored_files table.
 * Zero reliance on external cloud storage (Supabase/S3).
 */
export async function saveFile(params: {
  fileName: string;
  mimeType: string;
  buffer: Buffer;
  uploadedBy?: string | null;
  isPublic?: boolean;
  metadata?: any;
}): Promise<StoredFileMetadata> {
  const id = `fil_${crypto.randomUUID()}`;
  const checksum = crypto.createHash('sha256').update(params.buffer).digest('hex');
  const fileSize = params.buffer.length;

  const res = await pgQuery<StoredFileMetadata>(
    `INSERT INTO stored_files (
      id, file_name, mime_type, file_size, file_bytes,
      uploaded_by, is_public, checksum, metadata
    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
    RETURNING id, file_name, mime_type, file_size, uploaded_by, is_public, checksum, created_at;`,
    [
      id,
      params.fileName,
      params.mimeType,
      fileSize,
      params.buffer,
      params.uploadedBy || null,
      params.isPublic ?? false,
      checksum,
      JSON.stringify(params.metadata || {}),
    ]
  );

  return res.rows[0];
}

/**
 * Retrieve file metadata and binary content by file ID
 */
export async function getFileById(id: string): Promise<StoredFileRow | null> {
  const res = await pgQuery<StoredFileRow>(
    `SELECT * FROM stored_files WHERE id = $1 LIMIT 1;`,
    [id]
  );
  return res.rows[0] || null;
}

/**
 * Retrieve only metadata without loading binary payload into memory
 */
export async function getFileMetadataById(id: string): Promise<StoredFileMetadata | null> {
  const res = await pgQuery<StoredFileMetadata>(
    `SELECT id, file_name, mime_type, file_size, uploaded_by, is_public, checksum, created_at
     FROM stored_files WHERE id = $1 LIMIT 1;`,
    [id]
  );
  return res.rows[0] || null;
}

/**
 * Delete file record and binary data
 */
export async function deleteFileById(id: string, requesterUserId?: string): Promise<boolean> {
  let query = `DELETE FROM stored_files WHERE id = $1`;
  const params: any[] = [id];

  if (requesterUserId) {
    query += ` AND (uploaded_by = $2 OR uploaded_by IS NULL)`;
    params.push(requesterUserId);
  }

  const res = await pgQuery(query, params);
  return (res.rowCount ?? 0) > 0;
}
