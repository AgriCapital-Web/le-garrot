import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { createClient } from "npm:@supabase/supabase-js@2";
import { z } from "npm:zod@3";

const SANDBOX = Deno.env.get("KKIAPAY_SANDBOX") === "true";
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });
const Body = z.object({ transactionId: z.string().min(3).max(100), type: z.enum(["adhesion", "carence", "reconstitution", "remboursement_pret"]), adhesionId: z.string().uuid(), lieA: z.string().uuid().optional() });
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method === "GET") return json({ publicKey: Deno.env.get("KKIAPAY_PUBLIC_KEY") ?? "", sandbox: SANDBOX });
  if (req.method !== "POST") return json({ error: "Méthode non autorisée" }, 405);
  try {
    const url = Deno.env.get("SUPABASE_URL"); const key = Deno.env.get("SUPABASE_ANON_KEY"); const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!url || !key || !service) return json({ error: "Service indisponible" }, 503);
    const userClient = createClient(url, key, { global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } } });
    const { data: { user } } = await userClient.auth.getUser();
    if (!user) return json({ error: "Connexion requise" }, 401);
    const parsed = Body.safeParse(await req.json());
    if (!parsed.success) return json({ error: "Demande de paiement invalide" }, 400);
    const p = parsed.data;
    const db = createClient(url, service);
    const { data: ad, error: ae } = await db.from("adhesions").select("id,user_id").eq("id", p.adhesionId).maybeSingle();
    if (ae || !ad || ad.user_id !== user.id) return json({ error: "Dossier introuvable" }, 404);
    const pub = Deno.env.get("KKIAPAY_PUBLIC_KEY"); const priv = Deno.env.get("KKIAPAY_PRIVATE_KEY"); const secret = Deno.env.get("KKIAPAY_SECRET");
    if (!pub || !priv || !secret) return json({ error: "Paiement indisponible" }, 503);
    const response = await fetch(`${SANDBOX ? "https://api-sandbox.kkiapay.me" : "https://api.kkiapay.me"}/api/v1/transactions/status`, { method: "POST", headers: { "Content-Type": "application/json", "x-api-key": pub, "x-private-key": priv, "x-secret-key": secret }, body: JSON.stringify({ transactionId: p.transactionId }) });
    const t = await response.json().catch(() => ({}));
    if (!response.ok || t.status !== "SUCCESS") return json({ error: "Paiement non confirmé par Kkiapay" }, 402);
    // The verified provider metadata binds the transaction to this application and purpose.
    let metadata = t.data ?? t.stateData;
    if (typeof metadata === "string") { try { metadata = JSON.parse(metadata); } catch { metadata = null; } }
    if (!metadata || metadata.adhesionId !== ad.id || metadata.type !== p.type || (metadata.lieA ?? null) !== (p.lieA ?? null)) return json({ error: "Cette transaction ne correspond pas à ce paiement. Contactez le bureau." }, 400);
    const montant = Number(t.amount);
    if (!Number.isFinite(montant) || montant <= 0) return json({ error: "Montant invalide" }, 400);
    const { error } = await db.rpc("enregistrer_paiement", { _user_id: user.id, _adhesion_id: ad.id, _type: p.type, _montant: montant, _transaction_id: p.transactionId, _lie_a: p.lieA ?? null });
    if (error) return json({ error: error.code === "23505" ? "Transaction déjà utilisée" : error.message }, 400);
    return json({ ok: true, montant });
  } catch { return json({ error: "Vérification impossible. Réessayez ou contactez le bureau." }, 500); }
});
