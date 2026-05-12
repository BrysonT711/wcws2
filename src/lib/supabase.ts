import { createClient, SupabaseClient } from '@supabase/supabase-js';

export type Entry = {
  id: string;
  display_name: string;
  display_name_norm: string;
  picks: Picks;
  championship_runs: number | null;
  created_at: string;
};

export type Picks = {
  regional_winners: Record<string, string>;       // section_id -> team key
  super_regional_winners: Record<string, string>; // section_id -> team key
  wcws_finalists: [string, string] | string[];    // exactly two team keys
  champion: string;
  championship_runs: number;                      // tiebreaker
};

export type Results = {
  id: 1;
  regional_winners: Record<string, string>;
  super_regional_winners: Record<string, string>;
  wcws_finalists: string[];
  champion: string | null;
  championship_runs: number | null;
  updated_at: string;
};

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const anon = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export const adminPin = (import.meta.env.VITE_ADMIN_PIN as string | undefined) ?? '';

export const supabaseReady = Boolean(url && anon);

let _client: SupabaseClient | null = null;
export function supabase(): SupabaseClient {
  if (!supabaseReady) {
    throw new Error('Supabase is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.');
  }
  if (!_client) _client = createClient(url as string, anon as string);
  return _client;
}

export function normalizeName(name: string): string {
  return name.toLowerCase().replace(/\s+/g, ' ').trim();
}
