import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = { "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info", "Access-Control-Allow-Methods": "POST, OPTIONS", "Vary": "Origin" };
function json(body: Record<string, unknown>, status = 200, origin = "") {
  return new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Access-Control-Allow-Origin": origin || "https://legarrot.agricapital.ci", "Content-Type": "application/json", "Cache-Control": "no-store" } });
}
function allowedOrigin(value: string) {
  if (!value) return false;
  try { const url = new URL(value); return url.origin === value && (url.hostname === "legarrot.agricapital.ci" || url.hostname.endsWith(".vercel.app") || url.hostname === "localhost" || url.hostname === "127.0.0.1"); } catch { return false; }
}
function temporaryPassword() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";
  return Array.from(crypto.getRandomValues(new Uint8Array(8)), byte => alphabet[byte % alphabet.length]).join("");
}
function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char] || char));
}
Deno.serve(async (req: Request) => {
  const origin = req.headers.get("origin") || "";
  if (req.method === "OPTIONS") {
    if (!allowedOrigin(origin)) return new Response(null, { status: 403, headers: corsHeaders });
    return new Response("ok", { headers: { ...corsHeaders, "Access-Control-Allow-Origin": origin } });
  }
  if (req.method !== "POST") return json({ error: "Méthode non autorisée." }, 405, origin);
  if (!allowedOrigin(origin)) return json({ error: "Origine non autorisée." }, 403, origin);
  const supabaseUrl = Deno.env.get("SUPABASE_URL") || "";
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY") || "";
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
  const resendKey = Deno.env.get("RESEND_API_KEY") || "";
  const from = Deno.env.get("GARROT_MAIL_FROM") || "LE GARROT <contact@agricapital.ci>";
  if (!supabaseUrl || !anonKey || !serviceRoleKey) return json({ error: "Configuration Supabase serveur incomplète." }, 503, origin);
  if (!resendKey) return json({ error: "L’envoi des e-mails n’est pas configuré. Ajoutez RESEND_API_KEY dans les secrets des Edge Functions Supabase avant de réinitialiser un mot de passe." }, 503, origin);
  const token = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "").trim();
  if (!token) return json({ error: "Session super administrateur requise." }, 401, origin);
  const userClient = createClient(supabaseUrl, anonKey, { global: { headers: { Authorization: "Bearer " + token } }, auth: { persistSession: false, autoRefreshToken: false } });
  const service = createClient(supabaseUrl, serviceRoleKey, { auth: { persistSession: false, autoRefreshToken: false } });
  try {
    const { data: authData, error: authError } = await userClient.auth.getUser(token);
    const actor = authData.user;
    if (authError || !actor) return json({ error: "Session expirée. Reconnectez-vous." }, 401, origin);
    const { data: isSuperAdmin, error: roleError } = await userClient.rpc("has_role", { _user_id: actor.id, _role: "super_admin" });
    if (roleError || isSuperAdmin !== true) return json({ error: "Action réservée au super administrateur." }, 403, origin);
    const body = await req.json().catch(() => ({}));
    const userId = String(body?.user_id || "");
    if (!/^[0-9a-f-]{36}$/i.test(userId) || userId === actor.id) return json({ error: "Compte cible invalide." }, 400, origin);
    const [{ data: profile, error: profileError }, { data: systemRoles, error: systemRoleError }, { data: targetAuth, error: targetAuthError }] = await Promise.all([
      service.from("user_profiles").select("username,first_name,last_name,is_active,temporary_password_expires_at,temporary_password_used_at").eq("user_id", userId).maybeSingle(),
      service.from("user_roles").select("role,force_password_change").eq("user_id", userId),
      service.auth.admin.getUserById(userId),
    ]);
    if (profileError || systemRoleError || targetAuthError || !profile || !targetAuth.user?.email) return json({ error: "Compte Bureau introuvable." }, 404, origin);
    const roles = (systemRoles || []).map((row: { role: string }) => row.role);
    const isBureau = roles.some((role: string) => role === "bureau" || role === "admin");
    if (!isBureau || roles.includes("super_admin") || roles.includes("adherent")) return json({ error: "La réinitialisation est réservée aux comptes membres du Bureau Exécutif." }, 403, origin);
    const password = temporaryPassword();
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
    const previousRoleFlags = (systemRoles || []).filter((row: { role: string }) => row.role === "bureau" || row.role === "admin");
    const { error: roleUpdateError } = await service.from("user_roles").update({ force_password_change: true }).eq("user_id", userId).in("role", ["bureau", "admin"]);
    if (roleUpdateError) return json({ error: "Impossible de préparer le changement obligatoire du mot de passe." }, 500, origin);
    const { error: profileUpdateError } = await service.from("user_profiles").update({ is_active: false, temporary_password_expires_at: expiresAt, temporary_password_used_at: null, updated_at: new Date().toISOString() }).eq("user_id", userId);
    if (profileUpdateError) {
      for (const previous of previousRoleFlags) await service.from("user_roles").update({ force_password_change: previous.force_password_change }).eq("user_id", userId).eq("role", previous.role);
      return json({ error: "Impossible d’enregistrer l’état temporaire du compte. Aucun mot de passe n’a été remplacé." }, 500, origin);
    }
    const { error: passwordError } = await service.auth.admin.updateUserById(userId, { password });
    if (passwordError) {
      await service.from("user_profiles").update({ is_active: profile.is_active, temporary_password_expires_at: profile.temporary_password_expires_at, temporary_password_used_at: profile.temporary_password_used_at, updated_at: new Date().toISOString() }).eq("user_id", userId);
      for (const previous of previousRoleFlags) await service.from("user_roles").update({ force_password_change: previous.force_password_change }).eq("user_id", userId).eq("role", previous.role);
      return json({ error: "Supabase Auth n’a pas pu remplacer le mot de passe. L’état précédent du compte a été restauré." }, 400, origin);
    }
    await service.from("journal_operations").insert({ acteur_id: actor.id, entite: "compte_bureau", entite_id: userId, action: "reinitialisation_mot_de_passe", motif: "Réinitialisation par le super administrateur", details: { username: profile.username, email: targetAuth.user.email, temporary_password_length: 8 } });
    const firstName = String(profile.first_name || ""), lastName = String(profile.last_name || "");
    const fullName = [firstName, lastName].filter(Boolean).join(" ") || String(profile.username || "Membre du Bureau");
    const safeName = escapeHtml(fullName), safeUsername = escapeHtml(String(profile.username || "")), safePassword = escapeHtml(password);
    let emailSent = false;
    try {
      const mail = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: "Bearer " + resendKey, "Content-Type": "application/json" },
        body: JSON.stringify({
          from, to: [targetAuth.user.email], subject: "Votre mot de passe temporaire — LE GARROT",
          html: `<div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;color:#17233b"><h2 style="color:#10275a">LE GARROT — Bureau Exécutif</h2><p>Bonjour ${safeName},</p><p>Le super administrateur a réinitialisé votre accès. Votre ancien mot de passe a été remplacé.</p><div style="padding:18px;background:#f1f5f9;border-radius:12px"><p style="margin:0 0 8px;color:#64748b;font-size:12px">Identifiant</p><strong>${safeUsername}</strong><p style="margin:16px 0 8px;color:#64748b;font-size:12px">Nouveau mot de passe temporaire</p><strong style="font-size:22px;letter-spacing:3px;color:#10275a">${safePassword}</strong></div><p>Connectez-vous à <a href="https://legarrot.agricapital.ci/be/login">l’espace Bureau Exécutif</a>, puis choisissez immédiatement un nouveau mot de passe personnel d’au moins 10 caractères.</p><p>Si vous n’êtes pas à l’origine de cette demande, contactez le super administrateur.</p></div>`,
        }),
      });
      emailSent = mail.ok;
      if (!mail.ok) console.error("Resend rejected LE GARROT password email", await mail.text());
    } catch (mailError) { console.error("LE GARROT password email delivery failed", mailError instanceof Error ? mailError.message : "unknown"); }
    return json({ ok: true, username: profile.username, email: targetAuth.user.email, firstName, lastName, temporaryPassword: password, emailSent, message: emailSent ? "Mot de passe remplacé et e-mail envoyé." : "Mot de passe remplacé, mais l’e-mail n’a pas été confirmé." }, 200, origin);
  } catch (error) {
    console.error("LE GARROT bureau password reset failed", error instanceof Error ? error.message : "unknown");
    return json({ error: "Réinitialisation du mot de passe impossible." }, 500, origin);
  }
});
