import {
  getOrCreateWallet,
  executeWalletTransaction,
  requestDriverPayout,
  getWalletTransactions,
} from '../src/database/postgres/repositories/walletRepository.ts';
import {
  addWalletCreditInDb,
  debitWalletInDb,
  getWalletTransactionsFromDb,
} from '../src/database/mongodb/repositories/walletRepository.ts';
import { getUserByIdFromDb } from '../src/database/mongodb/repositories/userRepository.ts';

export default async function handler(req: any, res: any) {
  const method = req.method || 'GET';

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

  const urlObj = new URL(req.url || '/', `http://${req.headers?.host || 'localhost'}`);
  const query = Object.fromEntries(urlObj.searchParams.entries());

  try {
    // ───────────────────────────────────────────────────────────────────────────
    // GET /api/wallet?userId=...
    // ───────────────────────────────────────────────────────────────────────────
    if (method === 'GET') {
      const { userId } = query;
      if (!userId) {
        return sendJson(400, { success: false, error: 'Missing userId parameter' });
      }

      // Check PostgreSQL wallet first
      try {
        const pgWallet = await getOrCreateWallet(userId);
        const pgTransactions = await getWalletTransactions(userId);
        return sendJson(200, {
          success: true,
          balance: Number(pgWallet.balance),
          currency: pgWallet.currency,
          transactions: pgTransactions,
        });
      } catch (pgErr) {
        // Fallback to MongoDB
        const user = await getUserByIdFromDb(userId);
        const transactions = await getWalletTransactionsFromDb(userId);
        return sendJson(200, {
          success: true,
          balance: user?.wallet_balance || 0,
          transactions,
        });
      }
    }

    // ───────────────────────────────────────────────────────────────────────────
    // POST /api/wallet (Atomic Credit / Debit / Payout with Idempotency)
    // ───────────────────────────────────────────────────────────────────────────
    if (method === 'POST') {
      const payload = req.body || {};
      const action = payload.action || query.action;
      const { userId, amount, description, bookingId, idempotencyKey, payoutMethod, payoutAccount } = payload;

      if (!userId || !amount || Number(amount) <= 0) {
        return sendJson(400, {
          success: false,
          error: 'Valid userId and positive amount are required',
        });
      }

      // Payout request
      if (action === 'payout') {
        const payoutRes = await requestDriverPayout({
          driverId: userId,
          amount: Number(amount),
          payoutMethod: payoutMethod || 'upi',
          payoutAccount: payoutAccount || 'driver@upi',
        });

        // Mirror to MongoDB
        if (payoutRes.success) {
          await debitWalletInDb(userId, Number(amount), 'Payout Withdrawal', undefined, idempotencyKey).catch(() => {});
        }

        return sendJson(payoutRes.success ? 200 : 400, payoutRes);
      }

      if (action === 'credit') {
        // Execute in PostgreSQL (Row-level lock + immutable ledger)
        const pgResult = await executeWalletTransaction({
          userId,
          amount: Number(amount),
          type: 'credit',
          category: payload.category || 'top_up',
          bookingId,
          idempotencyKey,
          description: description || 'Wallet Top-up',
        });

        // Mirror to MongoDB
        await addWalletCreditInDb(userId, Number(amount), description || 'Wallet Top-up', idempotencyKey).catch(() => {});

        return sendJson(pgResult.success ? 200 : 400, pgResult);
      }

      if (action === 'debit') {
        const pgResult = await executeWalletTransaction({
          userId,
          amount: Number(amount),
          type: 'debit',
          category: payload.category || 'trip_fare',
          bookingId,
          idempotencyKey,
          description: description || 'Wallet Debit',
        });

        // Mirror to MongoDB
        await debitWalletInDb(userId, Number(amount), description || 'Wallet Debit', bookingId, idempotencyKey).catch(() => {});

        return sendJson(pgResult.success ? 200 : 400, pgResult);
      }

      return sendJson(400, { success: false, error: 'Invalid wallet action. Use credit, debit, or payout.' });
    }

    return sendJson(405, { success: false, error: `Method ${method} not allowed` });
  } catch (err: any) {
    console.error('[DriverBee Wallet API] Error:', err);
    return sendJson(500, {
      success: false,
      error: { code: 'INTERNAL_ERROR', message: err.message || 'Internal server error' },
    });
  }
}
