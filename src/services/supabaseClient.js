import { createClient } from "@supabase/supabase-js";

const SUPABASE_URL = (import.meta.env.VITE_SUPABASE_URL || "").trim();
const SUPABASE_ANON_KEY = (import.meta.env.VITE_SUPABASE_ANON_KEY || "").trim();

const hasValidConfig =
  Boolean(SUPABASE_URL) &&
  Boolean(SUPABASE_ANON_KEY) &&
  !SUPABASE_URL.includes("your-project-id") &&
  !SUPABASE_ANON_KEY.includes("your-supabase-anon");

export const supabase = hasValidConfig
  ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      realtime: {
        params: {
          eventsPerSecond: 10,
        },
      },
    })
  : null;

export function isSupabaseConfigured() {
  return Boolean(supabase);
}

/**
 * Menguji koneksi aktual ke tabel `public.users` di Supabase
 * untuk memastikan env vars, URL, API key, skema tabel, dan RLS benar-benar valid.
 */
export async function testSupabaseConnection() {
  if (!supabase) {
    return { ok: false, error: "VITE_SUPABASE_URL atau VITE_SUPABASE_ANON_KEY belum diisi." };
  }
  try {
    const { error } = await supabase
      .from("users")
      .select("id", { count: "exact", head: true });
    if (error) {
      return { ok: false, error: error.message || "Gagal query tabel users di Supabase." };
    }
    return { ok: true, error: null };
  } catch (err) {
    return { ok: false, error: err?.message || "Koneksi jaringan ke Supabase gagal." };
  }
}
