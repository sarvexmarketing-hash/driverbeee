import { pgQuery, isPostgresMemoryFallback } from '../src/database/postgres/connection.ts';
import { getMongoDb, isMongoMemoryFallback } from '../src/database/mongodb/connection.ts';

export default async function handler(req: any, res: any) {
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

  const checks: Record<string, { status: string; latencyMs?: number; mode?: string; details?: any }> = {};
  let overallHealthy = true;

  // 1. Check PostgreSQL (Financial Source of Truth)
  const pgStart = Date.now();
  try {
    const pgRes = await pgQuery('SELECT 1 as healthy;');
    checks.postgres = {
      status: pgRes.rows[0]?.healthy === 1 ? 'UP' : 'DEGRADED',
      latencyMs: Date.now() - pgStart,
      mode: isPostgresMemoryFallback() ? 'IN_MEMORY_DEVELOPMENT' : 'EXTERNAL_PERSISTENT',
    };
  } catch (err: any) {
    checks.postgres = {
      status: 'DOWN',
      details: err.message,
    };
    overallHealthy = false;
  }

  // 2. Check MongoDB (Conversations & Operational Data)
  const mongoStart = Date.now();
  try {
    const db = await getMongoDb();
    await db.command({ ping: 1 });
    checks.mongodb = {
      status: 'UP',
      latencyMs: Date.now() - mongoStart,
      mode: isMongoMemoryFallback() ? 'IN_MEMORY_DEVELOPMENT' : 'EXTERNAL_PERSISTENT',
      details: { dbName: db.databaseName },
    };
  } catch (err: any) {
    checks.mongodb = {
      status: 'DOWN',
      details: err.message,
    };
    overallHealthy = false;
  }

  return sendJson(overallHealthy ? 200 : 503, {
    status: overallHealthy ? 'UP' : 'DOWN',
    service: 'DriverBee Backend Core',
    timestamp: new Date().toISOString(),
    checks,
  });
}
