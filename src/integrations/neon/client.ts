import { createClient } from "@neon/neon-js/supabase";
import type { Database } from "./types";

export const neonAuthUrl = import.meta.env.VITE_NEON_AUTH_URL as string | undefined;
const dataApiUrl = import.meta.env.VITE_NEON_DATA_API_URL as string | undefined;
export const backendConfigured = Boolean(neonAuthUrl && dataApiUrl);

export const neon = createClient<Database>({
  auth: { url: neonAuthUrl ?? "https://invalid.neon.local/auth", allowAnonymous: true },
  dataApi: { url: dataApiUrl ?? "https://invalid.neon.local/rest/v1" },
});
