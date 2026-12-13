import { useState } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SiteLayout, PageTitre } from "@/components/site/SiteLayout";
import { FORMULES, formatFCFA, carenceMensuelle, plafondPret, type Formule } from "@/lib/mutuelle";
import { useDataQuery, useRafraichir, situationAdhesion, issueDossier, declarerDeces, demanderPret, totalRembourse, ouvrirPiece, ErreurMetier, type TypePaiement } from "@/lib/store";
import { payer } from "@/lib/kkiapay";
import { useAuth } from "@/lib/auth";
import { backendConfigured } from "@/integrations/supabase/client";
import { activerNotificationsPush } from "@/lib/pushNotifications";

const ETAPES = ["soumis", "verification", "valide", "paye"];
export default function Espace() {
  const { user } = useAuth(); const q = useDataQuery(); const raf = useRafraichir();
  const d = q.data; const [msg, setMsg] = useState(""); const [pushMsg, setPushMsg] = useState("");
  const [dec, setDec] = useState({ membreId: "", dateDeces: "", declarant: "", telephoneDeclarant: "", commentaire: "" }); const [fichiers, setFichiers] = useState<File[]>([]);
  const [pret, setPret] = useState({ montant: 50000, mois: 5, motif: "" });
  if (!backendConfigured) return (
    <SiteLayout>
      <PageTitre titre="Espace Membre" sous="Votre espace personnel pour suivre votre adhésion, vos cotisations et vos demandes." />
      <div className="container space-y-6 py-8">
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">Mode interface : aucun dossier personnel n’est encore chargé. Les données et l’authentification seront activées après raccordement de la base.</div>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {[
            ["Mon adhésion", "Retrouvez votre numéro, votre formule, le statut de validation et les informations du tuteur."],
            ["Personnes couvertes", "Consultez les fiches d’identité, les pièces justificatives et les personnes rattachées à votre dossier."],
            ["Cotisations et carences", "Suivez les mensualités, les paiements reçus, les retards éventuels et la période de carence."],
            ["Mes prestations", "Consultez les droits à l’assistance, les dossiers décès et leur état de traitement."],
            ["Prêts", "Déposez une demande, consultez la décision du bureau et suivez les remboursements."],
            ["Notifications", "Recevez les décisions du bureau, les appels de reconstitution et les rappels qui vous concernent."]
          ].map(([titre,description]) => <section key={titre} className="rounded-2xl border bg-card p-5"><h2 className="font-bold">{titre}</h2><p className="mt-2 text-sm text-muted-foreground">{description}</p></section>)}
        </div>
        <section className="rounded-2xl border bg-card p-5">
          <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="font-bold">Notifications sur cet appareil</h2><p className="text-sm text-muted-foreground">Autorisez les notifications pour recevoir les informations de la mutuelle.</p></div><Button onClick={async () => { try { const r = await activerNotificationsPush(); setPushMsg(r.message); } catch { setPushMsg("Impossible d'activer les notifications sur cet appareil."); } }}>Activer les notifications push</Button></div>
          {pushMsg && <p className="mt-3 text-sm" role="status">{pushMsg}</p>}
        </section>
        <div className="flex flex-wrap gap-3"><Button asChild className="bg-accent text-accent-foreground"><Link to="/adhesion">Préparer une adhésion</Link></Button><Button asChild variant="outline"><Link to="/connexion">Connexion</Link></Button></div>
      </div>
    </SiteLayout>
  );
  if (q.isLoading) return <SiteLayout><p className="p-10 text-center">Chargement…</p></SiteLayout>;
  if (q.error || !d) return <SiteLayout><p className="p-10 text-center text-destructive">Impossible de charger vos données.</p></SiteLayout>;
  const a = d.adhesions.find((x) => x.userId === user?.id);
  if (!a) return <SiteLayout><PageTitre titre="Espace Membre" /><div className="container py-12 text-center"><p>Aucune adhésion liée à ce compte.</p><Button asChild className="mt-4 bg-accent text-accent-foreground"><Link to="/adhesion">Adhérer</Link></Button></div></SiteLayout>;
  const s = situationAdhesion(a, d);
  const action = async (f: () => Promise<unknown>, ok = "Enregistré.") => { setMsg(""); try { await f(); setMsg(ok); raf(); } catch (x) { setMsg(x instanceof ErreurMetier || x instanceof Error ? x.message : "Erreur"); } };
  const regler = (montant: number, type: TypePaiement, lieA?: string) => action(() => payer({ montant, type, adhesionId: a.id, lieA, telephone: a.telephone }), "Paiement confirmé.");
  const carte = "rounded-2xl border bg-card p-6 space-y-3";
  const plafond = plafondPret(s.ancienneteMois);
  return (
    <SiteLayout><PageTitre titre={`${a.prenoms} ${a.nom}`} sous={`${a.numero} · ${a.statut === "attente_paiement" ? "Adhésion à payer" : s.aJour ? "À jour" : "En retard"}`} />
      <div className="container py-6">{msg && <p className="rounded-lg bg-secondary p-3 font-semibold">{msg}</p>}</div>
      <div className="container grid gap-6 pb-10 lg:grid-cols-2">
        {a.statut === "attente_paiement" && <section className={carte}><h2 className="text-xl font-bold">Adhésion</h2><Button className="bg-accent text-accent-foreground" onClick={() => regler(FORMULES[a.formule as Formule].montant, "adhesion")}>Payer {formatFCFA(FORMULES[a.formule].montant)} par Mobile Money</Button></section>}
        <section className={carte}><h2 className="text-xl font-bold">Carences</h2>
          {a.membres.filter((m) => m.statut === "actif").map((m, i) => <p key={m.id}>{m.prenoms} {m.nom} : {s.sits[i].moisPayes}/8 mois {s.sits[i].retardMois > 0 && <b className="text-destructive">· retard {formatFCFA(s.sits[i].montantRetard)}</b>}</p>)}
          <Button disabled={a.statut !== "active"} onClick={() => regler(carenceMensuelle(a.formule), "carence")}>Payer 1 mois ({formatFCFA(carenceMensuelle(a.formule))})</Button>
          {s.recons.map((r) => <p key={r.id} className="flex items-center gap-2">Reconstitution due : {formatFCFA(r.montantParAdherent)} <Button size="sm" variant="outline" onClick={() => regler(r.montantParAdherent, "reconstitution", r.id)}>Payer</Button></p>)}
        </section>
        <section className={carte}><h2 className="text-xl font-bold">Prêts scolaires</h2>
          <p className="text-sm text-muted-foreground">Plafond actuel : {formatFCFA(plafond)}</p>
          <div className="flex gap-2"><Input type="number" aria-label="Montant" value={pret.montant} onChange={(e) => setPret({ ...pret, montant: +e.target.value })} /><Input type="number" aria-label="Mois" min={1} max={24} value={pret.mois} onChange={(e) => setPret({ ...pret, mois: +e.target.value })} /></div>
          <Input placeholder="Motif" value={pret.motif} onChange={(e) => setPret({ ...pret, motif: e.target.value })} />
          <Button disabled={plafond === 0 || pret.montant > plafond} onClick={() => action(() => demanderPret({ adhesionId: a.id, ...pret }), "Demande envoyée au bureau.")}>{plafond === 0 ? "Disponible après 8 mois de carences" : "Demander"}</Button>
          {d.prets.filter((p) => p.adhesionId === a.id).map((p) => { const r = totalRembourse(d, p.id); return <div key={p.id} className="border-t pt-2 text-sm"><p>{formatFCFA(p.montant)} sur {p.mois} mois · <b>{p.statut}</b> · remboursé {formatFCFA(r)} / reste {formatFCFA(Math.max(0, p.montant - r))}</p>
            {p.statut === "approuve" && <Button size="sm" variant="outline" onClick={() => regler(Math.min(Math.ceil(p.montant / p.mois), p.montant - r), "remboursement_pret", p.id)}>Rembourser {formatFCFA(Math.min(Math.ceil(p.montant / p.mois), p.montant - r))}</Button>}</div>; })}
        </section>
        <section className={carte}><h2 className="text-xl font-bold">Dossier décès</h2>
          <select className="w-full rounded border p-2" aria-label="Membre concerné" value={dec.membreId} onChange={(e) => setDec({ ...dec, membreId: e.target.value })}><option value="">Membre concerné</option>{a.membres.filter((m) => m.statut === "actif").map((m) => <option key={m.id} value={m.id}>{m.prenoms} {m.nom}</option>)}</select>
          <Input type="date" aria-label="Date du décès" value={dec.dateDeces} onChange={(e) => setDec({ ...dec, dateDeces: e.target.value })} />
          <Input placeholder="Déclarant" value={dec.declarant} onChange={(e) => setDec({ ...dec, declarant: e.target.value })} />
          <Input placeholder="Téléphone du déclarant" value={dec.telephoneDeclarant} onChange={(e) => setDec({ ...dec, telephoneDeclarant: e.target.value })} />
          <label className="block text-sm">Pièces justificatives (certificat de décès…)<Input type="file" multiple accept="image/*,application/pdf" onChange={(e) => setFichiers(Array.from(e.target.files ?? []))} /></label>
          <Button disabled={!dec.membreId || !dec.dateDeces} onClick={() => action(() => declarerDeces(d, { adhesionId: a.id, ...dec, fichiers }), "Dossier déposé.")}>Déposer le dossier</Button>
          {d.dossiers.filter((x) => x.adhesionId === a.id).map((x) => { const i = issueDossier(x, d); return <div key={x.id} className="border-t pt-2 text-sm">
            <p className="flex flex-wrap gap-1">{ETAPES.map((e) => <span key={e} className={`rounded-full px-2 ${ETAPES.indexOf(e) <= ETAPES.indexOf(x.etape) ? "bg-accent text-accent-foreground" : "bg-muted"}`}>{e}</span>)}{x.etape === "refuse" && <span className="rounded-full bg-destructive px-2 text-destructive-foreground">refusé</span>}</p>
            <p>{i.type === "assistance" ? `Assistance nette : ${formatFCFA(i.net)}` : i.raison}</p>
            {x.pieces.map((p) => <button key={p} className="mr-2 underline" onClick={() => ouvrirPiece(p)}>Pièce</button>)}</div>; })}
        </section>
        <section className={carte}><h2 className="text-xl font-bold">Paiements</h2>
          {d.paiements.filter((p) => p.adhesionId === a.id).map((p) => <p key={p.id} className="text-sm">{new Date(p.date).toLocaleDateString("fr-FR")} · {p.type} · {formatFCFA(p.montant)}</p>)}
        </section>
      </div></SiteLayout>);
}
