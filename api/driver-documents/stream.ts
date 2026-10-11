import fs from 'node:fs';
import path from 'node:path';

export default async function handler(req: any, res: any) {
  if (req.method !== 'GET') {
    res.statusCode = 405;
    res.end('Method not allowed');
    return;
  }

  const urlObj = new URL(req.url || '/', `http://${req.headers?.host || 'localhost'}`);
  const docPath = urlObj.searchParams.get('path');

  if (!docPath) {
    res.statusCode = 400;
    res.end(JSON.stringify({ error: 'Missing path parameter' }));
    return;
  }

  // Prevent directory traversal
  const sanitizedPath = path.normalize(docPath).replace(/^(\.\.[\/\\])+/, '');
  const localFilePath = path.join(process.cwd(), 'uploads', sanitizedPath);

  if (fs.existsSync(localFilePath)) {
    const stat = fs.statSync(localFilePath);
    res.writeHead(200, {
      'Content-Type': 'image/jpeg',
      'Content-Length': stat.size,
      'Cache-Control': 'private, max-age=3600',
    });
    fs.createReadStream(localFilePath).pipe(res);
    return;
  }

  res.statusCode = 404;
  res.end(JSON.stringify({ error: 'Document file not found' }));
}
