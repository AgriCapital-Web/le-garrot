import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useLocation } from "react-router-dom";
import { CalendarDays, MessageSquareText, UserRoundCheck, UserRoundX, Search, RefreshCw, ArrowLeft, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { BureauAppLayout } from "@/components/app/AppLayout";
import { neon } from "@/integrations/neon/client";

type Avis = { id: string; type_visiteur: "membre" | "non_membre" | "ancien_membre" | "ne_sait_pas"; reponses: Record<string, string | string[]>; version_questionnaire: string; page_source: string; created_at: string };
type AvisQueryResult = { data: Avis[] | null; error: { message: string } | null };
type AvisQuery = { select: (columns: string) => AvisQuery; order: (column: string, options: { ascending: boolean }) => AvisQuery; limit: (count: number) => Promise<AvisQueryResult> };
const db = neon as unknown as { from: (table: string) => AvisQuery };
const libelles: Record<string,string> = { connaissance:"Connaissance de LE GARROT", statut:"Relation avec la mutuelle", information:"Canal d’information", numerique:"Usage de LE GARROT 2.0", attentes:"Attentes prioritaires", attentes_membre:"Améliorations de l’espace membre", decouverte:"Découverte de la mutuelle", informations:"Informations attendues", interet:"Services d’intérêt", suggestion:"Suggestion libre" };
const typeLabel: Record<Avis["type_visiteur"],string> = { membre:"Membre", non_membre:"Non-membre", ancien_membre:"Ancien membre", ne_sait_pas:"Non précisé" };
const dateFr = (value: string) => new Date(value).toLocaleString("fr-FR",{dateStyle:"medium",timeStyle:"short"});
const valeur = (v: string | string[]) => Array.isArray(v) ? v.join(" · ") : v;

export default function AvisVisiteurs() {
  const location = useLocation();
  const tous = location.pathname.endsWith("/tous");
  const [filtre,setFiltre]=useState<"tous"|"membre"|"non_membre"|"ancien_membre">("tous");
  const [recherche,setRecherche]=useState("");
  const [expandedId,setExpandedId]=useState<string|null>(null);
  const q=useQuery({queryKey:["avis-visiteurs"],queryFn:async()=>{const {data,error}=await db.from("avis_visiteurs").select("id,type_visiteur,reponses,version_questionnaire,page_source,created_at").order("created_at",{ascending:false}).limit(500);if(error)throw error;return (data??[]) as Avis[];},staleTime:30000});
  const avis=useMemo(() => q.data ?? [], [q.data]);
  const filtres=useMemo(()=>avis.filter(a=>(filtre==="tous"||a.type_visiteur===filtre)&&JSON.stringify(a.reponses).toLowerCase().includes(recherche.toLowerCase())),[avis,filtre,recherche]);
  const membres=avis.filter(a=>a.type_visiteur==="membre").length;
  const nonMembres=avis.filter(a=>a.type_visiteur==="non_membre").length;
  const dernierMois=avis.filter(a=>Date.now()-new Date(a.created_at).getTime()<30*86400000).length;
  const affiches=tous?filtres:filtres.slice(0,8);

  const carteAvis = (a: Avis) => {
    const entries=Object.entries(a.reponses??{}).filter(([key,v])=>key!=="suggestion"&&v!==""&&v!==null&&(Array.isArray(v)?v.length>0:true));
    const suggestion=typeof a.reponses?.suggestion==="string"?a.reponses.suggestion.trim():"";
    const ouvert=expandedId===a.id;
    return <article key={a.id} onMouseEnter={()=>setExpandedId(a.id)} onMouseLeave={()=>setExpandedId(current=>current===a.id?null:current)} className="group relative min-w-0 overflow-visible rounded-xl border border-slate-200 border-l-4 border-l-orange-500 bg-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-lg">
      <button type="button" onClick={()=>setExpandedId(ouvert?null:a.id)} aria-expanded={ouvert} className="flex h-full w-full flex-col p-4 text-left">
        <div className="flex items-center justify-between gap-2"><span className="rounded-full bg-[#eef3fa] px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wide text-[#10275a]">{typeLabel[a.type_visiteur]}</span><time className="shrink-0 text-[10px] text-slate-400">{new Date(a.created_at).toLocaleDateString("fr-FR")}</time></div>
        <p className="mt-3 line-clamp-2 text-sm font-bold leading-5 text-[#10275a]">{entries[0] ? valeur(entries[0][1]) : suggestion || "Avis transmis"}</p>
        {entries[1]&&<p className="mt-2 line-clamp-2 text-xs leading-5 text-slate-500">{valeur(entries[1][1])}</p>}
        <span className="mt-auto flex items-center gap-1 pt-4 text-[10px] font-bold text-orange-600">Voir le détail <ArrowRight className="h-3 w-3"/></span>
      </button>
      {ouvert&&<div className="absolute inset-1 z-30 max-h-[min(22rem,70vh)] overflow-y-auto rounded-lg border border-slate-200 bg-white p-4 text-left shadow-2xl">
        <div className="flex items-center justify-between gap-2"><b className="text-xs text-[#10275a]">{typeLabel[a.type_visiteur]}</b><time className="text-[10px] text-slate-400">{dateFr(a.created_at)}</time></div>
        <dl className="mt-3 space-y-3">{entries.map(([key,v])=><div key={key}><dt className="text-[9px] font-extrabold uppercase tracking-wider text-slate-400">{libelles[key]??key}</dt><dd className="mt-1 break-words text-xs leading-5 text-slate-700">{valeur(v)}</dd></div>)}</dl>
        {suggestion&&<blockquote className="mt-3 rounded-lg border-l-2 border-orange-400 bg-orange-50 p-3 text-xs leading-5 text-slate-700">{suggestion}</blockquote>}
        <p className="mt-3 text-[9px] text-slate-400">Source : {a.page_source||"Vitrine LE GARROT 2.0"}</p>
      </div>}
    </article>;
  };

  return <BureauAppLayout><div className="mx-auto max-w-[1680px] space-y-4 px-4 py-4 sm:px-6">
    <div className="flex flex-wrap items-center justify-between gap-3"><div className="flex items-center gap-3">{tous&&<Link to="/be/avis" aria-label="Retour aux avis" className="grid h-9 w-9 place-items-center rounded-lg border border-slate-200 text-[#10275a] hover:bg-slate-50"><ArrowLeft className="h-4 w-4"/></Link>}<div><p className="text-[10px] font-extrabold uppercase tracking-[.18em] text-orange-600">Bureau Exécutif</p><h1 className="mt-1 text-2xl font-black text-[#10275a]">{tous?"Tous les avis visiteurs":"Avis visiteurs"}</h1></div></div><Button variant="outline" size="sm" onClick={()=>void q.refetch()} disabled={q.isFetching}><RefreshCw className={"mr-2 h-4 w-4 "+(q.isFetching?"animate-spin":"")}/>Actualiser</Button></div>
    {q.isError&&<div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">Les avis ne sont pas disponibles. Actualisez la liste.</div>}
    {!tous&&<div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
      <article className="rounded-xl border bg-white p-3"><div className="flex items-center justify-between text-slate-500"><span className="text-xs font-semibold">Réponses reçues</span><MessageSquareText className="h-4 w-4 text-orange-500"/></div><p className="mt-2 text-2xl font-black tabular-nums text-[#10275a]">{avis.length}</p></article>
      <article className="rounded-xl border bg-white p-3"><div className="flex items-center justify-between text-slate-500"><span className="text-xs font-semibold">Membres</span><UserRoundCheck className="h-4 w-4 text-blue-700"/></div><p className="mt-2 text-2xl font-black tabular-nums text-[#10275a]">{membres}</p></article>
      <article className="rounded-xl border bg-white p-3"><div className="flex items-center justify-between text-slate-500"><span className="text-xs font-semibold">Non-membres</span><UserRoundX className="h-4 w-4 text-orange-600"/></div><p className="mt-2 text-2xl font-black tabular-nums text-[#10275a]">{nonMembres}</p></article>
      <article className="rounded-xl border bg-white p-3"><div className="flex items-center justify-between text-slate-500"><span className="text-xs font-semibold">30 derniers jours</span><CalendarDays className="h-4 w-4 text-orange-500"/></div><p className="mt-2 text-2xl font-black tabular-nums text-[#10275a]">{dernierMois}</p></article>
    </div>}
    <div className="flex flex-wrap items-center gap-2">
      <div className="relative min-w-[220px] flex-1"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"/><Input value={recherche} onChange={e=>setRecherche(e.target.value)} placeholder="Rechercher dans les avis" className="h-10 bg-white pl-9"/></div>
      <div className="flex gap-1.5 overflow-x-auto">{(["tous","membre","non_membre","ancien_membre"] as const).map(x=><button key={x} type="button" onClick={()=>setFiltre(x)} className={"shrink-0 rounded-full border px-3 py-2 text-[11px] font-semibold "+(filtre===x?"border-[#10275a] bg-[#10275a] text-white":"border-slate-200 bg-white text-slate-600")}>{x==="tous"?"Tous":x==="non_membre"?"Non-membres":x==="ancien_membre"?"Anciens membres":"Membres"}</button>)}</div>
    </div>
    {q.isLoading?<div className="grid min-h-48 place-items-center text-sm text-slate-500">Chargement des avis…</div>:affiches.length===0?<div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">Aucun avis pour ce filtre.</div>:<div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">{affiches.map(carteAvis)}</div>}
    {!tous&&filtres.length>8&&<p className="text-center text-xs text-slate-500">{filtres.length-8} autre(s) avis dans la liste complète.</p>}
    {!tous&&<div className="flex justify-center pb-2"><Button asChild className="bg-[#10275a] hover:bg-[#193b78]"><Link to="/be/avis/tous">Afficher tous les avis <ArrowRight className="ml-2 h-4 w-4"/></Link></Button></div>}
    {tous&&<p className="text-xs text-slate-400">{filtres.length} avis affiché(s) · les données restent anonymes.</p>}
  </div></BureauAppLayout>;
}
