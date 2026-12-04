import { pgQuery } from '../src/database/postgres/connection.ts';
import {
  createFleetVehicle,
  assignVehicleToDriver,
  unassignVehicle,
  transferVehicleDriver,
  updateVehicleStatus,
  recordVehicleMaintenance,
  scanAndGenerateMaintenanceAlerts,
  getFleetOwnerDashboard,
  VehicleStatus,
} from '../src/services/fleetService.ts';

export default async function handler(req: any, res: any) {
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

  const method = req.method || 'GET';
  const urlObj = new URL(req.url || '/', `http://${req.headers?.host || 'localhost'}`);
  const query = Object.fromEntries(urlObj.searchParams.entries());
  const body = req.body || {};

  try {
    if (method === 'GET') {
      const view = query.view || 'vehicles';

      if (view === 'dashboard') {
        const metrics = await getFleetOwnerDashboard(query.operatorId);
        return sendJson(200, { success: true, dashboard: metrics });
      }

      if (view === 'alerts') {
        const alerts = await scanAndGenerateMaintenanceAlerts();
        return sendJson(200, { success: true, alerts });
      }

      if (view === 'operators') {
        const ops = await pgQuery(`SELECT * FROM fleet_operators ORDER BY created_at DESC;`);
        return sendJson(200, { success: true, operators: ops.rows });
      }

      if (view === 'maintenance') {
        const maint = await pgQuery(`
          SELECT vm.*, fv.registration_number, fv.make_model
          FROM vehicle_maintenance_records vm
          JOIN fleet_vehicles fv ON fv.id = vm.vehicle_id
          ORDER BY vm.service_date DESC;
        `);
        return sendJson(200, { success: true, maintenanceRecords: maint.rows });
      }

      const vehicles = await pgQuery(`
        SELECT fv.*, fo.company_name, u.full_name as assigned_driver_name
        FROM fleet_vehicles fv
        LEFT JOIN fleet_operators fo ON fo.id = fv.fleet_operator_id
        LEFT JOIN users u ON u.id = fv.assigned_driver_id
        ORDER BY fv.created_at DESC;
      `);
      return sendJson(200, { success: true, vehicles: vehicles.rows });
    }

    if (method === 'POST') {
      const action = body.action;

      if (action === 'ASSIGN_DRIVER') {
        const { vehicleId, driverId } = body;
        if (!vehicleId || !driverId) {
          return sendJson(400, { success: false, error: 'vehicleId and driverId are required' });
        }
        const result = await assignVehicleToDriver(vehicleId, driverId);
        if (!result.success) {
          return sendJson(409, result);
        }
        return sendJson(200, result);
      }

      if (action === 'UNASSIGN_DRIVER') {
        const { vehicleId } = body;
        if (!vehicleId) {
          return sendJson(400, { success: false, error: 'vehicleId is required' });
        }
        const result = await unassignVehicle(vehicleId);
        return sendJson(200, result);
      }

      if (action === 'TRANSFER_DRIVER') {
        const { vehicleId, newDriverId } = body;
        if (!vehicleId || !newDriverId) {
          return sendJson(400, { success: false, error: 'vehicleId and newDriverId are required' });
        }
        const result = await transferVehicleDriver(vehicleId, newDriverId);
        if (!result.success) {
          return sendJson(409, result);
        }
        return sendJson(200, result);
      }

      if (action === 'UPDATE_STATUS') {
        const { vehicleId, status } = body;
        if (!vehicleId || !status) {
          return sendJson(400, { success: false, error: 'vehicleId and status are required' });
        }
        const result = await updateVehicleStatus(vehicleId, status as VehicleStatus);
        return sendJson(200, result);
      }

      if (action === 'RECORD_MAINTENANCE') {
        const {
          vehicleId,
          serviceType,
          odometerReading,
          cost,
          serviceDate,
          nextServiceDueDate,
          nextServiceOdometer,
          serviceCenter,
          notes,
        } = body;
        if (!vehicleId || !serviceType || odometerReading === undefined) {
          return sendJson(400, { success: false, error: 'vehicleId, serviceType, and odometerReading are required' });
        }
        const record = await recordVehicleMaintenance({
          vehicleId,
          serviceType,
          odometerReading: Number(odometerReading),
          cost: Number(cost || 0),
          serviceDate: serviceDate || new Date().toISOString().split('T')[0],
          nextServiceDueDate,
          nextServiceOdometer: nextServiceOdometer ? Number(nextServiceOdometer) : undefined,
          serviceCenter,
          notes,
        });
        return sendJson(201, { success: true, record });
      }

      // Default CREATE_VEHICLE
      const {
        fleetOperatorId,
        registrationNumber,
        makeModel,
        category,
        carCategory,
        year,
        color,
        capacity,
        fuelType,
        rcNumber,
        rcExpiryDate,
        insurancePolicyNumber,
        insuranceExpiryDate,
        pollutionCertNumber,
        pollutionExpiryDate,
        assignedDriverId,
        status,
      } = body;

      if (!registrationNumber || !makeModel) {
        return sendJson(400, { success: false, error: 'registrationNumber and makeModel are required' });
      }

      try {
        const vehicle = await createFleetVehicle({
          fleetOperatorId,
          registrationNumber,
          makeModel,
          category: category || carCategory || 'Sedan',
          year: year ? Number(year) : 2023,
          color,
          capacity: capacity ? Number(capacity) : 4,
          fuelType,
          rcNumber,
          rcExpiryDate,
          insurancePolicyNumber,
          insuranceExpiryDate,
          pollutionCertNumber,
          pollutionExpiryDate,
          assignedDriverId,
          status: (status as VehicleStatus) || 'ACTIVE',
        });

        return sendJson(201, { success: true, vehicle });
      } catch (createErr: any) {
        return sendJson(409, { success: false, error: createErr.message });
      }
    }

    return sendJson(405, { success: false, error: `Method ${method} not allowed` });
  } catch (err: any) {
    console.error('[DriverBee Fleets API] Error:', err);
    return sendJson(500, { success: false, error: err.message });
  }
}
