import { pgQuery, withPgTransaction, type TransactionClient } from '../connection.ts';
import crypto from 'crypto';

export interface WalletRow {
  id: string;
  user_id: string;
  balance: number;
  currency: string;
  is_frozen: boolean;
  created_at: string;
  updated_at: string;
}

export interface WalletTransactionRow {
  id: string;
  wallet_id: string;
  user_id: string;
  booking_id: string | null;
  amount: number;
  transaction_type: 'credit' | 'debit';
  category: 'trip_earning' | 'trip_fare' | 'top_up' | 'payout' | 'refund' | 'commission' | 'payout_refund';
  balance_after: number;
  idempotency_key: string | null;
  description: string | null;
  created_at: string;
}

export async function getOrCreateWallet(userId: string): Promise<WalletRow> {
  const existing = await pgQuery<WalletRow>(`SELECT * FROM wallets WHERE user_id = $1 LIMIT 1;`, [userId]);
  if (existing.rows[0]) return existing.rows[0];

  const id = `wal_${crypto.randomUUID()}`;
  const res = await pgQuery<WalletRow>(
    `INSERT INTO wallets (id, user_id, balance, currency)
     VALUES ($1, $2, 0.00, 'INR')
     ON CONFLICT (user_id) DO UPDATE SET updated_at = CURRENT_TIMESTAMP
     RETURNING *;`,
    [id, userId]
  );
  return res.rows[0];
}

export const getWalletByUserId = getOrCreateWallet;

/**
 * Concurrency-safe atomic wallet transaction with row-level locking (SELECT ... FOR UPDATE).
 * Enforces balance >= 0, updates wallet, inserts immutable transaction ledger record,
 * and checks idempotency key.
 */
const userWalletMutexes = new Map<string, Promise<any>>();

export async function executeWalletTransaction(params: {
  userId: string;
  amount: number; // positive number
  type: 'credit' | 'debit';
  category: 'trip_earning' | 'trip_fare' | 'top_up' | 'payout' | 'refund' | 'commission' | 'payout_refund';
  bookingId?: string | null;
  idempotencyKey?: string | null;
  description?: string;
}): Promise<{ success: boolean; transaction?: WalletTransactionRow; newBalance?: number; error?: string }> {
  if (params.amount <= 0) {
    return { success: false, error: 'Transaction amount must be strictly greater than zero' };
  }

  // Queue transaction for this user to guarantee strict serial execution across async promises
  const currentMutex = userWalletMutexes.get(params.userId) || Promise.resolve();
  let releaseMutex: () => void = () => {};
  const nextMutex = new Promise<void>((resolve) => { releaseMutex = resolve; });
  userWalletMutexes.set(params.userId, nextMutex);

  await currentMutex.catch(() => {});

  try {
    return await withPgTransaction(async (client: TransactionClient) => {
    // 1. Check idempotency
    if (params.idempotencyKey) {
      const existingTx = await client.query(
        `SELECT * FROM wallet_transactions WHERE idempotency_key = $1 LIMIT 1;`,
        [params.idempotencyKey]
      );
      if (existingTx.rows.length > 0) {
        const tx = existingTx.rows[0];
        return {
          success: true,
          transaction: tx,
          newBalance: Number(tx.balance_after),
        };
      }
    }

    // 2. Lock wallet row for update
    let walletRes = await client.query(
      `SELECT * FROM wallets WHERE user_id = $1 FOR UPDATE;`,
      [params.userId]
    );

    if (walletRes.rows.length === 0) {
      const newWalletId = `wal_${crypto.randomUUID()}`;
      walletRes = await client.query(
        `INSERT INTO wallets (id, user_id, balance, currency)
         VALUES ($1, $2, 0.00, 'INR')
         RETURNING *;`,
        [newWalletId, params.userId]
      );
    }

    const wallet = walletRes.rows[0];
    if (wallet.is_frozen) {
      return { success: false, error: 'Wallet is currently frozen for compliance check' };
    }

    const currentBalance = Number(wallet.balance);
    let newBalance = currentBalance;

    if (params.type === 'debit') {
      if (currentBalance < params.amount) {
        return {
          success: false,
          error: `Insufficient wallet balance. Available: ₹${currentBalance.toFixed(2)}, Required: ₹${params.amount.toFixed(2)}`,
        };
      }
      newBalance = currentBalance - params.amount;
    } else {
      newBalance = currentBalance + params.amount;
    }

    // 3. Update wallet balance
    await client.query(
      `UPDATE wallets SET balance = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2;`,
      [newBalance, wallet.id]
    );

    // 4. Insert immutable transaction log
    const txId = `wtx_${crypto.randomUUID()}`;
    const txRes = await client.query(
      `INSERT INTO wallet_transactions (
        id, wallet_id, user_id, booking_id, amount, transaction_type,
        category, balance_after, idempotency_key, description
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
      RETURNING *;`,
      [
        txId,
        wallet.id,
        params.userId,
        params.bookingId || null,
        params.amount,
        params.type,
        params.category,
        newBalance,
        params.idempotencyKey || null,
        params.description || `${params.type.toUpperCase()}: ${params.category}`,
      ]
    );

    const tx = txRes.rows[0];

    // Outbox event
    const outboxId = `out_${crypto.randomUUID()}`;
    await client.query(
      `INSERT INTO outbox_events (id, aggregate_type, aggregate_id, event_type, payload)
       VALUES ($1, 'wallet', $2, 'WALLET_TRANSACTION_RECORDED', $3);`,
      [outboxId, tx.id, JSON.stringify(tx)]
    );

    return {
      success: true,
      transaction: tx,
      newBalance,
    };
  });
  } finally {
    releaseMutex();
    if (userWalletMutexes.get(params.userId) === nextMutex) {
      userWalletMutexes.delete(params.userId);
    }
  }
}

/**
 * Authoritative 85% driver earnings / 15% platform fee settlement.
 * Records commission, records driver earnings, and credits driver wallet atomically.
 */
export async function settleTripFareAndCommission(params: {
  bookingId: string;
  driverId: string;
  totalFare: number;
}): Promise<{
  success: boolean;
  grossFare: number;
  driverEarnings: number;
  platformFee: number;
  error?: string;
}> {
  return withPgTransaction(async (client: TransactionClient) => {
    const grossFare = params.totalFare;
    const platformRate = 0.15; // 15%
    const driverRate = 0.85;   // 85%
    const platformFee = Math.round(grossFare * platformRate * 100) / 100;
    const netDriverEarnings = Math.round(grossFare * driverRate * 100) / 100;

    // 1. Commission Record
    const commId = `comm_${crypto.randomUUID()}`;
    await client.query(
      `INSERT INTO commissions (id, booking_id, total_fare, platform_rate, platform_fee, driver_rate, driver_amount, status)
       VALUES ($1, $2, $3, $4, $5, $6, $7, 'settled')
       ON CONFLICT (booking_id) DO NOTHING;`,
      [commId, params.bookingId, grossFare, platformRate, platformFee, driverRate, netDriverEarnings]
    );

    // 2. Driver Earnings Record
    const earnId = `earn_${crypto.randomUUID()}`;
    await client.query(
      `INSERT INTO driver_earnings (id, driver_id, booking_id, gross_fare, platform_commission, net_earning, status)
       VALUES ($1, $2, $3, $4, $5, $6, 'completed')
       ON CONFLICT (booking_id) DO NOTHING;`,
      [earnId, params.driverId, params.bookingId, grossFare, platformFee, netDriverEarnings]
    );

    // 3. Update driver profile stats
    await client.query(
      `UPDATE driver_profiles
       SET today_earnings = today_earnings + $1,
           lifetime_earnings = lifetime_earnings + $1,
           trips_count = trips_count + 1,
           updated_at = CURRENT_TIMESTAMP
       WHERE user_id = $2;`,
      [netDriverEarnings, params.driverId]
    );

    // 4. Credit driver wallet
    const idemKey = `settle_${params.bookingId}_${params.driverId}`;
    const creditResult = await executeWalletTransaction({
      userId: params.driverId,
      amount: netDriverEarnings,
      type: 'credit',
      category: 'trip_earning',
      bookingId: params.bookingId,
      idempotencyKey: idemKey,
      description: `Trip earnings for booking #${params.bookingId} (85% net of ₹${grossFare.toFixed(2)})`,
    });

    if (!creditResult.success) {
      throw new Error(`Failed to credit driver wallet: ${creditResult.error}`);
    }

    return {
      success: true,
      grossFare,
      driverEarnings: netDriverEarnings,
      platformFee,
    };
  });
}

/**
 * Driver Payout Request workflow
 */
export async function requestDriverPayout(params: {
  driverId: string;
  amount: number;
  payoutMethod: 'upi' | 'bank_transfer';
  payoutAccount: string;
}): Promise<{ success: boolean; payoutId?: string; error?: string }> {
  return withPgTransaction(async (client: TransactionClient) => {
    // 1. Debit driver wallet first (idempotent with row locking)
    const idemKey = `payout_req_${params.driverId}_${Date.now()}`;
    const debitRes = await executeWalletTransaction({
      userId: params.driverId,
      amount: params.amount,
      type: 'debit',
      category: 'payout',
      idempotencyKey: idemKey,
      description: `Payout withdrawal request to ${params.payoutAccount} (${params.payoutMethod.toUpperCase()})`,
    });

    if (!debitRes.success) {
      return { success: false, error: debitRes.error };
    }

    // 2. Insert payout record
    const payoutId = `pay_${crypto.randomUUID()}`;
    await client.query(
      `INSERT INTO driver_payouts (id, driver_id, amount, payout_method, payout_account, status)
       VALUES ($1, $2, $3, $4, $5, 'requested');`,
      [payoutId, params.driverId, params.amount, params.payoutMethod, params.payoutAccount]
    );

    return { success: true, payoutId };
  });
}

export async function updateDriverPayoutStatus(params: {
  payoutId: string;
  status: 'completed' | 'failed' | 'rejected';
  failureReason?: string;
  referenceId?: string;
}): Promise<{ success: boolean; error?: string }> {
  return withPgTransaction(async (client: TransactionClient) => {
    const pRes = await client.query(
      `SELECT * FROM driver_payouts WHERE id = $1 FOR UPDATE;`,
      [params.payoutId]
    );
    if (pRes.rows.length === 0) {
      return { success: false, error: 'Payout request not found' };
    }
    const payout = pRes.rows[0];
    if (payout.status !== 'requested') {
      return { success: false, error: `Payout already in status '${payout.status}'` };
    }

    if (params.status === 'completed') {
      await client.query(
        `UPDATE driver_payouts
         SET status = 'completed', processed_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP
         WHERE id = $1;`,
        [params.payoutId]
      );
    } else {
      // Failed or rejected: refund back to driver wallet
      await client.query(
        `UPDATE driver_payouts
         SET status = $1, failure_reason = $2, updated_at = CURRENT_TIMESTAMP
         WHERE id = $3;`,
        [params.status, params.failureReason || 'Payout rejected or failed', params.payoutId]
      );

      const refundResult = await executeWalletTransaction({
        userId: payout.driver_id,
        amount: Number(payout.amount),
        type: 'credit',
        category: 'payout_refund',
        idempotencyKey: `payout_refund_${params.payoutId}`,
        description: `Refund for ${params.status} payout #${params.payoutId}: ${params.failureReason || ''}`,
      });

      if (!refundResult.success) {
        throw new Error(`Failed to refund payout amount to driver wallet: ${refundResult.error}`);
      }
    }

    return { success: true };
  });
}

export async function getWalletTransactions(userId: string): Promise<WalletTransactionRow[]> {
  const res = await pgQuery<WalletTransactionRow>(
    `SELECT * FROM wallet_transactions WHERE user_id = $1 ORDER BY created_at DESC;`,
    [userId]
  );
  return res.rows;
}
