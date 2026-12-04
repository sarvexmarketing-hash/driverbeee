import AsyncStorage from '@react-native-async-storage/async-storage';
import { MobileQueryBuilder, MobileRealtimeChannel } from './apiClient';

const AUTH_KEY = 'driverbee_customer_auth';

export const nativeMobileAuth = {
  async getSession() {
    try {
      const raw = await AsyncStorage.getItem(AUTH_KEY);
      return { data: { session: raw ? JSON.parse(raw) : null }, error: null };
    } catch {
      return { data: { session: null }, error: null };
    }
  },
  async signInWithPassword({ email, password }: { email: string; password: string }) {
    const id = `usr_${Math.abs(email.split('').reduce((a, b) => ((a << 5) - a) + b.charCodeAt(0), 0))}`;
    const user = { id, email, created_at: new Date().toISOString() };
    const session = {
      access_token: `tok_${Date.now()}`,
      refresh_token: `ref_${Date.now()}`,
      expires_in: 3600,
      user,
    };
    await AsyncStorage.setItem(AUTH_KEY, JSON.stringify(session));
    return { data: { user, session }, error: null };
  },
  async signOut() {
    await AsyncStorage.removeItem(AUTH_KEY);
    return { error: null };
  },
  onAuthStateChange(callback: (event: string, session: any) => void) {
    (async () => {
      const { data } = await nativeMobileAuth.getSession();
      callback(data.session ? 'INITIAL_SESSION' : 'NO_SESSION', data.session);
    })();
    return { data: { subscription: { unsubscribe: () => {} } } };
  },
};

export const supabase = {
  auth: nativeMobileAuth,
  storage: {
    from: (_bucket: string) => ({
      getPublicUrl: (path: string) => ({ data: { publicUrl: `/api/files?id=${path}` } }),
      createSignedUrl: async (path: string) => ({ data: { signedUrl: `/api/files?id=${path}` }, error: null }),
    }),
  },
  from: (table: string) => new MobileQueryBuilder(table),
  channel: (name: string) => new MobileRealtimeChannel(name),
  removeChannel: (ch: any) => ch?.destroy?.(),
};
