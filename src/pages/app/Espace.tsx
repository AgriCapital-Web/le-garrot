import { useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { MemberAppLayout } from "@/components/app/AppLayout";
import { FORMULES, formatFCFA, carenceMensuelle, plafondPret, type Formule } from "@/lib/mutuelle";
import { useDataQuery, useRafraichir, situationAdhesion, issueDossier, declarerDeces, demanderPret, totalRembourse, ouvrirPiece, ouvrirFicheAdhesion, ErreurMetier, type TypePaiement } from "@/lib/store";
import { payer, verifierDisponibilitePaiement } from "@/lib/kkiapay";
import { useAuth } from "@/lib/auth";
import { activerNotificationsPush } from "@/lib/pushNotifications";
import { neon } from "@/integrations/neon/client";
import { chargerFicheMembrePublique } from "@/lib/storage";

const ETAPES = ["soumis", "verification", "valide", "paye"];
export default function Espace() {
  const { user } = useAuth(); const location = useLocation(); const q = useDataQuery(user?.id, false); const raf = useRafraichir();
  const page = location.pathname.split("/").filter(Boolean).pop() || "me";
  const activePage = page === "me" ? "overview" : page;
  const showPage = (name: string) => activePage === name;
  const d = q.data; const [msg, setMsg] = useState(""); const [pushMsg, setPushMsg] = useState("");
  const [paiementDisponible, setPaiementDisponible] = useState(false);
  const [photoProfil, setPhotoProfil] = useState("");
  const [profilOuvert, setProfilOuvert] = useState(false);
  const [modeReconstitutions, setModeReconstitutions] = useState<"integral" | "partiel">("integral");
  const [montantReconstitutions, setMontantReconstitutions] = useState("");
  const adhesionId = d?.adhesions.find((x) => x.userId === user?.id)?.id;
  const membrePhotoId = d?.adhesions.find((x) => x.userId === user?.id)?.membres?.[0]?.id;
  useEffect(() => {
    if (!membrePhotoId) return;
    let actif = true;
    void chargerFicheMembrePublique(membrePhotoId).then(({ photo }) => { if (actif && photo) setPhotoProfil(photo); }).catch(() => undefined);
    return () => { actif = false; };
  }, [membrePhotoId]);
  const [notifications, setNotifications] = useState<Array<{ id: string; titre: string; message: string; type: string; created_at: string; lu: boolean }>>([]);
  useEffect(() => { if (!user?.id) return; try { setAnnoncesVues(JSON.parse(localStorage.getItem("garrot.deces.fermes.v1:" + user.id) || "[]")); } catch { setAnnoncesVues([]); } }, [user?.id]);
  const dernierIdNotification = useRef<string | null>(null);
  const [decesValides, setDecesValides] = useState<Array<{ id: string; membre_id: string; nom: string; prenoms: string; date_deces: string; date_validation: string; nombre_reconstitutions: number; photo?: string }>>([]);
  const [annoncesVues, setAnnoncesVues] = useState<string[]>([]);
  useEffect(() => {
    let actif = true;
    void verifierDisponibilitePaiement().then((disponible) => { if (actif) setPaiementDisponible(disponible); });
    return () => { actif = false; };
  }, []);
  useEffect(() => {
    if (!adhesionId) { setNotifications([]); setDecesValides([]); return; }
    let actif = true;
    const chargerNotifications = async (alerter = false) => {
      const { data, error } = await neon.from("notifications").select("id,titre,message,type,created_at,lu").eq("adhesion_id", adhesionId).order("created_at", { ascending: false }).limit(20);
      if (!actif || error || !data) return;
      const liste = data as Array<{ id: string; titre: string; message: string; type: string; created_at: string; lu: boolean }>;
      const plusRecent = liste[0]?.id ?? null;
      if (alerter && dernierIdNotification.current) {
        const nouvelles = liste.filter((n) => n.id !== dernierIdNotification.current);
        if (nouvelles.length && "Notification" in window && Notification.permission === "granted") {
          const reg = await navigator.serviceWorker.ready.catch(() => null);
          for (const n of nouvelles.reverse()) reg?.showNotification(n.titre || "LE GARROT", { body: n.message, icon: "/pwa-icon-192.png", badge: "/pwa-icon-192.png", data: { url: "/me/notifications" }, tag: n.id });
        }
      }
      if (plusRecent) dernierIdNotification.current = plusRecent;
      setNotifications(liste);
    };
    void chargerNotifications(false);
    const timerNotifications = window.setInterval(() => { void chargerNotifications(true); }, 30000);
    void (async () => {
      const { data, error } = await neon.rpc("lister_deces_annonces_publics_v2");
      if (!actif || error || !data) return;
      const annonces = await Promise.all((data as Array<{ id: string; membre_id: string; nom: string; prenoms: string; date_deces: string; date_validation: string; nombre_reconstitutions: number }>).map(async (annonce) => {
        try {
          const profil = await chargerFicheMembrePublique(annonce.membre_id);
          return { ...annonce, photo: profil.photo };
        } catch {
          return { ...annonce, photo: "" };
        }
      }));
      if (actif) setDecesValides(annonces);
    })();
    return () => { actif = false; window.clearInterval(timerNotifications); };
  }, [adhesionId, q.dataUpdatedAt]);
  const [dec, setDec] = useState({ membreId: "", dateDeces: "", declarant: "", telephoneDeclarant: "", commentaire: "" }); const [fichiers, setFichiers] = useState<File[]>([]);
  const [pret, setPret] = useState({ montant: 50000, mois: 5, motif: "" });
if (q.isLoading) return <MemberAppLayout><p className="p-10 text-center">Chargement…</p></MemberAppLayout>;
  if (q.error || !d) return <MemberAppLayout><div className="mx-auto max-w-3xl p-8"><h1 className="text-xl font-bold">Espace membre</h1><p className="mt-3 text-sm text-destructive">Impossible de charger vos données. Réessayez.</p><Button className="mt-4" variant="outline" onClick={() => void q.refetch()}>Réessayer</Button></div></MemberAppLayout>;
  const a = d.adhesions.find((x) => x.userId === user?.id);
  if (!a) return <MemberAppLayout><div className="border-b bg-white px-6 py-6"><h1 className="text-2xl font-bold">Espace Membre</h1></div><div className="container py-12 text-center"><p>Aucune adhésion n’est encore liée à ce compte.</p><div className="mt-4 flex flex-wrap justify-center gap-2"><Button asChild className="bg-accent text-accent-foreground"><Link to="/signup">Activer mon espace</Link></Button><Button asChild variant="outline"><Link to="/join">Adhérer</Link></Button></div></div></MemberAppLayout>;
  const s = situationAdhesion(a, d);
  const annonceActive = decesValides.find((annonce) => !annoncesVues.includes(annonce.id));
  const fermerAnnonce = () => {
    if (!annonceActive || !user?.id) return;
    const suivantes = [...annoncesVues, annonceActive.id];
    setAnnoncesVues(suivantes);
    try { localStorage.setItem("garrot.deces.fermes.v1:" + user.id, JSON.stringify(suivantes)); } catch { /* La fermeture reste effective pour cette session. */ }
  };
  const action = async (f: () => Promise<unknown>, ok = "Enregistré.") => { setMsg(""); try { await f(); setMsg(ok); raf(); } catch (x) { setMsg(x instanceof ErreurMetier || x instanceof Error ? x.message : "Erreur"); } };
  const regler = (montant: number, type: TypePaiement, lieA?: string) => action(() => payer({ montant, type, adhesionId: a.id, lieA, telephone: a.telephone }), "Paiement confirmé.");
  const carte = "rounded-2xl border bg-card p-6 space-y-3";
  const plafond = plafondPret(s.ancienneteMois);
  return (
    <MemberAppLayout>
      {showPage("overview") && annonceActive && <div className="fixed inset-0 z-[120] flex items-center justify-center bg-[#071735]/80 p-3 backdrop-blur-sm" role="dialog" aria-modal="true" aria-labelledby="garrot-necrologie-title">
        <div className="relative max-h-[92svh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white shadow-2xl">
          <div className="h-1.5 w-full bg-gradient-to-r from-[#10275a] via-orange-500 to-[#eab308]" />
          <button type="button" onClick={fermerAnnonce} aria-label="Fermer l’annonce" className="absolute right-3 top-3 z-10 grid h-9 w-9 place-items-center rounded-full bg-white/90 text-xl font-bold text-[#10275a] shadow hover:bg-orange-50">×</button>
          <div className="grid sm:grid-cols-[220px_1fr]">
            {annonceActive.photo ? <img src={annonceActive.photo} alt={annonceActive.prenoms + " " + annonceActive.nom} className="h-64 w-full object-cover sm:h-full sm:min-h-[330px]" /> : <div className="grid min-h-[190px] place-items-center bg-[#10275a] text-5xl font-extrabold text-white sm:min-h-[330px]">{(annonceActive.prenoms[0] || "") + (annonceActive.nom[0] || "")}</div>}
            <div className="p-5 sm:p-7">
              <p className="text-[11px] font-extrabold uppercase tracking-[.2em] text-orange-600">Avis de décès · LE GARROT</p>
              <h2 id="garrot-necrologie-title" className="mt-3 text-2xl font-extrabold leading-tight text-[#10275a]">À la mémoire de {annonceActive.prenoms} {annonceActive.nom}</h2>
              <p className="mt-4 text-sm leading-6 text-slate-600">La Mutuelle d’Assistance LE GARROT vous informe du décès de l’un de ses membres.</p>
              <div className="mt-5 border-l-2 border-orange-500 pl-3">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Date du décès</p>
                <p className="mt-1 text-base font-bold text-[#10275a]">{new Date(annonceActive.date_deces).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" })}</p>
              </div>
              <p className="mt-6 text-xs font-semibold text-slate-500">Que sa mémoire demeure dans nos pensées.</p>
              <Button onClick={fermerAnnonce} className="mt-6 h-10 w-full bg-[#10275a] font-bold hover:bg-[#183a78]">Fermer</Button>
            </div>
          </div>
        </div>
      </div>}
      <div className="border-b bg-white px-4 py-3 sm:px-6"><div className="container flex flex-wrap items-center justify-between gap-3"><div className="min-w-0"><h1 className="text-xl font-extrabold text-[#10275a] sm:text-2xl">{({ overview: "Mon espace", adhesion: "Mon adhésion", carences: "Carences et reconstitutions", prets: "Mes prêts", deces: "Déclarer un décès", paiements: "Mes paiements", notifications: "Mes notifications" } as Record<string,string>)[activePage] || "Mon espace"}</h1><p className="mt-1 text-xs text-slate-500">{a.numero} · {a.statut === "attente_paiement" ? "Adhésion à payer" : s.retardCarences + s.retardRecons > 0 ? "En retard" : s.sits.some((x) => !x.terminees) ? "Carence en cours" : "À jour"}</p></div>
        <div className="relative shrink-0"><button type="button" onClick={() => setProfilOuvert((v) => !v)} aria-expanded={profilOuvert} aria-label="Afficher mon profil" className="flex items-center gap-2 rounded-full border border-slate-200 bg-white py-1 pl-1 pr-3 text-left shadow-sm hover:border-orange-300">
          {photoProfil ? <img src={photoProfil} alt="" className="h-10 w-10 rounded-full object-cover" /> : <span className="grid h-10 w-10 place-items-center rounded-full bg-[#10275a] text-sm font-extrabold text-white">{(a.prenoms[0] || "") + (a.nom[0] || "")}</span>}
          <span className="hidden min-w-0 sm:block"><span className="block max-w-[150px] truncate text-xs font-bold text-[#10275a]">{a.prenoms} {a.nom}</span><span className="block text-[11px] text-slate-500">{a.telephone}</span></span>
        </button>
        {profilOuvert && <div className="absolute right-0 top-full z-50 mt-2 w-[min(19rem,calc(100vw-2rem))] rounded-xl border border-slate-200 bg-white p-4 shadow-xl">
          <div className="flex items-center gap-3">{photoProfil ? <img src={photoProfil} alt="" className="h-12 w-12 rounded-full object-cover" /> : <span className="grid h-12 w-12 place-items-center rounded-full bg-[#10275a] font-bold text-white">{(a.prenoms[0] || "") + (a.nom[0] || "")}</span>}<div className="min-w-0"><p className="truncate text-sm font-extrabold text-[#10275a]">{a.prenoms} {a.nom}</p><p className="text-xs text-slate-500">{a.numero}</p></div></div>
          <div className="mt-3 space-y-1 border-t border-slate-100 pt-3 text-xs"><p><span className="text-slate-500">Téléphone principal :</span> <b>{a.telephone}</b></p><p><span className="text-slate-500">Personnes couvertes :</span> <b>{a.membres.filter((m) => m.lien !== "Tuteur").length}</b></p></div>
        </div>}</div></div></div>
      <div className="container space-y-3 py-6">{showPage("overview") && location.search.includes("welcome=1") && <section role="status" aria-live="polite" className="rounded-2xl border border-[#244b7d]/20 bg-[#f3f7fc] p-4 text-[#183858] shadow-sm sm:p-5"><p className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#b77a22]">Bienvenue dans votre espace membre</p><p className="mt-1 text-base font-bold sm:text-lg">Votre accès LE GARROT est prêt.</p><div className="mt-3 grid gap-2 sm:grid-cols-2"><div className="rounded-lg border border-[#244b7d]/10 bg-white p-3"><p className="text-[11px] text-slate-500">Identifiant membre</p><p className="mt-1 break-all text-base font-bold">{a.numero}</p></div><div className="rounded-lg border border-[#244b7d]/10 bg-white p-3"><p className="text-[11px] text-slate-500">Téléphones enregistrés</p><p className="mt-1 text-sm font-semibold">WhatsApp : {a.whatsapp || a.telephone}</p><p className="text-sm font-semibold">Secondaire : {a.telephoneSecondaire || "Non renseigné"}</p></div></div></section>}{msg && <p className="rounded-lg bg-secondary p-3 font-semibold">{msg}</p>}{!paiementDisponible && <p className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">Les paiements Mobile Money ne sont pas encore activés. Vos échéances et vos appels restent consultables dans cet espace.</p>}</div>
      <div className="container space-y-3 pb-4">{showPage("notifications") && <>
        <section className="flex flex-col gap-3 rounded-2xl border bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
          <div><h2 className="font-bold text-[#10275a]">Alertes sur cet appareil</h2>{pushMsg && <p role="status" className="mt-2 text-sm font-medium text-slate-700">{pushMsg}</p>}</div>
          <Button variant="outline" onClick={async () => { setPushMsg(""); try { const result = await activerNotificationsPush(a.id); setPushMsg(result.message); } catch (error) { setPushMsg(error instanceof Error ? error.message : "Activation impossible."); } }}>Activer les alertes</Button>
        </section>
        </>}
        {showPage("notifications") && decesValides.length > 0 && <section className="rounded-2xl border bg-white p-4">
          <h2 className="font-bold">Décès validés dans la mutuelle</h2>
          
          <div className="mt-2 divide-y">{decesValides.map((deces) => <article key={deces.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
            <span><b>{deces.prenoms} {deces.nom}</b> — décès le {new Date(deces.date_deces).toLocaleDateString("fr-FR")}, validé le {new Date(deces.date_validation).toLocaleDateString("fr-FR")}</span>
            <span className="font-semibold">{deces.nombre_reconstitutions} appel(s) de reconstitution</span>
          </article>)}</div>
        </section>}
        {showPage("notifications") && notifications.length > 0 && <section className="rounded-2xl border bg-white p-4">
          <h2 className="font-bold">Notifications de la mutuelle</h2>
          <div className="mt-2 divide-y">{notifications.map((n) => <article key={n.id} className="py-3">
            <div className="flex flex-wrap items-center justify-between gap-2"><b>{n.titre}</b><span className="text-xs text-slate-500">{new Date(n.created_at).toLocaleDateString("fr-FR")}</span></div>
            <p className="mt-1 text-sm text-slate-600">{n.message}</p>
          </article>)}</div>
        </section>}
      </div>
      <div className="container grid gap-6 pb-10">
        {showPage("adhesion") && <section className={carte}><h2 className="text-xl font-bold">Mon dossier d’adhésion</h2><p className="text-sm text-slate-600">Identifiant : <b>{a.numero}</b></p><p className="text-sm text-slate-600">Statut : <b>{a.statut === "active" ? "Adhésion active" : a.statut === "attente_paiement" ? "En attente de paiement" : a.statut}</b></p><p className="text-sm text-slate-600">Personnes couvertes : <b>{a.effectifTotal ?? a.membres.length}</b>, tuteur compris.</p><p className="text-sm text-slate-600">Téléphone : <b>{a.telephone}</b></p><Button variant="outline" onClick={() => action(() => ouvrirFicheAdhesion(a.id), "Fiche officielle ouverte.")}>Télécharger ma fiche d’adhésion PDF</Button>{a.statut === "attente_paiement" && <Button disabled={!paiementDisponible} className="bg-accent text-accent-foreground" onClick={() => regler((a.montantAdhesion ?? FORMULES[a.formule as Formule].montant), "adhesion")}>Payer {formatFCFA(a.montantAdhesion ?? FORMULES[a.formule as Formule].montant)} par Mobile Money</Button>}</section>}
        {showPage("carences") && <section id="carences" className={carte}><h2 className="text-xl font-bold">Carences</h2>
          <p className={s.retardCarences > 0 ? "rounded-lg bg-red-50 p-3 text-sm font-semibold text-red-700" : "text-sm text-slate-600"}>
            {s.retardCarences > 0 ? "Carence en retard : " + formatFCFA(s.retardCarences) + ". Régularisez les échéances pour conserver vos droits." : s.sits.every((x) => x.terminees) ? "Les huit échéances de carence sont réglées." : "Une échéance de 2 000 FCFA par personne est prévue tous les 30 jours, pendant huit échéances."}
          </p>
          {a.membres.filter((m) => m.statut === "actif").map((m, i) => <p key={m.id}>{m.prenoms} {m.nom} : {s.sits[i].moisPayes}/8 échéances {s.sits[i].retardMois > 0 && <b className="text-destructive">· retard {formatFCFA(s.sits[i].montantRetard)}</b>}</p>)}
          <Button disabled={!paiementDisponible || a.statut !== "active" || s.sits.every((x) => x.moisPayes >= 8)} onClick={() => regler(carenceMensuelle(a.formule, a.effectifTotal), "carence")}>Payer une échéance ({formatFCFA(carenceMensuelle(a.formule, a.effectifTotal))})</Button>
          <div className="border-t pt-3">
            <h3 className="font-semibold">Reconstitutions à régler</h3>
            <p className={s.retardRecons > 0 ? "text-sm font-bold text-destructive" : "text-sm text-muted-foreground"}>
              {s.retardRecons > 0 ? "Montant total en attente : " + formatFCFA(s.retardRecons) + ". L’assistance reste suspendue jusqu’au règlement complet." : "Aucune reconstitution impayée."}
            </p>
            {s.retardRecons > 0 && <div className="space-y-3 rounded-xl border p-3">
              <label className="flex items-center gap-2 text-sm"><input type="radio" name="mode-reconstitution" checked={modeReconstitutions === "integral"} onChange={() => setModeReconstitutions("integral")} /> Paiement intégral — {formatFCFA(s.retardRecons)}</label>
              <label className="flex items-center gap-2 text-sm"><input type="radio" name="mode-reconstitution" checked={modeReconstitutions === "partiel"} onChange={() => setModeReconstitutions("partiel")} /> Paiement partiel</label>
              {modeReconstitutions === "partiel" && <input className="w-full rounded-lg border px-3 py-2 text-sm" type="number" min={1} max={s.retardRecons} value={montantReconstitutions} onChange={(e) => setMontantReconstitutions(e.target.value)} placeholder="Montant à régler en FCFA" />}
              <Button disabled={!paiementDisponible || (modeReconstitutions === "partiel" && (!Number.isFinite(Number(montantReconstitutions)) || Number(montantReconstitutions) <= 0 || Number(montantReconstitutions) > s.retardRecons))}>Payer les reconstitutions</Button>
              {!paiementDisponible && <p className="text-xs text-destructive">Le paiement Mobile Money n’est pas encore configuré. Les appels restent visibles et dus.</p>}
            </div>}
            {s.recons.map((r) => <p key={r.id} className="border-t py-2 text-sm">Appel de reconstitution : {formatFCFA(r.montantRestant ?? r.montantParAdherent)}</p>)}
          </div>
        </section>}
        {showPage("prets") && <section id="prets" className={carte}><h2 className="text-xl font-bold">Prêts scolaires</h2>
          <p className="text-sm text-muted-foreground">Plafond actuel : {formatFCFA(plafond)}</p>
          <div className="flex gap-2"><Input type="number" aria-label="Montant" value={pret.montant} onChange={(e) => setPret({ ...pret, montant: +e.target.value })} /><Input type="number" aria-label="Mois" min={1} max={24} value={pret.mois} onChange={(e) => setPret({ ...pret, mois: +e.target.value })} /></div>
          <Input placeholder="Motif" value={pret.motif} onChange={(e) => setPret({ ...pret, motif: e.target.value })} />
          <Button disabled={plafond === 0 || pret.montant > plafond} onClick={() => action(() => demanderPret({ adhesionId: a.id, ...pret }), "Demande envoyée au bureau.")}>{plafond === 0 ? "Disponible après 8 mois de carences" : "Demander"}</Button>
          {d.prets.filter((p) => p.adhesionId === a.id).map((p) => { const r = totalRembourse(d, p.id); return <div key={p.id} className="border-t pt-2 text-sm"><p>{formatFCFA(p.montant)} sur {p.mois} mois · <b>{p.statut}</b> · remboursé {formatFCFA(r)} / reste {formatFCFA(Math.max(0, p.montant - r))}</p>
            {p.statut === "approuve" && <Button size="sm" variant="outline" disabled={!paiementDisponible} onClick={() => regler(Math.min(Math.ceil(p.montant / p.mois), p.montant - r), "remboursement_pret", p.id)}>Rembourser {formatFCFA(Math.min(Math.ceil(p.montant / p.mois), p.montant - r))}</Button>}</div>; })}
        </section>}
        {showPage("deces") && <section id="deces" className={carte}><h2 className="text-xl font-bold">Dossier décès</h2>
          <select className="w-full rounded border p-2" aria-label="Membre concerné" value={dec.membreId} onChange={(e) => setDec({ ...dec, membreId: e.target.value })}><option value="">Membre concerné</option>{a.membres.filter((m) => m.statut === "actif").map((m) => <option key={m.id} value={m.id}>{m.prenoms} {m.nom}</option>)}</select>
          <Input type="date" aria-label="Date du décès" value={dec.dateDeces} onChange={(e) => setDec({ ...dec, dateDeces: e.target.value })} />
          <Input placeholder="Déclarant" value={dec.declarant} onChange={(e) => setDec({ ...dec, declarant: e.target.value })} />
          <Input placeholder="Téléphone du déclarant" value={dec.telephoneDeclarant} onChange={(e) => setDec({ ...dec, telephoneDeclarant: e.target.value })} />
          <label className="block text-sm">Pièces justificatives (certificat de décès…)<Input type="file" multiple accept="image/*,application/pdf" onChange={(e) => setFichiers(Array.from(e.target.files ?? []))} /></label>
          <Button disabled={!dec.membreId || !dec.dateDeces} onClick={() => action(() => declarerDeces(d, { adhesionId: a.id, ...dec, fichiers }), "Dossier déposé.")}>Déposer le dossier</Button>
          {d.dossiers.filter((x) => x.adhesionId === a.id).map((x) => { const i = issueDossier(x, d); return <div key={x.id} className="border-t pt-2 text-sm">
            <p className="flex flex-wrap gap-1">{ETAPES.map((e) => <span key={e} className={`rounded-full px-2 ${ETAPES.indexOf(e) <= ETAPES.indexOf(x.etape) ? "bg-accent text-accent-foreground" : "bg-muted"}`}>{e}</span>)}{x.etape === "refuse" && <span className="rounded-full bg-destructive px-2 text-destructive-foreground">refusé</span>}</p>
            <p>{i.type === "assistance" ? `Assistance nette : ${formatFCFA(i.net)}` : i.raison}</p>
            {x.pieces.map((p) => <button key={p} className="mr-2 underline" onClick={() => ouvrirPiece(p, a.id)}>Pièce</button>)}</div>; })}
        </section>}
        {showPage("paiements") && <section id="paiements" className={carte}><h2 className="text-xl font-bold">Paiements</h2>
          {d.paiements.filter((p) => p.adhesionId === a.id).map((p) => <p key={p.id} className="text-sm">{new Date(p.date).toLocaleDateString("fr-FR")} · {p.type} · {formatFCFA(p.montant)}</p>)}
        </section>}
        {showPage("overview") && <section className="space-y-5 rounded-2xl border bg-white p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-lg font-bold text-[#10275a]">Situation de mon adhésion</h2><p className="text-sm text-slate-500">{a.numero} · {a.statut === "active" ? "Active" : a.statut === "attente_paiement" ? "En attente de paiement" : a.statut}</p></div><div className="rounded-xl bg-orange-50 px-4 py-3 text-right"><p className="text-[11px] font-semibold uppercase tracking-wide text-orange-800">Reste à régler</p><p className="text-xl font-extrabold tabular-nums text-[#10275a]">{formatFCFA(s.retardCarences + s.retardRecons)}</p></div></div>
          <div className="grid gap-3 md:grid-cols-3">
            <div className="rounded-xl border p-4"><h3 className="text-sm font-bold">Progression des carences</h3><div className="mt-4 flex items-center gap-4"><div className="grid h-24 w-24 shrink-0 place-items-center rounded-full" style={{background:`conic-gradient(#f97316 0 ${s.sits.length ? s.sits.reduce((n,x)=>n+x.moisPayes,0)/(s.sits.length*8)*100 : 0}%, #e2e8f0 0)`}}><div className="grid h-14 w-14 place-items-center rounded-full bg-white text-center"><b className="text-lg">{s.sits.length ? Math.round(s.sits.reduce((n,x)=>n+x.moisPayes,0)/(s.sits.length*8)*100) : 0}%</b></div></div><div className="text-xs text-slate-500"><p><b className="text-slate-800">{s.sits.reduce((n,x)=>n+x.moisPayes,0)}</b> échéances réglées</p><p className="mt-1">{s.sits.length*8} au total</p></div></div></div>
            <div className="rounded-xl border p-4"><h3 className="text-sm font-bold">Montants en attente</h3><div className="mt-4 space-y-4 text-xs"><div><div className="mb-1 flex justify-between"><span>Carences</span><b>{formatFCFA(s.retardCarences)}</b></div><div className="h-2 rounded-full bg-slate-100"><div className="h-2 rounded-full bg-orange-500" style={{width:`${Math.min(100,s.retardCarences/Math.max(1,s.retardCarences+s.retardRecons)*100)}%`}}/></div></div><div><div className="mb-1 flex justify-between"><span>Reconstitutions</span><b>{formatFCFA(s.retardRecons)}</b></div><div className="h-2 rounded-full bg-slate-100"><div className="h-2 rounded-full bg-[#10275a]" style={{width:`${Math.min(100,s.retardRecons/Math.max(1,s.retardCarences+s.retardRecons)*100)}%`}}/></div></div></div></div>
            <div className="rounded-xl border p-4"><h3 className="text-sm font-bold">Historique des paiements</h3><p className="mt-4 text-2xl font-extrabold tabular-nums text-[#10275a]">{formatFCFA(d.paiements.filter(p=>p.adhesionId===a.id).reduce((n,p)=>n+p.montant,0))}</p><p className="mt-1 text-xs text-slate-500">{d.paiements.filter(p=>p.adhesionId===a.id).length} opération(s) enregistrée(s)</p><Link to="/me/paiements" className="mt-2 inline-flex text-xs font-semibold text-orange-700 hover:underline">Consulter les paiements</Link></div>
          </div>
          <nav aria-label="Accès rapide aux services membres" className="grid grid-cols-2 gap-x-4 gap-y-1 border-t border-slate-100 pt-3 sm:grid-cols-3 lg:grid-cols-6">
            <Link to="/me/adhesion" className="flex min-w-0 items-center justify-between gap-2 border-b border-slate-100 py-2 text-xs font-semibold text-[#10275a] hover:text-orange-700"><span>Mon adhésion</span><span aria-hidden="true">↗</span></Link>
            <Link to="/me/carences" className="flex min-w-0 items-center justify-between gap-2 border-b border-slate-100 py-2 text-xs font-semibold text-[#10275a] hover:text-orange-700"><span>Carences</span><span className="tabular-nums text-slate-500">{s.retardCarences + s.retardRecons > 0 ? formatFCFA(s.retardCarences + s.retardRecons) : "À jour"}</span></Link>
            <Link to="/me/prets" className="flex min-w-0 items-center justify-between gap-2 border-b border-slate-100 py-2 text-xs font-semibold text-[#10275a] hover:text-orange-700"><span>Prêts</span><span className="tabular-nums text-slate-500">{d.prets.filter((p) => p.statut === "demande").length} en cours</span></Link>
            <Link to="/me/deces" className="flex min-w-0 items-center justify-between gap-2 border-b border-slate-100 py-2 text-xs font-semibold text-[#10275a] hover:text-orange-700"><span>Déclarer un décès</span><span className="tabular-nums text-slate-500">{d.dossiers.filter((x) => x.etape === "soumis" || x.etape === "verification").length} dossier(s)</span></Link>
            <Link to="/me/paiements" className="col-span-2 flex min-w-0 items-center justify-between gap-2 rounded-lg bg-[#10275a] px-3 py-2.5 text-xs font-bold text-white hover:bg-[#183a78] sm:col-span-1 lg:col-span-2"><span>Paiements · Régler maintenant</span><span aria-hidden="true">↗</span></Link>
          </nav>
        </section>}
      </div></MemberAppLayout>);
}
