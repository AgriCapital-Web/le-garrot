import { createClient } from "@neon/neon-js/supabase";
import type { Database } from "./types";

const managedAuthUrl = import.meta.env.VITE_NEON_AUTH_URL as string | undefined;
const dataApiUrl = import.meta.env.VITE_NEON_DATA_API_URL as string | undefined;

// The browser always talks to the auth service through this deployment's own
// origin. The server proxy forwards the request to Neon Auth after validating
// the browser origin, so no public hostname needs to be registered in Neon.
export const neonAuthUrl = typeof window !== "undefined"
  ? new URL("/api/neon-auth", window.location.origin).toString()
  : undefined;

export const backendConfigured = Boolean(managedAuthUrl && dataApiUrl);

export const neon = createClient<Database>({
  auth: { url: neonAuthUrl ?? "https://invalid.neon.local/api/neon-auth", allowAnonymous: true },
  dataApi: { url: dataApiUrl ?? "https://invalid.neon.local/rest/v1" },
});
