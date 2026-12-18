import { createClient } from "@neon/neon-js/supabase";
import type { Database } from "./types";

const managedAuthUrl = import.meta.env.VITE_NEON_AUTH_URL as string | undefined;
const dataApiUrl = import.meta.env.VITE_NEON_DATA_API_URL as string | undefined;

// Authentification servie par le proxy de même origine : aucun domaine public
// fixe n'est nécessaire. Les cookies Neon Auth restent gérés par le SDK.
export const neonAuthUrl = typeof window !== "undefined"
  ? new URL("/api/neon-auth", window.location.origin).toString()
  : undefined;

export const backendConfigured = Boolean(managedAuthUrl && dataApiUrl);

const authEndpoint = neonAuthUrl ?? "/api/neon-auth";

export const neon = createClient<Database>({
  auth: { url: authEndpoint, allowAnonymous: true },
  dataApi: { url: dataApiUrl ?? "/rest/v1" },
});

/**
 * Toutes les requêtes RPC passent par le client Neon officiel.
 * Il choisit et renouvelle lui-même le JWT de session ou le jeton anonyme.
 * Ne pas reconstruire Authorization manuellement : le format interne de
 * session peut évoluer et un jeton de session Better Auth n'est pas
 * nécessairement le JWT Data API attendu par PostgREST.
 */
export async function neonRpc<T = unknown>(
  name: string,
  args: Record<string, unknown>,
  _options: { anonymous?: boolean } = {},
): Promise<{ data: T | null; error: Error | null }> {
  if (!dataApiUrl) return { data: null, error: new Error("Service de données indisponible.") };
  try {
    const rpc = neon.rpc as unknown as (functionName: string, parameters: Record<string, unknown>) => Promise<{ data: unknown; error: unknown }>;
    const result = await rpc(name, args);
    if (result.error) {
      const detail = result.error as { message?: string; details?: string; hint?: string };
      return {
        data: null,
        error: new Error(detail.message || detail.details || detail.hint || "L’opération a été refusée par le service de données."),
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
