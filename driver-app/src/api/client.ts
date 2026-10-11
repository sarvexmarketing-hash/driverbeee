/**
 * DriverBee Mobile HTTP Client for Driver App
 * Platform-aware base URL resolution and structured response handling.
 */
import { Platform } from 'react-native';

const getBaseUrl = (): string => {
  const envUrl = process.env.EXPO_PUBLIC_API_URL;
  if (envUrl) {
    if (!__DEV__ && (envUrl.includes('localhost') || envUrl.includes('10.0.2.2') || envUrl.startsWith('http://'))) {
      console.error('[DriverBee Security Alert] Production build cannot connect to localhost or unencrypted HTTP:', envUrl);
    }
    return envUrl;
  }

  // Release builds MUST use the production HTTPS API gateway
  if (!__DEV__) {
    return 'https://api.driverbee.com';
  }

  // Android Emulator in development maps host machine localhost to 10.0.2.2
  if (Platform.OS === 'android') {
    return 'http://10.0.2.2:3000';
  }
  // iOS Simulator & Web in development
  return 'http://localhost:3000';
};

export const API_BASE_URL = getBaseUrl();

export interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  error?: string | { code?: string; message: string };
  [key: string]: any;
}

export async function request<T = any>(
  endpoint: string,
  options: RequestInit = {}
): Promise<ApiResponse<T>> {
  const url = `${API_BASE_URL}${endpoint.startsWith('/') ? endpoint : `/${endpoint}`}`;

  const headers = new Headers(options.headers || {});
  if (!headers.has('Content-Type') && options.method && options.method !== 'GET') {
    headers.set('Content-Type', 'application/json');
  }

  try {
    const res = await fetch(url, {
      ...options,
      headers,
    });

    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      return {
        success: false,
        error: json.error || `HTTP error ${res.status}: ${res.statusText}`,
      };
    }
    return json;
  } catch (err: any) {
    console.warn(`[DriverBee Driver API] Request failed (${endpoint}):`, err.message);
    return {
      success: false,
      error: err.message || 'Network request failed',
    };
  }
}
