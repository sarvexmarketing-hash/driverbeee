/**
 * DriverBee DriveU-Compatible External Provider Abstraction
 *
 * Allows seamless dispatch across internal DriverBee drivers and external
 * chauffeur/mobility providers (e.g. DriveU-style partner APIs) without altering
 * the core booking, matching, or payment engine.
 */

import { findEligibleDispatchCandidates } from './advancedDispatchService.ts';
import type { DriverCandidate } from './driverMatchingEngine.ts';

export interface ProviderSearchRequest {
  pickupLat: number;
  pickupLng: number;
  dropLat?: number;
  dropLng?: number;
  vehicleCategory?: string;
  tripType?: string;
  radiusKm?: number;
}

export interface ProviderDriverCandidate {
  providerId: string;
  driverId: string;
  fullName: string;
  phone: string;
  rating: number;
  distanceKm: number;
  etaMinutes: number;
  vehicleCategory: string;
  vehicleModel?: string;
  vehicleNumber?: string;
  photoUrl?: string;
  matchingScore: number;
  latitude: number;
  longitude: number;
}

export interface ProviderDispatchResult {
  success: boolean;
  providerId: string;
  externalBookingRef?: string;
  status: 'DISPATCHED' | 'ACCEPTED' | 'UNAVAILABLE' | 'NOT_CONFIGURED';
  message: string;
}

export interface ProviderLocation {
  driverId: string;
  latitude: number;
  longitude: number;
  heading?: number;
  speedKmh?: number;
  updatedAt: string;
}

export interface IDriverProvider {
  readonly providerId: string;
  readonly displayName: string;
  isConfigured(): boolean;
  findNearbyDrivers(req: ProviderSearchRequest): Promise<ProviderDriverCandidate[]>;
  dispatchBooking(bookingId: string, driverId: string, details: Record<string, any>): Promise<ProviderDispatchResult>;
  getDriverLocation(driverId: string, bookingId?: string): Promise<ProviderLocation | null>;
  cancelDispatch(bookingId: string, reason?: string): Promise<boolean>;
}

/**
 * First-party DriverBee Verified Chauffeur Network
 */
export class DriverBeeDriversProvider implements IDriverProvider {
  readonly providerId = 'driverbee';
  readonly displayName = 'DriverBee Verified Fleet';

  isConfigured(): boolean {
    return true;
  }

  async findNearbyDrivers(req: ProviderSearchRequest): Promise<ProviderDriverCandidate[]> {
    const candidates: DriverCandidate[] = await findEligibleDispatchCandidates(
      req.pickupLat,
      req.pickupLng,
      req.tripType || 'city',
      req.radiusKm || 15.0
    );

    return candidates.map((c) => ({
      providerId: this.providerId,
      driverId: c.driverId,
      fullName: c.fullName,
      phone: c.phone,
      rating: c.rating,
      distanceKm: c.distanceKm,
      etaMinutes: c.etaMinutes,
      vehicleCategory: req.vehicleCategory || 'sedan',
      matchingScore: c.matchingScore,
      latitude: c.latitude,
      longitude: c.longitude,
    }));
  }

  async dispatchBooking(
    bookingId: string,
    driverId: string,
    _details: Record<string, any>
  ): Promise<ProviderDispatchResult> {
    return {
      success: true,
      providerId: this.providerId,
      externalBookingRef: bookingId,
      status: 'DISPATCHED',
      message: `Dispatched booking ${bookingId} to DriverBee verified partner ${driverId}`,
    };
  }

  async getDriverLocation(driverId: string): Promise<ProviderLocation | null> {
    const { pgQuery } = await import('../database/postgres/connection.ts');
    const res = await pgQuery(
      `SELECT driver_id, last_location_lat, last_location_lng, last_heartbeat_at
       FROM driver_availability WHERE driver_id = $1 LIMIT 1;`,
      [driverId]
    );
    const row = res.rows[0];
    if (!row || row.last_location_lat == null || row.last_location_lng == null) {
      return null;
    }
    return {
      driverId,
      latitude: Number(row.last_location_lat),
      longitude: Number(row.last_location_lng),
      updatedAt: row.last_heartbeat_at || new Date().toISOString(),
    };
  }

  async cancelDispatch(_bookingId: string): Promise<boolean> {
    return true;
  }
}

/**
 * Integration-ready External Provider Adapter (DriveU / Third-party Partner API)
 * Does not fabricate fake connections when credentials are absent.
 */
export class ExternalDriverProvider implements IDriverProvider {
  readonly providerId: string;
  readonly displayName: string;
  private readonly baseUrl: string;
  private readonly apiKey: string;

  constructor(providerId = 'external_driveu', displayName = 'External Chauffeur Partner (DriveU Adapter)') {
    this.providerId = providerId;
    this.displayName = displayName;
    this.baseUrl = process.env.EXTERNAL_DRIVER_PROVIDER_URL || '';
    this.apiKey = process.env.EXTERNAL_DRIVER_PROVIDER_API_KEY || '';
  }

  isConfigured(): boolean {
    return Boolean(this.baseUrl && this.apiKey);
  }

  async findNearbyDrivers(req: ProviderSearchRequest): Promise<ProviderDriverCandidate[]> {
    if (!this.isConfigured()) {
      return [];
    }
    try {
      const response = await fetch(`${this.baseUrl}/drivers/nearby`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${this.apiKey}`,
        },
        body: JSON.stringify(req),
      });
      if (!response.ok) return [];
      const data: any = await response.json();
      return Array.isArray(data?.drivers) ? data.drivers : [];
    } catch {
      return [];
    }
  }

  async dispatchBooking(
    bookingId: string,
    driverId: string,
    details: Record<string, any>
  ): Promise<ProviderDispatchResult> {
    if (!this.isConfigured()) {
      return {
        success: false,
        providerId: this.providerId,
        status: 'NOT_CONFIGURED',
        message: 'External driver provider adapter is integration-ready (set EXTERNAL_DRIVER_PROVIDER_URL and EXTERNAL_DRIVER_PROVIDER_API_KEY to activate).',
      };
    }

    try {
      const response = await fetch(`${this.baseUrl}/dispatch`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${this.apiKey}`,
        },
        body: JSON.stringify({ bookingId, driverId, ...details }),
      });
      if (!response.ok) {
        return {
          success: false,
          providerId: this.providerId,
          status: 'UNAVAILABLE',
          message: `External provider returned HTTP ${response.status}`,
        };
      }
      const data: any = await response.json();
      return {
        success: true,
        providerId: this.providerId,
        externalBookingRef: data.externalBookingRef || bookingId,
        status: 'DISPATCHED',
        message: 'External provider dispatch submitted',
      };
    } catch (err: any) {
      return {
        success: false,
        providerId: this.providerId,
        status: 'UNAVAILABLE',
        message: err.message,
      };
    }
  }

  async getDriverLocation(driverId: string, bookingId?: string): Promise<ProviderLocation | null> {
    if (!this.isConfigured()) return null;
    try {
      const response = await fetch(
        `${this.baseUrl}/drivers/${encodeURIComponent(driverId)}/location?bookingId=${encodeURIComponent(bookingId || '')}`,
        { headers: { Authorization: `Bearer ${this.apiKey}` } }
      );
      if (!response.ok) return null;
      return (await response.json()) as ProviderLocation;
    } catch {
      return null;
    }
  }

  async cancelDispatch(bookingId: string, reason?: string): Promise<boolean> {
    if (!this.isConfigured()) return true;
    try {
      const response = await fetch(`${this.baseUrl}/dispatch/${encodeURIComponent(bookingId)}/cancel`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${this.apiKey}`,
        },
        body: JSON.stringify({ reason }),
      });
      return response.ok;
    } catch {
      return false;
    }
  }
}

class DriverProviderRegistryImpl {
  private providers = new Map<string, IDriverProvider>();

  constructor() {
    this.register(new DriverBeeDriversProvider());
    this.register(new ExternalDriverProvider());
  }

  register(provider: IDriverProvider): void {
    this.providers.set(provider.providerId, provider);
  }

  getProvider(providerId = 'driverbee'): IDriverProvider {
    return this.providers.get(providerId) || this.providers.get('driverbee')!;
  }

  listProviders(): Array<{ providerId: string; displayName: string; configured: boolean }> {
    return Array.from(this.providers.values()).map((p) => ({
      providerId: p.providerId,
      displayName: p.displayName,
      configured: p.isConfigured(),
    }));
  }

  async findAllCandidates(req: ProviderSearchRequest): Promise<ProviderDriverCandidate[]> {
    const configured = Array.from(this.providers.values()).filter((p) => p.isConfigured());
    const results = await Promise.all(configured.map((p) => p.findNearbyDrivers(req)));
    return results.flat().sort((a, b) => b.matchingScore - a.matchingScore);
  }
}

export const DriverProviderRegistry = new DriverProviderRegistryImpl();
