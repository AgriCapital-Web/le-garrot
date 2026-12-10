import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { createClient } from "npm:@supabase/supabase-js@2";
import { z } from "npm:zod@3";

const FORMULES = { individuelle: { montant: 10000, carences: 4000, personnes: 1 }, duo: { montant: 15000, carences: 8000, personnes: 2 } } as const;
const SANDBOX = Deno.env.get("KKIAPAY_SANDBOX") === "true";
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });
const Body = z.object({
  transactionId: z.string().min(3).max(100),
  type: z.enum(["adhesion", "carence", "reconstitution", "remboursement_pret"]),
  adhesionId: z.string().uuid(),
  lieA: z.string().uuid().optional(),
});

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method === "GET") return json({ publicKey: Deno.env.get("KKIAPAY_PUBLIC_KEY") ?? "", sandbox: SANDBOX });
  try {
    const url = Deno.env.get("SUPABASE_URL")!;
    const auth = req.headers.get("Authorization") ?? "";
    const userClient = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: auth } } });
    const { data: u } = await userClient.auth.getUser();
    if (!u.user) return json({ error: "Non connecté" }, 401);
    const parsed = Body.safeParse(await req.json());
    if (!parsed.success) return json({ error: parsed.error.flatten().fieldErrors }, 400);
    const p = parsed.data;
    const db = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const { data: ad } = await db.from("adhesions").select("*").eq("id", p.adhesionId).maybeSingle();
    if (!ad || ad.user_id !== u.user.id) return json({ error: "Dossier introuvable" }, 404);

    const f = FORMULES[ad.formule as keyof typeof FORMULES];
    let attendu = 0;
    if (p.type === "adhesion") { if (ad.statut !== "attente_paiement") return json({ error: "Adhésion déjà payée" }, 400); attendu = f.montant; }
    if (p.type === "carence") attendu = f.carences / 8;
    if (p.type === "reconstitution") {
      const { data: r } = await db.from("reconstitutions").select("montant_par_adherent").eq("id", p.lieA ?? "").maybeSingle();
      if (!r) return json({ error: "Reconstitution introuvable" }, 400); attendu = Number(r.montant_par_adherent);
    }
    let pret: { montant: number; mois: number } | null = null;
    if (p.type === "remboursement_pret") {
      const { data: x } = await db.from("prets").select("montant, mois, adhesion_id, statut").eq("id", p.lieA ?? "").maybeSingle();
      if (!x || x.adhesion_id !== ad.id || x.statut !== "approuve") return json({ error: "Prêt non remboursable" }, 400);
      pret = { montant: Number(x.montant), mois: x.mois }; attendu = 1;
    }

    const host = SANDBOX ? "https://api-sandbox.kkiapay.me" : "https://api.kkiapay.me";
    const r = await fetch(`${host}/api/v1/transactions/status`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-api-key": Deno.env.get("KKIAPAY_PUBLIC_KEY")!, "x-private-key": Deno.env.get("KKIAPAY_PRIVATE_KEY")!, "x-secret-key": Deno.env.get("KKIAPAY_SECRET")! },
      body: JSON.stringify({ transactionId: p.transactionId }),
    });
    const t = await r.json().catch(() => ({}));
    if (!r.ok || t.status !== "SUCCESS") { console.error("Kkiapay", r.status, JSON.stringify(t)); return json({ error: "Paiement non confirmé par Kkiapay" }, 402); }
    const montant = Number(t.amount);
    if (!(montant >= attendu)) return json({ error: "Montant insuffisant" }, 400);

    const { error: e } = await db.from("paiements").insert({ adhesion_id: ad.id, type: p.type, montant, transaction_id: p.transactionId, lie_a: p.lieA ?? null });
    if (e) return json({ error: e.code === "23505" ? "Transaction déjà enregistrée" : e.message }, 400);

    if (p.type === "adhesion") await db.from("adhesions").update({ statut: "active" }).eq("id", ad.id);
    if (p.type === "carence") {
      const { data: ms } = await db.from("membres").select("id, carences_payees").eq("adhesion_id", ad.id).eq("statut", "actif");
      const part = montant / Math.max(1, ms?.length ?? 1);
      for (const m of ms ?? []) await db.from("membres").update({ carences_payees: Number(m.carences_payees) + part }).eq("id", m.id);
    }
    if (pret) {
      const { data: ps } = await db.from("paiements").select("montant").eq("lie_a", p.lieA!).eq("type", "remboursement_pret");
      if ((ps ?? []).reduce((s, x) => s + Number(x.montant), 0) >= pret.montant) await db.from("prets").update({ statut: "solde" }).eq("id", p.lieA!);
    }
    return json({ ok: true, montant });
  } catch (x) {
    console.error(x); return json({ error: String(x) }, 500);
  }
});
