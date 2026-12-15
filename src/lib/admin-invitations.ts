import { neon, neonAuthUrl } from "@/integrations/neon/client";
type RpcClient = { rpc<T>(name: string, args: Record<string, unknown>): Promise<{ data: T | null; error: { message: string } | null }> };
async function authRequest(path: string, body: Record<string, unknown>) {
  if (!neonAuthUrl) throw new Error("Service d’authentification indisponible.");
  const { data: sessionData } = await neon.auth.getSession();
  const token = (sessionData as { session?: { access_token?: string } } | null)?.session?.access_token;
  const response = await fetch(`${neonAuthUrl.replace(/\/$/, "")}/${path.replace(/^\//, "")}`, {
    method: "POST", credentials: "include",
    headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify(body),
  });
  const payload = await response.json().catch(() => ({})) as { data?: Record<string, unknown>; error?: { message?: string } | string; message?: string };
  if (!response.ok || payload.error) {
    const message = typeof payload.error === "string" ? payload.error : payload.error?.message;
    throw new Error(message || payload.message || "L’opération d’authentification a échoué.");
  }
  return (payload.data ?? payload) as Record<string, unknown>;
}
export async function envoyerInvitationAdmin(email: string, roleId: string) {
  const api = neon as unknown as RpcClient;
  const current = await api.rpc<string>("lire_organisation_invitation", {});
  if (current.error) throw new Error(current.error.message);
  let organizationId = current.data;
  if (!organizationId) {
    const created = await authRequest("organization/create", { name: "LE GARROT", slug: "le-garrot-mutuelle" });
    organizationId = String(created.id ?? "");
    if (!organizationId) throw new Error("L’organisation d’invitation n’a pas retourné d’identifiant.");
    const saved = await api.rpc<string>("enregistrer_organisation_invitation", { _organization_id: organizationId });
    if (saved.error) throw new Error(saved.error.message);
    organizationId = saved.data ?? organizationId;
  }
  const invited = await authRequest("organization/invite-member", {
    email: email.trim().toLowerCase(), role: "member", organizationId,
    callbackURL: `${window.location.origin}/team/invitation`,
  });
  const invitation = (invited.invitation ?? invited) as Record<string, unknown>;
  const invitationId = String(invitation.id ?? invited.id ?? "");
  if (!invitationId) throw new Error("L’invitation a été envoyée sans identifiant exploitable.");
  const saved = await api.rpc<null>("enregistrer_invitation_admin", {
    _invitation_id: invitationId, _email: email.trim().toLowerCase(), _role_id: roleId,
  });
  if (saved.error) {
    try { await authRequest("organization/cancel-invitation", { invitationId }); } catch { /* aucun rôle n'est attribué */ }
    throw new Error(saved.error.message);
  }
  return invitationId;
}
export async function annulerInvitationAdmin(invitationId: string) {
  try { await authRequest("organization/cancel-invitation", { invitationId }); } catch { /* Le statut applicatif reste la protection finale. */ }
  const result = await (neon as unknown as RpcClient).rpc<null>("annuler_invitation_admin", { _invitation_id: invitationId });
  if (result.error) throw new Error(result.error.message);
}
export async function accepterInvitationAdmin(invitationId: string, username: string) {
  try {
    await authRequest("organization/accept-invitation", { invitationId });
  } catch (error) {
    const message = error instanceof Error ? error.message.toLowerCase() : "";
    if (!message.includes("already accepted") && !message.includes("already been accepted") && !message.includes("not pending")) throw error;
  }
  const result = await (neon as unknown as RpcClient).rpc<null>("accepter_invitation_admin", { _invitation_id: invitationId, _username: username });
  if (result.error) throw new Error(result.error.message);
}