import { getMongoDb } from '../connection.ts';
import type { WalletTransactionDoc, ProfileDoc } from '../models.ts';

export async function addWalletCreditInDb(
  userId: string,
  amount: number,
  description: string,
  idempotencyKey?: string
): Promise<{ success: boolean; balance: number; transaction?: WalletTransactionDoc; error?: string }> {
  if (amount <= 0) {
    return { success: false, balance: 0, error: 'Amount must be greater than zero' };
  }

  const db = await getMongoDb();
  const usersColl = db.collection<ProfileDoc>('users');
  const txColl = db.collection<WalletTransactionDoc>('wallet_transactions');

  // 1. Check idempotency key if provided
  if (idempotencyKey) {
    const existingTx = await txColl.findOne({ idempotency_key: idempotencyKey });
    if (existingTx) {
      const u = await usersColl.findOne({ id: userId });
      return {
        success: true,
        balance: u?.wallet_balance || 0,
        transaction: existingTx,
      };
    }
  }

  // 2. Atomically update wallet balance on user profile
  const now = new Date().toISOString();
  const updatedUser = await usersColl.findOneAndUpdate(
    { id: userId },
    {
      $inc: { wallet_balance: amount },
      $set: { updated_at: now },
    },
    { returnDocument: 'after' }
  );

  if (!updatedUser) {
    return { success: false, balance: 0, error: 'User not found' };
  }

  // 3. Insert immutable ledger entry
  const txId = typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : 'tx-' + Date.now();
  const txDoc: WalletTransactionDoc = {
    id: txId,
    user_id: userId,
    type: 'credit',
    amount,
    description,
    idempotency_key: idempotencyKey || null,
    created_at: now,
  };

  await txColl.insertOne(txDoc as any);

  return {
    success: true,
    balance: updatedUser.wallet_balance,
    transaction: txDoc,
  };
}

export async function debitWalletInDb(
  userId: string,
  amount: number,
  description: string,
  bookingId?: string,
  idempotencyKey?: string
): Promise<{ success: boolean; balance: number; transaction?: WalletTransactionDoc; error?: string }> {
  if (amount <= 0) {
    return { success: false, balance: 0, error: 'Amount must be greater than zero' };
  }

  const db = await getMongoDb();
  const usersColl = db.collection<ProfileDoc>('users');
  const txColl = db.collection<WalletTransactionDoc>('wallet_transactions');

  // 1. Idempotency check
  if (idempotencyKey) {
    const existingTx = await txColl.findOne({ idempotency_key: idempotencyKey });
    if (existingTx) {
      const u = await usersColl.findOne({ id: userId });
      return {
        success: true,
        balance: u?.wallet_balance || 0,
        transaction: existingTx,
      };
    }
  }

  // 2. Atomic check and debit: only decrement if balance >= amount
  const now = new Date().toISOString();
  const updatedUser = await usersColl.findOneAndUpdate(
    { id: userId, wallet_balance: { $gte: amount } },
    {
      $inc: { wallet_balance: -amount },
      $set: { updated_at: now },
    },
    { returnDocument: 'after' }
  );

  if (!updatedUser) {
    const userExists = await usersColl.findOne({ id: userId });
    if (!userExists) {
      return { success: false, balance: 0, error: 'User not found' };
    }
    return {
      success: false,
      balance: userExists.wallet_balance,
      error: 'Insufficient wallet balance',
    };
  }

  // 3. Ledger transaction entry
  const txId = typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : 'tx-' + Date.now();
  const txDoc: WalletTransactionDoc = {
    id: txId,
    user_id: userId,
    type: 'debit',
    amount,
    description,
    booking_id: bookingId || null,
    idempotency_key: idempotencyKey || null,
    created_at: now,
  };

  await txColl.insertOne(txDoc as any);

  return {
    success: true,
    balance: updatedUser.wallet_balance,
    transaction: txDoc,
  };
}

export async function getWalletTransactionsFromDb(userId: string): Promise<WalletTransactionDoc[]> {
  const db = await getMongoDb();
  return db
    .collection<WalletTransactionDoc>('wallet_transactions')
    .find({ user_id: userId })
    .sort({ created_at: -1 })
    .toArray();
}
