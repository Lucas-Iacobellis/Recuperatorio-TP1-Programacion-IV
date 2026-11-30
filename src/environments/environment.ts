import { createClient, SupabaseClient } from '@supabase/supabase-js';

/**
 * Configuración de Supabase.
 * Reemplazá url y anonKey por los valores de tu proyecto (Supabase → Settings → API).
 * Mientras sean placeholders, la app funciona en MODO DEMO con localStorage.
 */
export const environment = {
  production: false,
  supabase: {
    url: 'https://TU-PROYECTO.supabase.co',
    anonKey: 'TU-ANON-KEY',
    storageBucket: 'posters',
  },
  appName: 'Cine Recuperatorio',
};

let client: SupabaseClient | null = null;

export function getSupabaseClient(): SupabaseClient | null {
  if (client) return client;
  const { url, anonKey } = environment.supabase;
  if (!url || url.includes('TU-PROYECTO') || !anonKey || anonKey.includes('TU-ANON-KEY')) return null;
  client = createClient(url, anonKey, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
  });
  return client;
}
