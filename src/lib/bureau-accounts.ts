import { supabase } from "@/integrations/supabase/client";
type AccessResult = { ok?: boolean; username?: string; email?: string; firstName?: string; lastName?: string; temporaryPassword?: string; emailSent?: boolean; message?: string };
async function accessToken() {
  const { data } = await supabase.auth.getSession();
  const token = (data as { session?: { access_token?: string } } | null)?.session?.access_token;
  if (!token) throw new Error("Votre session Super Admin a expiré. Reconnectez-vous.");
  return token;
}
async function post(path: string, body: Record<string, string>): Promise<AccessResult> {
  const token = await accessToken();
  const response = await fetch(path, { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + token }, body: JSON.stringify(body), cache: "no-store" });
  const result = await response.json().catch(() => ({})) as AccessResult & { error?: string };
  if (!response.ok) throw new Error(result.error || "L’opération sur le compte a échoué.");
  return result;
}
export function creerCompteBureau(username: string, email: string, roleId: string, firstName: string, lastName: string) {
  return post("/api/auth/create-bureau-user", { username, email, role_id: roleId, first_name: firstName, last_name: lastName });
}
export async function reactiverMotDePasseBureau(userId: string): Promise<AccessResult> {
  const { data, error } = await supabase.functions.invoke("bureau-password-reset", { body: { user_id: userId } });
  if (error) {
    const context = (error as unknown as { context?: Response }).context;
    if (context && typeof context.json === "function") {
      const payload = await context.json().catch(() => null) as { error?: string } | null;
      if (payload?.error) throw new Error(payload.error);
    }
    throw new Error(error.message || "Réinitialisation impossible.");
  }
  const result = data as AccessResult & { error?: string };
  if (result?.error) throw new Error(result.error);
  return result;
}