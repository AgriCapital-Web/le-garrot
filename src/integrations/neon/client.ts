import { createClient } from "@neon/neon-js/supabase";
import type { Database } from "./types";

const managedAuthUrl = import.meta.env.VITE_NEON_AUTH_URL as string | undefined;
const dataApiUrl = import.meta.env.VITE_NEON_DATA_API_URL as string | undefined;

// Neon Auth passe par le proxy de même origine pour conserver les cookies
// de session sur le domaine public de LE GARROT.
export const neonAuthUrl = typeof window !== "undefined"
  ? new URL("/api/neon-auth", window.location.origin).toString()
  : undefined;

export const backendConfigured = Boolean(managedAuthUrl && dataApiUrl);

const authEndpoint = neonAuthUrl ?? "/api/neon-auth";

// Le Data API attend un JWT signé par Neon Auth, pas le cookie Better Auth
// ni l'identifiant opaque de session. On fournit explicitement le JWT émis
// par l'endpoint /token de Neon Auth à chaque requête PostgREST.
let fournirJetonDataApi: () => Promise<string | null> = async () => null;

export const neon = createClient<Database>({
  auth: { url: authEndpoint, allowAnonymous: true },
  dataApi: {
    url: dataApiUrl ?? "/rest/v1",
    getToken: async () => fournirJetonDataApi(),
  },
});

fournirJetonDataApi = async () => {
  const token = await neon.auth.getJWTToken();
  if (!token) return null;
  // Évite d'envoyer silencieusement une valeur de session non-JWT au Data API.
  if (token.split(".").length !== 3) {
    throw new Error("Neon Auth n’a pas fourni un JWT valide pour le Data API.");
  }
  return token;
};

/**
 * Toutes les RPC passent par le client Neon officiel. Le callback getToken
 * ci-dessus garantit que le Data API reçoit le JWT Neon Auth approprié.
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
