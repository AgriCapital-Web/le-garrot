import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { MapPin, ScanLine, Search } from "lucide-react";
import MemberScanner from "@/components/MemberScanner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { BureauAppLayout } from "@/components/app/AppLayout";
import { formatFCFA, lienWhatsApp, lienSMS } from "@/lib/mutuelle";
import { useDataQuery, useRafraichir, situationAdhesion, issueDossier, avancerDossier, majPret, noterRelance, ouvrirPiece, remplacerMembre, archiverAdhesion, retirerMembre, totalRembourse, type Dossier, type EtapeDossier } from "@/lib/store";

import { useAuth } from "@/lib/auth";
import { GestionDonnees } from "@/components/app/GestionDonnees";
import { supabase } from "@/integrations/supabase/client";
import { REGIONS_MEMBRES, zoneAdhesion } from "@/data/regions-ci";

type NotificationAdmin = { id: string; titre: string; message: string; type: string; lu: boolean; created_at: string; delivery_status: string; delivery_channel: string; sent_at: string | null };
type OperationAdmin = { id: string; entite: string; entite_id: string; action: string; motif: string; details: Record<string, unknown>; created_at: string };

export default function Gestion() {
  const { user, estBureau, roles, permissions } = useAuth(); const q = useDataQuery(user?.id, estBureau); const raf = useRafraichir();
  const location = useLocation();
  const routeModules: Record<string,string> = { "/be":"overview", "/be/adhesions":"adhesions", "/be/adherents":"members", "/be/paiements":"payments", "/be/deces":"deaths", "/be/prets":"loans", "/be/relances":"contributions", "/be/notifications":"notifications", "/be/donnees":"data" };
  const activeModule = routeModules[location.pathname] || "overview";
  const showModule = (module: string) => activeModule === module;
  const estSuperAdmin = roles.includes("super_admin");
  const can = (permission: string) => estSuperAdmin || permissions.includes(permission);
  const modulePermission: Record<string,string> = { overview:"dashboard.view", adhesions:"adhesions.view", members:"members.view", payments:"payments.view", notifications:"communication.view", contributions:"contributions.manage", deaths:"deaths.view", loans:"loans.view", data:"reports.export" };
  const moduleTitle: Record<string,string> = { overview:"Tableau de bord", adhesions:"Registre des adhésions", members:"Registre des tuteurs", payments:"Suivi des paiements", notifications:"Notifications", contributions:"Relances et cotisations", deaths:"Dossiers décès", loans:"Gestion des prêts", data:"Données et exports" };
  const [msg, setMsg] = useState("");
  const [rempl, setRempl] = useState<Record<string, { nom: string; prenoms: string; dateNaissance: string }>>({});
  const [scanOpen, setScanOpen] = useState(false);
  const [dossierOuvertId, setDossierOuvertId] = useState("");
  const [pretOuvertId, setPretOuvertId] = useState("");
  const [rechercheMembre, setRechercheMembre] = useState("");
  const [notifications, setNotifications] = useState<NotificationAdmin[]>([]);
  const [operations, setOperations] = useState<OperationAdmin[]>([]);
  const [ficheRegistreMembre, setFicheRegistreMembre] = useState("");
  const d = q.data;
  const [accesMembres, setAccesMembres] = useState<Record<string, boolean>>({});
  useEffect(() => {
    const ids = [...new Set((d?.adhesions ?? []).map((a) => a.userId).filter((id): id is string => Boolean(id)))];
    if (!ids.length) { setAccesMembres({}); return; }
    let actif = true;
    const clientProfils = supabase as unknown as {
      from: (table: "user_profiles") => {
        select: (columns: string) => {
          in: (column: string, values: string[]) => PromiseLike<{ data: unknown; error: unknown }>;
        };
      };
    };
    void clientProfils.from("user_profiles").select("user_id,is_active").in("user_id", ids).then(({ data, error }) => {
      if (!actif || error || !data) return;
      const profils = data as Array<{ user_id: string; is_active: boolean }>;
      setAccesMembres(Object.fromEntries(profils.map((profile) => [profile.user_id, profile.is_active])));
    });
    return () => { actif = false; };
  }, [d?.adhesions]);
  useEffect(() => {
    if (!estBureau) return;
    let actif = true;
    const chargerModules = async () => {
      const [notificationsResult, operationsResult] = await Promise.all([
        supabase.from("notifications").select("id,titre,message,type,lu,created_at,delivery_status,delivery_channel,sent_at").order("created_at", { ascending: false }).limit(20),
        supabase.from("journal_operations").select("id,entite,entite_id,action,motif,details,created_at").order("created_at", { ascending: false }).limit(20),
      ]);
      if (!actif) return;
      if (!notificationsResult.error) setNotifications(notificationsResult.data ?? []);
      if (!operationsResult.error) setOperations((operationsResult.data ?? []) as OperationAdmin[]);
    };
    void chargerModules();
    return () => { actif = false; };
  }, [estBureau, q.dataUpdatedAt]);
if (q.isLoading) return <BureauAppLayout><p className="p-10 text-center">Chargement…</p></BureauAppLayout>;
  if (q.error || !d) return <BureauAppLayout><div className="mx-auto grid min-h-[65vh] max-w-xl place-items-center px-5"><div className="w-full rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm"><div className="mx-auto h-8 w-8 animate-spin rounded-full border-2 border-slate-200 border-t-orange-500"/><p className="mt-4 text-sm font-semibold text-[#10275a]">Synchronisation des données du Bureau Exécutif…</p><Button className="mt-4" size="sm" variant="outline" onClick={() => void q.refetch()}>Actualiser</Button></div></div></BureauAppLayout>;
  if (modulePermission[activeModule] && !can(modulePermission[activeModule])) return <BureauAppLayout><div className="mx-auto max-w-2xl p-8"><h1 className="text-xl font-bold">Accès non autorisé</h1><p className="mt-2 text-sm text-slate-600">Votre rôle ne permet pas d’accéder à ce module.</p></div></BureauAppLayout>;
  const act = async (f: () => Promise<unknown>) => { setMsg(""); try { await f(); setMsg("Enregistré."); raf(); } catch (x) { setMsg(x instanceof TypeError || x instanceof Error && /failed to fetch|networkerror|load failed/i.test(x.message) ? "Le service est momentanément injoignable. Vérifiez la connexion et réessayez." : (x as Error).message); } };
  const av = (x: Dossier, e: EtapeDossier) => act(() => avancerDossier(x, e));
  const traiterAdhesion = async (a: (typeof d.adhesions)[number], decision: "valide" | "refuse") => {
    const note = decision === "refuse" ? window.prompt("Motif du refus (obligatoire) :") : "";
    if (decision === "refuse" && !note?.trim()) throw new Error("Le motif du refus est obligatoire.");
    const { error } = await supabase.rpc("valider_adhesion", {
      _adhesion_id: a.id,
      _decision: decision,
      _note: note ?? "",
      _object_key: null,
      _file_name: null,
    });
    if (error) throw error;
    raf();
  };

  const ouvrirFichePdf = async (adhesionId: string) => {
    const tab = window.open("about:blank", "_blank");
    if (tab) tab.opener = null;
    try {
      const { data } = await supabase.auth.getSession();
      const token = data.session?.access_token;
      if (!token) throw new Error("Connexion requise pour ouvrir cette fiche.");
      const response = await fetch("/api/fiche/" + encodeURIComponent(adhesionId), {
        headers: { Authorization: "Bearer " + token },
      });
      if (!response.ok) {
        const result = await response.clone().json().catch(() => ({})) as { error?: string };
        throw new Error(result.error || "Impossible de générer la fiche PDF.");
      }
      const url = URL.createObjectURL(await response.blob());
      if (tab) tab.location.href = url;
      else {
        const link = document.createElement("a");
        link.href = url;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        link.click();
      }
    } catch (error) {
      tab?.close();
      setMsg(error instanceof Error ? error.message : "Impossible d’ouvrir la fiche PDF.");
    }
  };

  const retards = d.adhesions.map((a) => ({ a, s: situationAdhesion(a, d) })).filter((x) => x.a.statut === "active" && !x.s.aJour);
  const lignesRegistreMembres = d.adhesions.flatMap((a) => a.membres.filter((m) => m.lien === "Tuteur" && m.statut !== "retire").map((m) => ({ a, m }))).filter(({ a, m }) => [m.id, m.nom, m.prenoms, m.statut, a.numero, a.telephone].join(" ").toLocaleLowerCase("fr").includes(rechercheMembre.toLocaleLowerCase("fr"))).slice(0, 500);
  const ficheMembreActive = lignesRegistreMembres.find(({ m }) => m.id === ficheRegistreMembre);
  const dossierOuvert = d.dossiers.find((x) => x.id === dossierOuvertId);
  const adhesionDossierOuvert = dossierOuvert ? d.adhesions.find((a) => a.id === dossierOuvert.adhesionId) : undefined;
  const membreDossierOuvert = dossierOuvert ? adhesionDossierOuvert?.membres.find((m) => m.id === dossierOuvert.membreId) : undefined;
  const issueDossierOuvert = dossierOuvert ? issueDossier(dossierOuvert, d) : undefined;
  const pretOuvert = d.prets.find((p) => p.id === pretOuvertId);
  const adhesionPretOuvert = pretOuvert ? d.adhesions.find((a) => a.id === pretOuvert.adhesionId) : undefined;
  const remboursementPretOuvert = pretOuvert ? totalRembourse(d, pretOuvert.id) : 0;
  const membresParZone = new Map<string, number>();
  for (const adhesion of d.adhesions) {
    if (!["active", "attente_paiement"].includes(adhesion.statut) || adhesion.validationStatut !== "valide") continue;
    const zone = zoneAdhesion(adhesion.residenceType, adhesion.departement);
    if (!zone) continue;
    const tuteurDejaCompte = adhesion.membres.some((membre) => membre.lien === "Tuteur");
    const effectifActif = adhesion.membres.filter((membre) => membre.statut === "actif").length + (tuteurDejaCompte ? 0 : 1);
    membresParZone.set(zone, (membresParZone.get(zone) ?? 0) + effectifActif);
  }
  const zonesMembres = REGIONS_MEMBRES.map((zone) => ({ zone, total: membresParZone.get(zone) ?? 0 }));
  const maximumMembresZone = Math.max(1, ...zonesMembres.map((zone) => zone.total));
  const carte = "rounded-2xl border bg-card p-4 space-y-2";
  return (
    <BureauAppLayout><div className="border-b bg-white px-6 py-3"><h1 className="text-xl font-bold">{moduleTitle[activeModule] || "Bureau Exécutif"}</h1>{activeModule === "overview" && <p className="mt-1 text-xs font-medium text-slate-500">{d.adhesions.filter((a) => a.statut !== "archivee").length} membres · {retards.length} en retard · {d.dossiers.length} dossiers décès</p>}{msg && <p role="status" className="mt-2 rounded-lg bg-secondary px-3 py-2 text-xs font-semibold">{msg}</p>}</div>
      <div className="container space-y-4 py-5">
        {can("dashboard.view") && showModule("overview") && (
        <section id="overview" className="grid gap-3">
          <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
            {[
              { label: "Adhésions actives", value: d.adhesions.filter(a => a.statut === "active").length, href: "/be/adhesions" },
              { label: "Demandes à valider", value: d.adhesions.filter(a => a.validationStatut === "en_attente" && a.statut === "attente_paiement").length, href: "/be/adhesions" },
              { label: "Tuteurs actifs", value: d.adhesions.reduce((n,a) => n + (a.statut === "active" && a.validationStatut === "valide" ? a.membres.filter(m => m.lien === "Tuteur" && m.statut === "actif").length : 0), 0), href: "/be/adherents" },
              { label: "Retards", value: formatFCFA(retards.reduce((n,x) => n + x.s.retardCarences + x.s.retardRecons, 0)), href: "/be/relances" },
              { label: "Dossiers décès", value: d.dossiers.filter(x => x.etape === "soumis" || x.etape === "verification").length, href: "/be/deces" },
              { label: "Prêts à examiner", value: d.prets.filter(p => p.statut === "demande").length, href: "/be/prets" },
              { label: "Total encaissé", value: formatFCFA(d.paiements.reduce((n,p) => n + p.montant, 0)), href: "/be/paiements" },
              { label: "Notifications non lues", value: notifications.filter(n => !n.lu).length, href: "/be/notifications" },
            ].map((item) => <a key={item.label} href={item.href} className="min-w-0 rounded-xl border border-slate-200 bg-white px-3 py-2.5 transition hover:border-orange-300 hover:shadow-sm"><p className="truncate text-[10px] font-semibold text-slate-500 sm:text-xs">{item.label}</p><p className="mt-1 truncate text-lg font-extrabold tabular-nums text-[#10275a] sm:text-xl">{item.value}</p></a>)}
            <div className="col-span-full flex min-w-0 items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs"><b className="shrink-0 text-[#10275a]">Journal des opérations</b><span className="truncate text-slate-500">{operations.length} opération(s) récente(s){operations[0] ? " · " + operations[0].action + " — " + operations[0].motif : ""}</span></div>
          </div>
          <section className="min-w-0 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"><div><h2 className="font-bold text-[#10275a]">Répartition des membres par zone</h2><p className="mt-1 text-[11px] text-slate-500">31 régions · 2 districts autonomes · diaspora</p></div><span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-bold text-[#10275a]">34 zones</span></div>
            <div className="overflow-x-auto overscroll-x-contain px-3 pb-3 [scrollbar-width:thin]" role="region" aria-label="Répartition horizontale des membres actifs dans les 34 zones"><div className="flex w-max min-w-full items-end gap-2">
              {zonesMembres.map(({ zone, total }) => <div key={zone} className="flex w-[88px] shrink-0 flex-col items-center gap-1"><span className="text-sm font-extrabold tabular-nums text-[#10275a]">{total}</span><div className="flex h-[78px] w-full items-end justify-center rounded-lg bg-slate-50 p-1"><div className="w-7 rounded-t-md bg-[#10275a]" style={{ height: `${Math.max(3, (total / maximumMembresZone) * 70)}px` }} /></div><MapPin className="h-3 w-3 text-orange-500"/><span className="min-h-9 w-full break-words text-center text-[9px] font-semibold leading-3 text-slate-600">{zone}</span></div>)}
            </div></div>
            <p className="border-t border-slate-100 px-4 py-2 text-[10px] text-slate-400">Faites défiler horizontalement pour parcourir les 34 zones. Les adhésions validées sont comptabilisées, y compris celles en attente de paiement.</p>
          </section>
          <div className="grid min-h-0 gap-3 xl:grid-cols-3">
            <article className="flex min-w-0 items-center gap-3 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
              <div className="relative grid h-[76px] w-[76px] shrink-0 place-items-center rounded-full" style={{ background: `conic-gradient(#16a34a 0 ${d.adhesions.length ? d.adhesions.filter(a => a.validationStatut === "valide").length / d.adhesions.length * 100 : 0}%, #f59e0b ${d.adhesions.length ? d.adhesions.filter(a => a.validationStatut === "valide").length / d.adhesions.length * 100 : 0}% ${d.adhesions.length ? (d.adhesions.filter(a => a.validationStatut === "valide").length + d.adhesions.filter(a => a.validationStatut === "en_attente").length) / d.adhesions.length * 100 : 0}%, #e2e8f0 0 100%)` }}><div className="grid h-[54px] w-[54px] place-items-center rounded-full bg-white text-sm font-extrabold text-[#10275a]">{d.adhesions.length ? Math.round(d.adhesions.filter(a => a.validationStatut === "valide").length / d.adhesions.length * 100) : 0}%</div></div>
              <div className="min-w-0"><h3 className="text-xs font-extrabold text-[#10275a]">Validation des dossiers</h3><p className="mt-1 text-[11px] text-slate-500">Répartition des adhésions</p><p className="mt-2 text-[11px]"><b className="text-emerald-700">{d.adhesions.filter(a => a.validationStatut === "valide").length}</b> validées · <b className="text-amber-700">{d.adhesions.filter(a => a.validationStatut === "en_attente").length}</b> en attente</p></div>
            </article>
            <article className="min-w-0 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm"><h3 className="text-xs font-extrabold text-[#10275a]">📊 Activité des adhésions</h3><div className="mt-3 space-y-2">{[{label:"Actives",value:d.adhesions.filter(a=>a.statut==="active"&&a.validationStatut==="valide").length,color:"bg-emerald-500"},{label:"En attente",value:d.adhesions.filter(a=>a.validationStatut==="en_attente").length,color:"bg-amber-500"},{label:"Archivées",value:d.adhesions.filter(a=>a.statut==="archivee").length,color:"bg-slate-400"}].map(item=><div key={item.label} className="grid grid-cols-[70px_minmax(0,1fr)_24px] items-center gap-2 text-[10px]"><span className="text-slate-500">{item.label}</span><div className="h-2 overflow-hidden rounded-full bg-slate-100"><div className={"h-full rounded-full "+item.color} style={{width:(d.adhesions.length?Math.max(item.value/d.adhesions.length*100,item.value?3:0):0)+"%"}}/></div><b className="text-right text-[#10275a]">{item.value}</b></div>)}</div></article>
            <article className="min-w-0 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm"><h3 className="text-xs font-extrabold text-[#10275a]">💳 Encaissements</h3><p className="mt-1 text-lg font-black tabular-nums text-[#10275a]">{formatFCFA(d.paiements.reduce((n,p)=>n+p.montant,0))}</p><p className="text-[10px] text-slate-500">{d.paiements.length} opération(s) enregistrée(s)</p><div className="mt-3 flex h-9 items-end gap-1">{d.paiements.slice(-12).map((p,i,all)=><div key={p.id} title={formatFCFA(p.montant)} className="min-w-0 flex-1 rounded-t bg-[#2b5b9a]" style={{height:Math.max(12,all.length? p.montant/Math.max(...all.map(x=>x.montant))*100:0)+"%"}}/>)}{d.paiements.length===0&&<div className="h-2 w-full rounded-full bg-slate-100"/>}</div></article>
          </div>
        </section>
      )}
        </div>
      <div className={activeModule === "members" ? "container py-4 space-y-3" : "hidden"}>{can("members.view") && showModule("members") && (
        <section id="recherche" className="space-y-3 rounded-2xl border bg-white p-4">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-0 flex-1"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"/><Input className="pl-9" placeholder="Rechercher un tuteur, dossier ou téléphone" value={rechercheMembre} onChange={(e) => setRechercheMembre(e.target.value)}/></div>
            <Button type="button" onClick={() => setScanOpen(true)}><ScanLine className="h-4 w-4 sm:mr-2"/><span className="hidden sm:inline">Scanner un tuteur</span></Button>
          </div>
          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full min-w-[620px] text-left text-sm">
              <thead className="bg-slate-50 text-[11px] uppercase tracking-wide text-slate-500"><tr><th className="px-3 py-3">Tuteur</th><th className="px-3 py-3">Référence</th><th className="px-3 py-3">Téléphone</th><th className="px-3 py-3">Validation du dossier</th><th className="px-3 py-3">Accès espace membre</th><th className="px-3 py-3 text-right">Fiche</th></tr></thead>
              <tbody className="divide-y divide-slate-100">{lignesRegistreMembres.map(({a,m})=><tr key={m.id} className="hover:bg-slate-50">
                <td className="px-3 py-3"><b className="text-[#10275a]">{m.prenoms} {m.nom}</b><span className="block text-[10px] text-slate-400">Tuteur · {m.id.slice(0,8).toUpperCase()}</span></td>
                <td className="px-3 py-3 font-medium">{a.numero}</td><td className="px-3 py-3">{a.telephone}</td>
                <td className="px-3 py-3"><span className={"rounded-full px-2 py-1 text-[10px] font-semibold "+(a.validationStatut==="valide"?"bg-emerald-50 text-emerald-700":a.validationStatut==="refuse"?"bg-red-50 text-red-700":"bg-amber-50 text-amber-700")}>{a.validationStatut==="valide"?"Validé":a.validationStatut==="refuse"?"Refusé":"En attente"}</span></td>
                <td className="px-3 py-3"><span className={"rounded-full px-2 py-1 text-[10px] font-semibold "+(a.userId&&accesMembres[a.userId]?"bg-emerald-50 text-emerald-700":"bg-slate-100 text-slate-600")}>{!a.userId?"Non créé":accesMembres[a.userId]?"Actif":accesMembres[a.userId]===false?"Suspendu":"À vérifier"}</span></td>
                <td className="px-3 py-3 text-right"><Button type="button" size="sm" variant="outline" onClick={() => setFicheRegistreMembre(m.id)}>Ouvrir</Button></td>
              </tr>)}</tbody>
            </table>
            {lignesRegistreMembres.length===0&&<p className="p-5 text-center text-xs text-slate-400">Aucun tuteur correspondant.</p>}
          </div>
          <MemberScanner open={scanOpen} onClose={() => setScanOpen(false)} onResult={(value) => { setScanOpen(false); if (value === "CAMERA_UNAVAILABLE") { setMsg("La caméra n’est pas accessible sur cet appareil."); return; } const id=value.match(/[0-9a-f]{8}-[0-9a-f-]{27,}/i)?.[0] ?? value.trim(); const row=d.adhesions.flatMap((a)=>a.membres.filter((m)=>m.lien==="Tuteur").map((m)=>({m,a}))).find(({m})=>m.id===id); if(!row){setMsg("Ce code ne correspond pas à un tuteur du registre.");return;} setFicheRegistreMembre(id); }}/>
          {ficheMembreActive&&<div className="fixed inset-0 z-[100] grid place-items-center overflow-y-auto bg-slate-950/60 p-3 backdrop-blur-sm" role="presentation" onMouseDown={(e)=>{if(e.target===e.currentTarget)setFicheRegistreMembre("");}}>
            <section role="dialog" aria-modal="true" aria-labelledby="fiche-tuteur-title" className="w-full max-w-3xl rounded-2xl bg-white p-5 shadow-2xl sm:p-6">
              <div className="flex items-start justify-between gap-3 border-b pb-3"><div><p className="text-[10px] font-bold uppercase tracking-wider text-orange-600">Fiche tuteur</p><h2 id="fiche-tuteur-title" className="text-xl font-extrabold text-[#10275a]">{ficheMembreActive.m.prenoms} {ficheMembreActive.m.nom}</h2><p className="text-xs text-slate-500">{ficheMembreActive.a.numero} · {ficheMembreActive.m.id}</p></div><Button type="button" size="sm" variant="outline" onClick={()=>setFicheRegistreMembre("")}>Fermer</Button></div>
              <div className="mt-4 grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-3">
                <p><b>Statut :</b> {ficheMembreActive.m.statut}</p><p><b>Téléphone :</b> {ficheMembreActive.a.telephone}</p><p><b>WhatsApp :</b> {ficheMembreActive.a.whatsapp||"—"}</p>
                <p><b>Téléphone secondaire :</b> {ficheMembreActive.a.telephoneSecondaire||"—"}</p><p><b>E-mail :</b> {ficheMembreActive.a.email||"—"}</p><p><b>Date de naissance :</b> {ficheMembreActive.m.dateNaissance?new Date(ficheMembreActive.m.dateNaissance).toLocaleDateString("fr-FR"):"—"}</p>
                <p><b>Pièce :</b> {ficheMembreActive.m.typePiece||"—"} · {ficheMembreActive.m.numeroPiece||"—"}</p><p><b>Adresse :</b> {ficheMembreActive.a.adresse||ficheMembreActive.a.commune}</p><p><b>Formule :</b> {ficheMembreActive.a.formule}</p>
                <p><b>Effectif du dossier :</b> {ficheMembreActive.a.effectifTotal??ficheMembreActive.a.membres.length}</p><p><b>Ayant droit :</b> {ficheMembreActive.a.ayantDroitNom||"—"}</p><p><b>Contact ayant droit :</b> {ficheMembreActive.a.ayantDroitWhatsapp||"—"}</p>
              </div>
              <div className="mt-5 flex justify-end"><Button type="button" variant="outline" onClick={()=>window.open("/verify/"+ficheMembreActive.a.numero,"_blank","noopener,noreferrer")}>Fiche de vérification</Button></div>
            </section>
          </div>}
        </section>
      )}</div>
      <div className={activeModule === "adhesions" ? "container pb-4" : "hidden"}>{can("adhesions.view") && showModule("adhesions") && (
        <section id="adhesions" className={carte}>
        <h2 className="text-lg font-bold">Demandes d’adhésion à traiter</h2>
        <div className="flex flex-wrap items-center justify-between gap-3"><span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold">{d.adhesions.filter((a) => a.validationStatut === "en_attente" && a.statut === "attente_paiement").length} en attente</span></div>
        {d.adhesions.filter((a) => a.validationStatut === "en_attente" && a.statut === "attente_paiement").length === 0 ? <p className="py-5 text-center text-sm text-muted-foreground">Aucune demande en attente.</p> : <div className="mt-3 overflow-x-auto"><table className="w-full min-w-[760px] text-left text-sm"><thead><tr className="border-b bg-slate-50 text-xs text-slate-500"><th className="px-3 py-3">Référence</th><th className="px-3 py-3">Tuteur</th><th className="px-3 py-3">Contact</th><th className="px-3 py-3">Formule</th><th className="px-3 py-3">Date</th><th className="px-3 py-3 text-right">Décision</th></tr></thead><tbody>{d.adhesions.filter((a) => a.validationStatut === "en_attente" && a.statut === "attente_paiement").map((a) => <tr key={a.id} className="border-b last:border-0"><td className="px-3 py-3 font-semibold">{a.numero}</td><td className="px-3 py-3">{a.prenoms} {a.nom}</td><td className="px-3 py-3">{a.telephone}</td><td className="px-3 py-3">{a.formule}</td><td className="px-3 py-3 whitespace-nowrap">{new Date(a.createdAt).toLocaleDateString("fr-FR")}</td><td className="px-3 py-3"><div className="flex justify-end gap-2"><Button size="sm" onClick={() => act(() => traiterAdhesion(a, "valide"))} disabled={!can("adhesions.validate")}>Valider</Button><Button size="sm" variant="outline" onClick={() => act(() => traiterAdhesion(a, "refuse"))} disabled={!can("adhesions.validate")}>Refuser</Button><Button size="sm" variant="ghost" disabled={!can("adhesions.update")} onClick={() => { const raison = window.prompt("Motif de l’archivage (obligatoire) :"); if (!raison?.trim()) return; void act(() => archiverAdhesion(a.id, raison.trim())); }}>Archiver</Button></div></td></tr>)}</tbody></table></div>}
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
      <div className={activeModule === "notifications" ? "container pb-4" : "hidden"}>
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
      </div>
      <div className={activeModule === "contributions" || activeModule === "deaths" || activeModule === "loans" ? "container grid gap-4 pb-4" : "hidden"}>
        {can("contributions.manage") && showModule("contributions") && (
        <section id="relances" className={carte}><div className="flex items-center justify-between gap-3"><div><h2 className="text-xl font-bold">Relances cotisations</h2><p className="text-xs text-muted-foreground">Les actions de contact sont disponibles pour chaque dossier.</p></div><span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold">{retards.length} dossier(s)</span></div>
          {retards.length===0?<p className="py-5 text-center text-sm text-muted-foreground">Aucun retard.</p>:<div className="overflow-x-auto"><table className="w-full min-w-[700px] text-left text-sm"><thead><tr className="border-b bg-slate-50 text-xs text-slate-500"><th className="px-3 py-3">Dossier</th><th className="px-3 py-3">Tuteur</th><th className="px-3 py-3">Montant en retard</th><th className="px-3 py-3">Relances</th><th className="px-3 py-3 text-right">Contacter</th></tr></thead><tbody>{retards.map(({a,s})=>{const msg=`Bonjour ${a.prenoms}, LE GARROT vous rappelle un retard de ${formatFCFA(s.retardCarences+s.retardRecons)} (dossier ${a.numero}). Merci de régulariser.`;const n=d.relances.filter((r)=>r.adhesionId===a.id).length;return <tr key={a.id} className="border-b last:border-0"><td className="px-3 py-3 font-semibold">{a.numero}</td><td className="px-3 py-3">{a.prenoms} {a.nom}<span className="block text-xs text-slate-500">{a.telephone}</span></td><td className="px-3 py-3 font-bold text-red-700">{formatFCFA(s.retardCarences+s.retardRecons)}</td><td className="px-3 py-3">{n}</td><td className="px-3 py-3"><div className="flex justify-end gap-2"><Button asChild size="sm" onClick={()=>void act(()=>noterRelance({adhesionId:a.id,canal:"whatsapp",motif:msg}))}><a href={lienWhatsApp(a.whatsapp||a.telephone,msg)} target="_blank" rel="noreferrer">WhatsApp</a></Button><Button asChild size="sm" variant="outline" onClick={()=>void act(()=>noterRelance({adhesionId:a.id,canal:"sms",motif:msg}))}><a href={lienSMS(a.telephone,msg)}>SMS</a></Button></div></td></tr>;})}</tbody></table></div>}
        </section>
      )}
        {can("deaths.view") && showModule("deaths") && (
        <section id="deces" className={carte}><div className="flex items-center justify-between gap-3"><div><h2 className="text-xl font-bold">Dossiers décès</h2><p className="text-xs text-muted-foreground">Ouvrez un dossier pour examiner les pièces et prendre une décision.</p></div><span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold">{d.dossiers.length} dossier(s)</span></div>
          {d.dossiers.length===0?<p className="py-5 text-center text-sm text-muted-foreground">Aucun dossier décès.</p>:<div className="overflow-x-auto"><table className="w-full min-w-[720px] text-left text-sm"><thead><tr className="border-b bg-slate-50 text-xs text-slate-500"><th className="px-3 py-3">Référence</th><th className="px-3 py-3">Personne concernée</th><th className="px-3 py-3">Date du décès</th><th className="px-3 py-3">Étape</th><th className="px-3 py-3">Pièces</th><th className="px-3 py-3 text-right">Dossier</th></tr></thead><tbody>{d.dossiers.map((x)=>{const a=d.adhesions.find((y)=>y.id===x.adhesionId);const m=a?.membres.find((y)=>y.id===x.membreId);return <tr key={x.id} className="border-b last:border-0"><td className="px-3 py-3 font-semibold">{a?.numero||"—"}</td><td className="px-3 py-3">{m?.prenoms} {m?.nom}</td><td className="px-3 py-3 whitespace-nowrap">{new Date(x.dateDeces).toLocaleDateString("fr-FR")}</td><td className="px-3 py-3"><span className="rounded-full bg-slate-100 px-2 py-1 text-xs">{x.etape}</span></td><td className="px-3 py-3">{x.pieces.length}</td><td className="px-3 py-3 text-right"><Button size="sm" variant="outline" onClick={()=>setDossierOuvertId(x.id)}>Ouvrir</Button></td></tr>;})}</tbody></table></div>}
        </section>
      )}
        {can("loans.view") && showModule("loans") && (
        <section id="prets" className={carte}><div className="flex items-center justify-between gap-3"><div><h2 className="text-xl font-bold">Prêts</h2><p className="text-xs text-muted-foreground">Consultez une demande puis ouvrez sa fiche pour décider.</p></div><span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold">{d.prets.length} demande(s)</span></div>
          {d.prets.length===0?<p className="py-5 text-center text-sm text-muted-foreground">Aucune demande de prêt.</p>:<div className="overflow-x-auto"><table className="w-full min-w-[680px] text-left text-sm"><thead><tr className="border-b bg-slate-50 text-xs text-slate-500"><th className="px-3 py-3">Dossier</th><th className="px-3 py-3">Montant</th><th className="px-3 py-3">Durée</th><th className="px-3 py-3">Statut</th><th className="px-3 py-3 text-right">Détail</th></tr></thead><tbody>{d.prets.map((p)=><tr key={p.id} className="border-b last:border-0"><td className="px-3 py-3 font-semibold">{d.adhesions.find((a)=>a.id===p.adhesionId)?.numero||"—"}</td><td className="px-3 py-3 font-bold">{formatFCFA(p.montant)}</td><td className="px-3 py-3">{p.mois} mois</td><td className="px-3 py-3"><span className="rounded-full bg-slate-100 px-2 py-1 text-xs">{p.statut}</span></td><td className="px-3 py-3 text-right"><Button size="sm" variant="outline" onClick={()=>setPretOuvertId(p.id)}>Ouvrir</Button></td></tr>)}</tbody></table></div>}
        </section>
      )}
      </div>
      {activeModule==="deaths"&&dossierOuvert&&<div className="fixed inset-0 z-[120] grid place-items-center overflow-y-auto bg-slate-950/65 p-3 backdrop-blur-sm" role="presentation" onMouseDown={(e)=>{if(e.target===e.currentTarget)setDossierOuvertId("");}}>
        <section role="dialog" aria-modal="true" aria-labelledby="dossier-deces-title" className="w-full max-w-3xl space-y-4 rounded-2xl bg-white p-5 shadow-2xl sm:p-6">
          <div className="flex items-start justify-between gap-3 border-b pb-3"><div><p className="text-[10px] font-extrabold uppercase tracking-wider text-orange-600">Examen du dossier décès</p><h2 id="dossier-deces-title" className="text-xl font-extrabold text-[#10275a]">{adhesionDossierOuvert?.numero||"Dossier"} · {membreDossierOuvert?.prenoms} {membreDossierOuvert?.nom}</h2><p className="text-xs text-slate-500">Déclaré le {new Date(dossierOuvert.dateDeces).toLocaleDateString("fr-FR")} · {dossierOuvert.etape}</p></div><Button type="button" variant="outline" size="sm" onClick={()=>setDossierOuvertId("")}>Fermer</Button></div>
          <div className="grid gap-2 text-sm sm:grid-cols-2"><p><b>Déclarant :</b> {dossierOuvert.declarant}</p><p><b>Téléphone :</b> {dossierOuvert.telephoneDeclarant}</p><p><b>Pièces justificatives :</b> {dossierOuvert.pieces.length}</p><p><b>Calcul :</b> {issueDossierOuvert?.type==="assistance"?formatFCFA(issueDossierOuvert.net):issueDossierOuvert?.raison}</p></div>
          <div className="flex flex-wrap gap-2">{dossierOuvert.pieces.map((piece,i)=><Button key={piece} type="button" size="sm" variant="outline" onClick={()=>ouvrirPiece(piece,dossierOuvert.adhesionId)}>Ouvrir la pièce {i+1}</Button>)}</div>
          {dossierOuvert.commentaire&&<p className="rounded-lg bg-slate-50 p-3 text-sm">{dossierOuvert.commentaire}</p>}
          <div className="flex flex-wrap gap-2 border-t pt-3">
            {dossierOuvert.etape==="soumis"&&can("deaths.manage")&&<Button size="sm" onClick={()=>void av(dossierOuvert,"verification")}>Passer en vérification</Button>}
            {dossierOuvert.etape==="verification"&&can("deaths.manage")&&<><Button size="sm" onClick={()=>void av(dossierOuvert,"valide")}>Valider</Button><Button size="sm" variant="outline" onClick={()=>void av(dossierOuvert,"refuse")}>Refuser</Button></>}
            {dossierOuvert.etape==="valide"&&issueDossierOuvert?.type==="assistance"&&can("deaths.manage")&&<Button size="sm" onClick={()=>void av(dossierOuvert,"paye")}>Marquer payé</Button>}
          </div>
          {(dossierOuvert.etape==="valide"||dossierOuvert.etape==="paye")&&issueDossierOuvert?.type==="remplacement"&&membreDossierOuvert&&membreDossierOuvert.statut!=="remplace"&&adhesionDossierOuvert&&can("deaths.manage")&&<div className="space-y-3 border-t pt-3"><h3 className="font-bold text-[#10275a]">Enregistrer le remplaçant</h3>{(()=>{const r=rempl[dossierOuvert.id]??{nom:"",prenoms:"",dateNaissance:""};return <div className="grid gap-2 sm:grid-cols-4"><Input placeholder="Nom" value={r.nom} onChange={(e)=>setRempl({...rempl,[dossierOuvert.id]:{...r,nom:e.target.value}})}/><Input placeholder="Prénoms" value={r.prenoms} onChange={(e)=>setRempl({...rempl,[dossierOuvert.id]:{...r,prenoms:e.target.value}})}/><Input type="date" aria-label="Date de naissance" value={r.dateNaissance} onChange={(e)=>setRempl({...rempl,[dossierOuvert.id]:{...r,dateNaissance:e.target.value}})}/><Button size="sm" disabled={!r.nom.trim()||!r.prenoms.trim()||!r.dateNaissance} onClick={()=>void act(()=>remplacerMembre(adhesionDossierOuvert.id,membreDossierOuvert.id,{...r,lien:"Remplaçant"}))}>Enregistrer</Button></div>;})()}</div>}
        </section>
      </div>}
      {activeModule==="loans"&&pretOuvert&&<div className="fixed inset-0 z-[120] grid place-items-center overflow-y-auto bg-slate-950/65 p-3 backdrop-blur-sm" role="presentation" onMouseDown={(e)=>{if(e.target===e.currentTarget)setPretOuvertId("");}}>
        <section role="dialog" aria-modal="true" aria-labelledby="pret-detail-title" className="w-full max-w-xl space-y-4 rounded-2xl bg-white p-5 shadow-2xl sm:p-6">
          <div className="flex items-start justify-between gap-3 border-b pb-3"><div><p className="text-[10px] font-extrabold uppercase tracking-wider text-orange-600">Fiche de prêt</p><h2 id="pret-detail-title" className="text-xl font-extrabold text-[#10275a]">{adhesionPretOuvert?.numero||"Dossier"} · {formatFCFA(pretOuvert.montant)}</h2><p className="text-xs text-slate-500">{pretOuvert.mois} mois · {pretOuvert.statut}</p></div><Button type="button" variant="outline" size="sm" onClick={()=>setPretOuvertId("")}>Fermer</Button></div>
          <div className="grid gap-3 sm:grid-cols-2"><p className="rounded-lg bg-slate-50 p-3 text-sm"><span className="block text-xs text-slate-500">Motif</span><b>{pretOuvert.motif||"Non précisé"}</b></p><p className="rounded-lg bg-slate-50 p-3 text-sm"><span className="block text-xs text-slate-500">Remboursé</span><b>{formatFCFA(remboursementPretOuvert)}</b></p><p className="rounded-lg bg-slate-50 p-3 text-sm"><span className="block text-xs text-slate-500">Solde restant</span><b>{formatFCFA(Math.max(0,pretOuvert.montant-remboursementPretOuvert))}</b></p></div>
          {pretOuvert.statut==="demande"&&can("loans.manage")&&<div className="flex flex-wrap gap-2 border-t pt-3"><Button size="sm" onClick={()=>void act(()=>majPret(pretOuvert.id,"approuve"))}>Approuver</Button><Button size="sm" variant="outline" onClick={()=>void act(()=>majPret(pretOuvert.id,"refuse"))}>Refuser</Button><Button size="sm" variant="ghost" className="text-red-700" onClick={()=>{const raison=window.prompt("Motif de l’annulation (obligatoire) :");if(!raison?.trim())return;void act(async()=>{const {error}=await supabase.rpc("annuler_pret_bureau",{_pret_id:pretOuvert.id,_raison:raison.trim()});if(error)throw error;});}}>Annuler</Button></div>}
        </section>
      </div>}
      {showModule("data") && can("reports.export") && <div className="container py-4"><GestionDonnees data={d} onMessage={setMsg}/></div>}
      </BureauAppLayout>);
}