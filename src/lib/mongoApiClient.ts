/**
 * DriverBee Unified MongoDB API Client Adapter
 * 
 * Replaces direct Supabase PostgREST database queries with calls to the DriverBee
 * Backend REST API (/api/*) which communicates exclusively with MongoDB.
 *
 * Preserves the chaining API:
 *   await db.from('bookings').select('*').eq('customer_id', id)
 *   await db.from('bookings').insert({ ... })
 *   await db.from('bookings').update({ ... }).eq('id', id)
 *   await db.from('bookings').delete().eq('id', id)
 *   db.channel('name').on('postgres_changes', filter, callback).subscribe()
 */

export interface QueryResult<T = any> {
  data: T | null;
  error: { message: string; code?: string } | null;
}

export type ChangeEventType = 'INSERT' | 'UPDATE' | 'DELETE' | '*';

export interface RealtimeChangePayload<T = any> {
  eventType: 'INSERT' | 'UPDATE' | 'DELETE';
  new: T;
  old: Partial<T>;
  table: string;
}

type RealtimeListener = (payload: RealtimeChangePayload) => void;

class RealtimeChannelManager {
  private static instance: RealtimeChannelManager;
  private eventSource: EventSource | null = null;
  private listeners: Map<string, Set<{ table: string; callback: RealtimeListener }>> = new Map();
  private pollInterval: any = null;

  public static getInstance(): RealtimeChannelManager {
    if (!RealtimeChannelManager.instance) {
      RealtimeChannelManager.instance = new RealtimeChannelManager();
    }
    return RealtimeChannelManager.instance;
  }

  private connectSSE() {
    if (typeof window === 'undefined') return;
    if (this.eventSource) return;

    try {
      if (typeof EventSource !== 'undefined') {
        const es = new EventSource('/api/realtime');
        es.onmessage = (event) => {
          try {
            const data = JSON.parse(event.data);
            if (data.table && data.eventType) {
              this.dispatchEvent(data.table, data);
            }
          } catch {}
        };
        es.onerror = () => {
          // Reconnect automatically handled by EventSource
        };
        this.eventSource = es;
      }
    } catch (err) {
      console.warn('[DriverBee Realtime] SSE not available, using polling fallback:', err);
    }
  }

  public register(channelName: string, table: string, callback: RealtimeListener) {
    if (!this.listeners.has(channelName)) {
      this.listeners.set(channelName, new Set());
    }
    this.listeners.get(channelName)!.add({ table, callback });
    this.connectSSE();
  }

  public unregister(channelName: string) {
    this.listeners.delete(channelName);
    if (this.listeners.size === 0 && this.eventSource) {
      this.eventSource.close();
      this.eventSource = null;
    }
  }

  public dispatchEvent(table: string, payload: any) {
    const normTable = table === 'driver_profiles' ? 'drivers' : table;
    for (const [_, set] of this.listeners.entries()) {
      for (const listener of set) {
        const listenerTable = listener.table === 'driver_profiles' ? 'drivers' : listener.table;
        if (listenerTable === '*' || listenerTable === normTable || listenerTable === table) {
          try {
            listener.callback({
              eventType: payload.eventType,
              new: payload.new,
              old: payload.old || {},
              table: normTable,
            });
          } catch (e) {
            console.warn('[DriverBee Realtime] Error in event listener callback:', e);
          }
        }
      }
    }
  }
}

export class MongoApiQueryBuilder<T = any> implements PromiseLike<QueryResult<T>> {
  private tableName: string;
  private operation: 'select' | 'insert' | 'update' | 'delete' = 'select';
  private selectFields: string = '*';
  private insertPayload: any = null;
  private updatePayload: any = null;
  private filters: { col: string; op: string; val: any }[] = [];
  private orderCol: string | null = null;
  private orderAsc: boolean = true;
  private limitCount: number | null = null;
  private isSingle: boolean = false;
  private isMaybeSingle: boolean = false;

  constructor(tableName: string) {
    this.tableName = tableName;
  }

  select(fields: string = '*'): this {
    this.operation = 'select';
    this.selectFields = fields;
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

  upsert(payload: any, _options?: any): this {
    // Treat as insert/update
    return this.insert(payload);
  }

  eq(column: string, value: any): this {
    this.filters.push({ col: column, op: 'eq', val: value });
    return this;
  }

  neq(column: string, value: any): this {
    this.filters.push({ col: column, op: 'neq', val: value });
    return this;
  }

  in(column: string, values: any[]): this {
    this.filters.push({ col: column, op: 'in', val: values });
    return this;
  }

  or(filterStr: string): this {
    this.filters.push({ col: '_or', op: 'or', val: filterStr });
    return this;
  }

  order(column: string, options?: { ascending?: boolean }): this {
    this.orderCol = column;
    this.orderAsc = options?.ascending !== false;
    return this;
  }

  limit(count: number): this {
    this.limitCount = count;
    return this;
  }

  single(): Promise<QueryResult<T>> {
    this.isSingle = true;
    return this.execute();
  }

  maybeSingle(): Promise<QueryResult<T>> {
    this.isMaybeSingle = true;
    return this.execute();
  }

  then<TResult1 = QueryResult<T>, TResult2 = never>(
    onfulfilled?: ((value: QueryResult<T>) => TResult1 | PromiseLike<TResult1>) | null,
    onrejected?: ((reason: any) => TResult2 | PromiseLike<TResult2>) | null
  ): Promise<TResult1 | TResult2> {
    return this.execute().then(onfulfilled, onrejected);
  }

  private getFilterValue(column: string): any {
    const f = this.filters.find((item) => item.col === column && item.op === 'eq');
    return f ? f.val : null;
  }

  private async execute(): Promise<QueryResult<T>> {
    try {
      const baseUrl = typeof window !== 'undefined' ? '' : 'http://localhost:3000';

      // ─────────────────────────────────────────────────────────────────────────
      // 1. BOOKINGS
      // ─────────────────────────────────────────────────────────────────────────
      if (this.tableName === 'bookings') {
        if (this.operation === 'select') {
          const id = this.getFilterValue('id');
          const customerId = this.getFilterValue('customer_id');
          const driverId = this.getFilterValue('assigned_driver_id');
          const status = this.getFilterValue('status');

          const params = new URLSearchParams();
          if (id) params.set('id', id);
          if (customerId) params.set('userId', customerId);
          if (driverId) params.set('driverId', driverId);
          if (status) params.set('status', status);

          const res = await fetch(`${baseUrl}/api/bookings?${params.toString()}`);
          const json = await res.json();
          if (!res.ok || !json.success) {
            return { data: null, error: { message: json.error || 'Failed to fetch bookings' } };
          }

          let data = id ? json.booking : (json.bookings || []);
          if (this.isSingle || this.isMaybeSingle) {
            data = Array.isArray(data) ? (data[0] || null) : data;
          }
          return { data, error: null };
        }

        if (this.operation === 'insert') {
          const res = await fetch(`${baseUrl}/api/bookings`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(this.insertPayload),
          });
          const json = await res.json();
          if (!res.ok || !json.success) {
            return { data: null, error: { message: json.error || 'Failed to create booking' } };
          }
          return { data: json.booking, error: null };
        }

        if (this.operation === 'update') {
          const id = this.getFilterValue('id');
          const res = await fetch(`${baseUrl}/api/bookings`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id, ...this.updatePayload }),
          });
          const json = await res.json();
          if (!res.ok || !json.success) {
            return { data: null, error: { message: json.error || 'Failed to update booking' } };
          }
          return { data: json.booking, error: null };
        }

        if (this.operation === 'delete') {
          const id = this.getFilterValue('id');
          const res = await fetch(`${baseUrl}/api/bookings?id=${id}`, { method: 'DELETE' });
          const json = await res.json();
          return { data: json as any, error: json.success ? null : { message: 'Delete failed' } };
        }
      }

      // ─────────────────────────────────────────────────────────────────────────
      // 2. DRIVERS / DRIVER PROFILES
      // ─────────────────────────────────────────────────────────────────────────
      if (this.tableName === 'drivers' || this.tableName === 'driver_profiles') {
        if (this.operation === 'select') {
          const id = this.getFilterValue('id');
          const params = new URLSearchParams();
          if (id) params.set('id', id);

          const res = await fetch(`${baseUrl}/api/drivers?${params.toString()}`);
          const json = await res.json();
          if (!res.ok || !json.success) {
            return { data: null, error: { message: json.error || 'Failed to fetch drivers' } };
          }

          let data = id ? json.driver : (json.drivers || []);
          if (this.isSingle || this.isMaybeSingle) {
            data = Array.isArray(data) ? (data[0] || null) : data;
          }
          return { data, error: null };
        }

        if (this.operation === 'insert') {
          const res = await fetch(`${baseUrl}/api/drivers`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(this.insertPayload),
          });
          const json = await res.json();
          if (!res.ok || !json.success) {
            return { data: null, error: { message: json.error || 'Failed to create driver' } };
          }
          return { data: json.driver, error: null };
        }

        if (this.operation === 'update') {
          const id = this.getFilterValue('id');
          const res = await fetch(`${baseUrl}/api/drivers`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id, ...this.updatePayload }),
          });
          const json = await res.json();
          if (!res.ok || !json.success) {
            return { data: null, error: { message: json.error || 'Failed to update driver' } };
          }
          return { data: json.driver, error: null };
        }

        if (this.operation === 'delete') {
          const id = this.getFilterValue('id');
          const res = await fetch(`${baseUrl}/api/drivers?id=${id}`, { method: 'DELETE' });
          const json = await res.json();
          return { data: json as any, error: json.success ? null : { message: 'Delete failed' } };
        }
      }

      // ─────────────────────────────────────────────────────────────────────────
      // 3. PROFILES / USERS
      // ─────────────────────────────────────────────────────────────────────────
      if (this.tableName === 'profiles' || this.tableName === 'users') {
        if (this.operation === 'select') {
          const id = this.getFilterValue('id');
          const firebaseUid = this.getFilterValue('firebase_uid');
          const phone = this.getFilterValue('phone');
          const email = this.getFilterValue('email');

          const params = new URLSearchParams();
          if (id) params.set('id', id);
          if (firebaseUid) params.set('firebaseUid', firebaseUid);
          if (phone) params.set('phone', phone);
          if (email) params.set('email', email);

          const res = await fetch(`${baseUrl}/api/profiles?${params.toString()}`);
          if (!res.ok) {
            return { data: null, error: { message: 'User not found' } };
          }
          const json = await res.json();
          let data = json.profile || null;
          if (!this.isSingle && !this.isMaybeSingle && data) {
            data = [data];
          }
          return { data, error: null };
        }

        if (this.operation === 'insert') {
          const res = await fetch(`${baseUrl}/api/profiles`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ action: 'sync', ...this.insertPayload }),
          });
          const json = await res.json();
          return { data: json.profile || json, error: json.success ? null : { message: json.error } };
        }

        if (this.operation === 'update') {
          const id = this.getFilterValue('id');
          const res = await fetch(`${baseUrl}/api/profiles`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ action: 'update', id, updates: this.updatePayload }),
          });
          const json = await res.json();
          return { data: json.profile || json, error: json.success ? null : { message: json.error } };
        }
      }

      // ─────────────────────────────────────────────────────────────────────────
      // 4. FAMILY MEMBERS
      // ─────────────────────────────────────────────────────────────────────────
      if (this.tableName === 'family_members') {
        if (this.operation === 'select') {
          const userId = this.getFilterValue('user_id');
          const res = await fetch(`${baseUrl}/api/family?userId=${userId || ''}`);
          const json = await res.json();
          return { data: json.members || [], error: null };
        }
        if (this.operation === 'insert') {
          const res = await fetch(`${baseUrl}/api/family`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(this.insertPayload),
          });
          const json = await res.json();
          return { data: json.member, error: json.success ? null : { message: json.error } };
        }
        if (this.operation === 'delete') {
          const id = this.getFilterValue('id');
          const res = await fetch(`${baseUrl}/api/family?id=${id}`, { method: 'DELETE' });
          const json = await res.json();
          return { data: json, error: json.success ? null : { message: 'Delete failed' } };
        }
      }

      // ─────────────────────────────────────────────────────────────────────────
      // 5. WALLET TRANSACTIONS
      // ─────────────────────────────────────────────────────────────────────────
      if (this.tableName === 'wallet_transactions') {
        if (this.operation === 'select') {
          const userId = this.getFilterValue('user_id');
          const res = await fetch(`${baseUrl}/api/wallet?userId=${userId || ''}`);
          const json = await res.json();
          return { data: json.transactions || [], error: null };
        }
        if (this.operation === 'insert') {
          const res = await fetch(`${baseUrl}/api/wallet`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              action: this.insertPayload?.type === 'debit' ? 'debit' : 'credit',
              userId: this.insertPayload?.user_id,
              amount: this.insertPayload?.amount,
              description: this.insertPayload?.description,
            }),
          });
          const json = await res.json();
          return { data: json.transaction || json, error: json.success ? null : { message: json.error } };
        }
      }

      // ─────────────────────────────────────────────────────────────────────────
      // 6. DRIVER APPLICATIONS
      // ─────────────────────────────────────────────────────────────────────────
      if (this.tableName === 'driver_applications') {
        if (this.operation === 'select') {
          const userId = this.getFilterValue('user_id');
          const res = await fetch(`${baseUrl}/api/driver-applications?userId=${userId || ''}`);
          const json = await res.json();
          const app = json.application || null;
          return { data: (this.isSingle || this.isMaybeSingle ? app : (app ? [app] : [])) as any, error: null };
        }
        if (this.operation === 'insert') {
          const res = await fetch(`${baseUrl}/api/driver-applications`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(this.insertPayload),
          });
          const json = await res.json();
          return { data: json.application, error: json.application ? null : { message: json.error } };
        }
      }

      return { data: null, error: { message: `Unsupported table or operation: ${this.tableName}.${this.operation}` } };
    } catch (err: any) {
      console.warn(`[DriverBee MongoApiClient] Error on ${this.tableName}.${this.operation}:`, err);
      return { data: null, error: { message: err.message || 'Network error' } };
    }
  }
}

export class MongoApiRealtimeChannel {
  private channelName: string;
  private manager = RealtimeChannelManager.getInstance();

  constructor(channelName: string) {
    this.channelName = channelName;
  }

  on(
    _type: 'postgres_changes',
    filter: { event: string; schema?: string; table: string },
    callback: RealtimeListener
  ): this {
    this.manager.register(this.channelName, filter.table, callback);
    return this;
  }

  subscribe(statusCallback?: (status: string) => void): this {
    if (statusCallback) statusCallback('SUBSCRIBED');
    return this;
  }
}

export class MongoApiClient {
  from<T = any>(table: string): MongoApiQueryBuilder<T> {
    return new MongoApiQueryBuilder<T>(table);
  }

  channel(channelName: string): MongoApiRealtimeChannel {
    return new MongoApiRealtimeChannel(channelName);
  }

  removeChannel(channel: MongoApiRealtimeChannel | string): void {
    const name = typeof channel === 'string' ? channel : (channel as any).channelName;
    RealtimeChannelManager.getInstance().unregister(name);
  }

  async rpc(functionName: string, params: any): Promise<QueryResult<any>> {
    const baseUrl = typeof window !== 'undefined' ? '' : 'http://localhost:3000';

    if (functionName === 'sync_firebase_user') {
      try {
        const res = await fetch(`${baseUrl}/api/profiles`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'sync',
            firebase_uid: params.p_firebase_uid,
            phone: params.p_phone,
            full_name: params.p_full_name,
          }),
        });
        const json = await res.json();
        return { data: json.profile || null, error: null };
      } catch (err: any) {
        return { data: null, error: { message: err.message } };
      }
    }

    if (functionName === 'increment_wallet') {
      try {
        const res = await fetch(`${baseUrl}/api/wallet`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'credit',
            userId: params.user_id,
            amount: params.amount,
            description: 'Credit',
          }),
        });
        const json = await res.json();
        return { data: json.balance || 0, error: null };
      } catch (err: any) {
        return { data: null, error: { message: err.message } };
      }
    }

    return { data: null, error: { message: `Unknown RPC function: ${functionName}` } };
  }
}

export const mongoApiClient = new MongoApiClient();
