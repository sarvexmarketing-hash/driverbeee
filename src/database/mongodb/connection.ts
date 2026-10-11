import { MongoClient, Db } from 'mongodb';

let cachedClient: MongoClient | null = null;
let cachedDb: Db | null = null;
let memoryServerInstance: any = null;

const DEFAULT_DB_NAME = 'driverbee_production';

/**
 * Connect to MongoDB database.
 * Uses MONGODB_URI if defined in environment variables.
 * In development or testing without a running external MongoDB instance,
 * automatically starts an embedded in-memory MongoDB server with full replica set features.
 */
export async function getMongoDb(): Promise<Db> {
  if (cachedDb) {
    return cachedDb;
  }

  let uri = process.env.MONGODB_URI || process.env.MONGO_URI || '';
  const dbName = process.env.MONGODB_DATABASE || process.env.MONGO_DB_NAME || DEFAULT_DB_NAME;

  if (!uri) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('[DriverBee MongoDB] Fatal: MONGODB_URI is required in production environment. In-memory fallback is strictly prohibited in production.');
    }
    // Check if we can spin up MongoMemoryServer for zero-config local development/testing
    try {
      const { MongoMemoryServer } = await import('mongodb-memory-server');
      if (!memoryServerInstance) {
        console.log('[DriverBee MongoDB] Starting embedded development database...');
        memoryServerInstance = await MongoMemoryServer.create({
          instance: {
            dbName,
          },
        });
      }
      uri = memoryServerInstance.getUri();
      console.log('[DriverBee MongoDB] Connected to embedded development database at:', uri);
    } catch (memErr) {
      console.warn('[DriverBee MongoDB] MongoMemoryServer not available, falling back to localhost:27017:', memErr);
      uri = `mongodb://127.0.0.1:27017/${dbName}`;
    }
  }

  try {
    const client = new MongoClient(uri, {
      maxPoolSize: 20,
      serverSelectionTimeoutMS: 5000,
    });

    await client.connect();
    cachedClient = client;
    cachedDb = client.db(dbName);
    console.log(`[DriverBee MongoDB] Successfully connected to database: ${dbName}`);

    // Ensure indexes upon connection
    const { ensureMongoIndexes } = await import('./indexes.ts');
    await ensureMongoIndexes(cachedDb).catch((idxErr) => {
      console.warn('[DriverBee MongoDB] Index creation notice:', idxErr.message);
    });

    return cachedDb;
  } catch (err: any) {
    console.error('[DriverBee MongoDB] Connection error:', err.message);
    throw err;
  }
}

/**
 * Returns raw MongoClient instance for transactions.
 */
export async function getMongoClient(): Promise<MongoClient> {
  if (cachedClient) return cachedClient;
  await getMongoDb();
  if (!cachedClient) throw new Error('MongoDB client failed to initialize');
  return cachedClient;
}

/**
 * Graceful shutdown of MongoDB connections.
 */
export async function closeMongoConnection(): Promise<void> {
  if (cachedClient) {
    await cachedClient.close();
    cachedClient = null;
    cachedDb = null;
  }
  if (memoryServerInstance) {
    await memoryServerInstance.stop();
    memoryServerInstance = null;
  }
}

export function isMongoMemoryFallback(): boolean {
  return !!memoryServerInstance;
}

export const closeMongoDb = closeMongoConnection;

