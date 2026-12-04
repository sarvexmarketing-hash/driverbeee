import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

const TOKEN_KEY = 'driverbee_partner_tokens';
const PRODUCTION_FALLBACK_URL = 'https://api.driverbee.in';

export const getBaseUrl = (): string => {
  const configured = process.env.EXPO_PUBLIC_API_URL?.trim();
  const isDev = typeof __DEV__ !== 'undefined' ? __DEV__ : process.env.NODE_ENV !== 'production';

  if (configured) {
    const isLocalUrl = configured.includes('localhost') || configured.includes('10.0.2.2') || configured.includes('127.0.0.1');
    if (isDev || !isLocalUrl) {
      return configured.replace(/\/+$/, '');
    }
  }

  if (isDev) {
    return Platform.OS === 'android' ? 'http://10.0.2.2:3000' : 'http://localhost:3000';
  }

  return PRODUCTION_FALLBACK_URL;
};

export const API_BASE_URL = getBaseUrl();

export async function apiRequest<T = any>(
  path: string,
  options: RequestInit & { timeoutMs?: number } = {}
): Promise<{ ok: boolean; status: number; data: T }> {
  const url = path.startsWith('http') ? path : `${API_BASE_URL}${path}`;
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), options.timeoutMs ?? 15000);

  let authHeader: Record<string, string> = {};
  try {
    const rawTokens = await AsyncStorage.getItem(TOKEN_KEY);
    if (rawTokens) {
      const parsed = JSON.parse(rawTokens);
      if (parsed?.accessToken) {
        authHeader = { Authorization: `Bearer ${parsed.accessToken}` };
      }
    }
  } catch {
    // Proceed without stored token if storage unavailable
  }

  try {
    const res = await fetch(url, {
      ...options,
      signal: options.signal ?? controller.signal,
      headers: {
        'Content-Type': 'application/json',
        ...authHeader,
        ...(options.headers || {}),
      },
    });
    const data = (await res.json().catch(() => ({}))) as T;
    return { ok: res.ok, status: res.status, data };
  } catch (err: any) {
    const isTimeout = err?.name === 'AbortError';
    return {
      ok: false,
      status: 0,
      data: {
        success: false,
        error: isTimeout
          ? 'Request timed out. Please check your internet connection.'
          : 'Network unavailable. Please verify your internet connection and try again.',
      } as unknown as T,
    };
  } finally {
    clearTimeout(timeoutId);
  }
}

export class DriverMobileQueryBuilder {
  private tableName: string;
  private operation: 'select' | 'insert' | 'update' | 'delete' = 'select';
  private filters: { col: string; op: string; val: any }[] = [];
  private updatePayload: any = null;
  private insertPayload: any = null;
  private isSingle = false;
  private isMaybeSingle = false;

  constructor(tableName: string) {
    this.tableName = tableName;
  }

  select(_fields: string = '*'): this {
    this.operation = 'select';
    return this;
  }

  insert(payload: any): this {
    this.operation = 'insert';
    this.insertPayload = payload;
    return this;
  }

  update(payload: any): this {
    this.operation = 'update';
    this.updatePayload = payload;
    return this;
  }

  delete(): this {
    this.operation = 'delete';
    return this;
  }

  eq(column: string, value: any): this {
    this.filters.push({ col: column, op: 'eq', val: value });
    return this;
  }

  single(): Promise<any> {
    this.isSingle = true;
    return this.execute();
  }

  limit(_count: number): this {
    return this;
  }

  order(_col: string, _opts?: any): this {
    return this;
  }

  then<TResult1 = { data: any; error: any }, TResult2 = never>(
    onfulfilled?: ((value: { data: any; error: any }) => TResult1 | PromiseLike<TResult1>) | null,
    onrejected?: ((reason: any) => TResult2 | PromiseLike<TResult2>) | null
  ): Promise<TResult1 | TResult2> {
    return this.execute().then(onfulfilled, onrejected);
  }

  private getFilter(col: string): any {
    const f = this.filters.find((item) => item.col === col && item.op === 'eq');
    return f ? f.val : null;
  }

  private async execute(): Promise<{ data: any; error: any }> {
    try {
      if (this.tableName === 'bookings') {
        if (this.operation === 'select') {
          const { data: json } = await apiRequest('/api/bookings');
          const rows = json?.bookings || [];
          return { data: (this.isSingle || this.isMaybeSingle) ? (rows[0] || null) : rows, error: null };
        }

        if (this.operation === 'update') {
          const id = this.getFilter('id');
          const { data: json } = await apiRequest('/api/bookings', {
            method: 'PATCH',
            body: JSON.stringify({ id, ...this.updatePayload }),
          });
          return { data: json?.booking, error: json?.success ? null : json?.error };
        }
      }

      if (this.tableName === 'driver_profiles' || this.tableName === 'drivers') {
        const id = this.getFilter('id');
        if (this.operation === 'select') {
          const { data: json } = await apiRequest(`/api/drivers?id=${encodeURIComponent(id || '')}`);
          return { data: json?.driver || null, error: null };
        }
        if (this.operation === 'update') {
          const { data: json } = await apiRequest('/api/drivers', {
            method: 'PATCH',
            body: JSON.stringify({ id, ...this.updatePayload }),
          });
          return { data: json?.driver, error: json?.success ? null : json?.error };
        }
      }

      if (this.tableName === 'driver_applications') {
        if (this.operation === 'insert') {
          const { data: json } = await apiRequest('/api/driver-applications', {
            method: 'POST',
            body: JSON.stringify(this.insertPayload),
          });
          return { data: json?.application, error: json?.success ? null : json?.error };
        }
      }

      return { data: null, error: null };
    } catch (err: any) {
      console.warn(`[DriverBee Driver App API] Error on ${this.tableName}:`, err);
      return { data: null, error: { message: err.message } };
    }
  }
}

export class DriverMobileRealtimeChannel {
  private channelName: string;
  private pollInterval: any = null;

  constructor(channelName: string) {
    this.channelName = channelName;
  }

  on(_type: string, _filter: any, callback: (payload: any) => void): this {
    this.pollInterval = setInterval(async () => {
      try {
        const { ok, data: json } = await apiRequest('/api/bookings?status=pending');
        if (ok && json?.bookings && json.bookings.length > 0) {
          callback({ eventType: 'INSERT', new: json.bookings[0], old: {} });
        }
      } catch {}
    }, 4000);
    return this;
  }

  subscribe(): this {
    return this;
  }

  destroy(): void {
    if (this.pollInterval) clearInterval(this.pollInterval);
  }
}
