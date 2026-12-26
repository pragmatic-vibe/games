import { createClient, type SupabaseClient } from '@supabase/supabase-js';

export interface SupabaseConfig {
  url: string;
  anonKey: string;
}

/**
 * Reads the public Supabase Realtime credentials. Next.js inlines these
 * `NEXT_PUBLIC_*` variables into the client bundle at build time.
 */
export function getSupabaseConfig(): SupabaseConfig | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
  if (!url || !anonKey) return null;
  return { url, anonKey };
}

export function isSupabaseConfigured(): boolean {
  return getSupabaseConfig() !== null;
}

let browserClient: SupabaseClient | null = null;

/**
 * Lazily creates a single browser Supabase client for Realtime Broadcast +
 * Presence (no auth, no database tables required). Returns null during SSR or
 * when the environment variables are not configured.
 */
export function getSupabaseClient(): SupabaseClient | null {
  if (typeof window === 'undefined') return null;
  const config = getSupabaseConfig();
  if (!config) return null;
  if (!browserClient) {
    try {
      browserClient = createClient(config.url, config.anonKey, {
        auth: {
          persistSession: false,
          autoRefreshToken: false,
          detectSessionInUrl: false,
        },
        realtime: {
          params: {
            eventsPerSecond: 20,
          },
        },
      });
    } catch {
      return null;
    }
  }
  return browserClient;
}
