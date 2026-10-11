import { getMongoDb } from '../connection.ts';
import type { FamilyMemberDoc } from '../models.ts';

export async function getFamilyMembersFromDb(userId: string): Promise<FamilyMemberDoc[]> {
  const db = await getMongoDb();
  return db
    .collection<FamilyMemberDoc>('family_members')
    .find({ user_id: userId })
    .sort({ created_at: 1 })
    .toArray();
}

export async function addFamilyMemberInDb(
  member: Omit<FamilyMemberDoc, 'id' | 'created_at'>
): Promise<FamilyMemberDoc> {
  const db = await getMongoDb();
  const coll = db.collection<FamilyMemberDoc>('family_members');

  const now = new Date().toISOString();
  const id = typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : 'fam-' + Date.now();
  const record: FamilyMemberDoc = {
    ...member,
    id,
    created_at: now,
  };

  await coll.insertOne(record as any);
  return record;
}

export async function removeFamilyMemberInDb(id: string): Promise<boolean> {
  const db = await getMongoDb();
  const res = await db.collection<FamilyMemberDoc>('family_members').deleteOne({ id });
  return (res.deletedCount || 0) > 0;
}
