import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SiteLayout, PageTitre } from "@/components/site/SiteLayout";
import { formatFCFA, lienWhatsApp, lienSMS } from "@/lib/mutuelle";
import { useDataQuery, useRafraichir, situationAdhesion, issueDossier, avancerDossier, lancerReconstitution, majPret, noterRelance, ouvrirPiece, remplacerMembre, type Dossier, type EtapeDossier } from "@/lib/store";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { backendConfigured } from "@/integrations/supabase/client";
import { FOURNISSEURS_NOTIFICATIONS, REGLES_NOTIFICATION } from "@/lib/notifications";

export default function Gestion() {
  const q = useDataQuery(); const raf = useRafraichir(); const { estAdmin } = useAuth();
  const [recon, setRecon] = useState(2000); const [msg, setMsg] = useState(""); const [email, setEmail] = useState("");
  const [rempl, setRempl] = useState<Record<string, { nom: string; prenoms: string; dateNaissance: string }>>({});
  const d = q.data;
  if (!backendConfigured) return (
    <SiteLayout>
      <PageTitre titre="Espace bureau" sous="Pilotage des adhésions, contrôles, décisions, prestations et communications." />
      <div className="container space-y-6 py-8">
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">Mode interface : les écrans et les règles de traitement sont préparés. Aucun dossier, rôle ou message n'est enregistré tant que la base n'est pas raccordée.</div>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[
            ["Demandes reçues","Dossiers à examiner"],
            ["En vérification","Pièces et identités à contrôler"],
            ["À compléter","Dossiers retournés au demandeur"],
            ["Décisions rendues","Adhésions validées ou refusées"]
          ].map(([titre,detail]) => <section key={titre} className="rounded-2xl border bg-card p-5"><p className="text-sm text-muted-foreground">{titre}</p><p className="mt-2 text-2xl font-extrabold">—</p><p className="text-xs text-muted-foreground">{detail}</p></section>)}
        </div>
        <section className="rounded-2xl border bg-card p-5">
          <h2 className="text-lg font-bold">Validation des demandes d'adhésion</h2>
          <p className="mt-1 text-sm text-muted-foreground">Chaque demande présente les coordonnées du tuteur, les pièces des personnes couvertes et les informations de l'ayant droit.</p>
          <div className="mt-4 overflow-x-auto"><table className="w-full min-w-[640px] text-left text-sm"><thead><tr className="border-b text-muted-foreground"><th className="p-2">Dossier</th><th className="p-2">Formule</th><th className="p-2">Pièces</th><th className="p-2">État</th><th className="p-2">Décision</th></tr></thead><tbody><tr><td colSpan={5} className="p-6 text-center text-muted-foreground">Les demandes déposées apparaîtront ici après connexion de la base.</td></tr></tbody></table></div>
          <div className="mt-4 grid gap-2 sm:grid-cols-4">{["Reçue","Vérification","À compléter","Validée / Refusée"].map((s,i)=><div key={s} className="rounded-lg bg-muted p-3 text-center text-xs font-semibold"><span className="block text-lg">{i+1}</span>{s}</div>)}</div>
        </section>
        <section className="rounded-2xl border bg-card p-5">
          <h2 className="text-lg font-bold">Rôles et périmètres d'accès</h2>
          <div className="mt-4 grid gap-3 md:grid-cols-3">
            <div className="rounded-xl border p-4"><h3 className="font-bold">Adhérent</h3><p className="mt-2 text-sm text-muted-foreground">Accès à son dossier, ses personnes couvertes, paiements, carences, demandes et notifications personnelles.</p></div>
            <div className="rounded-xl border p-4"><h3 className="font-bold">Bureau</h3><p className="mt-2 text-sm text-muted-foreground">Examen des adhésions, contrôle des pièces, dossiers décès, prêts, reconstitutions et relances.</p></div>
            <div className="rounded-xl border p-4"><h3 className="font-bold">Administrateur</h3><p className="mt-2 text-sm text-muted-foreground">Tous les droits du bureau, gestion des comptes, attribution des rôles et paramètres de la plateforme.</p></div>
          </div>
          <p className="mt-3 text-xs text-muted-foreground">Les droits seront imposés par le serveur et les politiques de sécurité de la base, pas uniquement par l'affichage des menus.</p>
        </section>
        <section className="rounded-2xl border bg-card p-5">
          <h2 className="text-lg font-bold">Canaux de notification préparés</h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {Object.values(FOURNISSEURS_NOTIFICATIONS).map((f) => <div key={f.nom} className="flex items-center justify-between gap-3 rounded-lg border p-3"><div><p className="font-semibold">{f.nom}</p><p className="text-xs text-muted-foreground">{f.statut === "interface_prete" ? "Interface disponible" : "Configuration et clés à recevoir"}</p></div><span className="rounded-full bg-muted px-2 py-1 text-xs">En attente</span></div>)}
          </div>
          <ul className="mt-4 list-disc space-y-1 pl-5 text-sm text-muted-foreground">{REGLES_NOTIFICATION.map((r) => <li key={r}>{r}</li>)}</ul>
        </section>
        <section className="rounded-2xl border bg-card p-5"><h2 className="font-bold">Suivi des opérations</h2><p className="mt-2 text-sm text-muted-foreground">Les tableaux des paiements, dossiers décès, prêts, reconstitutions et relances seront alimentés dès le raccordement des données.</p></section>
      </div>
    </SiteLayout>
  );

  if (!d) return <SiteLayout><p className="p-10 text-center">{q.error ? "Erreur de chargement." : "Chargement…"}</p></SiteLayout>;
  const act = async (f: () => Promise<unknown>) => { setMsg(""); try { await f(); setMsg("Enregistré."); raf(); } catch (x) { setMsg((x as Error).message); } };
  const av = (x: Dossier, e: EtapeDossier) => act(() => avancerDossier(x, e));
  const retards = d.adhesions.map((a) => ({ a, s: situationAdhesion(a, d) })).filter((x) => x.a.statut === "active" && !x.s.aJour);
  const carte = "rounded-2xl border bg-card p-6 space-y-3";
  return (
    <SiteLayout><PageTitre titre="Espace bureau" sous={`${d.adhesions.length} adhérents · ${retards.length} en retard · ${d.dossiers.length} dossiers décès`} />
      <div className="container py-4">{msg && <p className="rounded-lg bg-secondary p-3 font-semibold">{msg}</p>}</div>
      <div className="container grid gap-6 pb-10 lg:grid-cols-2">
        <section className={carte}><h2 className="text-xl font-bold">Relances cotisations</h2>
          {retards.length === 0 && <p className="text-muted-foreground">Aucun retard.</p>}
          {retards.map(({ a, s }) => { const msg = `Bonjour ${a.prenoms}, LE GARROT vous rappelle un retard de ${formatFCFA(s.retardCarences + s.retardRecons)} (dossier ${a.numero}). Merci de régulariser.`; const n = d.relances.filter((r) => r.adhesionId === a.id).length; return (
            <div key={a.id} className="flex flex-wrap items-center gap-2"><span className="flex-1">{a.numero} {a.nom} · {formatFCFA(s.retardCarences + s.retardRecons)} {n > 0 && <small className="text-muted-foreground">({n} relance{n > 1 ? "s" : ""})</small>}</span>
              <Button asChild size="sm" onClick={() => act(() => noterRelance({ adhesionId: a.id, canal: "whatsapp", motif: msg }))}><a href={lienWhatsApp(a.whatsapp || a.telephone, msg)} target="_blank" rel="noreferrer">WhatsApp</a></Button>
              <Button asChild size="sm" variant="outline" onClick={() => act(() => noterRelance({ adhesionId: a.id, canal: "sms", motif: msg }))}><a href={lienSMS(a.telephone, msg)}>SMS</a></Button></div>); })}
        </section>
        <section className={carte}><h2 className="text-xl font-bold">Dossiers décès</h2>
          <label className="text-sm">Reconstitution par adhérent : <input type="number" className="w-24 rounded border px-2" value={recon} onChange={(e) => setRecon(+e.target.value)} /></label>
          {d.dossiers.map((x) => { const a = d.adhesions.find((y) => y.id === x.adhesionId); const m = a?.membres.find((y) => y.id === x.membreId); const i = issueDossier(x, d); const r = rempl[x.id] ?? { nom: "", prenoms: "", dateNaissance: "" }; return (
            <div key={x.id} className="space-y-1 border-t pt-2"><p>{a?.numero} · {m?.prenoms} {m?.nom} · <b>{x.etape}</b> · {i.type === "assistance" ? `net ${formatFCFA(i.net)}` : i.raison}</p>
              {x.pieces.map((p) => <button key={p} className="mr-2 text-sm underline" onClick={() => ouvrirPiece(p)}>Pièce</button>)}
              <div className="flex flex-wrap gap-2">
                {x.etape === "soumis" && <Button size="sm" onClick={() => av(x, "verification")}>Vérifier</Button>}
                {x.etape === "verification" && <><Button size="sm" onClick={() => av(x, "valide")}>Valider</Button><Button size="sm" variant="outline" onClick={() => av(x, "refuse")}>Refuser</Button></>}
                {x.etape === "valide" && i.type === "assistance" && <><Button size="sm" onClick={() => av(x, "paye")}>Marquer payé</Button><Button size="sm" variant="outline" onClick={() => act(() => lancerReconstitution(x.id, recon))}>Lancer la reconstitution</Button></>}
              </div>
              {(x.etape === "valide" || x.etape === "paye") && i.type === "remplacement" && m && m.statut !== "remplace" && a && <div className="grid gap-1 sm:grid-cols-4">
                <Input placeholder="Nom remplaçant" value={r.nom} onChange={(e) => setRempl({ ...rempl, [x.id]: { ...r, nom: e.target.value } })} />
                <Input placeholder="Prénoms" value={r.prenoms} onChange={(e) => setRempl({ ...rempl, [x.id]: { ...r, prenoms: e.target.value } })} />
                <Input type="date" aria-label="Naissance" value={r.dateNaissance} onChange={(e) => setRempl({ ...rempl, [x.id]: { ...r, dateNaissance: e.target.value } })} />
                <Button size="sm" disabled={!r.nom || !r.dateNaissance} onClick={() => act(() => remplacerMembre(a.id, m.id, { ...r, lien: "Remplaçant" }))}>Remplacer</Button></div>}
            </div>); })}
        </section>
        <section className={carte}><h2 className="text-xl font-bold">Prêts</h2>
          {d.prets.map((p) => <div key={p.id} className="flex flex-wrap items-center gap-2"><span className="flex-1">{d.adhesions.find((a) => a.id === p.adhesionId)?.numero} · {formatFCFA(p.montant)} · {p.statut}</span>
            {p.statut === "demande" && <><Button size="sm" onClick={() => act(() => majPret(p.id, "approuve"))}>Approuver</Button><Button size="sm" variant="outline" onClick={() => act(() => majPret(p.id, "refuse"))}>Refuser</Button></>}</div>)}
        </section>
        <section className={carte}><h2 className="text-xl font-bold">Adhérents</h2>
          {d.adhesions.map((a) => <p key={a.id}>{a.numero} · {a.prenoms} {a.nom} · {a.telephone} · {a.statut}</p>)}
          {estAdmin && <div className="flex gap-2 border-t pt-3"><Input placeholder="E-mail d'un membre du bureau" value={email} onChange={(e) => setEmail(e.target.value)} /><Button onClick={() => act(async () => { const { error } = await supabase.rpc("attribuer_role", { _email: email, _role: "bureau" }); if (error) throw error; })}>Donner l'accès bureau</Button></div>}
        </section>
      </div></SiteLayout>);
}
