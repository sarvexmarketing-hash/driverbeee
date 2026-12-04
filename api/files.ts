import { getFileById } from '../src/database/postgres/repositories/fileRepository.ts';

export default async function handler(req: any, res: any) {
  const method = req.method || 'GET';

  if (method !== 'GET') {
    if (typeof res.status === 'function') res.status(405);
    else res.statusCode = 405;
    res.end('Method not allowed');
    return;
  }

  const urlObj = new URL(req.url || '/', `http://${req.headers?.host || 'localhost'}`);
  const id = urlObj.searchParams.get('id');

  if (!id) {
    if (typeof res.status === 'function') res.status(400);
    else res.statusCode = 400;
    res.end(JSON.stringify({ error: 'File id is required' }));
    return;
  }

  try {
    const file = await getFileById(id);
    if (!file) {
      if (typeof res.status === 'function') res.status(404);
      else res.statusCode = 404;
      res.end(JSON.stringify({ error: 'File not found' }));
      return;
    }

    // Set secure binary headers
    res.setHeader('Content-Type', file.mime_type || 'application/octet-stream');
    res.setHeader('Content-Length', file.file_size);
    res.setHeader('Content-Disposition', `inline; filename="${encodeURIComponent(file.file_name)}"`);
    res.setHeader('Cache-Control', 'private, max-age=3600');
    res.setHeader('X-Content-Type-Options', 'nosniff');

    // Send binary buffer directly from PostgreSQL
    res.end(file.file_bytes);
  } catch (err: any) {
    console.error('[DriverBee Files API] Error serving file:', err);
    if (typeof res.status === 'function') res.status(500);
    else res.statusCode = 500;
    res.end(JSON.stringify({ error: 'Failed to retrieve file from PostgreSQL storage' }));
  }
}
