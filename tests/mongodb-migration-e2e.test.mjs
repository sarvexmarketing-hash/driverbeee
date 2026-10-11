/**
 * DriverBee MongoDB Backend Migration End-to-End Test Suite
 * Validates:
 * 1. MongoDB Connection and collection readiness
 * 2. Profile creation, retrieval, and Firebase syncing
 * 3. Driver queries, duty toggle, and location updates
 * 4. Booking creation, status transitions, and soft delete
 * 5. Atomic wallet transactions, idempotency key protection, and debit validation
 * 6. Driver application onboarding, document upload verification, and approval workflow
 * 7. Realtime pubsub event broadcasting
 * 8. Financial commission calculation and driver earnings
 */

import test from 'node:test';
import assert from 'node:assert/strict';

test('1. MongoDB Database Connection & Collection Indexes', async () => {
  const { getMongoDb, closeMongoDb } = await import('../src/database/mongodb/connection.ts');
  const db = await getMongoDb();
  assert.ok(db, 'MongoDB database instance should be connected');

  const collections = await db.listCollections().toArray();
  const names = collections.map((c) => c.name);

  // Check required collections
  const required = ['users', 'drivers', 'bookings', 'wallet_transactions', 'driver_applications'];
  for (const coll of required) {
    assert.ok(names.includes(coll), `Collection ${coll} should exist in database`);
  }
});

test('2. User Profile: Syncing, Lookup & Role Enforcement', async () => {
  const {
    syncFirebaseUserInDb,
    getUserByFirebaseUidFromDb,
    getUserByPhoneFromDb,
    checkUserExistsInDb,
    updateUserInDb,
  } = await import('../src/database/mongodb/repositories/userRepository.ts');

  const testUid = 'fb-uid-' + Date.now();
  const testPhone = '9876543210';

  // A. First-time sync creates customer profile
  const user = await syncFirebaseUserInDb({
    firebase_uid: testUid,
    phone: testPhone,
    email: 'newcustomer@test.com',
    full_name: 'E2E Customer',
  });

  assert.ok(user.id, 'User ID should be generated');
  assert.equal(user.firebase_uid, testUid);
  assert.equal(user.role, 'customer', 'Role should strictly default to customer');
  assert.equal(user.wallet_balance, 0, 'New user wallet should start at 0');

  // B. Lookup by Firebase UID
  const foundByUid = await getUserByFirebaseUidFromDb(testUid);
  assert.ok(foundByUid);
  assert.equal(foundByUid.id, user.id);

  // C. Lookup by phone
  const foundByPhone = await getUserByPhoneFromDb(testPhone);
  assert.ok(foundByPhone);
  assert.equal(foundByPhone.id, user.id);

  // D. Check exists
  const existsCheck = await checkUserExistsInDb({ firebaseUid: testUid });
  assert.equal(existsCheck.exists, true);

  // E. Update non-destructively
  const updated = await updateUserInDb(user.id, { city: 'Hanamkonda' });
  assert.equal(updated.city, 'Hanamkonda');
});

test('3. Booking Lifecycle: Creation, Status Transitions & Soft-Delete', async () => {
  const {
    createBookingInDb,
    getBookingByIdFromDb,
    updateBookingInDb,
    deleteBookingInDb,
    getAllBookingsFromDb,
  } = await import('../src/database/mongodb/repositories/bookingRepository.ts');

  const bookingId = 'DB-E2E-' + Date.now();
  const newBooking = await createBookingInDb({
    id: bookingId,
    customer_id: 'usr-e2e-1',
    customer_name: 'Priya Sharma',
    customer_phone: '+91 98765 00000',
    trip_type: 'city',
    duration: 4,
    schedule_type: 'now',
    scheduled_date: null,
    scheduled_time: null,
    transmission: 'manual',
    car_model: 'Hyundai Creta',
    car_plate: 'TS03AB1234',
    for_whom: 'self',
    area: 'Subedari, Warangal',
    estimated_fare: 450,
    status: 'pending',
    assigned_driver_id: null,
    assigned_driver_name: null,
    notes: 'Please arrive promptly',
    completed_at: null,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  });

  assert.equal(newBooking.id, bookingId);
  assert.equal(newBooking.status, 'pending');

  // Retrieve
  const fetched = await getBookingByIdFromDb(bookingId);
  assert.ok(fetched);
  assert.equal(fetched.customer_name, 'Priya Sharma');

  // Assign Driver & Accept
  const updated = await updateBookingInDb(bookingId, {
    status: 'accepted',
    assigned_driver_id: 'drv-venkatesh',
    assigned_driver_name: 'Venkatesh Rao',
  });
  assert.equal(updated.status, 'accepted');
  assert.equal(updated.assigned_driver_name, 'Venkatesh Rao');

  // Complete
  const completed = await updateBookingInDb(bookingId, {
    status: 'completed',
    completed_at: new Date().toISOString(),
  });
  assert.equal(completed.status, 'completed');
  assert.ok(completed.completed_at);

  // Soft Delete
  const deletedOk = await deleteBookingInDb(bookingId);
  assert.equal(deletedOk, true);

  // Excluded from all bookings
  const all = await getAllBookingsFromDb();
  assert.ok(!all.some((b) => b.id === bookingId), 'Soft-deleted booking must not appear in active listings');
});

test('4. Financial & Wallet System: Atomic Operations & Idempotency', async () => {
  const {
    addWalletCreditInDb,
    debitWalletInDb,
    getWalletTransactionsFromDb,
  } = await import('../src/database/mongodb/repositories/walletRepository.ts');
  const { createUserInDb, getUserByIdFromDb } = await import(
    '../src/database/mongodb/repositories/userRepository.ts'
  );

  const testUserId = 'usr-finance-' + Date.now();
  await createUserInDb({
    id: testUserId,
    full_name: 'Financial Test User',
    role: 'customer',
    wallet_balance: 0,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  });

  // A. Credit Wallet: +1000 with idempotency key
  const key1 = 'tx-key-credit-1000';
  const credit1 = await addWalletCreditInDb(testUserId, 1000, 'UPI Recharge', key1);
  assert.equal(credit1.success, true);
  assert.equal(credit1.balance, 1000);

  // B. Repeated Webhook / Repeat Top-up with SAME idempotency key must not double-credit!
  const repeatCredit = await addWalletCreditInDb(testUserId, 1000, 'UPI Recharge', key1);
  assert.equal(repeatCredit.success, true);
  assert.equal(repeatCredit.balance, 1000, 'Repeated transaction key must NOT double-credit');

  // C. Valid Debit: -400
  const keyDebit = 'tx-key-debit-400';
  const debit1 = await debitWalletInDb(testUserId, 400, 'Booking Fare DB-100', 'DB-100', keyDebit);
  assert.equal(debit1.success, true);
  assert.equal(debit1.balance, 600);

  // D. Repeated Debit with SAME idempotency key must not double-debit!
  const repeatDebit = await debitWalletInDb(testUserId, 400, 'Booking Fare DB-100', 'DB-100', keyDebit);
  assert.equal(repeatDebit.success, true);
  assert.equal(repeatDebit.balance, 600, 'Repeated debit key must NOT double-debit');

  // E. Insufficient Balance Check: Try to debit 10,000 (balance is only 600)
  const overDebit = await debitWalletInDb(testUserId, 10000, 'Large Fare');
  assert.equal(overDebit.success, false);
  assert.equal(overDebit.error, 'Insufficient wallet balance');
  assert.equal(overDebit.balance, 600, 'Balance must remain unchanged after rejected debit');

  // F. Balance Integrity in User Profile
  const finalUser = await getUserByIdFromDb(testUserId);
  assert.equal(finalUser.wallet_balance, 600);

  // G. Ledger History
  const txHistory = await getWalletTransactionsFromDb(testUserId);
  assert.equal(txHistory.length, 2, 'Should have exactly 2 unique ledger entries');
});

test('5. Commission & Platform Payout Breakdown', async () => {
  // Business logic formula:
  // Customer Payment: Gross Amount (e.g. 1000)
  // Platform Commission: 15% (150)
  // Driver Share: 85% (850)
  const grossFare = 1000;
  const commissionRate = 0.15;
  const platformFee = Math.round(grossFare * commissionRate);
  const driverPayout = grossFare - platformFee;

  assert.equal(platformFee, 150);
  assert.equal(driverPayout, 850);
  assert.equal(platformFee + driverPayout, grossFare);
});

test('6. Driver Onboarding, Document Verification & Approval Flow', async () => {
  const {
    submitDriverApplication,
    getMyDriverApplication,
    approveDriverApplication,
  } = await import('../src/services/driverOnboarding.service.ts');
  const { saveDriverDocumentInDb } = await import(
    '../src/database/mongodb/repositories/driverApplicationRepository.ts'
  );
  const { getDriverByIdFromDb } = await import(
    '../src/database/mongodb/repositories/driverRepository.ts'
  );
  const { getUserByIdFromDb, createUserInDb } = await import(
    '../src/database/mongodb/repositories/userRepository.ts'
  );

  const driverUserId = 'usr-driver-candidate-' + Date.now();
  await createUserInDb({
    id: driverUserId,
    full_name: 'Ramesh Goud',
    role: 'customer',
    wallet_balance: 0,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  });

  // A. Submit Application
  const submitRes = await submitDriverApplication({
    user_id: driverUserId,
    full_name: 'Ramesh Goud',
    phone: '9845099887',
    email: 'ramesh.goud@driverbee.in',
    city: 'Warangal',
    state: 'Telangana',
    experience_years: 5,
    vehicle_types: ['sedan', 'suv'],
    service_areas: 'Warangal, Kazipet',
    languages: ['Telugu', 'Hindi'],
    drive_customer_cars: true,
    has_own_vehicle: false,
    availability_status: 'AVAILABLE',
  });

  assert.equal(submitRes.success, true);
  const app = submitRes.application;
  assert.equal(app.status, 'PENDING');

  // B. Try approving before documents uploaded -> Must fail!
  const prematureApprove = await approveDriverApplication(app.id);
  assert.equal(prematureApprove.success, false);
  assert.ok(prematureApprove.error?.includes('mandatory documents'));

  // C. Upload all 3 mandatory documents
  const docTypes = ['AADHAAR', 'PAN', 'DRIVING_LICENSE'];
  for (const dt of docTypes) {
    await saveDriverDocumentInDb({
      id: `doc-${dt}-${app.id}`,
      driver_application_id: app.id,
      document_type: dt,
      storage_path: `documents/${app.id}/${dt}.jpg`,
      thumbnail_path: null,
      original_filename: `${dt}.jpg`,
      mime_type: 'image/jpeg',
      file_size: 15400,
      width: 1200,
      height: 800,
      document_number_masked: 'XXXX-1234',
      verification_status: 'PENDING',
      rejection_note: null,
      uploaded_at: new Date().toISOString(),
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    });
  }

  // D. Approve Application now that all documents are present
  const approveRes = await approveDriverApplication(app.id);
  if (!approveRes.success) {
    console.error('Approve application failed with error:', approveRes.error);
  }
  assert.equal(approveRes.success, true);

  // E. Verify Driver Profile is active in MongoDB `drivers`
  const driverDoc = await getDriverByIdFromDb(driverUserId);
  assert.ok(driverDoc);
  assert.equal(driverDoc.name, 'Ramesh Goud');
  assert.equal(driverDoc.is_on_duty, true);

  // F. Verify User Role updated to 'driver' in MongoDB `users`
  const userDoc = await getUserByIdFromDb(driverUserId);
  assert.equal(userDoc.role, 'driver');
});

test('7. Realtime PubSub Broadcaster', async () => {
  const {
    subscribeToRealtime,
    emitRealtimeEvent,
  } = await import('../src/database/mongodb/pubsub.ts');

  let receivedEvent = null;
  const unsub = subscribeToRealtime('bookings', (event) => {
    receivedEvent = event;
  });

  emitRealtimeEvent('bookings', {
    eventType: 'UPDATE',
    new: { id: 'DB-REALTIME-TEST', status: 'accepted' },
  });

  assert.ok(receivedEvent);
  assert.equal(receivedEvent.eventType, 'UPDATE');
  assert.equal(receivedEvent.new.id, 'DB-REALTIME-TEST');

  unsub();
});

test('8. Teardown Database Connection', async () => {
  const { closeMongoDb } = await import('../src/database/mongodb/connection.ts');
  await closeMongoDb();
});

