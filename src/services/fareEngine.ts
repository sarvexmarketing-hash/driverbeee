/**
 * DriverBee Centralized Fare Calculation & Dynamic Surge Engine
 * Calculates: Base + Distance + Time + Waiting + Booking Fee + Taxes + Surge - Discount = Final Fare
 */

import { pgQuery } from '../database/postgres/connection.ts';

export interface FareCalculationInput {
  serviceCategory: string; // 'city', 'outside', 'safe_ride'
  distanceKm: number;
  durationMinutes: number;
  waitingMinutes?: number;
  latitude?: number;
  longitude?: number;
  promoCode?: string;
  isNightRide?: boolean;
}

export interface FareBreakdown {
  serviceCategory: string;
  baseFare: number;
  distanceKm: number;
  distanceFare: number;
  durationMinutes: number;
  timeFare: number;
  waitingMinutes: number;
  waitingCharge: number;
  bookingFee: number;
  subtotal: number;
  surgeMultiplier: number;
  surgeAmount: number;
  taxPercent: number;
  taxAmount: number;
  discountAmount: number;
  finalFare: number;
  currency: string;
}

export async function calculateFare(input: FareCalculationInput): Promise<FareBreakdown> {
  const category = input.serviceCategory || 'city';

  // Fetch authoritative pricing configuration
  const configRes = await pgQuery<{
    base_fare: number;
    base_distance_km: number;
    base_time_minutes: number;
    per_km_rate: number;
    per_minute_rate: number;
    waiting_charge_per_minute: number;
    booking_fee: number;
    tax_percent: number;
    night_surge_multiplier: number;
  }>(`
    SELECT * FROM pricing_configurations
    WHERE service_category = $1 AND is_active = true
    LIMIT 1;
  `, [category]);

  const config = configRes.rows[0] || {
    base_fare: 199.00,
    base_distance_km: 4.0,
    base_time_minutes: 30,
    per_km_rate: 14.00,
    per_minute_rate: 2.00,
    waiting_charge_per_minute: 3.00,
    booking_fee: 25.00,
    tax_percent: 5.00,
    night_surge_multiplier: 1.25,
  };

  const baseFare = Number(config.base_fare);
  const extraDistance = Math.max(0, input.distanceKm - Number(config.base_distance_km));
  const distanceFare = Math.round(extraDistance * Number(config.per_km_rate));

  const extraMinutes = Math.max(0, input.durationMinutes - Number(config.base_time_minutes));
  const timeFare = Math.round(extraMinutes * Number(config.per_minute_rate));

  const waitingMinutes = input.waitingMinutes || 0;
  const waitingCharge = Math.round(waitingMinutes * Number(config.waiting_charge_per_minute));
  const bookingFee = Number(config.booking_fee);

  const subtotal = baseFare + distanceFare + timeFare + waitingCharge + bookingFee;

  // Surge Multiplier Calculation: Check zone or night
  let surgeMultiplier = 1.0;
  if (input.isNightRide) {
    surgeMultiplier = Math.max(surgeMultiplier, Number(config.night_surge_multiplier));
  }

  if (input.latitude && input.longitude) {
    // Find closest demand zone within radius
    const zoneRes = await pgQuery<{ surge_multiplier: number }>(`
      SELECT surge_multiplier
      FROM demand_zones
      ORDER BY (center_lat - $1)*(center_lat - $1) + (center_lng - $2)*(center_lng - $2) ASC
      LIMIT 1;
    `, [input.latitude, input.longitude]);

    if (zoneRes.rows.length > 0 && zoneRes.rows[0].surge_multiplier > surgeMultiplier) {
      surgeMultiplier = Number(zoneRes.rows[0].surge_multiplier);
    }
  }

  const surgeAmount = Math.round((subtotal * (surgeMultiplier - 1.0)) * 100) / 100;
  const fareWithSurge = subtotal + surgeAmount;

  // Taxes (GST 5%)
  const taxPercent = Number(config.tax_percent);
  const taxAmount = Math.round((fareWithSurge * (taxPercent / 100)) * 100) / 100;

  // Promo code discount
  let discountAmount = 0;
  if (input.promoCode) {
    const promoRes = await pgQuery<{
      discount_type: string;
      discount_value: number;
      max_discount: number;
    }>(`
      SELECT discount_type, discount_value, max_discount
      FROM promo_coupons
      WHERE code = $1 AND is_active = true
      LIMIT 1;
    `, [input.promoCode.toUpperCase()]);

    if (promoRes.rows.length > 0) {
      const p = promoRes.rows[0];
      if (p.discount_type === 'PERCENT') {
        const disc = (fareWithSurge * Number(p.discount_value)) / 100;
        discountAmount = p.max_discount ? Math.min(disc, Number(p.max_discount)) : disc;
      } else {
        discountAmount = Number(p.discount_value);
      }
      discountAmount = Math.round(discountAmount * 100) / 100;
    }
  }

  const finalFare = Math.max(baseFare, Math.round(fareWithSurge + taxAmount - discountAmount));

  return {
    serviceCategory: category,
    baseFare,
    distanceKm: input.distanceKm,
    distanceFare,
    durationMinutes: input.durationMinutes,
    timeFare,
    waitingMinutes,
    waitingCharge,
    bookingFee,
    subtotal,
    surgeMultiplier,
    surgeAmount,
    taxPercent,
    taxAmount,
    discountAmount,
    finalFare,
    currency: 'INR',
  };
}
