import { createClient, SupabaseClient } from '@supabase/supabase-js';

/** La publishable key es pública; la autorización de datos depende de RLS. */
export const environment = {
  production: false,
  supabase: {
    url: 'https://cjnmafucbblrcbyiikve.supabase.co',
    anonKey: 'sb_publishable_MjmP5oVqLC6f3GyAgn8vlg_NQTjx-8e',
    storageBucket: 'posters',
  },
  appName: 'Cine Recuperatorio',
};

let client: SupabaseClient | null = null;

export function getSupabaseClient(): SupabaseClient | null {
  if (client) return client;
  const { url, anonKey } = environment.supabase;
  if (!url || !anonKey) return null;
  client = createClient(url, anonKey, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
  });
  return client;
}
