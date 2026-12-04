import { pgQuery, withPgTransaction } from '../database/postgres/connection.ts';
import type { TransactionClient } from '../database/postgres/connection.ts';
import crypto from 'crypto';

export type VehicleStatus = 'ACTIVE' | 'INACTIVE' | 'MAINTENANCE' | 'SUSPENDED' | 'EXPIRED';

export type MaintenanceServiceType =
  | 'TYRE_REPLACEMENT'
  | 'BRAKE_SERVICE'
  | 'ENGINE_OIL'
  | 'GENERAL_MAINTENANCE'
  | 'PERIODIC_INSPECTION';

export interface FleetVehicleInput {
  fleetOperatorId?: string;
  registrationNumber: string;
  makeModel: string;
  category?: 'Sedan' | 'SUV' | 'Hatchback' | 'Luxury';
  year?: number;
  color?: string;
  capacity?: number;
  fuelType?: string;
  rcNumber?: string;
  rcExpiryDate?: string;
  insurancePolicyNumber?: string;
  insuranceExpiryDate?: string;
  pollutionCertNumber?: string;
  pollutionExpiryDate?: string;
  assignedDriverId?: string;
  status?: VehicleStatus;
}

export interface FleetDashboardMetrics {
  totalVehicles: number;
  activeVehicles: number;
  maintenanceVehicles: number;
  suspendedVehicles: number;
  totalDrivers: number;
  activeTripsCount: number;
  completedTripsCount: number;
  fleetRevenue: number;
  utilizationRate: number; // Percentage (e.g. 75%)
  maintenanceAlerts: any[];
}

/**
 * Register a new commercial fleet vehicle
 */
export async function createFleetVehicle(data: FleetVehicleInput) {
  const id = `veh_${crypto.randomUUID()}`;
  const regClean = data.registrationNumber.toUpperCase().trim();

  // Check duplicate registration number
  const dupCheck = await pgQuery(
    `SELECT id FROM fleet_vehicles WHERE registration_number = $1;`,
    [regClean]
  );
  if (dupCheck.rows.length > 0) {
    throw new Error(`Vehicle with registration number ${regClean} already exists`);
  }

  // If driver assigned, ensure driver is not already assigned to another active vehicle
  if (data.assignedDriverId) {
    const existingAssign = await pgQuery(
      `SELECT id, registration_number FROM fleet_vehicles WHERE assigned_driver_id = $1 AND status = 'ACTIVE';`,
      [data.assignedDriverId]
    );
    if (existingAssign.rows.length > 0) {
      throw new Error(`Driver is already assigned to active vehicle ${existingAssign.rows[0].registration_number}`);
    }
  }

  const res = await pgQuery(
    `INSERT INTO fleet_vehicles (
      id, fleet_operator_id, assigned_driver_id, registration_number, make_model,
      category, car_category, year, color, capacity, fuel_type,
      rc_number, rc_expiry_date, insurance_policy_number, insurance_expiry_date,
      pollution_cert_number, pollution_expiry_date, status
    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18)
    RETURNING *;`,
    [
      id,
      data.fleetOperatorId || null,
      data.assignedDriverId || null,
      regClean,
      data.makeModel,
      data.category || 'Sedan',
      data.category || 'Sedan',
      data.year || 2023,
      data.color || 'White',
      data.capacity || 4,
      data.fuelType || 'Petrol/Diesel',
      data.rcNumber || null,
      data.rcExpiryDate || null,
      data.insurancePolicyNumber || null,
      data.insuranceExpiryDate || null,
      data.pollutionCertNumber || null,
      data.pollutionExpiryDate || null,
      data.status || 'ACTIVE',
    ]
  );

  return res.rows[0];
}

/**
 * Assign a vehicle to a driver with strict single-driver invariant enforcement
 * Invariant:
 * 1. A vehicle can only have one assigned driver.
 * 2. A driver cannot be assigned to multiple active vehicles simultaneously.
 */
export async function assignVehicleToDriver(vehicleId: string, driverId: string) {
  return withPgTransaction(async (client: TransactionClient) => {
    // 1. Lock vehicle row
    const vehRes = await client.query(
      `SELECT * FROM fleet_vehicles WHERE id = $1 FOR UPDATE;`,
      [vehicleId]
    );
    if (vehRes.rows.length === 0) {
      return { success: false, error: 'Vehicle not found' };
    }
    const vehicle = vehRes.rows[0];
    if (vehicle.status !== 'ACTIVE') {
      return { success: false, error: `Cannot assign driver to vehicle with status ${vehicle.status}` };
    }

    // 2. Lock check: is driver already assigned to another active vehicle?
    const driverCheck = await client.query(
      `SELECT id, registration_number FROM fleet_vehicles
       WHERE assigned_driver_id = $1 AND id != $2 AND status = 'ACTIVE' FOR UPDATE;`,
      [driverId, vehicleId]
    );
    if (driverCheck.rows.length > 0) {
      return {
        success: false,
        error: `Conflict: Driver is already actively assigned to vehicle ${driverCheck.rows[0].registration_number}`,
      };
    }

    // 3. Perform assignment
    const updateRes = await client.query(
      `UPDATE fleet_vehicles
       SET assigned_driver_id = $1
       WHERE id = $2
       RETURNING *;`,
      [driverId, vehicleId]
    );

    return { success: true, vehicle: updateRes.rows[0] };
  });
}

/**
 * Unassign vehicle from its current driver
 */
export async function unassignVehicle(vehicleId: string) {
  const res = await pgQuery(
    `UPDATE fleet_vehicles
     SET assigned_driver_id = NULL
     WHERE id = $1
     RETURNING *;`,
    [vehicleId]
  );
  if (res.rows.length === 0) {
    return { success: false, error: 'Vehicle not found' };
  }
  return { success: true, vehicle: res.rows[0] };
}

/**
 * Transfer vehicle from current driver to new driver
 */
export async function transferVehicleDriver(vehicleId: string, newDriverId: string) {
  return assignVehicleToDriver(vehicleId, newDriverId);
}

/**
 * Update vehicle status (ACTIVE, INACTIVE, MAINTENANCE, SUSPENDED, EXPIRED)
 */
export async function updateVehicleStatus(vehicleId: string, status: VehicleStatus) {
  const res = await pgQuery(
    `UPDATE fleet_vehicles
     SET status = $1,
         assigned_driver_id = CASE WHEN $1 IN ('SUSPENDED', 'MAINTENANCE', 'EXPIRED') THEN NULL ELSE assigned_driver_id END
     WHERE id = $2
     RETURNING *;`,
    [status, vehicleId]
  );
  if (res.rows.length === 0) {
    return { success: false, error: 'Vehicle not found' };
  }
  return { success: true, vehicle: res.rows[0] };
}

/**
 * Record vehicle maintenance and update service schedule
 */
export async function recordVehicleMaintenance(data: {
  vehicleId: string;
  serviceType: MaintenanceServiceType | string;
  odometerReading: number;
  cost: number;
  serviceDate: string;
  nextServiceDueDate?: string;
  nextServiceOdometer?: number;
  serviceCenter?: string;
  notes?: string;
}) {
  const id = `maint_${crypto.randomUUID()}`;

  const res = await pgQuery(
    `INSERT INTO vehicle_maintenance_records (
      id, vehicle_id, service_type, service_category, odometer_reading,
      cost, service_date, next_service_due_date, next_service_odometer,
      service_center, notes
    ) VALUES ($1, $2, $3, $3, $4, $5, $6, $7, $8, $9, $10)
    RETURNING *;`,
    [
      id,
      data.vehicleId,
      data.serviceType,
      data.odometerReading,
      data.cost || 0.0,
      data.serviceDate,
      data.nextServiceDueDate || null,
      data.nextServiceOdometer || null,
      data.serviceCenter || 'DriverBee Certified Workshop',
      data.notes || null,
    ]
  );

  return res.rows[0];
}

/**
 * Scan fleet vehicles and generate pre-expiry maintenance alerts
 */
export async function scanAndGenerateMaintenanceAlerts(): Promise<any[]> {
  const now = new Date();
  const alertWindowDays = 30;

  const vehiclesRes = await pgQuery(`SELECT * FROM fleet_vehicles;`);
  const alerts: any[] = [];

  for (const v of vehiclesRes.rows) {
    // 1. Insurance expiry check
    if (v.insurance_expiry_date) {
      const insDate = new Date(v.insurance_expiry_date);
      const daysLeft = Math.ceil((insDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
      if (daysLeft <= alertWindowDays) {
        const alertId = `alt_ins_${v.id}`;
        const severity = daysLeft <= 7 ? 'CRITICAL' : 'WARNING';
        const msg = `Insurance for ${v.make_model} (${v.registration_number}) expires in ${daysLeft} days (${v.insurance_expiry_date}).`;
        await pgQuery(
          `INSERT INTO vehicle_maintenance_alerts (id, vehicle_id, alert_type, severity, due_date, message)
           VALUES ($1, $2, 'INSURANCE_EXPIRING', $3, $4, $5)
           ON CONFLICT (id) DO UPDATE SET severity = $3, message = $5;`,
          [alertId, v.id, severity, v.insurance_expiry_date, msg]
        );
        alerts.push({ vehicleId: v.id, alertType: 'INSURANCE_EXPIRING', severity, daysLeft, message: msg });
      }
    }

    // 2. Pollution cert check
    if (v.pollution_expiry_date) {
      const polDate = new Date(v.pollution_expiry_date);
      const daysLeft = Math.ceil((polDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
      if (daysLeft <= 15) {
        const alertId = `alt_pol_${v.id}`;
        const severity = daysLeft <= 3 ? 'CRITICAL' : 'WARNING';
        const msg = `Pollution Certificate for ${v.registration_number} expires in ${daysLeft} days.`;
        await pgQuery(
          `INSERT INTO vehicle_maintenance_alerts (id, vehicle_id, alert_type, severity, due_date, message)
           VALUES ($1, $2, 'POLLUTION_EXPIRING', $3, $4, $5)
           ON CONFLICT (id) DO UPDATE SET severity = $3, message = $5;`,
          [alertId, v.id, severity, v.pollution_expiry_date, msg]
        );
        alerts.push({ vehicleId: v.id, alertType: 'POLLUTION_EXPIRING', severity, daysLeft, message: msg });
      }
    }
  }

  return alerts;
}

/**
 * Fleet Owner Dashboard 2.0 Metrics Aggregation
 */
export async function getFleetOwnerDashboard(operatorId?: string): Promise<FleetDashboardMetrics> {
  let vehSql = `SELECT * FROM fleet_vehicles`;
  const params: any[] = [];
  if (operatorId) {
    vehSql += ` WHERE fleet_operator_id = $1`;
    params.push(operatorId);
  }
  const vehRes = await pgQuery(vehSql, params);
  const vehicles = vehRes.rows;

  const totalVehicles = vehicles.length;
  const activeVehicles = vehicles.filter((v: any) => v.status === 'ACTIVE').length;
  const maintenanceVehicles = vehicles.filter((v: any) => v.status === 'MAINTENANCE').length;
  const suspendedVehicles = vehicles.filter((v: any) => v.status === 'SUSPENDED').length;

  // Active drivers assigned
  const assignedDriverIds = vehicles
    .map((v: any) => v.assigned_driver_id)
    .filter(Boolean);

  // Trips & Revenue
  const tripsRes = await pgQuery(`
    SELECT status, estimated_fare, actual_fare
    FROM bookings
    WHERE status IN ('active', 'completed', 'DRIVER_ARRIVING', 'DRIVER_ARRIVED');
  `);
  const activeTripsCount = tripsRes.rows.filter((b: any) => ['active', 'DRIVER_ARRIVING', 'DRIVER_ARRIVED'].includes(b.status)).length;
  const completedTrips = tripsRes.rows.filter((b: any) => b.status === 'completed');
  const completedTripsCount = completedTrips.length;

  const fleetRevenue = completedTrips.reduce((acc: number, cur: any) => {
    return acc + Number(cur.actual_fare || cur.estimated_fare || 0);
  }, 0);

  const utilizationRate = totalVehicles > 0 ? Math.round((activeVehicles / totalVehicles) * 100) : 0;

  // Active alerts
  const alertsRes = await pgQuery(`
    SELECT vma.*, fv.registration_number, fv.make_model
    FROM vehicle_maintenance_alerts vma
    JOIN fleet_vehicles fv ON fv.id = vma.vehicle_id
    WHERE vma.is_resolved = false
    ORDER BY vma.due_date ASC;
  `);

  return {
    totalVehicles,
    activeVehicles,
    maintenanceVehicles,
    suspendedVehicles,
    totalDrivers: assignedDriverIds.length,
    activeTripsCount,
    completedTripsCount,
    fleetRevenue,
    utilizationRate,
    maintenanceAlerts: alertsRes.rows,
  };
}
