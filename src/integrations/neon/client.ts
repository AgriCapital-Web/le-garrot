import { createClient } from "@supabase/supabase-js";
import type { Database } from "./types";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export const backendConfigured = Boolean(supabaseUrl && supabaseAnonKey);

export const supabase = supabaseUrl && supabaseAnonKey
  ? createClient<Database>(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
        storageKey: "le-garrot-supabase-auth",
      },
      global: { headers: { "X-Client-Info": "le-garrot-web" } },
    })
  : createClient<Database>("https://invalid.supabase.co", "missing-publishable-key", {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    });

// Export de compatibilité temporaire : toutes les requêtes utilisent désormais Supabase.
export const neon = supabase;

export async function neonRpc<T = unknown>(
  name: string,
  args: Record<string, unknown>,
  _options: { anonymous?: boolean } = {},
): Promise<{ data: T | null; error: Error | null }> {
  if (!backendConfigured) return { data: null, error: new Error("Service de données indisponible.") };
  try {
    const result = await supabase.rpc(name as never, args as never);
    if (result.error) {
      return {
        data: null,
        error: new Error(result.error.message || "L’opération a été refusée par le service de données."),
      };
    }
    return { data: (result.data ?? null) as T | null, error: null };
  } catch (error) {
    return {
      data: null,
      error: error instanceof Error ? error : new Error("Le service de données est momentanément injoignable."),
    };
  }
}
