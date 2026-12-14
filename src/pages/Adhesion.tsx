import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AuthAwareLayout } from "@/components/app/AppLayout";
import { PageTitre } from "@/components/site/SiteLayout";
import { useAuth } from "@/lib/auth";
import { FORMULES, formatFCFA, type Formule } from "@/lib/mutuelle";
import { PAYS_INDICATIFS } from "@/data/countries";
import { neon } from "@/integrations/neon/client";
import { televerserDocumentPublic } from "@/lib/storage";
import { genererFicheAdhesionPdf, blobVersDataUrl } from "@/lib/adhesionPdf";
import { DEPARTEMENTS_CI } from "@/data/departements-ci";

type TypePiece = "cni" | "passeport" | "sejour" | "permis" | "autre";
type Identite = { typePiece: TypePiece; numeroPiece: string; recto: File | null; verso: File | null; lecture: string };
type PersonneCouverte = { id: number; nomComplet: string; dateNaissance: string; photo: File | null; identite: Identite };
type Tuteur = {
  nom: string; prenoms: string; adresse: string; email: string;
  whatsapp: string; secondaire: string; photo: File | null; identite: Identite;
  residenceType: "ci" | "diaspora"; departement: string; paysResidence: string;
};
type AyantDroit = { nomComplet: string; adresse: string; whatsapp: string; secondaire: string; email: string };

const telephoneValide = (value: string) => value.replace(/\D/g, "").length >= 8;
const identiteVide = (): Identite => ({ typePiece: "cni", numeroPiece: "", recto: null, verso: null, lecture: "" });
const tuteurVide: Tuteur = { nom: "", prenoms: "", adresse: "", email: "", whatsapp: "", secondaire: "", photo: null, identite: identiteVide(), residenceType: "ci", departement: "", paysResidence: "Côte d’Ivoire" };
const ayantDroitVide: AyantDroit = { nomComplet: "", adresse: "", whatsapp: "", secondaire: "", email: "" };

async function extraireNumeroPiece(file: File): Promise<string> {
  if (!file.type.startsWith("image/")) return "";
  const TextDetectorCtor = (window as unknown as {
    TextDetector?: new () => { detect: (image: HTMLImageElement) => Promise<Array<{ rawValue?: string }>> };
  }).TextDetector;
  if (!TextDetectorCtor) return "";
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const blocs = await new TextDetectorCtor().detect(image);
    const texte = blocs.map((bloc) => bloc.rawValue ?? "").join(" ");
    const candidats = texte.match(/[A-Z0-9][A-Z0-9-]{5,19}/gi) ?? [];
    return candidats.sort((a, b) => b.length - a.length)[0] ?? "";
  } catch {
    return "";
  } finally {
    URL.revokeObjectURL(url);
  }
}

function ChampFichier({ label, file, accept = "image/*,.pdf", onChange, required = false }: {
  label: string; file: File | null; accept?: string; onChange: (file: File | null) => void; required?: boolean;
}) {
  return (
    <div className="space-y-1">
      <Label>{label}{required ? " *" : ""}</Label>
      <Input type="file" accept={accept} required={required} onChange={(e) => onChange(e.target.files?.[0] ?? null)} />
      {file && <p className="text-xs text-muted-foreground">{file.name}</p>}
    </div>
  );
}

function Telephone({ label, onChange, required = false }: { label: string; onChange: (value: string) => void; required?: boolean }) {
  const [pays, setPays] = useState("CI");
  const [numero, setNumero] = useState("");
  const [open, setOpen] = useState(false);
  const [recherche, setRecherche] = useState("");
  const indicatif = PAYS_INDICATIFS.find((p) => p.code === pays)?.indicatif ?? "+225";
  const filtres = PAYS_INDICATIFS.filter((p) => p.nom.toLocaleLowerCase("fr").includes(recherche.toLocaleLowerCase("fr")) || p.indicatif.includes(recherche));
  return <div className="space-y-1"><Label>{label}{required ? " *" : ""}</Label><div className="relative flex min-w-0 gap-2">
    <button type="button" className="h-10 w-[82px] shrink-0 rounded-md border border-input bg-background px-2 text-sm font-semibold" aria-label="Choisir un indicatif" aria-expanded={open} onClick={() => setOpen((v) => !v)}>{indicatif} <span aria-hidden="true">⌄</span></button>
    <Input className="min-w-0 flex-1" type="tel" inputMode="tel" required={required} placeholder="Numéro" value={numero} onChange={(e) => { setNumero(e.target.value); onChange(`${indicatif} ${e.target.value}`.trim()); }} />
    {open && <div className="absolute left-0 top-11 z-50 w-72 max-w-[85vw] rounded-xl border bg-popover p-2 text-popover-foreground shadow-xl"><Input autoFocus value={recherche} onChange={(e) => setRecherche(e.target.value)} placeholder="Rechercher un pays" className="mb-2"/><div className="max-h-60 overflow-y-auto">{filtres.map((p) => <button key={p.code} type="button" className="flex w-full items-center justify-between rounded-md px-3 py-2 text-left text-sm hover:bg-accent/10" onClick={() => { setPays(p.code); onChange(`${p.indicatif} ${numero}`.trim()); setOpen(false); setRecherche(""); }}><span>{p.nom}</span><b>{p.indicatif}</b></button>)}</div></div>}
  </div></div>;
}

function PieceIdentite({ value, onChange, prefix }: {
  value: Identite; onChange: (next: Identite) => void; prefix: string;
}) {
  const passeport = value.typePiece === "passeport";
  const choisirRecto = async (file: File | null) => {
    if (!file) { onChange({ ...value, recto: null, numeroPiece: "", lecture: "" }); return; }
    onChange({ ...value, recto: file, lecture: "Lecture du document…" });
    const numero = await extraireNumeroPiece(file);
    onChange({ ...value, recto: file, numeroPiece: numero || value.numeroPiece, lecture: numero ? "Numéro détecté" : "" });
  };
  return (
    <div className="space-y-3 rounded-xl border bg-background p-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1">
          <Label htmlFor={`${prefix}-type`}>Type de pièce *</Label>
          <select id={`${prefix}-type`} className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" value={value.typePiece} onChange={(e) => onChange({ ...value, typePiece: e.target.value as TypePiece, verso: null, numeroPiece: "", lecture: "" })}>
            <option value="cni">Carte nationale d’identité</option>
            <option value="passeport">Passeport</option>
            <option value="sejour">Carte de séjour</option>
            <option value="permis">Permis de conduire</option>
            <option value="autre">Autre pièce officielle</option>
          </select>
        </div>
        <ChampFichier label={passeport ? "Page d'identité du passeport" : "Pièce — recto"} file={value.recto} onChange={(file) => void choisirRecto(file)} required />
      </div>
      {value.typePiece !== "passeport" && value.typePiece !== "autre" && <ChampFichier label="Pièce — verso" file={value.verso} onChange={(verso) => onChange({ ...value, verso })} required />}
      {value.recto && (
        <div className="space-y-1">
          <Label htmlFor={`${prefix}-numero`}>Numéro de pièce *</Label>
          <Input id={`${prefix}-numero`} required value={value.numeroPiece} placeholder="Numéro de pièce" onChange={(e) => onChange({ ...value, numeroPiece: e.target.value })} />
          
        </div>
      )}
    </div>
  );
}

function Bloc({ titre, description, children }: { titre: string; description?: string; children: ReactNode }) {
  return <section className="space-y-4 rounded-2xl border bg-card p-5 shadow-sm sm:p-6">
    <div><h2 className="text-lg font-bold">{titre}</h2>{description && <p className="mt-1 text-sm text-muted-foreground">{description}</p>}</div>
    {children}
  </section>;
}

export default function Adhesion() {
  const { user, estBureau } = useAuth();
  const [formule, setFormule] = useState<Formule>("individuelle");
  const [etape, setEtape] = useState(1);
  const [tuteur, setTuteur] = useState<Tuteur>(tuteurVide);
  const [rechercheDepartement, setRechercheDepartement] = useState("");
  useEffect(() => { document.getElementById("adhesion-workflow")?.scrollIntoView({ block: "start", behavior: "instant" }); }, [etape]);
  const [personnes, setPersonnes] = useState<PersonneCouverte[]>([{ id: 1, nomComplet: "", dateNaissance: "", photo: null, identite: identiteVide() }]);
  const [ayantDroit, setAyantDroit] = useState<AyantDroit>(ayantDroitVide);
  const [message, setMessage] = useState("");
  const [prepare, setPrepare] = useState(false);
  const [reference, setReference] = useState("");
  const [fichePdfUrl, setFichePdfUrl] = useState("");
  const [envoi, setEnvoi] = useState(false);
  const nombre = FORMULES[formule].personnes;
  const nombreResume = etape <= 1 ? 1 : Math.max(1, personnes.length);
  const formuleResume: Formule = nombreResume >= 2 ? "duo" : "individuelle";
  const adhesion = FORMULES[formuleResume].montant;
  const carences = FORMULES[formuleResume].carences;
  const mensuel = carences / 8;
  const total = adhesion + carences;

  const resume = useMemo(() => ({
    formule: FORMULES[formule].label,
    personnes: personnes.slice(0, nombre).map((p) => p.nomComplet).filter(Boolean),
  }), [formule, nombre, personnes]);

  const changerFormule = (next: Formule) => {
    setFormule(next);
    setPersonnes((current) => current.slice(0, FORMULES[next].personnes));
    setPrepare(false);
  };
  const modifierPersonne = (index: number, patch: Partial<PersonneCouverte>) => {
    setPersonnes((current) => current.map((p, i) => i === index ? { ...p, ...patch } : p));
  };
  const modifierIdentitePersonne = (index: number, identite: Identite) => modifierPersonne(index, { identite });
  const modifierTuteur = (patch: Partial<Tuteur>) => setTuteur((current) => ({ ...current, ...patch }));
  const modifierIdentiteTuteur = (identite: Identite) => setTuteur((current) => ({ ...current, identite }));

  const validerEtape = () => {
    if (etape === 1) {
      if (!tuteur.nom.trim() || !tuteur.prenoms.trim() || !tuteur.adresse.trim() || (tuteur.residenceType === "ci" ? !tuteur.departement : !tuteur.paysResidence) || !telephoneValide(tuteur.whatsapp) || !tuteur.photo || !tuteur.identite.recto || (!tuteur.identite.numeroPiece.trim()) || (!["passeport", "autre"].includes(tuteur.identite.typePiece) && !tuteur.identite.verso)) {
        setMessage("Renseignez les coordonnées, la photo et la pièce officielle du tuteur.");
        return false;
      }
    }
    if (etape === 2 && (personnes.length !== nombre || personnes.some((p) => !p.nomComplet.trim() || !p.dateNaissance || new Date(p.dateNaissance) > new Date() || !p.photo || !p.identite.recto || !p.identite.numeroPiece.trim() || (!["passeport", "autre"].includes(p.identite.typePiece) && !p.identite.verso)))) {
      setMessage("Chaque personne couverte doit avoir son nom, sa photo et sa pièce officielle.");
      return false;
    }
    if (etape === 3 && (!ayantDroit.nomComplet.trim() || !ayantDroit.adresse.trim() || !telephoneValide(ayantDroit.whatsapp))) {
      setMessage("Complétez le nom, l'adresse et le téléphone WhatsApp de l'ayant droit.");
      return false;
    }
    setMessage("");
    return true;
  };
  const suivant = () => { if (validerEtape()) setEtape((n) => Math.min(4, n + 1)); };
  const preparerDossier = async (e: FormEvent) => {
    e.preventDefault();
    if (!validerEtape()) return;
    setEnvoi(true); setMessage("");
    try {
      const adhesionId = crypto.randomUUID();
      const { photo, identite, ...tuteurInfos } = tuteur;
      const payload = {
        formule,
        tuteur: { ...tuteurInfos, formule, identite: { typePiece: identite.typePiece, numeroPiece: identite.numeroPiece } },
        personnes: personnes.map(({ photo: _photo, identite: piece, ...personne }) => ({ ...personne, identite: { typePiece: piece.typePiece, numeroPiece: piece.numeroPiece } })),
        ayantDroit,
      };
      const documents: Array<{ memberIndex: number | null; type: string; key: string; fileName: string; contentType: string }> = [];
      const ajouter = async (file: File | null, memberIndex: number | null, type: string) => {
        if (!file) return;
        const key = await televerserDocumentPublic(adhesionId, file);
        documents.push({ memberIndex, type, key, fileName: file.name, contentType: file.type });
      };
      await ajouter(photo, null, "photo_tuteur");
      await ajouter(identite.recto, null, "identite_tuteur_recto");
      await ajouter(identite.verso, null, "identite_tuteur_verso");
      for (let i = 0; i < personnes.length; i++) {
        await ajouter(personnes[i].photo, i, "photo_membre");
        await ajouter(personnes[i].identite.recto, i, "identite_membre_recto");
        await ajouter(personnes[i].identite.verso, i, "identite_membre_verso");
      }
      const { data, error } = await neon.rpc("creer_adhesion_publique", {
        _id: adhesionId,
        _tuteur: payload.tuteur,
        _membres: payload.personnes,
        _ayant_droit: payload.ayantDroit,
        _documents: documents,
      });
      if (error) throw error;
      const result = data as { numero?: string; membres?: string[] };
      const numero = result.numero ?? "";
      const fiche = await genererFicheAdhesionPdf({
        numero, formule: FORMULES[formule].label, statut: "en_attente", photoDataUrl: await blobVersDataUrl(photo),
        dateDemande: new Date().toLocaleDateString("fr-FR"),
        tuteur: { nom: payload.tuteur.nom, prenoms: payload.tuteur.prenoms, adresse: payload.tuteur.adresse, email: payload.tuteur.email, whatsapp: payload.tuteur.whatsapp, secondaire: payload.tuteur.secondaire, typePiece: payload.tuteur.identite.typePiece, numeroPiece: payload.tuteur.identite.numeroPiece, departement: payload.tuteur.departement, paysResidence: payload.tuteur.paysResidence },
        membres: await Promise.all(payload.personnes.map(async (p, i) => ({ nomComplet: p.nomComplet, dateNaissance: p.dateNaissance, typePiece: p.identite.typePiece, numeroPiece: p.identite.numeroPiece, photoDataUrl: await blobVersDataUrl(personnes[i].photo!), verifyUrl: result.membres?.[i] ? `/verify/${result.membres[i]}` : undefined }))),
        ayantDroit: { nomComplet: payload.ayantDroit.nomComplet, adresse: payload.ayantDroit.adresse, whatsapp: payload.ayantDroit.whatsapp, secondaire: payload.ayantDroit.secondaire, email: payload.ayantDroit.email },
      });
      const nomFiche = "Fiche-adhesion-" + numero + ".pdf";
      const cleFiche = await televerserDocumentPublic(adhesionId, new File([fiche], nomFiche, { type: "application/pdf" }));
      const { error: ficheError } = await neon.rpc("enregistrer_fiche_adhesion_publique", {
        _adhesion_id: adhesionId, _object_key: cleFiche, _file_name: nomFiche,
      });
      if (ficheError) throw ficheError;
      if (fichePdfUrl) URL.revokeObjectURL(fichePdfUrl);
      setFichePdfUrl(URL.createObjectURL(fiche));
      setReference(numero);
      setPrepare(true);
      setMessage("Votre demande a été enregistrée et transmise au bureau.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Impossible d’enregistrer la demande. Réessayez.");
    } finally { setEnvoi(false); }
  };

  return (
    <AuthAwareLayout area={user ? (estBureau ? "bureau" : "member") : "public"}>
      <PageTitre titre="Demande d’adhésion" sous="Préparez votre dossier, les personnes couvertes et les coordonnées de votre ayant droit." />
      <div className="container max-w-5xl py-8 sm:py-12">
        <div className="mb-6 grid grid-cols-4 gap-2" aria-label="Étapes du formulaire">
          {["Tuteur", "Personnes", "Ayant droit", "Récapitulatif"].map((label, i) => (
            <div key={label} className={`rounded-lg px-2 py-3 text-center text-xs font-semibold sm:text-sm ${etape === i + 1 ? "bg-primary text-primary-foreground" : etape > i + 1 ? "bg-accent/15 text-foreground" : "bg-muted text-muted-foreground"}`}>
              <span className="block text-[10px] opacity-70">ÉTAPE {i + 1}</span>{label}
            </div>
          ))}
        </div>

        <div className="mb-6 grid gap-3 md:grid-cols-2">
          {(["individuelle", "duo"] as Formule[]).map((f) => (
            <button key={f} type="button" onClick={() => changerFormule(f)} className={`rounded-xl border p-4 text-left transition ${formule === f ? "border-primary bg-primary/5 ring-2 ring-primary/20" : "bg-card hover:border-primary/40"}`}>
              <span className="block font-bold">{FORMULES[f].label}</span>
              <span className="mt-1 block text-2xl font-extrabold">{formatFCFA(FORMULES[f].montant)}</span>
              <span className="text-xs text-muted-foreground">Droits de carence : {formatFCFA(FORMULES[f].carences)} sur 8 mois</span>
            </button>
          ))}
        </div>

        <div id="adhesion-workflow" className="grid scroll-mt-24 gap-6 lg:grid-cols-[minmax(0,1fr)_260px]">
          <form onSubmit={preparerDossier} className="space-y-5">
            {etape === 1 && <>
              <Bloc titre="Coordonnées du tuteur" >
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1"><Label htmlFor="tuteur-nom">Nom *</Label><Input id="tuteur-nom" required value={tuteur.nom} onChange={(e) => modifierTuteur({ nom: e.target.value })} /></div>
                  <div className="space-y-1"><Label htmlFor="tuteur-prenoms">Prénoms *</Label><Input id="tuteur-prenoms" required value={tuteur.prenoms} onChange={(e) => modifierTuteur({ prenoms: e.target.value })} /></div>
                  <div className="space-y-1 sm:col-span-2"><Label htmlFor="tuteur-adresse">Adresse complète *</Label><Input id="tuteur-adresse" required value={tuteur.adresse} onChange={(e) => modifierTuteur({ adresse: e.target.value })} placeholder="Adresse complète" /></div>
                  <div className="space-y-1"><Label htmlFor="tuteur-email">E-mail (facultatif)</Label><Input id="tuteur-email" type="email" value={tuteur.email} onChange={(e) => modifierTuteur({ email: e.target.value })} /></div>
                  <div className="space-y-1 sm:col-span-2"><Label>Lieu de résidence *</Label><div className="flex gap-2">
                    <Button type="button" size="sm" variant={tuteur.residenceType === "ci" ? "default" : "outline"} onClick={() => modifierTuteur({ residenceType: "ci", paysResidence: "Côte d’Ivoire" })}>Côte d’Ivoire</Button>
                    <Button type="button" size="sm" variant={tuteur.residenceType === "diaspora" ? "default" : "outline"} onClick={() => modifierTuteur({ residenceType: "diaspora", departement: "", paysResidence: "" })}>Diaspora</Button>
                  </div></div>
                  {tuteur.residenceType === "ci" ? <div className="space-y-1 sm:col-span-2"><Label htmlFor="tuteur-departement">Département *</Label><Input value={rechercheDepartement} onChange={(e) => setRechercheDepartement(e.target.value)} placeholder="Rechercher un département" /><select id="tuteur-departement" required className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" value={tuteur.departement} onChange={(e) => modifierTuteur({ departement: e.target.value })}><option value="">Sélectionner un département</option>{DEPARTEMENTS_CI.filter((d) => d.toLocaleLowerCase("fr").includes(rechercheDepartement.toLocaleLowerCase("fr"))).map((d) => <option key={d} value={d}>{d}</option>)}</select></div> : <div className="space-y-1 sm:col-span-2"><Label htmlFor="tuteur-pays">Pays de résidence *</Label><select id="tuteur-pays" required className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" value={tuteur.paysResidence} onChange={(e) => modifierTuteur({ paysResidence: e.target.value })}><option value="">Sélectionner un pays</option>{PAYS_INDICATIFS.filter((p) => p.code !== "CI").map((p) => <option key={p.code} value={p.nom}>{p.nom}</option>)}</select></div>}
                  <Telephone label="Téléphone WhatsApp *" required onChange={(whatsapp) => modifierTuteur({ whatsapp })} />
                  <div className="sm:col-span-2"><Telephone label="Téléphone secondaire (facultatif)" onChange={(secondaire) => modifierTuteur({ secondaire })} /></div>
                </div>
              </Bloc>
              <Bloc titre="Photo et pièce d'identité du tuteur" >
                <ChampFichier label="Photo récente du tuteur" file={tuteur.photo} accept="image/*" required onChange={(photo) => modifierTuteur({ photo })} />
                <PieceIdentite prefix="tuteur" value={tuteur.identite} onChange={modifierIdentiteTuteur} />
              </Bloc>
            </>}

            {etape === 2 && <Bloc titre="Personnes couvertes" >
              {personnes.map((p, i) => (
                <details key={p.id} open={i === 0} className="space-y-3 rounded-xl border p-4">
                  <summary className="cursor-pointer font-bold">Personne couverte {i + 1} — {p.nomComplet || "Compléter la fiche"}</summary>
                  <div className="space-y-1"><Label htmlFor={`personne-${p.id}`}>Nom complet *</Label><Input id={`personne-${p.id}`} required value={p.nomComplet} onChange={(e) => modifierPersonne(i, { nomComplet: e.target.value })} placeholder="Nom et prénoms" /></div>
                  <div className="space-y-1"><Label htmlFor={ "naissance-" + p.id }>Date de naissance *</Label><Input id={ "naissance-" + p.id } type="date" required max={new Date().toISOString().slice(0, 10)} value={p.dateNaissance} onChange={(e) => modifierPersonne(i, { dateNaissance: e.target.value })} /></div>
                  <ChampFichier label="Photo récente de la personne couverte" file={p.photo} accept="image/*" required onChange={(photo) => modifierPersonne(i, { photo })} />
                  <PieceIdentite prefix={`personne-${p.id}`} value={p.identite} onChange={(identite) => modifierIdentitePersonne(i, identite)} />
                </details>
              ))}
              {personnes.length < nombre && <Button type="button" variant="outline" onClick={() => setPersonnes((current) => [...current, { id: Date.now(), nomComplet: "", dateNaissance: "", photo: null, identite: identiteVide() }])}>Ajouter une personne couverte</Button>}
              
            </Bloc>}

            {etape === 3 && <Bloc titre="Ayant droit" >
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1 sm:col-span-2"><Label htmlFor="ayant-nom">Nom complet *</Label><Input id="ayant-nom" required value={ayantDroit.nomComplet} onChange={(e) => setAyantDroit({ ...ayantDroit, nomComplet: e.target.value })} /></div>
                <div className="space-y-1 sm:col-span-2"><Label htmlFor="ayant-adresse">Adresse complète *</Label><Input id="ayant-adresse" required value={ayantDroit.adresse} onChange={(e) => setAyantDroit({ ...ayantDroit, adresse: e.target.value })} /></div>
                <Telephone label="Téléphone WhatsApp *" required onChange={(whatsapp) => setAyantDroit((current) => ({ ...current, whatsapp }))} />
                <Telephone label="Téléphone secondaire (facultatif)" onChange={(secondaire) => setAyantDroit((current) => ({ ...current, secondaire }))} />
                <div className="space-y-1 sm:col-span-2"><Label htmlFor="ayant-email">E-mail (facultatif)</Label><Input id="ayant-email" type="email" value={ayantDroit.email} onChange={(e) => setAyantDroit({ ...ayantDroit, email: e.target.value })} /></div>
              </div>
            </Bloc>}

            {etape === 4 && <Bloc titre="Vérification du dossier" >
              <div className="space-y-3 text-sm">
                <p><b>Tuteur :</b> {tuteur.nom} {tuteur.prenoms}</p>
                <p><b>Adresse :</b> {tuteur.adresse}</p>
                <p><b>WhatsApp :</b> {tuteur.whatsapp}</p>
                <p><b>Pièce :</b> {tuteur.identite.typePiece} — {tuteur.identite.numeroPiece}</p>
                <div className="border-t pt-3"><b>Personnes couvertes :</b>{resume.personnes.length ? resume.personnes.map((nom) => <p key={nom}>{nom}</p>) : <p>À compléter</p>}</div>
                <div className="border-t pt-3"><b>Ayant droit :</b> {ayantDroit.nomComplet}<p>{ayantDroit.adresse}</p><p>{ayantDroit.whatsapp}</p></div>
                <div className="border-t pt-3"><b>Formule :</b> {resume.formule}</div>
              </div>
            </Bloc>}

            {message && <p className="rounded-lg bg-secondary p-3 text-sm font-semibold" role="status">{message}</p>}
            {prepare && <div className="rounded-xl border border-emerald-300 bg-emerald-50 p-4 text-sm text-emerald-950">
              <b>Demande enregistrée.</b> Référence : <strong>{reference}</strong>. Votre dossier et ses pièces ont été transmis au bureau pour examen.
              {fichePdfUrl && <a className="mt-3 inline-flex rounded-md bg-primary px-4 py-2 font-semibold text-primary-foreground" href={fichePdfUrl} download={"LE-GARROT-" + reference + ".pdf"}>Télécharger ma fiche PDF</a>}
              <a className="mt-3 ml-3 inline-flex rounded-md border px-4 py-2 font-semibold" href="/inscription-membre">Créer mon accès adhérent</a>
            </div>}
            <div className="flex flex-wrap justify-between gap-3">
              <Button type="button" variant="outline" disabled={etape === 1} onClick={() => { setMessage(""); setEtape((n) => n - 1); }}>Précédent</Button>
              {etape < 4
                ? <Button type="button" onClick={suivant} className="bg-accent text-accent-foreground">Continuer</Button>
                : <Button type="submit" disabled={prepare || envoi} className="bg-accent text-accent-foreground">{envoi ? "Transmission…" : "Transmettre la demande"}</Button>}
            </div>
          </form>

          <aside className="order-first h-fit space-y-2 rounded-xl border bg-card p-3 shadow-sm lg:order-last lg:sticky lg:top-24">
            <h2 className="font-bold text-sm">Résumé des droits</h2><p className="text-xs text-muted-foreground">{nombreResume} personne(s) couverte(s)</p>
            <div><p className="text-xs text-muted-foreground">Droit d'adhésion</p><p className="text-base font-extrabold">{formatFCFA(adhesion)}</p></div>
            <div><p className="text-xs text-muted-foreground">Droits de carence sur 8 mois</p><p className="text-base font-extrabold">{formatFCFA(carences)}</p></div>
            <div><p className="text-xs text-muted-foreground">Mensualité de carence</p><p className="text-base font-extrabold">{formatFCFA(mensuel)} / mois</p></div>
            <div className="border-t pt-3"><p className="text-xs text-muted-foreground">Total des droits sur le cycle</p><p className="text-xl font-extrabold">{formatFCFA(total)}</p></div>
            <p className="text-xs leading-relaxed text-muted-foreground">Les droits d'adhésion et de carence ne sont pas remboursables. Le paiement et l'ouverture des carences interviendront selon la procédure validée par le bureau.</p>
          </aside>
        </div>
      </div>
    </AuthAwareLayout>
  );
}
