/**
 * DriverBee AI Natural Language Ride Assistant
 * Parses natural language passenger inquiries into structured booking intents across Telangana & Andhra Pradesh.
 */

import crypto from 'crypto';
import { pgQuery } from '../database/postgres/connection.ts';
import { calculateFare } from './fareEngine.ts';

export interface AiRideIntentResponse {
  intent: 'BOOK_RIDE' | 'FARE_ESTIMATE' | 'CANCEL_RIDE' | 'DRIVER_STATUS' | 'GENERAL_QUERY';
  pickupLocation?: string;
  dropLocation?: string;
  scheduledTime?: string;
  category?: string;
  estimatedFare?: number;
  message: string;
}

export async function processAiAssistantQuery(
  userId: string,
  userPrompt: string
): Promise<AiRideIntentResponse> {
  const lower = userPrompt.toLowerCase();
  let intent: AiRideIntentResponse['intent'] = 'GENERAL_QUERY';
  let pickupLocation: string | undefined;
  let dropLocation: string | undefined;
  let category: string = 'city';
  let scheduledTime: string | undefined;

  // City & landmark patterns in Telangana & Andhra Pradesh
  const locations = [
    'warangal', 'hannamkonda', 'kazipet', 'hyderabad', 'hitec city', 'gachibowli',
    'secunderabad', 'vijayawada', 'visakhapatnam', 'vizag', 'tirupati', 'guntur',
    'khammam', 'karimnagar', 'nellore', 'kurnool', 'rajahmundry'
  ];

  const foundLocations: string[] = [];
  for (const loc of locations) {
    if (lower.includes(loc)) {
      foundLocations.push(loc.charAt(0).toUpperCase() + loc.slice(1));
    }
  }

  if (foundLocations.length >= 2) {
    pickupLocation = foundLocations[0];
    dropLocation = foundLocations[1];
  } else if (foundLocations.length === 1) {
    pickupLocation = foundLocations[0];
    dropLocation = 'City Center';
  } else {
    pickupLocation = 'Warangal Tri-City';
    dropLocation = 'Hyderabad RGIA Airport';
  }

  // Detect ride booking intent
  if (lower.includes('book') || lower.includes('driver') || lower.includes('chauffeur') || lower.includes('need a ride')) {
    intent = 'BOOK_RIDE';
  } else if (lower.includes('how much') || lower.includes('fare') || lower.includes('cost') || lower.includes('price')) {
    intent = 'FARE_ESTIMATE';
  } else if (lower.includes('cancel')) {
    intent = 'CANCEL_RIDE';
  }

  if (lower.includes('outstation') || lower.includes('outside')) {
    category = 'outside';
  } else if (lower.includes('safe ride') || lower.includes('night') || lower.includes('party')) {
    category = 'safe_ride';
  }

  // Estimate distance and fare
  const fareResult = await calculateFare({
    serviceCategory: category,
    distanceKm: category === 'outside' ? 140 : 18,
    durationMinutes: category === 'outside' ? 180 : 45,
  });

  const estimatedFare = fareResult.finalFare;

  let message = '';
  if (intent === 'BOOK_RIDE') {
    message = `I can book a verified chauffeur for you from ${pickupLocation} to ${dropLocation}. The estimated fare is ₹${estimatedFare} (${category === 'outside' ? 'Outstation' : 'City Chauffeur'}). Would you like me to dispatch the nearest top-rated driver now?`;
  } else if (intent === 'FARE_ESTIMATE') {
    message = `The estimated fare from ${pickupLocation} to ${dropLocation} is ₹${estimatedFare} (Base fare ₹${fareResult.baseFare} + ₹${fareResult.distanceFare} distance fare).`;
  } else if (intent === 'CANCEL_RIDE') {
    message = `To cancel your ride, please provide your Booking ID or confirm cancellation from the active trip card.`;
  } else {
    message = `Welcome to DriverBee! You can tell me where you need a chauffeur (e.g. "Book a driver from Warangal to Hyderabad tomorrow at 8 AM") and I will set it up for you.`;
  }

  // Ensure user exists
  await pgQuery(`
    INSERT INTO users (id, full_name, phone, role)
    VALUES ($1, 'AI Assistant User', '+91 98480 55667', 'customer')
    ON CONFLICT (id) DO NOTHING;
  `, [userId]);

  // Save conversation log
  const convId = `ai_${crypto.randomUUID()}`;
  await pgQuery(`
    INSERT INTO ai_conversations (id, user_id, prompt, ai_intent, parsed_booking_data, response_text)
    VALUES ($1, $2, $3, $4, $5, $6);
  `, [
    convId,
    userId,
    userPrompt,
    intent,
    JSON.stringify({ pickupLocation, dropLocation, category, estimatedFare }),
    message,
  ]);

  return {
    intent,
    pickupLocation,
    dropLocation,
    scheduledTime,
    category,
    estimatedFare,
    message,
  };
}
