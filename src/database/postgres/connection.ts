import pgPkg, { type PoolClient, type QueryResult, type QueryResultRow } from 'pg';
const { Pool } = pgPkg;
import fs from 'fs';
import path from 'path';

let cachedPool: any = null;
let isMemoryFallback = false;

export interface TransactionClient {
  query: (text: string, params?: any[]) => Promise<QueryResult<any>>;
}

/**
 * Initialize and get PostgreSQL connection pool.
 * Seamlessly connects to DATABASE_URL / POSTGRES_URL if present,
 * or spins up an in-memory PostgreSQL instance for zero-dependency local tests.
 */
export async function getPostgresPool(): Promise<any> {
  if (cachedPool) {
    return cachedPool;
  }

  const connectionString =
    process.env.DATABASE_URL ||
    process.env.POSTGRES_URL ||
    process.env.SUPABASE_DB_URL ||
    '';

  if (connectionString) {
    try {
      const pool = new Pool({
        connectionString,
        max: 20,
        idleTimeoutMillis: 30000,
        connectionTimeoutMillis: 5000,
        ssl: connectionString.includes('localhost') || connectionString.includes('127.0.0.1')
          ? false
          : { rejectUnauthorized: false },
      });

      // Test connection
      const client = await pool.connect();
      client.release();
      cachedPool = pool;
      console.log('[DriverBee PostgreSQL] Connected to external PostgreSQL database.');
      await runPostgresMigrations(cachedPool);
      return cachedPool;
    } catch (err: any) {
      if (process.env.NODE_ENV === 'production') {
        throw new Error(`[DriverBee PostgreSQL] Fatal: Failed connecting to production PostgreSQL database (${err.message}). In-memory fallback is strictly prohibited in production.`);
      }
      console.warn('[DriverBee PostgreSQL] Failed connecting to DATABASE_URL, initializing memory fallback:', err.message);
    }
  }

  if (process.env.NODE_ENV === 'production') {
    throw new Error('[DriverBee PostgreSQL] Fatal: DATABASE_URL is missing. Production environment requires a valid authoritative external PostgreSQL database.');
  }

  // Zero-config in-memory PostgreSQL instance using pg-mem for local development and testing
  try {
    const { newDb, DataType } = await import('pg-mem');
    const db = newDb();

    // Register PostgreSQL extensions & math helper functions for geospatial SQL in pg-mem
    db.public.registerFunction({
      name: 'current_database',
      implementation: () => 'driverbee_production',
    });
    const mathDefs: Array<{ name: string; args: any[]; implementation: (...args: any[]) => number }> = [
      { name: 'radians', args: [DataType.float], implementation: (deg: number) => (Number(deg) * Math.PI) / 180 },
      { name: 'sin', args: [DataType.float], implementation: (x: number) => Math.sin(Number(x)) },
      { name: 'cos', args: [DataType.float], implementation: (x: number) => Math.cos(Number(x)) },
      {
        name: 'acos',
        args: [DataType.float],
        implementation: (x: number) => Math.acos(Math.max(-1, Math.min(1, Number(x)))),
      },
      { name: 'least', args: [DataType.float, DataType.float], implementation: (a: number, b: number) => Math.min(Number(a), Number(b)) },
    ];
    for (const fn of mathDefs) {
      try {
        db.public.registerFunction({
          name: fn.name,
          args: fn.args,
          returns: DataType.float,
          implementation: fn.implementation,
        });
      } catch {}
    }

    const pgAdapter = db.adapters.createPg();
    const pool = new pgAdapter.Pool();

    cachedPool = pool;
    isMemoryFallback = true;
    console.log('[DriverBee PostgreSQL] Initialized in-memory PostgreSQL engine for local development.');

    await runPostgresMigrations(cachedPool);
    return cachedPool;
  } catch (memErr: any) {
    console.error('[DriverBee PostgreSQL] Critical error initializing PostgreSQL engine:', memErr);
    throw memErr;
  }
}

/**
 * Run authoritative schema migrations
 */
export async function runPostgresMigrations(pool: any): Promise<void> {
  const schemaPath = path.resolve(process.cwd(), 'src/database/postgres/schema.sql');
  if (!fs.existsSync(schemaPath)) {
    console.warn('[DriverBee PostgreSQL] schema.sql not found at', schemaPath);
    return;
  }

  const sqlContent = fs.readFileSync(schemaPath, 'utf8');

  // Split into statements safely or execute in blocks
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // pg-mem and real postgres both handle bulk statements or statement arrays
    // Strip line comments and split by semicolon
    const cleanSql = sqlContent.replace(/--.*$/gm, '');
    const statements = cleanSql
      .split(';')
      .map((s) => s.trim())
      .filter((s) => s.length > 0);

    for (const statement of statements) {
      try {
        await client.query(statement);
      } catch (stmtErr: any) {
        if (!stmtErr.message?.includes('already exists')) {
          console.warn('[DriverBee PostgreSQL] Migration notice on statement:', stmtErr.message);
        }
      }
    }

    await client.query(
      `INSERT INTO _migrations (name) VALUES ($1) ON CONFLICT (name) DO NOTHING;`,
      ['20261011_initial_authoritative_schema']
    );

    await client.query('COMMIT');
    console.log('[DriverBee PostgreSQL] Schema migrations executed successfully.');
  } catch (err: any) {
    await client.query('ROLLBACK').catch(() => {});
    console.error('[DriverBee PostgreSQL] Migration transaction error:', err);
    throw err;
  } finally {
    client.release();
  }
}

/**
 * Execute a query on PostgreSQL with automatic connection handling
 */
export async function pgQuery<T extends QueryResultRow = any>(text: string, params: any[] = []): Promise<QueryResult<T>> {
  const pool = await getPostgresPool();
  return pool.query(text, params);
}

/**
 * Execute a unit of work inside a PostgreSQL transaction with automatic rollback
 */
export async function withPgTransaction<T>(
  callback: (client: TransactionClient) => Promise<T>
): Promise<T> {
  const pool = await getPostgresPool();
  const client: PoolClient = await pool.connect();

  try {
    await client.query('BEGIN');
    const result = await callback(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}

/**
 * Close PostgreSQL pool (for testing teardown)
 */
export async function closePostgresPool(): Promise<void> {
  if (cachedPool) {
    await cachedPool.end().catch(() => {});
    cachedPool = null;
    isMemoryFallback = false;
  }
}

export function isPostgresMemoryFallback(): boolean {
  return isMemoryFallback;
}
