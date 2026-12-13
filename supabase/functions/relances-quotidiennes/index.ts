import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { authenticateCronRequest } from "../_shared/cron-auth.ts";
import { situationCarences, formatFCFA } from "../../../src/lib/mutuelle.ts";
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Méthode non autorisée" }, 405);
  const url = Deno.env.get("SUPABASE_URL"); const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"); const anon = Deno.env.get("SUPABASE_ANON_KEY");
  if (!url || !service || !anon) return json({ error: "Service indisponible" }, 503);
  const cronError = authenticateCronRequest(req);
  if (cronError) {
    const userDb = createClient(url, anon, { global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } } });
    const { data: { user } } = await userDb.auth.getUser();
    if (!user) return json({ error: "Connexion requise" }, 401);
    const { data } = await userDb.rpc("est_bureau");
    if (!data) return json({ error: "Réservé au bureau" }, 403);
  }
  try {
    const db = createClient(url, service); const now = new Date(); const jour = now.toISOString().slice(0, 10);
    const results = await Promise.all([db.from("adhesions").select("*"), db.from("membres").select("*"), db.from("reconstitutions").select("*"), db.from("paiements").select("*"), db.from("dossiers").select("id,adhesion_id")]);
    for (const r of results) if (r.error) throw new Error("Lecture impossible");
    const [ads, ms, rs, ps, ds] = results.map((r) => r.data ?? []);
    let prepares = 0;
    for (const a of ads) {
      if (a.statut !== "active") continue;
      const membres = ms.filter((m) => m.adhesion_id === a.id && m.statut === "actif");
      const retard = membres.reduce((s, m) => s + situationCarences("individuelle", new Date(m.carence_debut), Number(m.carences_payees), now).montantRetard, 0);
      const recon = rs.filter((r) => r.created_at > a.created_at && !ps.some((p) => p.adhesion_id === a.id && p.lie_a === r.id) && !ds.some((d) => d.id === r.dossier_id && d.adhesion_id === a.id));
      const total = retard + recon.reduce((s, r) => s + Number(r.montant_par_adherent), 0);
      if (total <= 0) continue;
      const motif = `Bonjour ${a.prenoms}, LE GARROT vous rappelle ${formatFCFA(total)} à régulariser pour votre dossier ${a.numero}. Merci de consulter votre Espace Membre.`;
      const { error } = await db.from("relances").insert({ adhesion_id: a.id, canal: "a_envoyer", motif, cle_automatique: `${jour}:${a.id}`, statut: "a_envoyer" });
      if (error && error.code !== "23505") throw new Error("Préparation impossible");
      if (!error) prepares++;
    }
    return json({ ok: true, prepares, envoiConnecte: false });
  } catch { return json({ error: "Impossible de préparer les relances" }, 500); }
});
