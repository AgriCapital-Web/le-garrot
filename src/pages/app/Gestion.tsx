import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { ScanLine, Search } from "lucide-react";
import MemberScanner from "@/components/MemberScanner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { BureauAppLayout } from "@/components/app/AppLayout";
import { formatFCFA, lienWhatsApp, lienSMS } from "@/lib/mutuelle";
import { useDataQuery, useRafraichir, situationAdhesion, issueDossier, avancerDossier, majPret, noterRelance, ouvrirPiece, remplacerMembre, archiverAdhesion, retirerMembre, type Dossier, type EtapeDossier } from "@/lib/store";

import { televerserDocument, telechargerDocument } from "@/lib/storage";
import { useAuth } from "@/lib/auth";
import { GestionDonnees } from "@/components/app/GestionDonnees";
import { neon } from "@/integrations/neon/client";

type NotificationAdmin = { id: string; titre: string; message: string; type: string; lu: boolean; created_at: string; delivery_status: string; delivery_channel: string; sent_at: string | null };
type OperationAdmin = { id: string; entite: string; entite_id: string; action: string; motif: string; details: Record<string, unknown>; created_at: string };

export default function Gestion() {
  const { user, estBureau, roles, permissions } = useAuth(); const q = useDataQuery(user?.id, estBureau); const raf = useRafraichir();
  const location = useLocation();
  const routeModules: Record<string,string> = { "/be":"overview", "/be/adhesions":"adhesions", "/be/adherents":"members", "/be/paiements":"payments", "/be/deces":"deaths", "/be/prets":"loans", "/be/relances":"contributions", "/be/notifications":"notifications", "/be/comptes":"users" };
  const activeModule = routeModules[location.pathname] || "overview";
  const showModule = (module: string) => activeModule === module;
  const estSuperAdmin = roles.includes("super_admin");
  const can = (permission: string) => estSuperAdmin || permissions.includes(permission);
  const modulePermission: Record<string,string> = { overview:"dashboard.view", adhesions:"adhesions.view", members:"members.view", payments:"payments.view", notifications:"communication.view", users:"users.view", contributions:"contributions.manage", deaths:"deaths.view", loans:"loans.view" };
  const moduleTitle: Record<string,string> = { overview:"Tableau de bord", adhesions:"Gestion des adhésions", members:"Registre des membres", payments:"Suivi des paiements", notifications:"Notifications", users:"Utilisateurs et accès", contributions:"Relances et cotisations", deaths:"Dossiers décès", loans:"Gestion des prêts" };
  const [msg, setMsg] = useState("");
  const [rempl, setRempl] = useState<Record<string, { nom: string; prenoms: string; dateNaissance: string }>>({});
  const [scanOpen, setScanOpen] = useState(false);
  const [rechercheMembre, setRechercheMembre] = useState("");
  const [membreSelectionne, setMembreSelectionne] = useState("");
  const [notifications, setNotifications] = useState<NotificationAdmin[]>([]);
  const [operations, setOperations] = useState<OperationAdmin[]>([]);
  const [rechercheRegistreMembres, setRechercheRegistreMembres] = useState("");
  const [rechercheRegistreAdhesions, setRechercheRegistreAdhesions] = useState("");
  const [ficheRegistreMembre, setFicheRegistreMembre] = useState("");
  const [ficheRegistreAdhesion, setFicheRegistreAdhesion] = useState("");
  const d = q.data;
  useEffect(() => {
    if (!estBureau) return;
    let actif = true;
    const chargerModules = async () => {
      const [notificationsResult, operationsResult] = await Promise.all([
        neon.from("notifications").select("id,titre,message,type,lu,created_at,delivery_status,delivery_channel,sent_at").order("created_at", { ascending: false }).limit(20),
        neon.from("journal_operations").select("id,entite,entite_id,action,motif,details,created_at").order("created_at", { ascending: false }).limit(20),
      ]);
      if (!actif) return;
      if (!notificationsResult.error) setNotifications(notificationsResult.data ?? []);
      if (!operationsResult.error) setOperations((operationsResult.data ?? []) as OperationAdmin[]);
    };
    void chargerModules();
    return () => { actif = false; };
  }, [estBureau, q.dataUpdatedAt]);
if (q.isLoading) return <BureauAppLayout><p className="p-10 text-center">Chargement…</p></BureauAppLayout>;
  if (q.error || !d) return <BureauAppLayout><div className="mx-auto grid min-h-[65vh] max-w-xl place-items-center px-5"><div className="w-full rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm"><div className="mx-auto h-8 w-8 animate-spin rounded-full border-2 border-slate-200 border-t-orange-500"/><p className="mt-4 text-sm font-semibold text-[#10275a]">Synchronisation des données du Bureau Exécutif…</p><p className="mt-1 text-xs text-slate-500">Le tableau se met à jour automatiquement.</p><Button className="mt-4" size="sm" variant="outline" onClick={() => void q.refetch()}>Actualiser</Button></div></div></BureauAppLayout>;
  if (modulePermission[activeModule] && !can(modulePermission[activeModule])) return <BureauAppLayout><div className="mx-auto max-w-2xl p-8"><h1 className="text-xl font-bold">Accès non autorisé</h1><p className="mt-2 text-sm text-slate-600">Votre rôle ne permet pas d’accéder à ce module.</p></div></BureauAppLayout>;
  const act = async (f: () => Promise<unknown>) => { setMsg(""); try { await f(); setMsg("Enregistré."); raf(); } catch (x) { setMsg((x as Error).message); } };
  const av = (x: Dossier, e: EtapeDossier) => act(() => avancerDossier(x, e));
  const traiterAdhesion = async (a: (typeof d.adhesions)[number], decision: "valide" | "refuse") => {
    const note = decision === "refuse" ? window.prompt("Motif du refus (obligatoire) :") : "";
    if (decision === "refuse" && !note?.trim()) throw new Error("Le motif du refus est obligatoire.");
    let objectKey: string | null = null;
    let fileName: string | null = null;
    if (decision === "valide") {
      const { data: photoDocument, error: photoError } = await neon.from("adhesion_documents").select("object_key").eq("adhesion_id", a.id).eq("document_type", "photo_tuteur").maybeSingle();
      if (photoError) throw photoError;
      if (!photoDocument?.object_key) throw new Error("La photo de l’adhérent est introuvable dans le dossier.");
      const photoBlob = await telechargerDocument(a.id, "pieces-adhesion", photoDocument.object_key);
      const { genererFicheAdhesionPdf, blobVersDataUrl } = await import("@/lib/adhesionPdf");
      const photoDataUrl = await blobVersDataUrl(photoBlob);
      const { data: signatureDocument, error: signatureError } = await neon.from("adhesion_documents").select("object_key").eq("adhesion_id", a.id).eq("document_type", "signature_demandeur").maybeSingle();
      if (signatureError) throw signatureError;
      const signatureDataUrl = signatureDocument?.object_key
        ? await blobVersDataUrl(await telechargerDocument(a.id, "pieces-adhesion", signatureDocument.object_key))
        : undefined;
      const pdf = await genererFicheAdhesionPdf({
        numero: a.numero, formule: a.formule, statut: "valide", photoDataUrl, signatureDataUrl,
        dateDemande: new Date(a.createdAt).toLocaleDateString("fr-FR"),
        tuteur: { nom: a.nom, prenoms: a.prenoms, adresse: a.adresse ?? a.commune, email: a.email, whatsapp: a.whatsapp, secondaire: a.telephoneSecondaire, typePiece: a.tuteurTypePiece, numeroPiece: a.tuteurNumeroPiece, departement: a.departement, paysResidence: a.paysResidence },
        membres: a.membres.filter((m) => m.lien !== "Tuteur").map((m) => ({ nomComplet: [m.prenoms, m.nom].filter(Boolean).join(" "), typePiece: m.typePiece, numeroPiece: m.numeroPiece, verifyUrl: "/verify/" + m.id })),
        ayantDroit: { nomComplet: a.ayantDroitNom ?? "", filiation: a.ayantDroitFiliation, adresse: a.ayantDroitAdresse ?? "", whatsapp: a.ayantDroitWhatsapp ?? "", secondaire: a.ayantDroitSecondaire, email: a.ayantDroitEmail },
      }, true);
      fileName = "Fiche-adhesion-" + a.numero + ".pdf";
      objectKey = await televerserDocument(a.id, "pieces-adhesion", new File([pdf], fileName, { type: "application/pdf" }));
    }
    const { error } = await neon.rpc("valider_adhesion", { _adhesion_id: a.id, _decision: decision, _note: note ?? "", _object_key: objectKey, _file_name: fileName });
    if (error) throw error;
    raf();
  };
  const retards = d.adhesions.map((a) => ({ a, s: situationAdhesion(a, d) })).filter((x) => x.a.statut === "active" && !x.s.aJour);
  const lignesRegistreMembres = d.adhesions.flatMap((a) => a.membres.map((m) => ({ a, m }))).filter(({ a, m }) => [m.id, m.nom, m.prenoms, m.statut, m.lien, a.numero, a.telephone, a.formule].join(" ").toLocaleLowerCase("fr").includes(rechercheRegistreMembres.toLocaleLowerCase("fr"))).slice(0, 200);
  const lignesRegistreAdhesions = d.adhesions.filter((a) => [a.numero, a.nom, a.prenoms, a.telephone, a.formule, a.statut, a.validationStatut].join(" ").toLocaleLowerCase("fr").includes(rechercheRegistreAdhesions.toLocaleLowerCase("fr"))).slice(0, 200);
  const ficheMembreActive = lignesRegistreMembres.find(({ m }) => m.id === ficheRegistreMembre);
  const ficheAdhesionActive = d.adhesions.find((a) => a.id === ficheRegistreAdhesion);
  const carte = "rounded-2xl border bg-card p-4 space-y-2";
  return (
    <BureauAppLayout><div className="border-b bg-white px-6 py-3"><h1 className="text-xl font-bold">{moduleTitle[activeModule] || "Bureau Exécutif"}</h1>{activeModule === "overview" && <p className="mt-1 text-xs font-medium text-slate-500">{d.adhesions.filter((a) => a.statut !== "archivee").length} membres · {retards.length} en retard · {d.dossiers.length} dossiers décès</p>}{msg && <p role="status" className="mt-2 rounded-lg bg-secondary px-3 py-2 text-xs font-semibold">{msg}</p>}</div>
      <div className="container space-y-4 py-5">
        {can("dashboard.view") && showModule("overview") && (
        <section id="overview" className="grid gap-3 xl:h-[calc(100dvh-172px)] xl:min-h-0 xl:grid-rows-[auto_minmax(0,1fr)]">
          <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
            {[
              { label: "Adhésions actives", value: d.adhesions.filter(a => a.statut === "active").length, href: "/be/adhesions" },
              { label: "Demandes à valider", value: d.adhesions.filter(a => a.validationStatut === "en_attente" && a.statut === "attente_paiement").length, href: "/be/adhesions" },
              { label: "Membres actifs", value: d.adhesions.reduce((n,a) => n + (a.statut === "active" ? a.membres.filter(m => m.statut === "actif").length : 0), 0), href: "/be/adherents" },
              { label: "Retards", value: formatFCFA(retards.reduce((n,x) => n + x.s.retardCarences + x.s.retardRecons, 0)), href: "/be/relances" },
              { label: "Dossiers décès", value: d.dossiers.filter(x => x.etape === "soumis" || x.etape === "verification").length, href: "/be/deces" },
              { label: "Prêts à examiner", value: d.prets.filter(p => p.statut === "demande").length, href: "/be/prets" },
              { label: "Total encaissé", value: formatFCFA(d.paiements.reduce((n,p) => n + p.montant, 0)), href: "/be/paiements" },
              { label: "Notifications non lues", value: notifications.filter(n => !n.lu).length, href: "/be/notifications" },
            ].map((item) => <a key={item.label} href={item.href} className="min-w-0 rounded-xl border border-slate-200 bg-white px-3 py-2.5 transition hover:border-orange-300 hover:shadow-sm"><p className="truncate text-[10px] font-semibold text-slate-500 sm:text-xs">{item.label}</p><p className="mt-1 truncate text-lg font-extrabold tabular-nums text-[#10275a] sm:text-xl">{item.value}</p></a>)}
            <div className="col-span-full flex min-w-0 items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs"><b className="shrink-0 text-[#10275a]">Journal des opérations</b><span className="truncate text-slate-500">{operations.length} opération(s) récente(s){operations[0] ? " · " + operations[0].action + " — " + operations[0].motif : ""}</span></div>
          </div>
          <div className="grid min-h-0 gap-3 xl:grid-cols-2">
            <section className="flex min-h-[320px] min-w-0 flex-col overflow-hidden rounded-xl border border-slate-200 bg-white xl:min-h-0">
              <header className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 p-3"><h2 className="text-sm font-extrabold text-[#10275a]">Registre des membres</h2><div className="relative w-full sm:max-w-[230px]"><Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"/><Input value={rechercheRegistreMembres} onChange={e=>setRechercheRegistreMembres(e.target.value)} placeholder="Nom, ID, dossier, téléphone…" className="h-8 pl-8 text-xs"/></div></header>
              <div className="min-h-0 flex-1 overflow-auto">
                <table className="w-full text-left text-xs">
                  <thead className="sticky top-0 z-10 bg-slate-50 text-[10px] uppercase tracking-wide text-slate-500"><tr><th className="px-3 py-2">Membre</th><th className="px-2 py-2">Dossier</th><th className="px-2 py-2">Statut</th></tr></thead>
                  <tbody className="divide-y divide-slate-100">{lignesRegistreMembres.map(({a,m})=><tr key={m.id} className={ficheRegistreMembre===m.id?"bg-orange-50/60":"hover:bg-slate-50"}><td className="px-3 py-2"><button type="button" onClick={()=>setFicheRegistreMembre(ficheRegistreMembre===m.id?"":m.id)} className="text-left font-semibold text-[#10275a] hover:text-orange-600">{m.prenoms} {m.nom}</button><p className="text-[10px] text-slate-400">{m.lien||"Membre"} · {m.id.slice(0,8).toUpperCase()}</p></td><td className="px-2 py-2 whitespace-nowrap text-slate-600">{a.numero}</td><td className="px-2 py-2"><span className="rounded-full bg-slate-100 px-2 py-1 text-[10px]">{m.statut}</span></td></tr>)}</tbody>
                </table>
                {lignesRegistreMembres.length===0&&<p className="p-5 text-center text-xs text-slate-400">Aucun membre correspondant.</p>}
              </div>
              {ficheMembreActive&&<div className="max-h-40 overflow-y-auto border-t border-orange-100 bg-orange-50/50 p-3 text-[11px]"><div className="flex items-center justify-between gap-2"><b className="text-[#10275a]">Fiche membre · {ficheMembreActive.m.prenoms} {ficheMembreActive.m.nom}</b><button type="button" onClick={()=>setFicheRegistreMembre("")} className="text-slate-500">Fermer</button></div><div className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1.5 text-slate-600 lg:grid-cols-3"><span>ID : {ficheMembreActive.m.id}</span><span>Statut : {ficheMembreActive.m.statut}</span><span>Lien : {ficheMembreActive.m.lien||"—"}</span><span>Naissance : {ficheMembreActive.m.dateNaissance ? new Date(ficheMembreActive.m.dateNaissance).toLocaleDateString("fr-FR") : "—"}</span><span>Pièce : {ficheMembreActive.m.typePiece||"—"} · {ficheMembreActive.m.numeroPiece||"—"}</span><span>Inscrit le : {ficheMembreActive.m.inscritLe ? new Date(ficheMembreActive.m.inscritLe).toLocaleDateString("fr-FR") : "—"}</span><span>Carence depuis : {ficheMembreActive.m.carenceDebut ? new Date(ficheMembreActive.m.carenceDebut).toLocaleDateString("fr-FR") : "—"}</span><span>Carences réglées : {ficheMembreActive.m.carencesPayees}</span><span>Dossier : {ficheMembreActive.a.numero} · {ficheMembreActive.a.statut}</span><span>Tuteur : {ficheMembreActive.a.prenoms} {ficheMembreActive.a.nom}</span><span>Téléphone : {ficheMembreActive.a.telephone}</span><span>WhatsApp : {ficheMembreActive.a.whatsapp||"—"}</span><span>Secondaire : {ficheMembreActive.a.telephoneSecondaire||"—"}</span><span>E-mail : {ficheMembreActive.a.email||"—"}</span><span>Adresse : {ficheMembreActive.a.adresse||ficheMembreActive.a.commune}</span><span>Résidence : {ficheMembreActive.a.residenceType==="diaspora" ? ficheMembreActive.a.paysResidence : "Côte d’Ivoire · "+(ficheMembreActive.a.departement||"—")}</span><span>Formule : {ficheMembreActive.a.formule}</span><span>Pièce tuteur : {ficheMembreActive.a.tuteurTypePiece||"—"} · {ficheMembreActive.a.tuteurNumeroPiece||"—"}</span><span>Ayant droit : {ficheMembreActive.a.ayantDroitNom||"—"} · {ficheMembreActive.a.ayantDroitFiliation||"—"}</span><span>Contact ayant droit : {ficheMembreActive.a.ayantDroitWhatsapp||"—"} · {ficheMembreActive.a.ayantDroitSecondaire||"—"}</span><span>Adresse ayant droit : {ficheMembreActive.a.ayantDroitAdresse||"—"}</span><span>E-mail ayant droit : {ficheMembreActive.a.ayantDroitEmail||"—"}</span></div></div>}
            </section>
            <section className="flex min-h-[320px] min-w-0 flex-col overflow-hidden rounded-xl border border-slate-200 bg-white xl:min-h-0">
              <header className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 p-3"><h2 className="text-sm font-extrabold text-[#10275a]">Registre des adhésions</h2><div className="relative w-full sm:max-w-[230px]"><Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"/><Input value={rechercheRegistreAdhesions} onChange={e=>setRechercheRegistreAdhesions(e.target.value)} placeholder="N° dossier, tuteur, statut…" className="h-8 pl-8 text-xs"/></div></header>
              <div className="min-h-0 flex-1 overflow-auto">
                <table className="w-full text-left text-xs">
                  <thead className="sticky top-0 z-10 bg-slate-50 text-[10px] uppercase tracking-wide text-slate-500"><tr><th className="px-3 py-2">Dossier / tuteur</th><th className="px-2 py-2">Formule</th><th className="px-2 py-2">Statut</th></tr></thead>
                  <tbody className="divide-y divide-slate-100">{lignesRegistreAdhesions.map(a=><tr key={a.id} className={ficheRegistreAdhesion===a.id?"bg-orange-50/60":"hover:bg-slate-50"}><td className="px-3 py-2"><button type="button" onClick={()=>setFicheRegistreAdhesion(ficheRegistreAdhesion===a.id?"":a.id)} className="text-left font-semibold text-[#10275a] hover:text-orange-600">{a.numero} · {a.prenoms} {a.nom}</button><p className="text-[10px] text-slate-400">{a.telephone} · {a.membres.length} personne(s)</p></td><td className="px-2 py-2 text-slate-600">{a.formule}</td><td className="px-2 py-2"><span className="rounded-full bg-slate-100 px-2 py-1 text-[10px]">{a.statut}</span></td></tr>)}</tbody>
                </table>
                {lignesRegistreAdhesions.length===0&&<p className="p-5 text-center text-xs text-slate-400">Aucune adhésion correspondante.</p>}
              </div>
              {ficheAdhesionActive&&<div className="max-h-40 overflow-y-auto border-t border-orange-100 bg-orange-50/50 p-3 text-[11px]"><div className="flex items-center justify-between gap-2"><b className="text-[#10275a]">Fiche adhésion · {ficheAdhesionActive.numero}</b><button type="button" onClick={()=>setFicheRegistreAdhesion("")} className="text-slate-500">Fermer</button></div><div className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1.5 text-slate-600 lg:grid-cols-3"><span>Tuteur : {ficheAdhesionActive.prenoms} {ficheAdhesionActive.nom}</span><span>Téléphone : {ficheAdhesionActive.telephone}</span><span>WhatsApp : {ficheAdhesionActive.whatsapp||"—"}</span><span>Secondaire : {ficheAdhesionActive.telephoneSecondaire||"—"}</span><span>E-mail : {ficheAdhesionActive.email||"—"}</span><span>Formule : {ficheAdhesionActive.formule}</span><span>Effectif : {ficheAdhesionActive.effectifTotal ?? ficheAdhesionActive.membres.length}</span><span>Droit d’adhésion : {ficheAdhesionActive.montantAdhesion != null ? formatFCFA(ficheAdhesionActive.montantAdhesion) : "—"}</span><span>Carences : {ficheAdhesionActive.montantCarences != null ? formatFCFA(ficheAdhesionActive.montantCarences) : "—"}</span><span>Statut : {ficheAdhesionActive.statut}</span><span>Validation : {ficheAdhesionActive.validationStatut||"—"}</span><span>Création : {new Date(ficheAdhesionActive.createdAt).toLocaleDateString("fr-FR")}</span><span>Adresse : {ficheAdhesionActive.adresse||ficheAdhesionActive.commune}</span><span>Résidence : {ficheAdhesionActive.residenceType==="diaspora" ? ficheAdhesionActive.paysResidence : "Côte d’Ivoire · "+(ficheAdhesionActive.departement||"—")}</span><span>Pièce tuteur : {ficheAdhesionActive.tuteurTypePiece||"—"} · {ficheAdhesionActive.tuteurNumeroPiece||"—"}</span><span>Ayant droit : {ficheAdhesionActive.ayantDroitNom||"—"} · {ficheAdhesionActive.ayantDroitFiliation||"—"}</span><span>Contact ayant droit : {ficheAdhesionActive.ayantDroitWhatsapp||"—"} · {ficheAdhesionActive.ayantDroitSecondaire||"—"}</span><span>Adresse ayant droit : {ficheAdhesionActive.ayantDroitAdresse||"—"}</span><span>E-mail ayant droit : {ficheAdhesionActive.ayantDroitEmail||"—"}</span><span className="col-span-2 lg:col-span-3">Personnes du dossier : {ficheAdhesionActive.membres.map(m=>[m.prenoms,m.nom].filter(Boolean).join(" ")).join(" · ")}</span></div></div>}
            </section>
          </div>
        </section>
      )}
        </div>
      <div className={activeModule === "members" ? "container py-4 space-y-3" : "hidden"}>{can("members.view") && showModule("members") && (
        <section id="recherche" className="scroll-mt-24 rounded-2xl border bg-card p-4"><div className="flex flex-wrap items-center gap-2"><div className="relative min-w-0 flex-1"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"/><Input className="pl-9" placeholder="Rechercher un membre, numéro ou ID" value={rechercheMembre} onChange={(e) => setRechercheMembre(e.target.value)}/></div><Button type="button" onClick={() => setScanOpen(true)} aria-label="Scanner un membre"><ScanLine className="h-4 w-4 sm:mr-2"/><span className="hidden sm:inline">Scanner un membre</span></Button></div>{rechercheMembre && <div className="mt-2 divide-y rounded-lg border">{d.adhesions.flatMap((a) => a.membres.map((m) => ({m,a}))).filter(({m,a}) => [m.id,a.numero,m.nom,m.prenoms,a.telephone].join(" ").toLocaleLowerCase("fr").includes(rechercheMembre.toLocaleLowerCase("fr"))).slice(0,8).map(({m,a})=><button type="button" key={m.id} className="flex w-full items-center justify-between gap-3 p-3 text-left hover:bg-muted" onClick={() => setMembreSelectionne(m.id)}><span className="font-semibold">{m.prenoms} {m.nom}</span><span className="text-xs text-muted-foreground">{a.numero} · {m.id.slice(0,8).toUpperCase()}</span></button>)}</div>}{(() => { const row=d.adhesions.flatMap((a) => a.membres.map((m) => ({m,a}))).find(({m})=>m.id===membreSelectionne); return row ? <article className="mt-4 rounded-xl border bg-secondary/40 p-4"><div className="flex flex-wrap items-start justify-between gap-2"><div><p className="text-xs font-bold uppercase tracking-wide text-accent">Fiche membre</p><h3 className="text-lg font-bold">{row.m.prenoms} {row.m.nom}</h3><p className="text-sm text-muted-foreground">{row.a.numero} · ID {row.m.id}</p></div><Button type="button" size="sm" variant="outline" onClick={() => window.open(`/verify/${row.m.id}`, "_blank", "noopener,noreferrer")}>Fiche publique</Button></div><div className="mt-3 grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-3"><p><b>Pièce :</b> {row.m.typePiece ?? "—"} · {row.m.numeroPiece ?? "—"}</p><p><b>Statut :</b> {row.m.statut}</p><p><b>Adhérent principal :</b> {row.a.prenoms} {row.a.nom}</p><p><b>Téléphone :</b> {row.a.telephone}</p><p><b>Adresse :</b> {row.a.adresse || row.a.commune}</p><p><b>Résidence :</b> {row.a.residenceType === "diaspora" ? row.a.paysResidence : `Côte d’Ivoire · ${row.a.departement || "—"}`}</p><p><b>Ayant droit :</b> {row.a.ayantDroitNom || "—"}</p><p><b>Contact ayant droit :</b> {row.a.ayantDroitWhatsapp || "—"}</p><p><b>Adresse ayant droit :</b> {row.a.ayantDroitAdresse || "—"}</p><p><b>Téléphone secondaire ayant droit :</b> {row.a.ayantDroitSecondaire || "—"}</p><p><b>Filiation ayant droit :</b> {row.a.ayantDroitFiliation || "—"}</p><p><b>E-mail adhérent :</b> {row.a.email || "—"}</p><p><b>Téléphone secondaire adhérent :</b> {row.a.telephoneSecondaire || "—"}</p><p><b>Pièce du tuteur :</b> {row.a.tuteurTypePiece || "—"} · {row.a.tuteurNumeroPiece || "—"}</p><p><b>Formule :</b> {row.a.formule}</p><p><b>Validation :</b> {row.a.validationStatut}</p></div>{row.a.statut === "attente_paiement" && row.m.lien !== "Tuteur" && row.m.statut === "actif" && <Button type="button" size="sm" variant="destructive" className="mt-4" disabled={!can("members.update")} onClick={() => { const raison = window.prompt("Motif du retrait (obligatoire) :"); if (!raison?.trim()) return; if (!window.confirm("Retirer cette personne du dossier ? L’historique sera conservé.")) return; void act(() => retirerMembre(row.m.id, raison.trim())); }}>Retirer du dossier</Button>}</article> : null; })()}<MemberScanner open={scanOpen} onClose={() => setScanOpen(false)} onResult={(value) => { setScanOpen(false); if (value === "CAMERA_UNAVAILABLE") { setMsg("La caméra n’est pas accessible sur cet appareil."); return; } const id=value.match(/[0-9a-f]{8}-[0-9a-f-]{27,}/i)?.[0] ?? value.trim(); setMembreSelectionne(id); const row=d.adhesions.flatMap((a)=>a.membres.map((m)=>({m}))).find(({m})=>m.id===id); if(row) setRechercheMembre([row.m.prenoms,row.m.nom].filter(Boolean).join(" ")); }}/></section>
      )}</div>
      <div className={activeModule === "adhesions" ? "container pb-4" : "hidden"}>{can("adhesions.view") && showModule("adhesions") && (
        <section id="adhesions" className={carte}>
        <h2 className="text-lg font-bold">Demandes d’adhésion à traiter</h2>
        {d.adhesions.filter((a) => a.validationStatut === "en_attente" && a.statut === "attente_paiement").length === 0
          ? <p className="text-sm text-muted-foreground">Aucune demande en attente.</p>
          : d.adhesions.filter((a) => a.validationStatut === "en_attente" && a.statut === "attente_paiement").map((a) => <div key={a.id} className="flex flex-wrap items-center gap-3 border-t pt-3">
            <div className="min-w-0 flex-1"><b>{a.numero} · {a.prenoms} {a.nom}</b><p className="text-sm text-muted-foreground">{a.telephone} · {a.formule} · {a.effectifTotal ?? a.membres.length} personne(s), tuteur compris</p></div>
            <Button size="sm" onClick={() => act(() => traiterAdhesion(a, "valide"))} disabled={!can("adhesions.validate")}>Valider et générer la fiche PDF</Button>
            <Button size="sm" variant="outline" onClick={() => act(() => traiterAdhesion(a, "refuse"))} disabled={!can("adhesions.validate")}>Refuser</Button><Button size="sm" variant="ghost" disabled={!can("adhesions.update")} onClick={() => { const raison = window.prompt("Motif de l’archivage (obligatoire) :"); if (!raison?.trim()) return; if (!window.confirm("Archiver cette demande ? Elle restera consultable dans les archives.")) return; void act(() => archiverAdhesion(a.id, raison.trim())); }}>Archiver</Button>
          </div>)}
      </section>
      )}</div>
      <div className={activeModule === "adhesions" || activeModule === "payments" ? "container pb-4" : "hidden"}>
        {can("adhesions.view") && showModule("adhesions") && (
        <section id="archives" className={carte}>
        <h2 className="text-lg font-bold">Demandes archivées</h2>
        {d.adhesions.filter((a) => a.statut === "archivee").length === 0 ? <p className="text-sm text-muted-foreground">Aucune demande archivée.</p> : d.adhesions.filter((a) => a.statut === "archivee").map((a) => <div key={a.id} className="flex flex-wrap items-center justify-between gap-3 border-t pt-3"><div><b>{a.numero} · {a.prenoms} {a.nom}</b><p className="text-sm text-muted-foreground">{a.archiveReason || "Motif non renseigné"} · {a.archiveAt ? new Date(a.archiveAt).toLocaleDateString("fr-FR") : ""}</p></div><span className="rounded-full bg-secondary px-3 py-1 text-xs">Archivée</span></div>)}
      </section>
      )}
      {can("payments.view") && showModule("payments") && (
        <section id="paiements" className="scroll-mt-24 rounded-2xl border bg-card p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-xl font-bold">Historique des paiements</h2>
            <p className="font-semibold tabular-nums">{formatFCFA(d.paiements.reduce((n, p) => n + p.montant, 0))} enregistrés</p>
          </div>
          {d.paiements.length === 0 ? <p className="mt-3 text-sm text-muted-foreground">Aucun paiement enregistré.</p> : (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[680px] text-left text-sm">
                <thead><tr className="border-b text-muted-foreground"><th className="py-2 pr-3">Date</th><th className="py-2 pr-3">Adhérent</th><th className="py-2 pr-3">Référence</th><th className="py-2 pr-3">Type</th><th className="py-2 text-right">Montant</th></tr></thead>
                <tbody>{d.paiements.map((p) => {
                  const a = d.adhesions.find((x) => x.id === p.adhesionId);
                  return <tr key={p.id} className="border-b last:border-0">
                    <td className="py-3 pr-3 whitespace-nowrap">{new Date(p.date).toLocaleDateString("fr-FR")}</td>
                    <td className="py-3 pr-3">{a ? a.numero + " · " + a.prenoms + " " + a.nom : "Adhérent introuvable"}</td>
                    <td className="py-3 pr-3 font-mono text-xs">{p.ref}</td>
                    <td className="py-3 pr-3">{p.type.replace(/_/g, " ")}</td>
                    <td className="py-3 text-right font-semibold tabular-nums">{formatFCFA(p.montant)}</td>
                  </tr>;
                })}</tbody>
              </table>
            </div>
          )}
        </section>
      )}
      </div>
      <div className={activeModule === "notifications" || activeModule === "users" ? "container grid gap-4 pb-4 lg:grid-cols-2" : "hidden"}>
        {can("communication.view") && showModule("notifications") && (
        <section id="notifications" className="scroll-mt-24 rounded-2xl border bg-card p-6">
          <div className="flex items-center justify-between gap-3"><h2 className="text-xl font-bold">Notifications envoyées et reçues</h2><span className="text-xs text-muted-foreground">{notifications.length} récentes</span></div>
          {notifications.length === 0 ? <p className="mt-3 text-sm text-muted-foreground">Aucune notification enregistrée.</p> : (
            <div className="mt-3 divide-y">
              {notifications.map((n) => <article key={n.id} className="py-3">
                <div className="flex flex-wrap items-center justify-between gap-2"><p className="font-semibold">{n.titre}</p><span className="rounded-full bg-secondary px-2 py-1 text-xs">{n.delivery_channel || "—"} · {n.delivery_status || "—"}</span></div>
                <p className="mt-1 text-sm text-muted-foreground">{n.message}</p>
                <p className="mt-1 text-xs text-muted-foreground">{new Date(n.created_at).toLocaleString("fr-FR")}{n.sent_at ? " · Envoyée le " + new Date(n.sent_at).toLocaleString("fr-FR") : ""}</p>
              </article>)}
            </div>
          )}
        </section>
      )}
        {can("users.view") && showModule("users") && (
        <section id="acces" className="scroll-mt-24 rounded-2xl border bg-card p-6">
          <h2 className="text-xl font-bold">Utilisateurs et accès</h2>
          <p className="mt-1 text-sm text-muted-foreground">Les rôles déterminent les modules visibles et les opérations autorisées pour chaque compte.</p>
          {estSuperAdmin
            ? <a href="/be/roles" className="mt-4 inline-flex items-center rounded-lg bg-[#10275a] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#183a79]">Ouvrir la gestion des rôles et des accès</a>
            : <p className="mt-3 text-sm text-muted-foreground">Votre rôle ne permet pas de gérer les comptes.</p>}
        </section>
      )}
      </div>
      <div className={activeModule === "contributions" || activeModule === "deaths" || activeModule === "loans" ? "container grid gap-4 pb-4 lg:grid-cols-2" : "hidden"}>
        {can("contributions.manage") && showModule("contributions") && (
        <section id="relances" className={carte}><h2 className="text-xl font-bold">Relances cotisations</h2>
          {retards.length === 0 && <p className="text-muted-foreground">Aucun retard.</p>}
          {retards.map(({ a, s }) => { const msg = `Bonjour ${a.prenoms}, LE GARROT vous rappelle un retard de ${formatFCFA(s.retardCarences + s.retardRecons)} (dossier ${a.numero}). Merci de régulariser.`; const n = d.relances.filter((r) => r.adhesionId === a.id).length; return (
            <div key={a.id} className="flex flex-wrap items-center gap-2"><span className="flex-1">{a.numero} {a.nom} · {formatFCFA(s.retardCarences + s.retardRecons)} {n > 0 && <small className="text-muted-foreground">({n} relance{n > 1 ? "s" : ""})</small>}</span>
              <Button asChild size="sm" onClick={() => act(() => noterRelance({ adhesionId: a.id, canal: "whatsapp", motif: msg }))}><a href={lienWhatsApp(a.whatsapp || a.telephone, msg)} target="_blank" rel="noreferrer">WhatsApp</a></Button>
              <Button asChild size="sm" variant="outline" onClick={() => act(() => noterRelance({ adhesionId: a.id, canal: "sms", motif: msg }))}><a href={lienSMS(a.telephone, msg)}>SMS</a></Button></div>); })}
        </section>
      )}
        {can("deaths.view") && showModule("deaths") && (
        <section id="deces" className={carte}><h2 className="text-xl font-bold">Dossiers décès</h2>
          <p className="text-sm text-muted-foreground">La validation d’un décès déclenche automatiquement les reconstitutions dues par les tuteurs ayant terminé leur carence.</p>
          {d.dossiers.map((x) => { const a = d.adhesions.find((y) => y.id === x.adhesionId); const m = a?.membres.find((y) => y.id === x.membreId); const i = issueDossier(x, d); const r = rempl[x.id] ?? { nom: "", prenoms: "", dateNaissance: "" }; return (
            <div key={x.id} className="space-y-1 border-t pt-2"><p>{a?.numero} · {m?.prenoms} {m?.nom} · <b>{x.etape}</b> · {i.type === "assistance" ? `net ${formatFCFA(i.net)}` : i.raison}</p>
              {x.pieces.map((p) => <button key={p} className="mr-2 text-sm underline" onClick={() => ouvrirPiece(p, x.adhesionId)}>Pièce</button>)}
              <div className="flex flex-wrap gap-2">
                {x.etape === "soumis" && can("deaths.manage") && <Button size="sm" onClick={() => av(x, "verification")}>Vérifier</Button>}
                {x.etape === "verification" && can("deaths.manage") && <><Button size="sm" onClick={() => av(x, "valide")}>Valider</Button><Button size="sm" variant="outline" onClick={() => av(x, "refuse")}>Refuser</Button></>}
                {x.etape === "valide" && i.type === "assistance" && can("deaths.manage") && <><Button size="sm" onClick={() => av(x, "paye")}>Marquer payé</Button></>}
              </div>
              {(x.etape === "valide" || x.etape === "paye") && i.type === "remplacement" && m && m.statut !== "remplace" && a && can("deaths.manage") && <div className="grid gap-1 sm:grid-cols-4">
                <Input placeholder="Nom remplaçant" value={r.nom} onChange={(e) => setRempl({ ...rempl, [x.id]: { ...r, nom: e.target.value } })} />
                <Input placeholder="Prénoms" value={r.prenoms} onChange={(e) => setRempl({ ...rempl, [x.id]: { ...r, prenoms: e.target.value } })} />
                <Input type="date" aria-label="Naissance" value={r.dateNaissance} onChange={(e) => setRempl({ ...rempl, [x.id]: { ...r, dateNaissance: e.target.value } })} />
                <Button size="sm" disabled={!r.nom || !r.dateNaissance} onClick={() => act(() => remplacerMembre(a.id, m.id, { ...r, lien: "Remplaçant" }))}>Remplacer</Button></div>}
            </div>); })}
        </section>
      )}
        {can("loans.view") && showModule("loans") && (
        <section id="prets" className={carte}><h2 className="text-xl font-bold">Prêts</h2>
          {d.prets.map((p) => <div key={p.id} className="flex flex-wrap items-center gap-2"><span className="flex-1">{d.adhesions.find((a) => a.id === p.adhesionId)?.numero} · {formatFCFA(p.montant)} · {p.statut}</span>
            {p.statut === "demande" && can("loans.manage") && <><Button size="sm" onClick={() => act(() => majPret(p.id, "approuve"))}>Approuver</Button><Button size="sm" variant="outline" onClick={() => act(() => majPret(p.id, "refuse"))}>Refuser</Button><Button size="sm" variant="ghost" className="text-destructive" onClick={() => { const raison = window.prompt("Motif de l’annulation (obligatoire) :"); if (!raison?.trim()) return; void act(async () => { const { error } = await neon.rpc("annuler_pret_bureau", { _pret_id: p.id, _raison: raison.trim() }); if (error) throw error; }); }}>Annuler</Button></>}</div>)}
        </section>
      )}
        {can("reports.export") && <GestionDonnees data={d} onRefresh={raf} onMessage={setMsg} />}
      </div></BureauAppLayout>);
}