/**
 * DriverBee Mobile API Client Adapter (Customer App)
 * Connects Customer App to DriverBee Backend API -> MongoDB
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

export class MobileQueryBuilder {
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
      if (this.tableName === 'bookings') {
        if (this.operation === 'select') {
          const customerId = this.getFilter('customer_id');
          const id = this.getFilter('id');
          const url = id
            ? `${API_BASE_URL}/api/bookings?id=${id}`
            : `${API_BASE_URL}/api/bookings?userId=${customerId || ''}`;

          const res = await fetch(url);
          const json = await res.json();
          let data = id ? json.booking : (json.bookings || []);
          if (this.isSingle || this.isMaybeSingle) {
            data = Array.isArray(data) ? data[0] : data;
          }
          return { data, error: null };
        }

        if (this.operation === 'insert') {
          const res = await fetch(`${API_BASE_URL}/api/bookings`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(this.insertPayload),
          });
          const json = await res.json();
          return { data: json.booking, error: json.success ? null : json.error };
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

      if (this.tableName === 'profiles') {
        const id = this.getFilter('id');
        const phone = this.getFilter('phone');
        const email = this.getFilter('email');

        const params = new URLSearchParams();
        if (id) params.set('id', id);
        if (phone) params.set('phone', phone);
        if (email) params.set('email', email);

        const res = await fetch(`${API_BASE_URL}/api/profiles?${params.toString()}`);
        const json = await res.json();
        return { data: json.profile || null, error: null };
      }

      return { data: null, error: null };
    } catch (err: any) {
      console.warn(`[DriverBee Mobile API] Error on ${this.tableName}:`, err);
      return { data: null, error: { message: err.message } };
    }
  }
}

export class MobileRealtimeChannel {
  private channelName: string;
  private pollInterval: any = null;

  constructor(channelName: string) {
    this.channelName = channelName;
  }

  on(_type: string, _filter: any, callback: (payload: any) => void): this {
    // Mobile poll-based realtime sync
    this.pollInterval = setInterval(async () => {
      try {
        const res = await fetch(`${API_BASE_URL}/api/bookings`);
        const json = await res.json();
        if (json.bookings && json.bookings.length > 0) {
          callback({ eventType: 'UPDATE', new: json.bookings[0], old: {} });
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
