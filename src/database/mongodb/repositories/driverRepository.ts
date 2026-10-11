import { getMongoDb } from '../connection.ts';
import type { DriverProfileDoc } from '../models.ts';
import { emitRealtimeEvent } from '../pubsub.ts';

export const INITIAL_SEED_DRIVERS: DriverProfileDoc[] = [
  {
    id: 'drv-1',
    name: 'Ramesh Naidu',
    phone: '+91 98491 11223',
    badge: 'Master Chauffeur',
    rating: 4.95,
    trips_count: 1420,
    is_on_duty: true,
    area: 'Hanamkonda',
    photo_url: 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=200&auto=format&fit=crop&q=80',
    today_earnings: 1250,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
  {
    id: 'drv-2',
    name: 'Mohammad Imran',
    phone: '+91 98492 33445',
    badge: 'Outstation Specialist',
    rating: 4.92,
    trips_count: 1180,
    is_on_duty: true,
    area: 'Kazipet',
    photo_url: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=200&auto=format&fit=crop&q=80',
    today_earnings: 950,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
  {
    id: 'drv-3',
    name: 'Srinivas Goud',
    phone: '+91 98493 55667',
    badge: 'City Route Expert',
    rating: 4.88,
    trips_count: 860,
    is_on_duty: true,
    area: 'Subedari',
    photo_url: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=200&auto=format&fit=crop&q=80',
    today_earnings: 600,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
  {
    id: 'drv-4',
    name: 'Venkatesh Rao',
    phone: '+91 98494 77889',
    badge: 'Senior Chauffeur',
    rating: 4.97,
    trips_count: 1650,
    is_on_duty: true,
    area: 'Hunter Road',
    photo_url: 'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=200&auto=format&fit=crop&q=80',
    today_earnings: 1500,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
];

export async function getAllDriversFromDb(): Promise<DriverProfileDoc[]> {
  const db = await getMongoDb();
  const coll = db.collection<DriverProfileDoc>('drivers');

  const count = await coll.countDocuments();
  if (count === 0) {
    // Seed initial roster
    for (const d of INITIAL_SEED_DRIVERS) {
      await coll.updateOne({ id: d.id }, { $set: d }, { upsert: true });
    }
  }

  return coll.find({}).sort({ rating: -1, trips_count: -1 }).toArray();
}

export async function getDriverByIdFromDb(id: string): Promise<DriverProfileDoc | null> {
  const db = await getMongoDb();
  return db.collection<DriverProfileDoc>('drivers').findOne({ id });
}

export async function createDriverInDb(driver: DriverProfileDoc): Promise<DriverProfileDoc> {
  const db = await getMongoDb();
  const coll = db.collection<DriverProfileDoc>('drivers');

  const now = new Date().toISOString();
  const record = {
    ...driver,
    created_at: driver.created_at || now,
    updated_at: now,
  };

  await coll.updateOne({ id: record.id }, { $set: record }, { upsert: true });
  emitRealtimeEvent('driver_profiles', { eventType: 'INSERT', new: record });
  return record;
}

export async function updateDriverInDb(
  id: string,
  updates: Partial<DriverProfileDoc>
): Promise<DriverProfileDoc | null> {
  const db = await getMongoDb();
  const coll = db.collection<DriverProfileDoc>('drivers');

  const now = new Date().toISOString();
  const payload = {
    ...updates,
    updated_at: now,
  };

  const result = await coll.findOneAndUpdate(
    { id },
    { $set: payload },
    { returnDocument: 'after' }
  );

  if (result) {
    emitRealtimeEvent('driver_profiles', { eventType: 'UPDATE', new: result });
  }

  return result;
}

export async function toggleDriverDutyInDb(id: string, isOnDuty: boolean): Promise<boolean> {
  const res = await updateDriverInDb(id, { is_on_duty: isOnDuty });
  return !!res;
}

export async function deleteDriverInDb(id: string): Promise<boolean> {
  const db = await getMongoDb();
  const res = await db.collection<DriverProfileDoc>('drivers').deleteOne({ id });
  if (res.deletedCount > 0) {
    emitRealtimeEvent('driver_profiles', { eventType: 'DELETE', old: { id } });
    return true;
  }
  return false;
}
