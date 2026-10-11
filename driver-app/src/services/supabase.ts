import { createClient } from '@supabase/supabase-js';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { DriverMobileQueryBuilder, DriverMobileRealtimeChannel } from './apiClient';

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL || 'https://your-project-ref.supabase.co';
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || 'your-supabase-anon-key';

const rawSupabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    storage: AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});

export const supabase = {
  auth: rawSupabase.auth,
  storage: rawSupabase.storage,
  from: (table: string) => new DriverMobileQueryBuilder(table),
  channel: (name: string) => new DriverMobileRealtimeChannel(name),
  removeChannel: (ch: any) => ch?.destroy?.(),
};
