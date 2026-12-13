import { createClient } from "@supabase/supabase-js";
import type { Database } from "./types";

const ENV_URL = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const ENV_KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined;

// Le raccordement est volontairement inactif tant qu'une vraie instance Supabase
// n'a pas été fournie. Les URL de plateformes intermédiaires ne sont pas utilisées.
export const backendConfigured = Boolean(
  ENV_URL &&
  /^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/i.test(ENV_URL) &&
  ENV_KEY &&
  !/placeholder|your[_-]/i.test(ENV_KEY)
);

const SUPABASE_URL = backendConfigured ? ENV_URL! : "https://placeholder.supabase.co";
const SUPABASE_KEY = backendConfigured ? ENV_KEY! : "placeholder-public-key";

function isNewSupabaseApiKey(value: string): boolean {
  return value.startsWith("sb_publishable_") || value.startsWith("sb_secret_");
}

function createSupabaseFetch(supabaseKey: string): typeof fetch {
  return (input, init) => {
    const headers = new Headers(
      typeof Request !== "undefined" && input instanceof Request ? input.headers : undefined,
    );
    if (init?.headers) new Headers(init.headers).forEach((value, key) => headers.set(key, value));
    if (isNewSupabaseApiKey(supabaseKey) && headers.get("Authorization") === `Bearer ${supabaseKey}`) {
      headers.delete("Authorization");
    }
    headers.set("apikey", supabaseKey);
    return fetch(input, { ...init, headers });
  };
}

export const supabase = createClient<Database>(SUPABASE_URL, SUPABASE_KEY, {
  global: { fetch: createSupabaseFetch(SUPABASE_KEY) },
  auth: { persistSession: true, autoRefreshToken: true },
});
