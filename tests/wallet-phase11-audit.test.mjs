import test from 'node:test';
import assert from 'node:assert/strict';
import { getMongoDb, closeMongoConnection } from '../src/database/mongodb/connection.ts';
import { createUserInDb, getUserByIdFromDb } from '../src/database/mongodb/repositories/userRepository.ts';
import {
  addWalletCreditInDb,
  debitWalletInDb,
  getWalletTransactionsFromDb,
} from '../src/database/mongodb/repositories/walletRepository.ts';

test('Phase 11 Audit — Customer & Driver Wallet Lifecycle and Idempotency', async (t) => {
  await getMongoDb();

  const customerId = 'cust-audit-p11-' + Date.now();
  const driverId = 'drv-audit-p11-' + Date.now();

  await t.test('Customer Account Setup with ₹0 initial balance', async () => {
    await createUserInDb({
      id: customerId,
      full_name: 'Audit Customer',
      phone: '+91 91111 22222',
      role: 'customer',
      wallet_balance: 0,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    });

    const user = await getUserByIdFromDb(customerId);
    assert.ok(user);
    assert.equal(user.wallet_balance, 0);
  });

  await t.test('Customer: ₹500 credit -> Balance ₹500', async () => {
    const res = await addWalletCreditInDb(
      customerId,
      500,
      'Added money to wallet via UPI',
      `topup-${customerId}-1`
    );
    assert.equal(res.success, true);
    assert.equal(res.balance, 500);

    const user = await getUserByIdFromDb(customerId);
    assert.equal(user.wallet_balance, 500);
  });

  await t.test('Customer: Same request repeated -> Balance MUST remain ₹500', async () => {
    const res = await addWalletCreditInDb(
      customerId,
      500,
      'Added money to wallet via UPI (retry)',
      `topup-${customerId}-1`
    );
    assert.equal(res.success, true);
    assert.equal(res.balance, 500, 'Duplicate request with same idempotency key must not double-credit');

    const user = await getUserByIdFromDb(customerId);
    assert.equal(user.wallet_balance, 500);
  });

  await t.test('Customer: Debit ₹200 -> Balance ₹300', async () => {
    const res = await debitWalletInDb(
      customerId,
      200,
      'Trip payment deduction',
      'booking-xyz',
      `debit-${customerId}-1`
    );
    assert.equal(res.success, true);
    assert.equal(res.balance, 300);

    const user = await getUserByIdFromDb(customerId);
    assert.equal(user.wallet_balance, 300);
  });

  await t.test('Customer: Transaction ledger has Credit ₹500 and Debit ₹200', async () => {
    const txs = await getWalletTransactionsFromDb(customerId);
    assert.equal(txs.length, 2, 'Must have exactly 2 ledger records');

    const creditTx = txs.find((t) => t.type === 'credit');
    const debitTx = txs.find((t) => t.type === 'debit');

    assert.ok(creditTx, 'Credit record exists');
    assert.equal(creditTx.amount, 500);

    assert.ok(debitTx, 'Debit record exists');
    assert.equal(debitTx.amount, 200);
  });

  await t.test('Driver: Earnings -> Commission -> Net Earnings -> Payout', async () => {
    await createUserInDb({
      id: driverId,
      full_name: 'Audit Driver',
      phone: '+91 93333 44444',
      role: 'driver',
      wallet_balance: 0,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    });

    const tripGrossFare = 1000;
    const commissionPercent = 0.15; // 15% platform fee
    const platformFee = Math.round(tripGrossFare * commissionPercent); // ₹150
    const netEarnings = tripGrossFare - platformFee; // ₹850

    // Credit driver earnings
    const earnRes = await addWalletCreditInDb(
      driverId,
      netEarnings,
      `Trip earnings after ₹${platformFee} commission`,
      `driver-trip-${driverId}-1`
    );
    assert.equal(earnRes.success, true);
    assert.equal(earnRes.balance, 850);

    // Driver initiates payout of ₹500 to bank account
    const payoutRes = await debitWalletInDb(
      driverId,
      500,
      'Bank withdrawal payout transfer',
      undefined,
      `payout-${driverId}-1`
    );
    assert.equal(payoutRes.success, true);
    assert.equal(payoutRes.balance, 350);

    const driverTxs = await getWalletTransactionsFromDb(driverId);
    assert.equal(driverTxs.length, 2);
    assert.equal(driverTxs[0].type, 'debit');
    assert.equal(driverTxs[1].type, 'credit');
  });

  await t.test('Teardown database connection', async () => {
    await closeMongoConnection();
  });
});
