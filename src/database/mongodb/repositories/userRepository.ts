import { getMongoDb } from '../connection.ts';
import type { ProfileDoc } from '../models.ts';

export async function getUserByIdFromDb(id: string): Promise<ProfileDoc | null> {
  const db = await getMongoDb();
  return db.collection<ProfileDoc>('users').findOne({ id });
}

export async function getUserByFirebaseUidFromDb(firebaseUid: string): Promise<ProfileDoc | null> {
  const db = await getMongoDb();
  return db.collection<ProfileDoc>('users').findOne({ firebase_uid: firebaseUid });
}

export async function getUserByPhoneFromDb(phone: string): Promise<ProfileDoc | null> {
  const db = await getMongoDb();
  const clean = phone.replace(/\D/g, '').slice(-10);
  if (!clean) return null;
  return db.collection<ProfileDoc>('users').findOne({
    phone: { $regex: clean }
  });
}

export async function getUserByEmailFromDb(email: string): Promise<ProfileDoc | null> {
  const db = await getMongoDb();
  const clean = email.toLowerCase().trim();
  if (!clean) return null;
  return db.collection<ProfileDoc>('users').findOne({ email: clean });
}

export async function createUserInDb(user: ProfileDoc): Promise<ProfileDoc> {
  const db = await getMongoDb();
  const coll = db.collection<ProfileDoc>('users');

  const now = new Date().toISOString();
  const record: ProfileDoc = {
    ...user,
    created_at: user.created_at || now,
    updated_at: now,
  };

  await coll.updateOne({ id: record.id }, { $set: record }, { upsert: true });
  return record;
}

export async function updateUserInDb(
  id: string,
  updates: Partial<ProfileDoc>
): Promise<ProfileDoc | null> {
  const db = await getMongoDb();
  const coll = db.collection<ProfileDoc>('users');

  const now = new Date().toISOString();
  const payload = {
    ...updates,
    updated_at: now,
  };

  return coll.findOneAndUpdate(
    { id },
    { $set: payload },
    { returnDocument: 'after' }
  );
}

export async function syncFirebaseUserInDb(params: {
  firebase_uid: string;
  phone?: string | null;
  email?: string | null;
  full_name?: string | null;
  avatar_url?: string | null;
}): Promise<ProfileDoc> {
  const db = await getMongoDb();
  const coll = db.collection<ProfileDoc>('users');

  const { firebase_uid, phone, email, full_name, avatar_url } = params;
  const cleanPhone = (phone || '').replace(/\D/g, '').slice(-10);
  const formattedPhone = cleanPhone ? `+91 ${cleanPhone}` : null;
  const cleanEmail = (email || '').toLowerCase().trim() || null;
  const targetName =
    full_name?.trim() ||
    (cleanPhone ? `Customer ${cleanPhone.slice(-4)}` : (cleanEmail ? cleanEmail.split('@')[0] : 'Customer'));

  // 1. Try finding existing by firebase_uid
  const existingByUid = await coll.findOne({ firebase_uid });
  if (existingByUid) {
    if (avatar_url && !existingByUid.avatar_url) {
      await coll.updateOne({ id: existingByUid.id }, { $set: { avatar_url, updated_at: new Date().toISOString() } });
      existingByUid.avatar_url = avatar_url;
    }
    return existingByUid;
  }

  // 2. Try finding existing by phone number (linking pre-existing customer or driver)
  if (cleanPhone) {
    const existingByPhone = await coll.findOne({
      phone: { $regex: cleanPhone },
    });
    if (existingByPhone) {
      const now = new Date().toISOString();
      const updated = await coll.findOneAndUpdate(
        { id: existingByPhone.id },
        {
          $set: {
            firebase_uid,
            avatar_url: avatar_url || existingByPhone.avatar_url,
            full_name: existingByPhone.full_name || targetName,
            updated_at: now,
          },
        },
        { returnDocument: 'after' }
      );
      if (updated) return updated;
    }
  }

  // 3. Try finding existing by email
  if (cleanEmail) {
    const existingByEmail = await coll.findOne({ email: cleanEmail });
    if (existingByEmail) {
      const now = new Date().toISOString();
      const updated = await coll.findOneAndUpdate(
        { id: existingByEmail.id },
        {
          $set: {
            firebase_uid,
            avatar_url: avatar_url || existingByEmail.avatar_url,
            phone: existingByEmail.phone || formattedPhone,
            updated_at: now,
          },
        },
        { returnDocument: 'after' }
      );
      if (updated) return updated;
    }
  }

  // 4. Create new customer profile
  const newId =
    typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID()
      : 'usr-' + Date.now();

  const now = new Date().toISOString();
  const newProfile: ProfileDoc = {
    id: newId,
    firebase_uid,
    email: cleanEmail,
    full_name: targetName,
    phone: formattedPhone,
    role: 'customer',
    city: 'Warangal',
    wallet_balance: 0,
    avatar_url: avatar_url || null,
    created_at: now,
    updated_at: now,
  };

  await coll.insertOne(newProfile as any);
  return newProfile;
}

export async function checkUserExistsInDb(params: {
  phone?: string | null;
  email?: string | null;
  firebaseUid?: string | null;
}): Promise<{ exists: boolean; profile?: ProfileDoc | null }> {
  const db = await getMongoDb();
  const coll = db.collection<ProfileDoc>('users');

  const cleanPhone = (params.phone || '').replace(/\D/g, '').slice(-10);
  const cleanEmail = (params.email || '').toLowerCase().trim();

  // Demo accounts
  if (cleanEmail === 'customer@driverbee.in' || cleanPhone === '9845012345') {
    return { exists: true };
  }
  if (cleanEmail === 'admin@driverbee.in' || cleanPhone === '9988776655') {
    return { exists: true };
  }

  if (params.firebaseUid) {
    const u = await coll.findOne({ firebase_uid: params.firebaseUid });
    if (u) return { exists: true, profile: u };
  }

  if (cleanPhone) {
    const u = await coll.findOne({ phone: { $regex: cleanPhone } });
    if (u) return { exists: true, profile: u };
  }

  if (cleanEmail) {
    const u = await coll.findOne({ email: cleanEmail });
    if (u) return { exists: true, profile: u };
  }

  return { exists: false };
}

export async function savePasswordResetInDb(email: string, token: string, expiresAt: number): Promise<void> {
  const db = await getMongoDb();
  await db.collection('password_resets').updateOne(
    { email: email.toLowerCase().trim() },
    { $set: { email: email.toLowerCase().trim(), token, expiresAt, updated_at: new Date().toISOString() } },
    { upsert: true }
  );
}

export async function verifyPasswordResetInDb(email: string, token: string): Promise<boolean> {
  const db = await getMongoDb();
  const reset = await db.collection('password_resets').findOne({ email: email.toLowerCase().trim() });
  if (reset && reset.token === token && reset.expiresAt > Date.now()) {
    return true;
  }
  return false;
}

export async function deletePasswordResetInDb(email: string): Promise<void> {
  const db = await getMongoDb();
  await db.collection('password_resets').deleteOne({ email: email.toLowerCase().trim() });
}

