import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Archive, Download, Eye, FileText, Pencil, RotateCcw, Search, UserRound, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { neon } from "@/integrations/neon/client";
import { ouvrirDocument } from "@/lib/storage";
import { exporterCSV, exporterToutJSON, type ExportKind } from "@/lib/export-mutuelle";
import type { Data, Membre } from "@/lib/store";

type DocumentAdhesion = { id: string; document_type: string; object_key: string; file_name: string; content_type: string };
type JournalOperation = { id: string; acteur_id: string; entite: string; entite_id: string; action: string; motif: string; details: unknown; created_at: string };

const champsExport: { value: ExportKind; label: string }[] = [
  { value: "adhesions", label: "Adhésions" }, { value: "membres", label: "Membres" },
  { value: "paiements", label: "Paiements" }, { value: "dossiers", label: "Dossiers décès" },
  { value: "prets", label: "Prêts" }, { value: "reconstitutions", label: "Reconstitutions" },
  { value: "relances", label: "Relances" },
];

export function GestionDonnees({ data, onRefresh, onMessage }: {
  data: Data; onRefresh: () => void; onMessage: (message: string) => void;
}) {
  const [recherche, setRecherche] = useState("");
  const [selection, setSelection] = useState("");
  const [documents, setDocuments] = useState<DocumentAdhesion[]>([]);
  const [journal, setJournal] = useState<JournalOperation[]>([]);
  const [journalRefresh, setJournalRefresh] = useState(0);
  const [chargementDocuments, setChargementDocuments] = useState(false);
  const [exportType, setExportType] = useState<ExportKind>("adhesions");
  const [edition, setEdition] = useState(false);
  const [form, setForm] = useState<Record<string, string>>({});
  const [membreEdition, setMembreEdition] = useState<Membre | null>(null);
  const [membreForm, setMembreForm] = useState({ nom: "", prenoms: "", type_piece: "cni", numero_piece: "", raison: "" });
  const [motifArchivage, setMotifArchivage] = useState("");
  const [archivageOuvert, setArchivageOuvert] = useState(false);
  const [actionEnCours, setActionEnCours] = useState(false);

  const adhesionsFiltrees = useMemo(() => {
    const terme = recherche.trim().toLocaleLowerCase("fr");
    return data.adhesions.filter((a) => !terme || [a.numero, a.nom, a.prenoms, a.telephone, a.whatsapp, a.adresse].join(" ").toLocaleLowerCase("fr").includes(terme));
  }, [data.adhesions, recherche]);
  const adhesion = data.adhesions.find((a) => a.id === selection) ?? null;

  useEffect(() => {
    let actif = true;
    void neon.from("journal_operations").select("id,acteur_id,entite,entite_id,action,motif,details,created_at")
      .order("created_at", { ascending: false }).limit(30)
      .then(({ data: rows, error }) => {
        if (!actif) return;
        if (!error) setJournal((rows ?? []) as JournalOperation[]);
      });
    return () => { actif = false; };
  }, [journalRefresh]);

  useEffect(() => {
    if (!selection) { setDocuments([]); return; }
    let actif = true;
    setChargementDocuments(true);
    void (async () => {
      try {
        const { data: rows, error } = await neon.from("adhesion_documents").select("id,document_type,object_key,file_name,content_type")
          .eq("adhesion_id", selection).order("created_at", { ascending: true });
        if (!actif) return;
        if (error) { onMessage("Impossible de charger les pièces du dossier : " + error.message); setDocuments([]); }
        else setDocuments((rows ?? []) as DocumentAdhesion[]);
      } finally {
        if (actif) setChargementDocuments(false);
      }
    })();
    return () => { actif = false; };
  }, [selection, onMessage]);

  useEffect(() => {
    if (!adhesion) { setEdition(false); return; }
    setForm({
      nom: adhesion.nom, prenoms: adhesion.prenoms, telephone: adhesion.telephone, whatsapp: adhesion.whatsapp,
      email: adhesion.email ?? "", adresse: adhesion.adresse ?? "", commune: adhesion.commune,
      telephone_secondaire: adhesion.telephoneSecondaire ?? "", ayant_droit_nom: adhesion.ayantDroitNom ?? "",
      ayant_droit_filiation: adhesion.ayantDroitFiliation ?? "", ayant_droit_adresse: adhesion.ayantDroitAdresse ?? "",
      ayant_droit_whatsapp: adhesion.ayantDroitWhatsapp ?? "", ayant_droit_secondaire: adhesion.ayantDroitSecondaire ?? "",
      departement: adhesion.departement ?? "", pays_residence: adhesion.paysResidence ?? "",
    });
    setEdition(false);
    setArchivageOuvert(false);
  }, [selection, adhesion?.id]);

  const executer = async (action: () => Promise<unknown>, succes: string) => {
    setActionEnCours(true); onMessage("");
    try { await action(); onMessage(succes); onRefresh(); setJournalRefresh((v) => v + 1); }
    catch (error) { onMessage(error instanceof Error ? error.message : "L’opération a échoué."); }
    finally { setActionEnCours(false); }
  };

  const enregistrerAdhesion = () => {
    if (!adhesion) return;
    const patch = {
      nom: form.nom.trim(), prenoms: form.prenoms.trim(), telephone: form.telephone.trim(),
      whatsapp: form.whatsapp.trim(), email: form.email.trim() || null, adresse: form.adresse.trim(),
      commune: form.commune.trim(), telephone_secondaire: form.telephone_secondaire.trim(),
      ayant_droit_nom: form.ayant_droit_nom.trim(), ayant_droit_filiation: form.ayant_droit_filiation.trim(),
      ayant_droit_adresse: form.ayant_droit_adresse.trim(), ayant_droit_whatsapp: form.ayant_droit_whatsapp.trim(),
      ayant_droit_secondaire: form.ayant_droit_secondaire.trim(), departement: form.departement.trim(),
      pays_residence: form.pays_residence.trim(),
    };
    return executer(async () => {
      const { error } = await neon.rpc("modifier_adhesion_bureau", { _adhesion_id: adhesion.id, _patch: patch });
      if (error) throw error;
      setEdition(false);
    }, "Fiche adhésion mise à jour.");
  };

  const enregistrerMembre = () => {
    if (!membreEdition) return;
    return executer(async () => {
      const { error } = await neon.rpc("modifier_membre_bureau", {
        _membre_id: membreEdition.id, _nom: membreForm.nom, _prenoms: membreForm.prenoms,
        _type_piece: membreForm.type_piece, _numero_piece: membreForm.numero_piece, _raison: membreForm.raison,
      });
      if (error) throw error;
      setMembreEdition(null);
    }, "Fiche membre mise à jour.");
  };

  return <section id="adherents" className="scroll-mt-24 space-y-4 rounded-2xl border bg-card p-5 sm:p-6">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div><h2 className="text-xl font-bold">Registre des adhésions et des membres</h2>
        <p className="mt-1 text-sm text-muted-foreground">{data.adhesions.length} dossier(s) · {data.adhesions.reduce((n, a) => n + a.membres.length, 0)} fiche(s) membre</p></div>
      <Button asChild><Link to="/adhesion"><UserRound className="mr-2 h-4 w-4"/>Nouvelle adhésion</Link></Button>
    </div>
    <div className="grid gap-2 lg:grid-cols-[minmax(0,1fr)_220px_auto_auto]">
      <div className="relative"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"/><Input className="pl-9" placeholder="Rechercher par référence, nom ou téléphone" value={recherche} onChange={(e) => setRecherche(e.target.value)}/></div>
      <select aria-label="Type d’export CSV" className="h-10 rounded-md border border-input bg-background px-3 text-sm" value={exportType} onChange={(e) => setExportType(e.target.value as ExportKind)}>{champsExport.map((x) => <option key={x.value} value={x.value}>{x.label}</option>)}</select>
      <Button type="button" variant="outline" onClick={() => exporterCSV(data, exportType)}><Download className="mr-2 h-4 w-4"/>Exporter CSV</Button>
      <Button type="button" variant="outline" onClick={() => exporterToutJSON(data, journal)}><FileText className="mr-2 h-4 w-4"/>Export complet</Button>
    </div>
    <div className="grid gap-4 lg:grid-cols-[minmax(250px,0.8fr)_minmax(0,1.5fr)]">
      <div className="max-h-[620px] overflow-y-auto rounded-xl border">
        {adhesionsFiltrees.length === 0 ? <p className="p-4 text-sm text-muted-foreground">Aucun dossier correspondant.</p> : adhesionsFiltrees.map((a) =>
          <button type="button" key={a.id} onClick={() => setSelection(a.id)} className={"w-full border-b p-3 text-left transition last:border-0 hover:bg-muted/60 " + (selection === a.id ? "bg-accent/10 ring-1 ring-inset ring-accent" : "")}>
            <span className="flex items-center justify-between gap-2"><b className="truncate">{a.numero} · {a.prenoms} {a.nom}</b><span className="shrink-0 rounded-full bg-muted px-2 py-1 text-[10px]">{a.statut}</span></span>
            <span className="mt-1 block text-xs text-muted-foreground">{a.telephone} · {a.membres.length} membre(s)</span>
          </button>)}
      </div>
      <div className="min-w-0 rounded-xl border p-4">
        {!adhesion ? <div className="flex min-h-48 flex-col items-center justify-center text-center text-sm text-muted-foreground"><Eye className="mb-2 h-6 w-6"/><p>Sélectionnez un dossier pour consulter sa fiche, ses membres et ses documents.</p></div> : <>
          <div className="flex flex-wrap items-start justify-between gap-3 border-b pb-3">
            <div><p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Dossier {adhesion.numero}</p><h3 className="text-lg font-bold">{adhesion.prenoms} {adhesion.nom}</h3><p className="text-sm text-muted-foreground">{adhesion.telephone} · {adhesion.statut} · {adhesion.validationStatut}</p></div>
            <div className="flex flex-wrap gap-2">
              <Button type="button" size="sm" variant="outline" onClick={() => setEdition((v) => !v)}><Pencil className="mr-1 h-4 w-4"/>{edition ? "Fermer" : "Modifier"}</Button>
              {adhesion.statut === "attente_paiement" && adhesion.validationStatut === "en_attente" && <Button type="button" size="sm" variant="outline" onClick={() => setArchivageOuvert((v) => !v)}><Archive className="mr-1 h-4 w-4"/>Archiver</Button>}
              {adhesion.statut === "archivee" && <Button type="button" size="sm" variant="outline" disabled={actionEnCours} onClick={() => void executer(async () => { const { error } = await neon.rpc("restaurer_adhesion", { _adhesion_id: adhesion.id }); if (error) throw error; }, "Demande restaurée.")}><RotateCcw className="mr-1 h-4 w-4"/>Restaurer</Button>}
            </div>
          </div>
          {archivageOuvert && <div className="my-3 rounded-lg border border-destructive/30 bg-destructive/5 p-3"><Label htmlFor="motif-archivage">Motif de l’archivage</Label><Input id="motif-archivage" value={motifArchivage} onChange={(e) => setMotifArchivage(e.target.value)} placeholder="Précisez le motif"/><div className="mt-2 flex gap-2"><Button size="sm" variant="destructive" disabled={actionEnCours || motifArchivage.trim().length < 3} onClick={() => void executer(async () => { const { error } = await neon.rpc("archiver_adhesion", { _adhesion_id: adhesion.id, _raison: motifArchivage.trim() }); if (error) throw error; setMotifArchivage(""); setArchivageOuvert(false); }, "Demande archivée. Elle reste consultable et peut être restaurée.")}>Confirmer l’archivage</Button><Button size="sm" variant="ghost" onClick={() => setArchivageOuvert(false)}>Annuler</Button></div></div>}
          {edition && <div className="my-3 space-y-3 rounded-lg bg-muted/40 p-3">
            <h4 className="font-semibold">Modifier les coordonnées du dossier</h4>
            <div className="grid gap-2 sm:grid-cols-2">
              {([["nom","Nom du tuteur"],["prenoms","Prénoms"],["telephone","Téléphone principal"],["whatsapp","WhatsApp"],["email","E-mail"],["adresse","Adresse"],["commune","Commune"],["telephone_secondaire","Téléphone secondaire"],["ayant_droit_nom","Ayant droit"],["ayant_droit_filiation","Filiation"],["ayant_droit_adresse","Adresse de l’ayant droit"],["ayant_droit_whatsapp","WhatsApp de l’ayant droit"],["ayant_droit_secondaire","Second téléphone ayant droit"],["departement","Département"],["pays_residence","Pays de résidence"]] as const).map(([key,label]) => <div key={key} className="space-y-1"><Label htmlFor={"edit-"+key}>{label}</Label><Input id={"edit-"+key} type={key === "email" ? "email" : "text"} value={form[key] ?? ""} onChange={(e) => setForm((current) => ({ ...current, [key]: e.target.value }))}/></div>)}
            </div>
            <div className="flex flex-wrap gap-2"><Button type="button" disabled={actionEnCours || !form.nom?.trim() || !form.prenoms?.trim() || !form.telephone?.trim() || !form.whatsapp?.trim()} onClick={() => void enregistrerAdhesion()}>Enregistrer les modifications</Button><Button type="button" variant="outline" onClick={() => setEdition(false)}>Annuler</Button></div>
          </div>}
          <div className="grid gap-2 py-3 text-sm sm:grid-cols-2">
            <p><b>Adresse :</b> {adhesion.adresse || adhesion.commune}</p><p><b>E-mail :</b> {adhesion.email || "—"}</p>
            <p><b>Résidence :</b> {adhesion.residenceType === "diaspora" ? adhesion.paysResidence : "Côte d’Ivoire · " + (adhesion.departement || "—")}</p>
            <p><b>Formule :</b> {adhesion.formule} · {adhesion.effectifTotal} personne(s)</p>
            <p><b>Droit d’adhésion :</b> {adhesion.montantAdhesion?.toLocaleString("fr-FR")} FCFA</p><p><b>Carences :</b> {adhesion.montantCarences?.toLocaleString("fr-FR")} FCFA</p>
            <p><b>Ayant droit :</b> {adhesion.ayantDroitNom || "—"} · {adhesion.ayantDroitFiliation || "—"}</p>
            <p><b>Contact ayant droit :</b> {adhesion.ayantDroitWhatsapp || "—"}</p>
          </div>
          <div className="border-t pt-3"><h4 className="font-semibold">Personnes rattachées</h4>
            <div className="mt-2 space-y-2">{adhesion.membres.map((m) => <div key={m.id} className="rounded-lg border p-3">
              <div className="flex flex-wrap items-start justify-between gap-2"><div><b>{m.prenoms} {m.nom}</b><p className="text-xs text-muted-foreground">{m.lien} · {m.statut} · {m.typePiece || "Pièce"} {m.numeroPiece || "—"}</p></div>
                {m.statut === "actif" && <Button type="button" size="sm" variant="outline" onClick={() => { setMembreEdition(m); setMembreForm({ nom: m.nom, prenoms: m.prenoms, type_piece: m.typePiece || "cni", numero_piece: m.numeroPiece || "", raison: "" }); }}><Pencil className="mr-1 h-3 w-3"/>Modifier</Button>}
              </div>
              {membreEdition?.id === m.id && <div className="mt-3 grid gap-2 rounded-md bg-muted/50 p-3 sm:grid-cols-2">
                <div><Label>Nom</Label><Input value={membreForm.nom} onChange={(e) => setMembreForm((v) => ({ ...v, nom: e.target.value }))}/></div>
                <div><Label>Prénoms</Label><Input value={membreForm.prenoms} onChange={(e) => setMembreForm((v) => ({ ...v, prenoms: e.target.value }))}/></div>
                <div><Label>Type de pièce</Label><select className="h-10 w-full rounded-md border bg-background px-3 text-sm" value={membreForm.type_piece} onChange={(e) => setMembreForm((v) => ({ ...v, type_piece: e.target.value }))}><option value="cni">CNI</option><option value="passeport">Passeport</option><option value="sejour">Carte de séjour</option><option value="permis">Permis</option><option value="autre">Autre</option></select></div>
                <div><Label>Numéro de pièce</Label><Input value={membreForm.numero_piece} onChange={(e) => setMembreForm((v) => ({ ...v, numero_piece: e.target.value }))}/></div>
                <div className="sm:col-span-2"><Label>Motif de modification</Label><Input value={membreForm.raison} onChange={(e) => setMembreForm((v) => ({ ...v, raison: e.target.value }))} placeholder="Motif obligatoire"/></div>
                <div className="flex gap-2 sm:col-span-2"><Button type="button" size="sm" disabled={actionEnCours || !membreForm.nom.trim() || !membreForm.prenoms.trim() || !membreForm.numero_piece.trim() || membreForm.raison.trim().length < 3} onClick={() => void enregistrerMembre()}>Enregistrer</Button><Button type="button" size="sm" variant="ghost" onClick={() => setMembreEdition(null)}><X className="mr-1 h-3 w-3"/>Annuler</Button></div>
              </div>}
              {adhesion.statut === "attente_paiement" && adhesion.validationStatut === "en_attente" && m.lien !== "Tuteur" && m.statut === "actif" && <Button type="button" size="sm" variant="ghost" className="mt-2 text-destructive" onClick={() => { const raison = window.prompt("Motif du retrait (minimum 3 caractères)"); if (!raison?.trim()) return; void executer(async () => { const { error } = await neon.rpc("retirer_membre", { _membre_id: m.id, _raison: raison.trim() }); if (error) throw error; }, "Personne retirée du dossier.") }}>Retirer cette personne</Button>}
            </div>)}</div>
          </div>
          <div className="border-t pt-3"><div className="flex items-center justify-between gap-2"><h4 className="font-semibold">Pièces et documents</h4><span className="text-xs text-muted-foreground">{documents.length} fichier(s)</span></div>
            {chargementDocuments ? <p className="py-2 text-sm text-muted-foreground">Chargement des documents…</p> : documents.length === 0 ? <p className="py-2 text-sm text-muted-foreground">Aucun document associé.</p> : <div className="mt-2 grid gap-2 sm:grid-cols-2">{documents.map((doc) => <button type="button" key={doc.id} className="flex min-w-0 items-center gap-2 rounded-lg border p-2 text-left text-sm hover:bg-muted" onClick={() => void ouvrirDocument(adhesion.id, "pieces-adhesion", doc.object_key)}><FileText className="h-4 w-4 shrink-0"/><span className="min-w-0 truncate">{doc.file_name || doc.document_type}</span><Eye className="ml-auto h-4 w-4 shrink-0"/></button>)}</div>}
          </div>
        </>}
      </div>
    </div>
    <div className="rounded-xl border p-4">
      <div className="flex flex-wrap items-center justify-between gap-2"><div><h3 className="font-semibold">Journal des opérations</h3><p className="text-xs text-muted-foreground">Les modifications, retraits, archivages, restaurations et annulations sont tracés.</p></div><span className="text-xs text-muted-foreground">{journal.length} opérations récentes</span></div>
      {journal.length === 0 ? <p className="mt-3 text-sm text-muted-foreground">Aucune opération administrative enregistrée.</p> : <div className="mt-3 overflow-x-auto"><table className="w-full min-w-[560px] text-left text-sm"><thead><tr className="border-b text-xs text-muted-foreground"><th className="py-2 pr-3">Date</th><th className="py-2 pr-3">Action</th><th className="py-2 pr-3">Élément</th><th className="py-2">Motif</th></tr></thead><tbody>{journal.map((entry) => <tr key={entry.id} className="border-b last:border-0"><td className="whitespace-nowrap py-2 pr-3">{new Date(entry.created_at).toLocaleString("fr-FR")}</td><td className="py-2 pr-3 font-medium">{entry.action}</td><td className="py-2 pr-3">{entry.entite} · {entry.entite_id.slice(0,8).toUpperCase()}</td><td className="py-2">{entry.motif || "—"}</td></tr>)}</tbody></table></div>}
    </div>
    <p className="text-xs text-muted-foreground">Les paiements et les reconstitutions constituent des historiques comptables : ils sont consultables et exportables, mais ne sont jamais supprimés ou modifiés depuis le registre. Les suppressions de dossiers sont remplacées par un archivage traçable.</p>
  </section>;
}
