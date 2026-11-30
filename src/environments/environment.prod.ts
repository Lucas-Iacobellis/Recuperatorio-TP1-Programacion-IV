import { environment as base } from './environment';

/** La URL y la anon key son públicas (protegidas por RLS en Supabase). */
export const environment = {
  ...base,
  production: true,
};
