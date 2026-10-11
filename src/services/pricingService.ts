export interface PricingCalculationResult {
  baseFare: number;
  extraHoursFare: number;
  distanceFare: number;
  nightSurcharge: number;
  subtotal: number;
  platformFee: number;
  estimatedFare: number;
  currency: string;
}

export function calculateEstimatedFare(params: {
  tripType: 'city' | 'outside' | 'intercity' | 'oneway';
  durationHours?: number;
  estimatedKms?: number;
  pickupTime?: string; // e.g. "23:30" or "11:30 PM"
}): PricingCalculationResult {
  const duration = Math.max(1, params.durationHours || 2);
  const kms = Math.max(0, params.estimatedKms || 0);

  let baseFare = 299;
  let baseHours = 2;
  let perHourRate = 149;
  let perKmRate = 0;
  let nightSurchargePercent = 20; // 20% between 10:00 PM and 06:00 AM

  if (params.tripType === 'outside' || params.tripType === 'intercity') {
    baseFare = 1499;
    baseHours = 8;
    perHourRate = 100;
    perKmRate = 12;
  } else if (params.tripType === 'oneway') {
    baseFare = 499;
    baseHours = 3;
    perHourRate = 120;
    perKmRate = 10;
  }

  // Calculate Extra Hours Fare
  const extraHours = Math.max(0, duration - baseHours);
  const extraHoursFare = extraHours * perHourRate;

  // Calculate Distance Fare
  const distanceFare = kms * perKmRate;

  // Check Night Surcharge
  let isNight = false;
  if (params.pickupTime) {
    const timeStr = params.pickupTime.toLowerCase();
    if (timeStr.includes('pm')) {
      const hour = parseInt(timeStr.replace(/[^0-9]/g, '').slice(0, 2) || '0', 10);
      if (hour >= 10 || hour === 12) isNight = true; // 10 PM, 11 PM
    } else if (timeStr.includes('am')) {
      const hour = parseInt(timeStr.replace(/[^0-9]/g, '').slice(0, 2) || '0', 10);
      if (hour < 6 || hour === 12) isNight = true; // 12 AM to 5:59 AM
    } else if (timeStr.includes(':')) {
      const [h] = timeStr.split(':').map((s) => parseInt(s, 10));
      if (h >= 22 || h < 6) isNight = true;
    }
  }

  const subtotalBeforeSurcharge = baseFare + extraHoursFare + distanceFare;
  const nightSurcharge = isNight ? Math.round(subtotalBeforeSurcharge * (nightSurchargePercent / 100)) : 0;
  const subtotal = subtotalBeforeSurcharge + nightSurcharge;

  // Platform fee (15% included or calculated)
  const platformFee = Math.round(subtotal * 0.15);

  return {
    baseFare,
    extraHoursFare,
    distanceFare,
    nightSurcharge,
    subtotal,
    platformFee,
    estimatedFare: subtotal,
    currency: 'INR',
  };
}
