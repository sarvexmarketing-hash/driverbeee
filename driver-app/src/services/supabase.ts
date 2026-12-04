import AsyncStorage from '@react-native-async-storage/async-storage';
import { DriverMobileQueryBuilder, DriverMobileRealtimeChannel } from './apiClient';

const AUTH_KEY = 'driverbee_driver_auth';

export const nativeDriverAuth = {
  async getSession() {
    try {
      const raw = await AsyncStorage.getItem(AUTH_KEY);
      return { data: { session: raw ? JSON.parse(raw) : null }, error: null };
    } catch {
      return { data: { session: null }, error: null };
    }
  },
  async signOut() {
    await AsyncStorage.removeItem(AUTH_KEY);
    return { error: null };
  },
  onAuthStateChange(callback: (event: string, session: any) => void) {
    (async () => {
      const { data } = await nativeDriverAuth.getSession();
      callback(data.session ? 'INITIAL_SESSION' : 'NO_SESSION', data.session);
    })();
    return { data: { subscription: { unsubscribe: () => {} } } };
  },
};

export const supabase = {
  auth: nativeDriverAuth,
  storage: {
    from: (_bucket: string) => ({
      getPublicUrl: (path: string) => ({ data: { publicUrl: `/api/files?id=${path}` } }),
      createSignedUrl: async (path: string) => ({ data: { signedUrl: `/api/files?id=${path}` }, error: null }),
    }),
  },
  from: (table: string) => new DriverMobileQueryBuilder(table),
  channel: (name: string) => new DriverMobileRealtimeChannel(name),
  removeChannel: (ch: any) => ch?.destroy?.(),
};
