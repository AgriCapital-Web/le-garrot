import { useEffect, useState } from "react";
import { Download, FileText, History } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { exporterCSV, exporterToutJSON, type ExportKind } from "@/lib/export-mutuelle";
import type { Data } from "@/lib/store";

type JournalOperation = { id: string; acteur_id: string; entite: string; entite_id: string; action: string; motif: string; details: unknown; created_at: string };
const champsExport: { value: ExportKind; label: string }[] = [
  { value: "adhesions", label: "Adhésions" }, { value: "membres", label: "Membres" },
  { value: "paiements", label: "Paiements" }, { value: "dossiers", label: "Dossiers décès" },
  { value: "prets", label: "Prêts" }, { value: "reconstitutions", label: "Reconstitutions" },
  { value: "relances", label: "Relances" },
];
export function GestionDonnees({ data, onMessage }: { data: Data; onMessage: (message: string) => void }) {
  const [journal, setJournal] = useState<JournalOperation[]>([]);
  const [exportType, setExportType] = useState<ExportKind>("adhesions");
  useEffect(() => {
    let actif = true;
    void supabase.from("journal_operations").select("id,acteur_id,entite,entite_id,action,motif,details,created_at").order("created_at", { ascending: false }).limit(50)
      .then(({ data: rows, error }) => { if (!actif) return; if (error) onMessage("Impossible de charger le journal : " + error.message); else setJournal((rows ?? []) as JournalOperation[]); });
    return () => { actif = false; };
  }, [onMessage]);
  return <div className="space-y-4">
    <section className="rounded-2xl border bg-white p-4 sm:p-5">
      <div className="flex items-center gap-3"><span className="grid h-10 w-10 place-items-center rounded-xl bg-blue-50 text-[#10275a]"><Download className="h-5 w-5"/></span><div><h2 className="font-bold text-[#10275a]">Exports des données</h2><p className="text-xs text-slate-500">Choisissez précisément les données à extraire.</p></div></div>
      <div className="mt-4 flex flex-wrap gap-2"><select aria-label="Type d’export CSV" className="h-10 min-w-[220px] rounded-md border border-input bg-background px-3 text-sm" value={exportType} onChange={(e) => setExportType(e.target.value as ExportKind)}>{champsExport.map((x) => <option key={x.value} value={x.value}>{x.label}</option>)}</select><Button type="button" variant="outline" onClick={() => exporterCSV(data, exportType)}><Download className="mr-2 h-4 w-4"/>Exporter CSV</Button><Button type="button" onClick={() => exporterToutJSON(data, journal)}><FileText className="mr-2 h-4 w-4"/>Export complet</Button></div>
    </section>
    <section className="rounded-2xl border bg-white p-4 sm:p-5">
      <div className="flex items-center justify-between gap-3"><div className="flex items-center gap-2"><History className="h-5 w-5 text-[#10275a]"/><h2 className="font-bold text-[#10275a]">Journal des opérations</h2></div><span className="text-xs text-slate-500">{journal.length} opérations récentes</span></div>
      {journal.length===0?<p className="mt-3 text-sm text-slate-500">Aucune opération administrative enregistrée.</p>:<div className="mt-3 overflow-x-auto"><table className="w-full min-w-[620px] text-left text-sm"><thead><tr className="border-b text-xs text-slate-500"><th className="py-2 pr-3">Date</th><th className="py-2 pr-3">Action</th><th className="py-2 pr-3">Élément</th><th className="py-2">Motif</th></tr></thead><tbody>{journal.map((entry)=><tr key={entry.id} className="border-b last:border-0"><td className="whitespace-nowrap py-2 pr-3">{new Date(entry.created_at).toLocaleString("fr-FR")}</td><td className="py-2 pr-3 font-medium">{entry.action}</td><td className="py-2 pr-3">{entry.entite} · {entry.entite_id.slice(0,8).toUpperCase()}</td><td className="py-2">{entry.motif||"—"}</td></tr>)}</tbody></table></div>}
    </section>
  </div>;
}
