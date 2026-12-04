import { test, describe, before } from 'node:test';
import assert from 'node:assert/strict';
import { getPostgresPool, pgQuery } from '../../src/database/postgres/connection.ts';
import {
  calculateDriverProfileScore,
  submitDriverApplication,
  updateDriverKycStatus,
  isDriverEligibleForDispatch,
} from '../../src/services/driverKycService.ts';
import {
  createFleetVehicle,
  assignVehicleToDriver,
  unassignVehicle,
  transferVehicleDriver,
  updateVehicleStatus,
  recordVehicleMaintenance,
  scanAndGenerateMaintenanceAlerts,
  getFleetOwnerDashboard,
} from '../../src/services/fleetService.ts';
import { acceptBookingByDriver, createBooking } from '../../src/database/postgres/repositories/bookingRepository.ts';

describe('DriverBee Phase 3 — Milestone 1: Driver KYC, Vehicle & Fleet Management', () => {
  before(async () => {
    await getPostgresPool();

    // Seed test users
    await pgQuery(`
      INSERT INTO users (id, full_name, phone, role)
      VALUES 
        ('m1_driver_1', 'Kalyan Rao', '+91 98480 33111', 'driver'),
        ('m1_driver_2', 'Sunil Varma', '+91 98480 33222', 'driver'),
        ('m1_driver_3', 'Praveen Kumar', '+91 98480 33333', 'customer'),
        ('m1_cust_1', 'Ananya Sharma', '+91 98480 44111', 'customer')
      ON CONFLICT (id) DO UPDATE SET full_name = EXCLUDED.full_name;
    `);
  });

  // ───────────────────────────────────────────────────────────────────────────
  // 1. DRIVER ONBOARDING & KYC STATE MACHINE
  // ───────────────────────────────────────────────────────────────────────────
  describe('1. Driver Onboarding Pipeline & State Transitions', () => {
    test('submits driver application into SUBMITTED status', async () => {
      const res = await submitDriverApplication({
        userId: 'm1_driver_1',
        fullName: 'Kalyan Rao',
        phone: '+91 98480 33111',
        email: 'kalyan.rao@driverbee.in',
        city: 'Warangal',
        state: 'Telangana',
        experienceYears: 4,
        vehicleTypes: ['Sedan', 'SUV'],
        driveCustomerCars: true,
        hasOwnVehicle: false,
      });

      assert.equal(res.success, true);
      assert.equal(res.application.status, 'SUBMITTED');
      assert.equal(res.application.city, 'Warangal');
    });

    test('validates authoritative KYC status transition pipeline', async () => {
      // SUBMITTED -> UNDER_REVIEW
      const r1 = await updateDriverKycStatus('m1_driver_1', 'UNDER_REVIEW', 'Admin inspecting KYC docs');
      assert.equal(r1.success, true);
      assert.equal(r1.application.status, 'UNDER_REVIEW');

      // UNDER_REVIEW -> DOCUMENTS_REQUIRED
      const r2 = await updateDriverKycStatus('m1_driver_1', 'DOCUMENTS_REQUIRED', 'License photo blurry, please re-upload');
      assert.equal(r2.success, true);
      assert.equal(r2.application.status, 'DOCUMENTS_REQUIRED');

      // DOCUMENTS_REQUIRED -> SUBMITTED (driver resubmitted)
      const r3 = await updateDriverKycStatus('m1_driver_1', 'SUBMITTED', 'Driver re-uploaded clear license');
      assert.equal(r3.success, true);

      // SUBMITTED -> UNDER_REVIEW -> APPROVED
      await updateDriverKycStatus('m1_driver_1', 'UNDER_REVIEW');
      const r4 = await updateDriverKycStatus('m1_driver_1', 'APPROVED', 'All documents verified and background check clear');
      assert.equal(r4.success, true);
      assert.equal(r4.application.status, 'APPROVED');

      // Check user role is set to driver
      const userRes = await pgQuery(`SELECT role FROM users WHERE id = $1;`, ['m1_driver_1']);
      assert.equal(userRes.rows[0].role, 'driver');
    });

    test('blocks illegal state transition (APPROVED -> DOCUMENTS_REQUIRED directly)', async () => {
      const illegalRes = await updateDriverKycStatus('m1_driver_1', 'DOCUMENTS_REQUIRED');
      assert.equal(illegalRes.success, false);
      assert.match(illegalRes.error, /Illegal KYC status transition/);
    });

    test('handles suspension and reactivation workflow', async () => {
      // APPROVED -> SUSPENDED
      const suspRes = await updateDriverKycStatus('m1_driver_1', 'SUSPENDED', 'Policy infraction review');
      assert.equal(suspRes.success, true);
      assert.equal(suspRes.application.status, 'SUSPENDED');

      // Verify driver is not eligible for dispatch while suspended
      const elig = await isDriverEligibleForDispatch('m1_driver_1');
      assert.equal(elig.eligible, false);
      assert.equal(elig.status, 'SUSPENDED');

      // SUSPENDED -> APPROVED (Reactivated)
      const reactRes = await updateDriverKycStatus('m1_driver_1', 'APPROVED', 'Reinstated following appeal');
      assert.equal(reactRes.success, true);
      assert.equal(reactRes.application.status, 'APPROVED');
    });
  });

  // ───────────────────────────────────────────────────────────────────────────
  // 2. DISPATCH GATE: UNVERIFIED DRIVER CANNOT ACCEPT RIDES
  // ───────────────────────────────────────────────────────────────────────────
  describe('2. Dispatch Verification Gate & Ride Acceptance Blocking', () => {
    test('unverified / suspended driver is strictly blocked from accepting rides server-side', async () => {
      // Create a test booking
      const bRes = await createBooking({
        customer_id: 'm1_cust_1',
        customer_name: 'Ananya Sharma',
        customer_phone: '+91 98480 44111',
        trip_type: 'city',
        pickup_date: '2026-11-26',
        pickup_time: '14:00',
        estimated_duration_hours: '2',
        pickup_address: 'Subedari, Warangal',
        drop_address: 'Kazipet, Warangal',
        car_type: 'Hyundai i20',
        estimated_fare: 350.0,
      });
      const bookingId = bRes.id;

      // Suspend m1_driver_1
      await updateDriverKycStatus('m1_driver_1', 'SUSPENDED', 'Safety hold');

      // Attempt ride acceptance
      const acceptRes = await acceptBookingByDriver(bookingId, 'm1_driver_1');
      assert.equal(acceptRes.success, false);
      assert.match(acceptRes.error, /Driver is not verified or active to accept rides/);

      // Reactivate driver
      await updateDriverKycStatus('m1_driver_1', 'APPROVED', 'Reactivated');

      // Now acceptance should succeed
      const okAccept = await acceptBookingByDriver(bookingId, 'm1_driver_1');
      assert.equal(okAccept.success, true);
      assert.equal(okAccept.booking?.status, 'accepted');
    });
  });

  // ───────────────────────────────────────────────────────────────────────────
  // 3. DRIVER PROFILE COMPLETENESS SCORE
  // ───────────────────────────────────────────────────────────────────────────
  describe('3. Driver Profile Completeness Score (0 - 100%)', () => {
    test('calculates 85% score when bank details are missing and shows exact missing pillar', async () => {
      // Seed required documents for m1_driver_2
      const futureDate = new Date();
      futureDate.setFullYear(futureDate.getFullYear() + 2);
      const expiryStr = futureDate.toISOString().split('T')[0];

      await pgQuery(`
        INSERT INTO driver_documents (id, driver_id, document_type, document_number, file_path, verification_status, expiry_date)
        VALUES 
          ('doc_aadhaar_2', 'm1_driver_2', 'aadhaar', '5432-1234-9988', '/docs/aadhaar.jpg', 'verified', NULL),
          ('doc_license_2', 'm1_driver_2', 'driving_license', 'TS-03-2022-00918', '/docs/license.jpg', 'verified', $1),
          ('doc_ins_2', 'm1_driver_2', 'insurance', 'POL-9922114', '/docs/insurance.jpg', 'verified', $1),
          ('doc_photo_2', 'm1_driver_2', 'vehicle_photos', 'PHOTO-1', '/docs/photo.jpg', 'verified', NULL)
        ON CONFLICT (id) DO NOTHING;
      `, [expiryStr]);

      // Submit application without bank details
      await submitDriverApplication({
        userId: 'm1_driver_2',
        fullName: 'Sunil Varma',
        phone: '+91 98480 33222',
        city: 'Warangal',
        state: 'Telangana',
        driveCustomerCars: true, // +15% RC
        bankAccountNumber: undefined,
        upiId: undefined,
      });

      const scoreData = await calculateDriverProfileScore('m1_driver_2');
      // 20 (Identity) + 20 (License) + 15 (RC/Chauffeur) + 15 (Insurance) + 15 (Photos) = 85
      assert.equal(scoreData.score, 85);
      assert.ok(scoreData.missingPillars.some((p) => p.includes('Bank Account / UPI')));
      assert.equal(scoreData.breakdown.bankDetails.completed, false);
      assert.equal(scoreData.breakdown.license.completed, true);
    });

    test('reaches 100% score once UPI/Bank details are submitted', async () => {
      await submitDriverApplication({
        userId: 'm1_driver_2',
        fullName: 'Sunil Varma',
        phone: '+91 98480 33222',
        city: 'Warangal',
        state: 'Telangana',
        driveCustomerCars: true,
        bankAccountNumber: '9848033222001',
        bankIfsc: 'HDFC0001234',
        upiId: 'sunil.varma@okhdfcbank',
      });

      const scoreData = await calculateDriverProfileScore('m1_driver_2');
      assert.equal(scoreData.score, 100);
      assert.equal(scoreData.missingPillars.length, 0);
      assert.equal(scoreData.breakdown.bankDetails.completed, true);
    });
  });

  // ───────────────────────────────────────────────────────────────────────────
  // 4. VEHICLE MANAGEMENT LIFECYCLE
  // ───────────────────────────────────────────────────────────────────────────
  describe('4. Commercial Vehicle Lifecycle & Constraints', () => {
    test('creates commercial vehicle and enforces duplicate registration constraint', async () => {
      const regNo = 'TS-03-FL-9001';
      const veh = await createFleetVehicle({
        registrationNumber: regNo,
        makeModel: 'Maruti Suzuki Dzire VXI',
        category: 'Sedan',
        year: 2024,
        color: 'Arctic White',
        capacity: 4,
        rcNumber: 'RC-TS03-9001',
        insurancePolicyNumber: 'INS-2024-9001',
        status: 'ACTIVE',
      });

      assert.equal(veh.registration_number, regNo);
      assert.equal(veh.category, 'Sedan');
      assert.equal(veh.status, 'ACTIVE');

      // Duplicate registration attempt must fail
      await assert.rejects(
        async () => {
          await createFleetVehicle({
            registrationNumber: regNo,
            makeModel: 'Another Car',
          });
        },
        /already exists/
      );
    });

    test('transitions vehicle status across lifecycle (ACTIVE -> MAINTENANCE -> ACTIVE)', async () => {
      const veh = await createFleetVehicle({
        registrationNumber: 'TS-03-FL-9002',
        makeModel: 'Toyota Innova Crysta',
        category: 'SUV',
      });

      const mRes = await updateVehicleStatus(veh.id, 'MAINTENANCE');
      assert.equal(mRes.success, true);
      assert.equal(mRes.vehicle.status, 'MAINTENANCE');

      const aRes = await updateVehicleStatus(veh.id, 'ACTIVE');
      assert.equal(aRes.success, true);
      assert.equal(aRes.vehicle.status, 'ACTIVE');
    });
  });

  // ───────────────────────────────────────────────────────────────────────────
  // 5. FLEET MANAGEMENT 2.0 & SINGLE-DRIVER INVARIANT
  // ───────────────────────────────────────────────────────────────────────────
  describe('5. Fleet Management 2.0 & Single-Driver Invariant', () => {
    test('assigns driver to vehicle and enforces single-assignment invariant', async () => {
      const v1 = await createFleetVehicle({
        registrationNumber: 'TS-03-FL-9003',
        makeModel: 'Honda City ZX',
        category: 'Sedan',
      });

      const v2 = await createFleetVehicle({
        registrationNumber: 'TS-03-FL-9004',
        makeModel: 'Hyundai Creta SX',
        category: 'SUV',
      });

      // 1. Assign m1_driver_1 to v1
      const assign1 = await assignVehicleToDriver(v1.id, 'm1_driver_1');
      assert.equal(assign1.success, true);
      assert.equal(assign1.vehicle.assigned_driver_id, 'm1_driver_1');

      // 2. Attempt to assign m1_driver_1 to v2 while v1 is still active
      // Invariant: Driver cannot be assigned to multiple active vehicles
      const conflictAssign = await assignVehicleToDriver(v2.id, 'm1_driver_1');
      assert.equal(conflictAssign.success, false);
      assert.match(conflictAssign.error, /already actively assigned to vehicle/);

      // 3. Transfer driver from v1 to v2 (unassign from v1 first, then assign v2)
      await unassignVehicle(v1.id);
      const transferRes = await assignVehicleToDriver(v2.id, 'm1_driver_1');
      assert.equal(transferRes.success, true);
      assert.equal(transferRes.vehicle.assigned_driver_id, 'm1_driver_1');
    });
  });

  // ───────────────────────────────────────────────────────────────────────────
  // 6. VEHICLE MAINTENANCE & PRE-EXPIRY ALERTS
  // ───────────────────────────────────────────────────────────────────────────
  describe('6. Vehicle Maintenance Tracking & Pre-Expiry Alerts', () => {
    test('records maintenance service and schedules next service interval', async () => {
      const v = await createFleetVehicle({
        registrationNumber: 'TS-03-FL-9005',
        makeModel: 'Maruti Ertiga ZXI',
        category: 'SUV',
      });

      const maint = await recordVehicleMaintenance({
        vehicleId: v.id,
        serviceType: 'BRAKE_SERVICE',
        odometerReading: 45000,
        cost: 3800.0,
        serviceDate: '2026-11-20',
        nextServiceDueDate: '2027-05-20',
        nextServiceOdometer: 55000,
        serviceCenter: 'Warangal Certified Bosch Car Service',
        notes: 'Front brake pads replaced and brake fluid flushed',
      });

      assert.equal(maint.service_type, 'BRAKE_SERVICE');
      assert.equal(Number(maint.cost), 3800.0);
      assert.equal(maint.odometer_reading, 45000);
      assert.equal(maint.next_service_odometer, 55000);
    });

    test('pre-expiry alert scanner identifies documents expiring within 30 days', async () => {
      // Create vehicle with insurance expiring in 10 days
      const nearFuture = new Date();
      nearFuture.setDate(nearFuture.getDate() + 10);
      const expiringInsStr = nearFuture.toISOString().split('T')[0];

      const v = await createFleetVehicle({
        registrationNumber: 'TS-03-FL-9006',
        makeModel: 'Tata Nexon EV',
        insuranceExpiryDate: expiringInsStr,
      });

      const alerts = await scanAndGenerateMaintenanceAlerts();
      const targetAlert = alerts.find((a) => a.vehicleId === v.id);

      assert.ok(targetAlert, 'Pre-expiry alert must be generated for expiring insurance');
      assert.equal(targetAlert.alertType, 'INSURANCE_EXPIRING');
      assert.ok(targetAlert.daysLeft <= 10);
    });

    test('aggregates fleet owner dashboard metrics', async () => {
      const dashboard = await getFleetOwnerDashboard();

      assert.ok(dashboard.totalVehicles >= 5);
      assert.ok(dashboard.activeVehicles >= 1);
      assert.ok(typeof dashboard.utilizationRate === 'number');
      assert.ok(Array.isArray(dashboard.maintenanceAlerts));
    });
  });
});
