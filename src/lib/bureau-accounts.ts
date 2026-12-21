import { supabase } from "@/integrations/supabase/client";
import { resetAuth } from "@/integrations/supabase/reset-auth";

type AccessResult = { ok?: boolean; username?: string; email?: string; temporaryPassword?: string; emailSent?: boolean };

async function accessToken() {
  const { data } = await supabase.auth.getSession();
  const token = (data as { session?: { access_token?: string } } | null)?.session?.access_token;
  if (!token) throw new Error("Votre session Super Admin a expiré. Reconnectez-vous.");
  return token;
}

async function post(path: string, body: Record<string, string>): Promise<AccessResult> {
  const token = await accessToken();
  const response = await fetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify(body),
    cache: "no-store",
  });
  const result = await response.json().catch(() => ({})) as AccessResult & { error?: string };
  if (!response.ok) throw new Error(result.error || "L’opération sur le compte a échoué.");
  return result;
}

export function creerCompteBureau(username: string, email: string, roleId: string) {
  return post("/api/auth/create-bureau-user", { username, email, role_id: roleId });
}

export async function reactiverMotDePasseBureau(userId: string) {
  const result = await post("/api/auth/reactivate-bureau-user", { user_id: userId });
  if (!result.email || !resetAuth) throw new Error("Service de réinitialisation Supabase Auth indisponible.");
  const { error } = await resetAuth.forgetPassword.emailOtp({ email: result.email });
  if (error) throw error;
  return { ...result, emailSent: true };
}
