import test from 'node:test';
import assert from 'node:assert/strict';
import { getMongoDb, closeMongoConnection } from '../src/database/mongodb/connection.ts';
import {
  getUserByIdFromDb,
  createUserInDb,
} from '../src/database/mongodb/repositories/userRepository.ts';
import {
  getDriverByIdFromDb,
  createDriverInDb,
  updateDriverInDb,
  INITIAL_SEED_DRIVERS,
} from '../src/database/mongodb/repositories/driverRepository.ts';
import {
  createBookingInDb,
  getBookingByIdFromDb,
  updateBookingInDb,
} from '../src/database/mongodb/repositories/bookingRepository.ts';
import {
  addWalletCreditInDb,
  debitWalletInDb,
  getWalletTransactionsFromDb,
} from '../src/database/mongodb/repositories/walletRepository.ts';

test('Driver Mobile App E2E Lifecycle: Online -> Dispatch -> Accept -> Start -> Complete -> Wallet Payout', async (t) => {
  await getMongoDb();

  const testDriverId = 'drv-1';
  const testCustomerId = 'cust-e2e-123';
  const testBookingId = 'DB-TEST-' + Date.now();

  await t.test('1. Driver Profile Setup & Role Validation', async () => {
    // Seed driver profile and user account
    await createDriverInDb(INITIAL_SEED_DRIVERS[0]);
    await createUserInDb({
      id: testDriverId,
      full_name: 'Ramesh Naidu',
      phone: '+91 98491 11223',
      role: 'driver',
      wallet_balance: 0,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    });

    const driver = await getDriverByIdFromDb(testDriverId);
    assert.ok(driver, 'Driver record must exist in MongoDB drivers collection');
    assert.equal(driver.id, testDriverId);
    assert.equal(driver.name, 'Ramesh Naidu');
  });

  await t.test('2. Driver switches duty status to ONLINE', async () => {
    const updated = await updateDriverInDb(testDriverId, { is_on_duty: true });
    assert.ok(updated, 'Driver duty update must succeed');
    assert.equal(updated.is_on_duty, true, 'Driver must be on duty in MongoDB');
  });

  await t.test('3. Customer creates new ride booking', async () => {
    const booking = await createBookingInDb({
      id: testBookingId,
      customer_id: testCustomerId,
      customer_name: 'E2E Test Customer',
      customer_phone: '+91 9988776655',
      trip_type: 'city',
      duration: 2,
      schedule_type: 'now',
      transmission: 'automatic',
      area: 'Hanamkonda, Warangal',
      pickup_address: 'Subedari, Hanamkonda',
      car_model: 'Hyundai Creta',
      car_plate: 'TS-03-AB-1234',
      estimated_fare: 600,
      status: 'pending',
    });
    assert.ok(booking);
    assert.equal(booking.id, testBookingId);
    assert.equal(booking.status, 'pending');
  });

  await t.test('4. Backend assigns ride to online driver', async () => {
    const assigned = await updateBookingInDb(testBookingId, {
      status: 'assigned',
      assigned_driver_id: testDriverId,
      assigned_driver_name: 'Ramesh Naidu',
    });
    assert.ok(assigned);
    assert.equal(assigned.status, 'assigned');
    assert.equal(assigned.assigned_driver_id, testDriverId);
  });

  await t.test('5. Driver App receives and accepts booking', async () => {
    const accepted = await updateBookingInDb(testBookingId, {
      status: 'accepted',
      updated_at: new Date().toISOString(),
    });
    assert.ok(accepted);
    assert.equal(accepted.status, 'accepted');
  });

  await t.test('6. Driver starts the active trip', async () => {
    const active = await updateBookingInDb(testBookingId, {
      status: 'active',
      updated_at: new Date().toISOString(),
    });
    assert.ok(active);
    assert.equal(active.status, 'active');
  });

  await t.test('7. Driver completes trip and triggers settlement', async () => {
    const nowIso = new Date().toISOString();
    const completed = await updateBookingInDb(testBookingId, {
      status: 'completed',
      completed_at: nowIso,
      updated_at: nowIso,
    });
    assert.ok(completed);
    assert.equal(completed.status, 'completed');

    // Commission calculation: 85% driver, 15% platform
    const fare = completed.estimated_fare;
    const driverCut = Math.round(fare * 0.85); // 510
    const platformFee = fare - driverCut;      // 90
    assert.equal(driverCut, 510);
    assert.equal(platformFee, 90);

    // Atomic Driver Wallet credit with idempotency key
    const idemKey = `earn-${testBookingId}`;
    const result = await addWalletCreditInDb(
      testDriverId,
      driverCut,
      `Trip earnings for booking #${testBookingId}`,
      idemKey
    );
    assert.ok(result);
    assert.ok(result.balance >= driverCut);

    // Verify duplicate credit attempt is idempotent
    const duplicate = await addWalletCreditInDb(
      testDriverId,
      driverCut,
      `Trip earnings for booking #${testBookingId}`,
      idemKey
    );
    assert.equal(duplicate.balance, result.balance, 'Duplicate payout must not credit twice');
  });

  await t.test('8. Final Verification: Booking is completed in MongoDB', async () => {
    const record = await getBookingByIdFromDb(testBookingId);
    assert.ok(record);
    assert.equal(record.status, 'completed');
    assert.ok(record.completed_at);
  });

  await t.test('9. Driver goes offline after shift', async () => {
    const offDuty = await updateDriverInDb(testDriverId, { is_on_duty: false });
    assert.ok(offDuty);
    assert.equal(offDuty.is_on_duty, false);
  });

  await t.test('10. Teardown Database Connection', async () => {
    await closeMongoConnection();
  });
});
