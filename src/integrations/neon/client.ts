import { createClient } from "@neon/neon-js/supabase";
import { createAuthClient } from "@neon/neon-js/auth";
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

// Relative fallback: no placeholder hostname or public domain is embedded in the app.
const authEndpoint = neonAuthUrl ?? "/api/neon-auth";
const dataEndpoint = dataApiUrl ?? "/rest/v1";

export const neonManagedAuth = createAuthClient(authEndpoint);

export const neon = createClient<Database>({
  auth: { url: authEndpoint, allowAnonymous: true },
  dataApi: { url: dataEndpoint },
});

/**
 * The Supabase-compatible Neon client exposes its Data API JWT as
 * data.session.access_token. Keep extraction on this same client so the
 * session and its JWT follow one adapter contract.
 */
export async function neonRpc<T = unknown>(
  name: string,
  args: Record<string, unknown>,
  options: { anonymous?: boolean } = {},
): Promise<{ data: T | null; error: Error | null }> {
  if (!dataApiUrl) return { data: null, error: new Error("Service de données indisponible.") };
  try {
    let token: string | undefined;
    if (options.anonymous) {
      const result = await neonManagedAuth.getAnonymousToken();
      if (result.error) return { data: null, error: new Error(result.error.message || "Jeton anonyme indisponible.") };
      token = result.data?.token;
    } else {
      // IMPORTANT: neon est créé depuis /supabase et utilise donc
      // SupabaseAuthAdapter. Son JWT Data API est session.access_token.
      // neonManagedAuth, créé séparément sans adaptateur, expose le contrat
      // Better Auth natif : sa session ne contient PAS ce JWT.
      // Lire session.token sur ce second client renvoie undefined et
      // déclenche à tort « jeton de session non valide ».
      const result = await neon.auth.getSession();
      if (result.error) return { data: null, error: new Error(result.error.message || "Session sécurisée indisponible.") };
      token = result.data?.session?.access_token;
    }

    if (!token || token.split(".").length !== 3 || token.split(".").some((part) => !part)) {
      return { data: null, error: new Error("Aucun JWT Data API valide n’est disponible. Reconnectez-vous.") };
    }

    const response = await fetch(dataApiUrl.replace(/\/$/, "") + "/rpc/" + encodeURIComponent(name), {
      method: "POST",
      headers: {
        Authorization: "Bearer " + token,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify(args),
      cache: "no-store",
    });
    const payload = await response.json().catch(() => null) as unknown;
    if (!response.ok) {
      const detail = payload && typeof payload === "object" ? payload as { message?: string; details?: string; hint?: string } : null;
      return { data: null, error: new Error(detail?.message || detail?.details || detail?.hint || "L’opération a été refusée par le service de données.") };
    }
    return { data: payload as T, error: null };
  } catch (error) {
    return { data: null, error: error instanceof Error ? error : new Error("Le service de données est momentanément injoignable.") };
  }
}
