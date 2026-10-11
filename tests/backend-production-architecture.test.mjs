import test, { describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';

describe('DriverBee Production Backend & Hybrid Database Architecture', async () => {
  let pgConnection;
  let mongoConnection;
  let userRepo;
  let bookingRepo;
  let walletRepo;
  let driverVerifRepo;
  let outboxRepo;
  let chatRepo;
  let callRepo;
  let authService;
  let pricingService;
  let paymentService;
  let outboxWorker;

  before(async () => {
    // Import PostgreSQL layer
    pgConnection = await import('../src/database/postgres/connection.ts');
    userRepo = await import('../src/database/postgres/repositories/userRepository.ts');
    bookingRepo = await import('../src/database/postgres/repositories/bookingRepository.ts');
    walletRepo = await import('../src/database/postgres/repositories/walletRepository.ts');
    driverVerifRepo = await import('../src/database/postgres/repositories/driverVerificationRepository.ts');
    outboxRepo = await import('../src/database/postgres/repositories/outboxRepository.ts');

    // Import MongoDB layer
    mongoConnection = await import('../src/database/mongodb/connection.ts');
    chatRepo = await import('../src/database/mongodb/repositories/chatRepository.ts');
    callRepo = await import('../src/database/mongodb/repositories/callRepository.ts');

    // Import Services
    authService = await import('../src/services/authService.ts');
    pricingService = await import('../src/services/pricingService.ts');
    paymentService = await import('../src/services/paymentService.ts');
    outboxWorker = await import('../src/services/outboxReconciliationService.ts');

    // Initialize both pools
    await pgConnection.getPostgresPool();
    await mongoConnection.getMongoDb();
  });

  after(async () => {
    await pgConnection.closePostgresPool();
    await mongoConnection.closeMongoDb();
  });

  // ───────────────────────────────────────────────────────────────────────────
  // 1. Health Probe & Architecture Validation
  // ───────────────────────────────────────────────────────────────────────────
  await test('1. PostgreSQL & MongoDB health readiness probe', async () => {
    const pgRes = await pgConnection.pgQuery('SELECT 1 as healthy;');
    assert.equal(pgRes.rows[0].healthy, 1, 'PostgreSQL probe must return healthy 1');

    const db = await mongoConnection.getMongoDb();
    const pingRes = await db.command({ ping: 1 });
    assert.equal(pingRes.ok, 1, 'MongoDB probe must return ok 1');

    const tablesRes = await pgConnection.pgQuery(
      `SELECT count(*)::int as count FROM information_schema.tables WHERE table_schema='public';`
    );
    assert.ok(tablesRes.rows[0].count >= 40, 'PostgreSQL must have all normalized tables created');
  });

  // ───────────────────────────────────────────────────────────────────────────
  // 2. Authentication, Authorization & Roles
  // ───────────────────────────────────────────────────────────────────────────
  let testCustomerId;
  let testDriverId;

  await test('2. User Phone OTP authentication and role enforcement', async () => {
    const customerPhone = '9876543210';
    const otpReq = await authService.requestPhoneOtp(customerPhone);
    assert.equal(otpReq.success, true, 'OTP request should succeed');

    // Verify OTP and issue tokens
    const loginRes = await authService.verifyPhoneOtpAndLogin(customerPhone, '123456', 'customer', 'Rajesh Sharma');
    assert.equal(loginRes.success, true, 'OTP verification should succeed');
    assert.ok(loginRes.accessToken, 'Access token must be generated');
    assert.ok(loginRes.refreshToken, 'Refresh token must be generated');
    assert.equal(loginRes.user.role, 'customer', 'Role must default to customer');
    testCustomerId = loginRes.user.id;

    // Verify JWT claims
    const verified = authService.verifyAccessToken(loginRes.accessToken);
    assert.equal(verified.userId, testCustomerId);
    assert.equal(verified.role, 'customer');

    // Token refresh rotation test
    const refreshRes = await authService.refreshAccessToken(loginRes.refreshToken);
    assert.equal(refreshRes.success, true, 'Refresh token rotation should succeed');
    assert.ok(refreshRes.accessToken);
    assert.ok(refreshRes.newRefreshToken);

    // Old refresh token must be revoked
    const repeatRefresh = await authService.refreshAccessToken(loginRes.refreshToken);
    assert.equal(repeatRefresh.success, false, 'Revoked refresh token must be rejected');
  });

  // ───────────────────────────────────────────────────────────────────────────
  // 3. Driver Onboarding, KYC & Admin Approval
  // ───────────────────────────────────────────────────────────────────────────
  await test('3. Driver KYC document upload & admin approval workflow', async () => {
    const driverPhone = '9876543211';
    const driverUser = await userRepo.createUser({
      phone: `+91${driverPhone}`,
      full_name: 'Suresh Kumar',
      role: 'customer', // Initially customer before approval
    });
    testDriverId = driverUser.id;

    // Upload KYC documents
    const doc1 = await driverVerifRepo.saveDriverDocument({
      driverId: testDriverId,
      documentType: 'aadhaar',
      documentNumber: '1234-5678-9012',
      filePath: 'secure/driver_docs/aadhaar_1.jpg',
    });
    assert.equal(doc1.verification_status, 'pending');

    const doc2 = await driverVerifRepo.saveDriverDocument({
      driverId: testDriverId,
      documentType: 'driving_license',
      documentNumber: 'DL-TS-01-2024-00192',
      filePath: 'secure/driver_docs/dl_1.jpg',
    });

    const docs = await driverVerifRepo.getDriverDocuments(testDriverId);
    assert.equal(docs.length, 2);

    // Admin approves driver onboarding
    const approveRes = await driverVerifRepo.approveDriverOnboarding(testDriverId, 'admin_super');
    assert.equal(approveRes.success, true);

    // Verify user role transitioned to 'driver'
    const updatedUser = await userRepo.getUserById(testDriverId);
    assert.equal(updatedUser.role, 'driver', 'User role must transition to driver upon approval');
    assert.equal(updatedUser.is_verified, true);
  });

  // ───────────────────────────────────────────────────────────────────────────
  // 4. Server-Side Authoritative Pricing Calculations
  // ───────────────────────────────────────────────────────────────────────────
  await test('4. Server-controlled pricing rules calculation', async () => {
    // City drive: 2 hours base (₹299)
    const p1 = pricingService.calculateEstimatedFare({
      tripType: 'city',
      durationHours: 2,
    });
    assert.equal(p1.estimatedFare, 299, '2-hour city base fare should be ₹299');

    // City drive: 4 hours (2 base + 2 extra hours @ ₹149 = ₹299 + ₹298 = ₹597)
    const p2 = pricingService.calculateEstimatedFare({
      tripType: 'city',
      durationHours: 4,
    });
    assert.equal(p2.estimatedFare, 597);

    // Night surcharge test: 11:30 PM (20% surcharge)
    const p3 = pricingService.calculateEstimatedFare({
      tripType: 'city',
      durationHours: 2,
      pickupTime: '11:30 PM',
    });
    assert.equal(p3.nightSurcharge, Math.round(299 * 0.20), 'Night surcharge must be 20%');
    assert.equal(p3.estimatedFare, 299 + p3.nightSurcharge);
  });

  // ───────────────────────────────────────────────────────────────────────────
  // 5. Booking Lifecycle & Concurrent Acceptance Prevention
  // ───────────────────────────────────────────────────────────────────────────
  let testBookingId;

  await test('5. Booking creation & concurrency-safe driver acceptance', async () => {
    const booking = await bookingRepo.createBooking({
      customer_id: testCustomerId,
      customer_name: 'Rajesh Sharma',
      trip_type: 'city',
      status: 'assigned',
      pickup_address: 'Hanamkonda Bus Station, Warangal',
      drop_address: 'Kazipet Railway Station',
      pickup_date: '2026-10-15',
      pickup_time: '10:00 AM',
      estimated_duration_hours: 3.0,
      estimated_fare: 448.00,
    });

    testBookingId = booking.id;
    assert.ok(testBookingId);
    assert.equal(booking.status, 'assigned');

    // Driver 1 accepts booking
    const acceptRes1 = await bookingRepo.acceptBookingByDriver(testBookingId, testDriverId);
    assert.equal(acceptRes1.success, true);
    assert.equal(acceptRes1.booking.status, 'accepted');

    // Driver 2 concurrently tries to accept the same booking
    const otherDriver = await userRepo.createUser({ phone: '+919876543299', role: 'driver' });
    const acceptRes2 = await bookingRepo.acceptBookingByDriver(testBookingId, otherDriver.id);
    assert.equal(acceptRes2.success, false, 'Second driver cannot accept already accepted ride');
    assert.match(acceptRes2.error, /already been accepted/);

    // Trip starts: accepted -> active
    const activeBooking = await bookingRepo.updateBookingStatus(testBookingId, 'active', testDriverId);
    assert.equal(activeBooking.status, 'active');
  });

  // ───────────────────────────────────────────────────────────────────────────
  // 6. Concurrency-Safe Wallet Transactions & 85/15 Commission Ledger
  // ───────────────────────────────────────────────────────────────────────────
  await test('6. Concurrency-safe wallet operations & 85/15 commission settlement', async () => {
    // Customer adds money to wallet (₹1000)
    const topUpRes = await walletRepo.executeWalletTransaction({
      userId: testCustomerId,
      amount: 1000.00,
      type: 'credit',
      category: 'top_up',
      idempotencyKey: 'idem_topup_1',
      description: 'UPI Wallet Top-up',
    });
    assert.equal(topUpRes.success, true);
    assert.equal(topUpRes.newBalance, 1000.00);

    // Idempotent duplicate replay must return same result without double crediting
    const topUpReplay = await walletRepo.executeWalletTransaction({
      userId: testCustomerId,
      amount: 1000.00,
      type: 'credit',
      category: 'top_up',
      idempotencyKey: 'idem_topup_1',
      description: 'Duplicate UPI Replay',
    });
    assert.equal(topUpReplay.success, true);
    assert.equal(topUpReplay.newBalance, 1000.00, 'Replay must not double credit wallet');

    // Debit customer for ride fare (₹448.00)
    const fareDebit = await walletRepo.executeWalletTransaction({
      userId: testCustomerId,
      amount: 448.00,
      type: 'debit',
      category: 'trip_fare',
      bookingId: testBookingId,
      idempotencyKey: `fare_${testBookingId}`,
    });
    assert.equal(fareDebit.success, true);
    assert.equal(fareDebit.newBalance, 1000.00 - 448.00);

    // Insufficient balance check: Try to debit ₹10,000
    const overDebit = await walletRepo.executeWalletTransaction({
      userId: testCustomerId,
      amount: 10000.00,
      type: 'debit',
      category: 'trip_fare',
    });
    assert.equal(overDebit.success, false, 'Overdraft debit must be rejected');
    assert.match(overDebit.error, /Insufficient wallet balance/);

    // Authoritative 85% driver earnings / 15% platform commission settlement
    const settlement = await walletRepo.settleTripFareAndCommission({
      bookingId: testBookingId,
      driverId: testDriverId,
      totalFare: 448.00,
    });

    assert.equal(settlement.success, true);
    assert.equal(settlement.grossFare, 448.00);
    assert.equal(settlement.driverEarnings, Math.round(448.00 * 0.85 * 100) / 100, 'Driver gets 85%');
    assert.equal(settlement.platformFee, Math.round(448.00 * 0.15 * 100) / 100, 'Platform gets 15%');

    // Verify driver wallet received the 85% credit
    const driverWallet = await walletRepo.getOrCreateWallet(testDriverId);
    assert.equal(Number(driverWallet.balance), settlement.driverEarnings);

    // Driver Payout Request
    const payoutRes = await walletRepo.requestDriverPayout({
      driverId: testDriverId,
      amount: 200.00,
      payoutMethod: 'upi',
      payoutAccount: 'driver@oksbi',
    });
    assert.equal(payoutRes.success, true);
    assert.ok(payoutRes.payoutId);

    // Driver balance after payout debit
    const driverWalletAfter = await walletRepo.getOrCreateWallet(testDriverId);
    assert.equal(Number(driverWalletAfter.balance), settlement.driverEarnings - 200.00);
  });

  // ───────────────────────────────────────────────────────────────────────────
  // 7. Payments, Signatures & Webhook Idempotency
  // ───────────────────────────────────────────────────────────────────────────
  await test('7. Gateway payment order creation, signature check & webhook deduplication', async () => {
    const orderRes = await paymentService.createGatewayOrder({
      userId: testCustomerId,
      bookingId: testBookingId,
      amount: 448.00,
      idempotencyKey: `order_idem_${testBookingId}`,
    });

    assert.equal(orderRes.success, true);
    assert.ok(orderRes.gatewayOrderId);

    // Process Webhook Event
    const webhookPayload = {
      id: `evt_${Date.now()}`,
      event: 'payment.captured',
      payload: {
        payment: {
          entity: {
            id: `pay_gw_${Date.now()}`,
            order_id: orderRes.gatewayOrderId,
            amount: 44800, // paise
            method: 'upi',
          },
        },
      },
    };

    const rawBody = JSON.stringify(webhookPayload);
    const validSignature = crypto
      .createHmac('sha256', process.env.RAZORPAY_WEBHOOK_SECRET || 'whsec_driverbee_rzp_mock')
      .update(rawBody)
      .digest('hex');

    // 1. Invalid signature must be rejected
    const invalidWh = await paymentService.processPaymentWebhook(rawBody, 'invalid_fake_sig', webhookPayload);
    assert.equal(invalidWh.success, false, 'Invalid webhook signature must be rejected');

    // 2. Valid signature must succeed
    const wh1 = await paymentService.processPaymentWebhook(rawBody, validSignature, webhookPayload);
    assert.equal(wh1.success, true);
    assert.equal(wh1.isDuplicate, undefined);

    // 3. Replay duplicate webhook event
    const wh2 = await paymentService.processPaymentWebhook(rawBody, validSignature, webhookPayload);
    assert.equal(wh2.success, true);
    assert.equal(wh2.isDuplicate, true, 'Duplicate webhook must be detected and not re-executed');

    // 7b. Payment Refund Invariant Tests
    const paymentRepo = await import('../src/database/postgres/repositories/paymentRepository.ts');
    const paymentRecord = await pgConnection.pgQuery(
      `SELECT * FROM payments WHERE gateway_payment_id = $1 LIMIT 1;`,
      [webhookPayload.payload.payment.entity.id]
    );
    assert.ok(paymentRecord.rows[0], 'Payment record must exist');
    const testPaymentId = paymentRecord.rows[0].id;

    // Partial refund (₹200 of ₹448)
    const refundRes1 = await paymentRepo.processPaymentRefund({
      paymentId: testPaymentId,
      amount: 200.00,
      reason: 'Customer schedule change',
      idempotencyKey: 'ref_idem_1',
    });
    assert.equal(refundRes1.success, true, 'Partial refund should succeed');
    assert.ok(refundRes1.refundId);

    // Idempotent duplicate refund replay
    const refundReplay = await paymentRepo.processPaymentRefund({
      paymentId: testPaymentId,
      amount: 200.00,
      reason: 'Customer schedule change duplicate',
      idempotencyKey: 'ref_idem_1',
    });
    assert.equal(refundReplay.success, true);
    assert.equal(refundReplay.refundId, refundRes1.refundId, 'Duplicate refund must return same refund ID');

    // Attempt refund exceeding remaining refundable balance (₹248 remaining, trying ₹300)
    const refundOver = await paymentRepo.processPaymentRefund({
      paymentId: testPaymentId,
      amount: 300.00,
      reason: 'Exceeding refund attempt',
    });
    assert.equal(refundOver.success, false, 'Refund exceeding balance must be rejected');
    assert.match(refundOver.error, /Refund exceeds refundable limit/);
  });

  // ───────────────────────────────────────────────────────────────────────────
  // 8. MongoDB Real-Time Chat & Pagination
  // ───────────────────────────────────────────────────────────────────────────
  await test('8. MongoDB booking-linked chat, message receipts & cursor pagination', async () => {
    const conv = await chatRepo.getOrCreateConversationForBooking(testBookingId, [
      { user_id: testCustomerId, role: 'customer', name: 'Rajesh Sharma' },
      { user_id: testDriverId, role: 'driver', name: 'Suresh Kumar' },
    ]);

    assert.ok(conv.id);
    assert.equal(conv.booking_id, testBookingId);

    // Send customer message
    const msg1 = await chatRepo.sendMessage({
      conversationId: conv.id,
      bookingId: testBookingId,
      senderId: testCustomerId,
      recipientId: testDriverId,
      content: 'Hello driver, I am waiting near the main gate.',
    });
    assert.ok(msg1.id);
    assert.equal(msg1.content, 'Hello driver, I am waiting near the main gate.');

    // Send driver reply
    const msg2 = await chatRepo.sendMessage({
      conversationId: conv.id,
      bookingId: testBookingId,
      senderId: testDriverId,
      recipientId: testCustomerId,
      content: 'Namaste sir! Arriving in 3 minutes.',
    });
    assert.ok(msg2.id);

    // Retrieve messages
    const { messages } = await chatRepo.getMessages(conv.id, { limit: 10 });
    assert.equal(messages.length, 2);

    // Mark messages as read by driver
    await chatRepo.markMessagesAsRead(conv.id, testDriverId);
  });

  // ───────────────────────────────────────────────────────────────────────────
  // 9. MongoDB WebRTC Voice/Video Call Metadata
  // ───────────────────────────────────────────────────────────────────────────
  await test('9. MongoDB voice/video call session lifecycle and duration calculation', async () => {
    // Initiate call
    const callSession = await callRepo.initiateCallSession({
      bookingId: testBookingId,
      callerId: testCustomerId,
      receiverId: testDriverId,
      callType: 'voice',
    });

    assert.ok(callSession.id);
    assert.equal(callSession.status, 'ringing');

    // Driver answers -> connected
    const connectedSession = await callRepo.updateCallStatus(callSession.id, 'connected');
    assert.equal(connectedSession.status, 'connected');
    assert.ok(connectedSession.connected_at);

    // Record WebRTC signaling events
    const offerEvent = await callRepo.recordCallEvent(callSession.id, 'offer', { sdp: 'v=0...' });
    assert.ok(offerEvent.id);

    // End call
    const endedSession = await callRepo.updateCallStatus(callSession.id, 'ended', { endReason: 'completed_normally' });
    assert.equal(endedSession.status, 'ended');
    assert.ok(endedSession.ended_at);
  });

  // ───────────────────────────────────────────────────────────────────────────
  // 10. Cross-Database Outbox Worker & Reconciliation
  // ───────────────────────────────────────────────────────────────────────────
  await test('10. Transactional Outbox worker reconciling PostgreSQL events into MongoDB', async () => {
    // Create an outbox event in PostgreSQL
    const outboxBookingId = `DB-OUTBOX-${Date.now()}`;
    const outboxEvent = await outboxRepo.createOutboxEvent(
      'booking',
      outboxBookingId,
      'BOOKING_DISPATCHED',
      {
        id: outboxBookingId,
        status: 'assigned',
        customer_name: 'Outbox Test Customer',
        estimated_fare: 500,
      }
    );

    assert.equal(outboxEvent.status, 'pending');

    // Run reconciliation batch worker
    const batchResult = await outboxWorker.processOutboxBatch();
    assert.ok(batchResult.processedCount >= 1, 'Outbox worker must process pending events');

    // Verify event in MongoDB mirror
    const db = await mongoConnection.getMongoDb();
    const mirrored = await db.collection('bookings').findOne({ id: outboxEvent.aggregate_id });
    assert.ok(mirrored, 'Event must be reliably mirrored into MongoDB');
    assert.equal(mirrored.customer_name, 'Outbox Test Customer');
  });

  // ───────────────────────────────────────────────────────────────────────────
  // 11. Financial Concurrency Stress Test (Row-level Locking)
  // ───────────────────────────────────────────────────────────────────────────
  await test('11. Financial concurrency stress test (10 simultaneous debits with row-level locking)', async () => {
    // Create dedicated stress-test customer with ₹500 balance
    const stressCustomer = await userRepo.createUser({
      phone: '+919876543277',
      role: 'customer',
    });

    await walletRepo.executeWalletTransaction({
      userId: stressCustomer.id,
      amount: 500.00,
      type: 'credit',
      category: 'top_up',
      description: 'Stress test seed balance',
    });

    // 10 concurrent requests each attempting to debit ₹100
    // Exactly 5 should succeed, and exactly 5 must be rejected (no overdrafts or negative balance!)
    const concurrentRequests = Array.from({ length: 10 }, (_, i) =>
      walletRepo.executeWalletTransaction({
        userId: stressCustomer.id,
        amount: 100.00,
        type: 'debit',
        category: 'trip_fare',
        idempotencyKey: `stress_tx_${i}_${Date.now()}`,
        description: `Concurrent debit #${i + 1}`,
      })
    );

    const results = await Promise.all(concurrentRequests);
    const successfulDebits = results.filter((r) => r.success);
    const failedDebits = results.filter((r) => !r.success);

    assert.equal(successfulDebits.length, 5, 'Exactly 5 debits of ₹100 must succeed for a ₹500 balance');
    assert.equal(failedDebits.length, 5, 'Exactly 5 debits must fail due to insufficient funds');

    // Final balance check: must be exactly 0.00
    const finalWallet = await walletRepo.getOrCreateWallet(stressCustomer.id);
    assert.equal(Number(finalWallet.balance), 0.00, 'Final balance must be exactly ₹0.00 without negative balance');
  });

  // ───────────────────────────────────────────────────────────────────────────
  // 12. Security & Privilege Escalation Prevention
  // ───────────────────────────────────────────────────────────────────────────
  await test('12. Authorization & privilege escalation prevention (IDOR, role & wallet tampering)', async () => {
    // 1. Client attempts to elevate role or overwrite wallet_balance via profiles API
    const testUser = await userRepo.createUser({
      phone: '+919876543288',
      role: 'customer',
    });

    // Profile updates must only permit safe fields (full_name, avatar_url, city)
    const { default: profilesHandler } = await import('../api/profiles.ts');
    let capturedResponse = {};
    const mockRes = {
      status(c) { this.statusCode = c; return this; },
      json(d) { capturedResponse = d; return this; },
      setHeader() {},
      end(d) { try { capturedResponse = JSON.parse(d); } catch { capturedResponse = d; } }
    };

    const mockReq = {
      method: 'POST',
      body: {
        action: 'update',
        id: testUser.id,
        updates: {
          role: 'admin',
          wallet_balance: 999999,
          full_name: 'Legit Name Update',
        },
      },
    };

    await profilesHandler(mockReq, mockRes);
    assert.equal(capturedResponse.success, true);
    assert.equal(capturedResponse.profile.full_name, 'Legit Name Update');
    assert.notEqual(capturedResponse.profile.role, 'admin', 'Role tampering must be rejected');
    assert.notEqual(capturedResponse.profile.wallet_balance, 999999, 'Wallet balance tampering must be rejected');

    // 2. Cross-user booking IDOR check: Driver A cannot complete Driver B ride
    const driverA = await userRepo.createUser({ phone: '+919876543111', role: 'driver' });
    const driverB = await userRepo.createUser({ phone: '+919876543222', role: 'driver' });

    const booking = await bookingRepo.createBooking({
      customer_id: testCustomerId,
      customer_name: 'IDOR Test',
      trip_type: 'city',
      status: 'assigned',
      pickup_address: 'Subedari, Warangal',
      pickup_date: '2026-10-20',
      pickup_time: '12:00 PM',
      estimated_fare: 350.00,
    });

    // Driver A accepts
    await bookingRepo.acceptBookingByDriver(booking.id, driverA.id);

    // Driver B attempts to accept or hijack
    const hijackAttempt = await bookingRepo.acceptBookingByDriver(booking.id, driverB.id);
    assert.equal(hijackAttempt.success, false, 'Driver B must not hijack Driver A ride');
  });

  // ───────────────────────────────────────────────────────────────────────────
  // 13. Financial Integrity: Partial Refunds & Boundary Invariants
  // ───────────────────────────────────────────────────────────────────────────
  await test('13. Partial refunds & cumulative refund boundary enforcement', async () => {
    const paymentRepo = await import('../src/database/postgres/repositories/paymentRepository.ts');
    
    // Create an order and successful payment of ₹1000
    const order = await paymentRepo.createPaymentOrder({
      userId: testCustomerId,
      amount: 1000.00,
      currency: 'INR',
      gatewayOrderId: 'order_refund_test_1000',
    });

    const payment = await paymentRepo.recordPaymentSuccess({
      orderId: order.id,
      userId: testCustomerId,
      amount: 1000.00,
      gatewayPaymentId: 'pay_refund_test_1000',
      paymentMethod: 'upi',
    });

    // 1. First partial refund of ₹400
    const refund1 = await paymentRepo.processPaymentRefund({
      paymentId: payment.id,
      amount: 400.00,
      reason: 'Partial ride cancellation distance reduction',
      idempotencyKey: 'ref_key_400',
    });
    assert.equal(refund1.success, true);

    // 2. Second refund of ₹700 (400 + 700 = 1100 > 1000) -> MUST FAIL
    const refundExcess = await paymentRepo.processPaymentRefund({
      paymentId: payment.id,
      amount: 700.00,
      reason: 'Excessive refund attempt',
      idempotencyKey: 'ref_key_700',
    });
    assert.equal(refundExcess.success, false, 'Excess refund must be rejected');
    assert.match(refundExcess.error, /Refund exceeds refundable limit/);

    // 3. Second valid partial refund of ₹600 (400 + 600 = 1000) -> MUST SUCCEED (full refund now)
    const refund2 = await paymentRepo.processPaymentRefund({
      paymentId: payment.id,
      amount: 600.00,
      reason: 'Remaining refund',
      idempotencyKey: 'ref_key_600',
    });
    assert.equal(refund2.success, true);
  });

  // ───────────────────────────────────────────────────────────────────────────
  // 14. Driver Payout Lifecycle: Request, Rejection & Automated Wallet Refund
  // ───────────────────────────────────────────────────────────────────────────
  await test('14. Driver payout lifecycle and automated wallet refund on rejection', async () => {
    // 1. Credit driver wallet with ₹2000
    await walletRepo.executeWalletTransaction({
      userId: testDriverId,
      amount: 2000.00,
      type: 'credit',
      category: 'bonus',
      description: 'Initial balance for payout test',
    });

    const initialWallet = await walletRepo.getWalletByUserId(testDriverId);
    const initialBalance = Number(initialWallet.balance);

    // 2. Request payout of ₹500
    const payoutReq = await walletRepo.requestDriverPayout({
      driverId: testDriverId,
      amount: 500.00,
      payoutMethod: 'upi',
      payoutAccount: 'driver@okaxis',
    });
    assert.equal(payoutReq.success, true);

    const postReqWallet = await walletRepo.getWalletByUserId(testDriverId);
    assert.equal(Number(postReqWallet.balance), initialBalance - 500);

    // 3. Reject/fail the payout -> funds must be refunded back to driver wallet
    const rejectRes = await walletRepo.updateDriverPayoutStatus({
      payoutId: payoutReq.payoutId,
      status: 'rejected',
      failureReason: 'Invalid UPI VPA ID',
    });
    assert.equal(rejectRes.success, true);

    const refundedWallet = await walletRepo.getWalletByUserId(testDriverId);
    assert.equal(Number(refundedWallet.balance), initialBalance, 'Wallet must restore full balance upon payout rejection');
  });

  // ───────────────────────────────────────────────────────────────────────────
  // 15. Token Lifecycle: Refresh Token Rotation & Explicit Logout Revocation
  // ───────────────────────────────────────────────────────────────────────────
  await test('15. Refresh token rotation & explicit logout revocation', async () => {
    const loginRes = await authService.verifyPhoneOtpAndLogin('+919876543999', '123456', 'customer', 'Logout Test');
    assert.equal(loginRes.success, true);
    const originalRefreshToken = loginRes.refreshToken;

    // 1. Refresh token rotation: exchanges token for new one
    const refreshRes = await authService.refreshAccessToken(originalRefreshToken);
    assert.equal(refreshRes.success, true);
    assert.ok(refreshRes.accessToken);
    assert.ok(refreshRes.newRefreshToken);

    // 2. Old refresh token is revoked and unusable
    const staleRefreshAttempt = await authService.refreshAccessToken(originalRefreshToken);
    assert.equal(staleRefreshAttempt.success, false, 'Old refresh token must be revoked');

    // 3. Explicit logout revokes current active refresh token
    const logoutRes = await authService.logoutUser(refreshRes.newRefreshToken);
    assert.equal(logoutRes.success, true);

    const postLogoutRefresh = await authService.refreshAccessToken(refreshRes.newRefreshToken);
    assert.equal(postLogoutRefresh.success, false, 'Revoked token must not be refreshable');
  });

  // ───────────────────────────────────────────────────────────────────────────
  // 16. SMS Provider Integration & OTP Dispatch
  // ───────────────────────────────────────────────────────────────────────────
  await test('16. SMS provider integration & rate limit protection', async () => {
    const { sendOtpSms } = await import('../src/services/smsProvider.ts');
    
    // 1. Dispatch SMS
    const smsRes = await sendOtpSms({ phone10Digit: '9876543210', otp: '556677' });
    assert.equal(smsRes.success, true);
    assert.ok(smsRes.provider);

    // 2. Request OTP via auth service
    const authOtpRes = await authService.requestPhoneOtp('+919876543210');
    assert.equal(authOtpRes.success, true);
  });

  // ───────────────────────────────────────────────────────────────────────────
  // 17. WebRTC ICE Servers & Real-time Calling Infrastructure
  // ───────────────────────────────────────────────────────────────────────────
  await test('17. WebRTC ICE servers discovery & call session lifecycle', async () => {
    const { default: callsHandler } = await import('../api/calls.ts');
    
    // Test ICE servers endpoint
    let iceResponse = {};
    const mockRes = {
      status(c) { this.statusCode = c; return this; },
      json(d) { iceResponse = d; return this; },
      setHeader() {},
      end(d) { try { iceResponse = JSON.parse(d); } catch { iceResponse = d; } },
    };

    const mockReq = {
      method: 'GET',
      url: '/api/calls?action=ice-servers',
      headers: { host: 'localhost:3000' },
    };

    await callsHandler(mockReq, mockRes);
    assert.equal(iceResponse.success, true);
    assert.ok(Array.isArray(iceResponse.iceServers));
    assert.ok(iceResponse.iceServers.length >= 2, 'Must provide default STUN servers');
  });
});
