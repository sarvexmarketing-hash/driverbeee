/**
 * DriverBee Mobile API Client Adapter (Driver App)
 * Connects Driver App to DriverBee Backend API -> MongoDB
 */

import { Platform } from 'react-native';

const getBaseUrl = (): string => {
  if (process.env.EXPO_PUBLIC_API_URL) return process.env.EXPO_PUBLIC_API_URL;
  if (typeof __DEV__ !== 'undefined' && !__DEV__) return 'https://api.driverbee.com';
  if (Platform.OS === 'android') return 'http://10.0.2.2:3000';
  if (typeof window !== 'undefined' && window.location) return window.location.origin;
  return 'http://localhost:3000';
};

const API_BASE_URL = getBaseUrl();

export class DriverMobileQueryBuilder {
  private tableName: string;
  private operation: 'select' | 'insert' | 'update' | 'delete' = 'select';
  private insertPayload: any = null;
  private updatePayload: any = null;
  private filters: { col: string; op: string; val: any }[] = [];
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
      // 1. Bookings
      if (this.tableName === 'bookings') {
        if (this.operation === 'select') {
          const res = await fetch(`${API_BASE_URL}/api/bookings`);
          const json = await res.json();
          return { data: json.bookings || [], error: null };
        }

        if (this.operation === 'update') {
          const id = this.getFilter('id');
          const res = await fetch(`${API_BASE_URL}/api/bookings`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id, ...this.updatePayload }),
          });
          const json = await res.json();
          return { data: json.booking, error: json.success ? null : json.error };
        }
      }

      // 2. Driver Profiles
      if (this.tableName === 'driver_profiles' || this.tableName === 'drivers') {
        const id = this.getFilter('id');
        if (this.operation === 'select') {
          const res = await fetch(`${API_BASE_URL}/api/drivers?id=${id || ''}`);
          const json = await res.json();
          return { data: json.driver || null, error: null };
        }
        if (this.operation === 'update') {
          const res = await fetch(`${API_BASE_URL}/api/drivers`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id, ...this.updatePayload }),
          });
          const json = await res.json();
          return { data: json.driver, error: json.success ? null : json.error };
        }
      }

      // 3. Driver Applications
      if (this.tableName === 'driver_applications') {
        if (this.operation === 'insert') {
          const res = await fetch(`${API_BASE_URL}/api/driver-applications`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(this.insertPayload),
          });
          const json = await res.json();
          return { data: json.application, error: json.success ? null : json.error };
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
    // Driver dispatch real-time sync polling
    this.pollInterval = setInterval(async () => {
      try {
        const res = await fetch(`${API_BASE_URL}/api/bookings?status=pending`);
        const json = await res.json();
        if (json.bookings && json.bookings.length > 0) {
          callback({ eventType: 'INSERT', new: json.bookings[0], old: {} });
        }
      } catch {}
    }, 3500);
    return this;
  }

  subscribe(): this {
    return this;
  }

  destroy(): void {
    if (this.pollInterval) clearInterval(this.pollInterval);
  }
}
