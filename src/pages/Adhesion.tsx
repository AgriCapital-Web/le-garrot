import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AuthAwareLayout } from "@/components/app/AppLayout";
import { PageTitre } from "@/components/site/SiteLayout";
import { useAuth } from "@/lib/auth";
import { FORMULES, formatFCFA, tarifsPourEffectif, formulePourEffectif } from "@/lib/mutuelle";
import { PAYS_INDICATIFS } from "@/data/countries";
import { neon } from "@/integrations/neon/client";
import { televerserDocumentPublic } from "@/lib/storage";
import { ouvrirAccesMembre } from "@/lib/member-access";
import { majuscules, premiereLettreMajuscule } from "@/lib/form-format";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { chargerBrouillonAdhesion, enregistrerBrouillonAdhesion, supprimerBrouillonAdhesion } from "@/lib/adhesion-draft";

import { DEPARTEMENTS_CI } from "@/data/departements-ci";

type TypePiece = "cni" | "passeport" | "sejour" | "permis" | "autre";
type Identite = { typePiece: TypePiece; numeroPiece: string; recto: File | null; verso: File | null };
type PersonneCouverte = { id: number; nomComplet: string; identite: Identite };
type Tuteur = {
  nom: string; prenoms: string; adresse: string; email: string;
  whatsapp: string; secondaire: string; photo: File | null; identite: Identite;
  residenceType: "ci" | "diaspora"; departement: string; paysResidence: string;
};
type AyantDroit = { nomComplet: string; filiation: string; adresse: string; whatsapp: string; secondaire: string };

const telephoneValide = (value: string) => value.replace(/\D/g, "").length >= 8;
const identiteVide = (): Identite => ({ typePiece: "cni", numeroPiece: "", recto: null, verso: null });
const tuteurVide: Tuteur = { nom: "", prenoms: "", adresse: "", email: "", whatsapp: "", secondaire: "", photo: null, identite: identiteVide(), residenceType: "ci", departement: "", paysResidence: "Côte d’Ivoire" };
const ayantDroitVide: AyantDroit = { nomComplet: "", filiation: "", adresse: "", whatsapp: "", secondaire: "" };

function extraireCandidatNumero(texte: string): string {
  const normalise = texte.toUpperCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const etiquettes = [
    /(?:N[°O]|NUM(?:E|É)RO)\s*(?:DE\s*)?(?:PIECE|CARTE|IDENTITE|DOCUMENT)\s*[:#-]?\s*([A-Z0-9-]{6,24})/,
    /(?:IDENTITY|DOCUMENT|CARD)\s*(?:NO|NUMBER|N[°O])\s*[:#-]?\s*([A-Z0-9-]{6,24})/,
    /\b(?:CNI|NIN|ID)\s*[:#-]\s*([A-Z0-9-]{6,24})/,
  ];
  // L’OCR confond parfois le code pays « CIV » avec les premiers caractères
  // du numéro ivoirien « CI… ». On retire uniquement ce préfixe parasite.
  const nettoyerCandidat = (value: string) =>
    value.replace(/[^A-Z0-9-]/g, "").replace(/^CIV(?=CI\d)/, "");
  for (const pattern of etiquettes) {
    const match = normalise.match(pattern);
    if (match?.[1]) return nettoyerCandidat(match[1]);
  }
  const candidats = normalise.match(/\b[A-Z0-9][A-Z0-9-]{7,19}\b/g) ?? [];
  const filtres = candidats.filter((value) =>
    /\d/.test(value) &&
    !/^(?:COTE|IVOIRE|REPUBLIQUE|IDENTITE|NATIONALE|PASSEPORT)$/.test(value)
  );
  return filtres.map(nettoyerCandidat).sort((x, y) => y.length - x.length)[0] ?? "";
}

async function creerMoteurOCR() {
  const { createWorker } = await import("tesseract.js");
  return createWorker("fra+eng");
}
let moteurOCR: ReturnType<typeof creerMoteurOCR> | null = null;

async function extraireNumeroPiece(file: File): Promise<string> {
  if (!file.type.startsWith("image/")) return "";
  let texte = "";
  const TextDetectorCtor = (window as unknown as {
    TextDetector?: new () => { detect: (image: HTMLImageElement) => Promise<Array<{ rawValue?: string }>> };
  }).TextDetector;
  if (TextDetectorCtor) {
    const url = URL.createObjectURL(file);
    try {
      const image = new Image();
      image.src = url;
      await image.decode();
      const blocs = await new TextDetectorCtor().detect(image);
      texte = blocs.map((bloc) => bloc.rawValue ?? "").join("\n");
      const numeroRapide = extraireCandidatNumero(texte);
      if (numeroRapide) return numeroRapide;
    } catch {
      texte = "";
    } finally {
      URL.revokeObjectURL(url);
    }
  }
  try {
    // Le moteur reste initialisé pendant la session : les lectures suivantes
    // évitent le téléchargement et le démarrage répétés des modèles OCR.
    moteurOCR ??= creerMoteurOCR();
    const worker = await moteurOCR;
    const resultat = await worker.recognize(file);
    return extraireCandidatNumero(resultat.data.text ?? texte);
  } catch (error) {
    moteurOCR = null;
    throw error;
  }
}

function ChampFichier({ label, file, accept = "image/*,.pdf", onChange, required = false }: {
  label: string; file: File | null; accept?: string; onChange: (file: File | null) => void; required?: boolean;
}) {
  return (
    <div className="space-y-1">
      <Label>{label}{required ? " *" : ""}</Label>
      <Input type="file" accept={accept} required={required && !file} onChange={(e) => onChange(e.target.files?.[0] ?? null)} />
      {file && <p className="text-xs text-muted-foreground">{file.name}</p>}
    </div>
  );
}

function decouperTelephone(telephone: string) {
  const indicatifs = [...PAYS_INDICATIFS].sort((a, b) => b.indicatif.length - a.indicatif.length);
  const paysTrouve = indicatifs.find((p) => telephone.trim().startsWith(p.indicatif));
  return paysTrouve
    ? { pays: paysTrouve.code, numero: telephone.trim().slice(paysTrouve.indicatif.length).trim() }
    : { pays: "CI", numero: telephone.trim().replace(/^\\+?225\\s*/, "") };
}

function Telephone({ label, value, onChange, required = false }: { label: string; value: string; onChange: (value: string) => void; required?: boolean }) {
  const initial = decouperTelephone(value);
  const [pays, setPays] = useState(initial.pays);
  const [numero, setNumero] = useState(initial.numero);
  const [open, setOpen] = useState(false);
  const [recherche, setRecherche] = useState("");
  useEffect(() => {
    const prochain = decouperTelephone(value);
    setPays(prochain.pays);
    setNumero(prochain.numero);
  }, [value]);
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
  const valeurCourante = useRef(value);
  const tentativeOCR = useRef(0);
  useEffect(() => { valeurCourante.current = value; }, [value]);
  const mettreAJour = (suivant: Identite) => {
    valeurCourante.current = suivant;
    onChange(suivant);
  };
  const choisirRecto = async (file: File | null) => {
    const tentative = ++tentativeOCR.current;
    if (!file) {
      mettreAJour({ ...valeurCourante.current, recto: null, numeroPiece: "" });
      return;
    }
    const valeurAvantOCR = valeurCourante.current;
    mettreAJour({ ...valeurAvantOCR, recto: file });
    let numero = "";
    try { numero = await extraireNumeroPiece(file); }
    catch (error) { console.warn("Lecture OCR indisponible:", error); }
    // Une ancienne lecture ne doit jamais écraser un nouveau fichier ou une saisie manuelle.
    if (tentative !== tentativeOCR.current || valeurCourante.current.recto !== file) return;
    const valeurAjour = valeurCourante.current;
    mettreAJour({
      ...valeurAjour,
      recto: file,
      numeroPiece: valeurAjour.numeroPiece.trim() || numero,
          });
  };
  return (
    <div className="space-y-3 rounded-xl border bg-background p-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1">
          <Label htmlFor={`${prefix}-type`}>Type de pièce *</Label>
          <select id={`${prefix}-type`} className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" value={value.typePiece} onChange={(e) => mettreAJour({ ...valeurCourante.current, typePiece: e.target.value as TypePiece, verso: null, numeroPiece: "" })}>
            <option value="cni">Carte nationale d’identité</option>
            <option value="passeport">Passeport</option>
            <option value="sejour">Carte de séjour</option>
            <option value="permis">Permis de conduire</option>
            <option value="autre">Autre pièce officielle</option>
          </select>
        </div>
        <ChampFichier label={passeport ? "Page d'identité du passeport" : "Pièce — recto"} file={value.recto} onChange={(file) => void choisirRecto(file)} required />
      </div>
      {value.typePiece !== "passeport" && value.typePiece !== "autre" && <ChampFichier label="Pièce — verso" file={value.verso} onChange={(verso) => mettreAJour({ ...valeurCourante.current, verso })} required />}
      {value.recto && (
        <div className="space-y-1">
          <Label htmlFor={`${prefix}-numero`}>Numéro de pièce *</Label>
          <Input id={`${prefix}-numero`} required value={value.numeroPiece} placeholder="Numéro de pièce" onChange={(e) => mettreAJour({ ...valeurCourante.current, numeroPiece: e.target.value })} />

          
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

function SignaturePad({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);
  const hasDrawn = useRef(false);
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const bounds = canvas.getBoundingClientRect();
    const ratio = Math.max(1, window.devicePixelRatio || 1);
    canvas.width = Math.max(1, Math.round(bounds.width * ratio));
    canvas.height = Math.round(170 * ratio);
    const context = canvas.getContext("2d");
    if (!context) return;
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    context.lineWidth = 2.4; context.lineCap = "round"; context.lineJoin = "round"; context.strokeStyle = "#163f78";
    context.clearRect(0, 0, bounds.width, 170);
    if (value) { const image = new Image(); image.onload = () => context.drawImage(image, 0, 0, bounds.width, 170); image.src = value; }
  }, [value]);
  return <canvas ref={canvasRef} aria-label="Zone de signature manuscrite" className="h-[170px] w-full touch-none rounded-xl border border-dashed border-slate-300 bg-white"
    onPointerDown={(event) => {
      const canvas = event.currentTarget, context = canvas.getContext("2d");
      if (!context) return;
      const bounds = canvas.getBoundingClientRect();
      canvas.setPointerCapture(event.pointerId);
      drawing.current = true;
      hasDrawn.current = false;
      context.clearRect(0, 0, bounds.width, 170);
      context.beginPath();
      context.moveTo(event.clientX - bounds.left, event.clientY - bounds.top);
    }}
    onPointerMove={(event) => {
      if (!drawing.current) return;
      const canvas = event.currentTarget, context = canvas.getContext("2d");
      if (!context) return;
      const bounds = canvas.getBoundingClientRect();
      context.lineTo(event.clientX - bounds.left, event.clientY - bounds.top);
      context.stroke();
      hasDrawn.current = true;
    }}
    onPointerUp={(event) => {
      if (!drawing.current) return;
      drawing.current = false;
      onChange(hasDrawn.current ? event.currentTarget.toDataURL("image/png") : "");
      hasDrawn.current = false;
    }}
    onPointerCancel={() => { drawing.current = false; hasDrawn.current = false; onChange(""); }} />;
}

export default function Adhesion() {
  const { user, estBureau } = useAuth();
  const navigate = useNavigate();
  const [etape, setEtape] = useState(1);
  const [signature, setSignature] = useState("");
  const [tuteur, setTuteur] = useState<Tuteur>(tuteurVide);
  const [sectionsOuvertes, setSectionsOuvertes] = useState<number[]>([1]);
  useEffect(() => { document.getElementById("adhesion-workflow")?.scrollIntoView({ block: "start", behavior: "instant" }); }, [etape]);
  const [personnes, setPersonnes] = useState<PersonneCouverte[]>([{ id: 1, nomComplet: "", identite: identiteVide() }]);
  const [ayantDroit, setAyantDroit] = useState<AyantDroit>(ayantDroitVide);
  const [message, setMessage] = useState("");
  const [prepare, setPrepare] = useState(false);
  const [reference, setReference] = useState("");
  const [fichePdfUrl, setFichePdfUrl] = useState("");
  const [envoi, setEnvoi] = useState(false);
  const [adhesionId, setAdhesionId] = useState<string>(() => crypto.randomUUID());
  const [brouillonCharge, setBrouillonCharge] = useState(false);
  const [brouillonEtat, setBrouillonEtat] = useState<"chargement" | "enregistrement" | "enregistre" | "erreur">("chargement");
  const [progression, setProgression] = useState({ phase: "", fait: 0, total: 0 });
  useEffect(() => {
    // Précharger le moteur OCR dès l’ouverture du formulaire pour que la
    // première lecture commence sans attendre l’initialisation des modèles.
    const moteur = moteurOCR ?? (moteurOCR = creerMoteurOCR());
    void moteur.catch(() => { moteurOCR = null; });
  }, []);
  const brouillonCourant = useRef({ adhesionId, etape, tuteur, personnes, ayantDroit, sectionsOuvertes, signature });
  brouillonCourant.current = { adhesionId, etape, tuteur, personnes, ayantDroit, sectionsOuvertes, signature };
  useEffect(() => {
    const sauvegarder = () => {
      if (!brouillonCharge || prepare) return;
      void enregistrerBrouillonAdhesion(brouillonCourant.current).catch((error) => console.warn("Sauvegarde de sécurité du brouillon impossible :", error));
    };
    const pageMasquee = () => { if (document.visibilityState === "hidden") sauvegarder(); };
    window.addEventListener("pagehide", sauvegarder);
    document.addEventListener("visibilitychange", pageMasquee);
    return () => {
      window.removeEventListener("pagehide", sauvegarder);
      document.removeEventListener("visibilitychange", pageMasquee);
    };
  }, [brouillonCharge, prepare]);
  const effectifTotal = personnes.length + 1;
  const formule = formulePourEffectif(effectifTotal);
  const tarifs = tarifsPourEffectif(effectifTotal);
  const adhesion = tarifs.montant;
  const carences = tarifs.carences;
  const mensuel = tarifs.mensuel;
  const total = adhesion + carences;
  const resume = useMemo(() => ({
    formule: FORMULES[formule].label,
    personnes: personnes.map((p) => p.nomComplet).filter(Boolean),
  }), [formule, personnes]);
  useEffect(() => {
    let actif = true;
    void chargerBrouillonAdhesion<Tuteur, PersonneCouverte, AyantDroit>()
      .then((brouillon) => {
        if (!actif) return;
        if (brouillon) {
          setAdhesionId(brouillon.adhesionId);
          setTuteur(brouillon.tuteur);
          setPersonnes(brouillon.personnes);
          setAyantDroit(brouillon.ayantDroit);
          setSignature(brouillon.signature ?? "");
          setEtape(Math.min(5, Math.max(1, brouillon.etape)));
          setSectionsOuvertes(brouillon.sectionsOuvertes?.length ? brouillon.sectionsOuvertes : [1]);
          setMessage("Votre brouillon précédent a été restauré.");
          setBrouillonEtat("enregistre");
        }
      })
      .catch((error) => console.warn("Lecture du brouillon d’adhésion impossible :", error))
      .finally(() => { if (actif) setBrouillonCharge(true); });
    return () => { actif = false; };
  }, []);

  useEffect(() => {
    const contientDonnees = Boolean(tuteur.nom || tuteur.prenoms || tuteur.adresse || tuteur.email || tuteur.whatsapp || tuteur.secondaire || tuteur.photo || tuteur.identite.numeroPiece || tuteur.identite.recto || personnes.some((p) => p.nomComplet || p.identite.numeroPiece || p.identite.recto) || ayantDroit.nomComplet || ayantDroit.adresse || ayantDroit.whatsapp || ayantDroit.secondaire || signature);
    if (!brouillonCharge || prepare || !contientDonnees) return;
    setBrouillonEtat("enregistrement");
    const timer = window.setTimeout(() => {
      void enregistrerBrouillonAdhesion({
        adhesionId, etape, tuteur, personnes, ayantDroit, sectionsOuvertes, signature,
      }).then(() => setBrouillonEtat("enregistre"))
        .catch((error) => {
          console.warn("Enregistrement automatique du brouillon impossible :", error);
          setBrouillonEtat("erreur");
        });
    }, 300);
    return () => window.clearTimeout(timer);
  }, [brouillonCharge, prepare, adhesionId, etape, tuteur, personnes, ayantDroit, sectionsOuvertes, signature]);

  const importerSignature = (file?: File) => {
    if (!file) return;
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) { setMessage("Choisissez une image PNG, JPG ou WebP pour votre signature."); return; }
    if (file.size > 5 * 1024 * 1024) { setMessage("La signature ne doit pas dépasser 5 Mo."); return; }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== "string") { setMessage("Impossible de lire ce fichier de signature."); return; }
      const image = new Image();
      image.onload = () => {
        const canvas = document.createElement("canvas");
        canvas.width = 1200;
        canvas.height = 320;
        const context = canvas.getContext("2d");
        if (!context) { setMessage("Impossible de préparer cette signature."); return; }
        const scale = Math.min(1120 / image.width, 260 / image.height);
        const width = image.width * scale;
        const height = image.height * scale;
        context.drawImage(image, (canvas.width - width) / 2, (canvas.height - height) / 2, width, height);
        const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
        for (let i = 0; i < pixels.data.length; i += 4) {
          const luminance = 0.299 * pixels.data[i] + 0.587 * pixels.data[i + 1] + 0.114 * pixels.data[i + 2];
          const ink = Math.max(0, Math.min(1, (246 - luminance) / 150));
          pixels.data[i] = 22;
          pixels.data[i + 1] = 63;
          pixels.data[i + 2] = 120;
          pixels.data[i + 3] = Math.round(pixels.data[i + 3] * ink);
        }
        context.putImageData(pixels, 0, 0);
        setSignature(canvas.toDataURL("image/png"));
        setMessage("");
      };
      image.onerror = () => setMessage("Impossible de traiter cette image de signature.");
      image.src = reader.result;
    };
    reader.onerror = () => setMessage("Impossible de lire ce fichier de signature.");
    reader.readAsDataURL(file);
  };
  const modifierPersonne = (index: number, patch: Partial<PersonneCouverte>) => {
    setPersonnes((current) => current.map((p, i) => i === index ? { ...p, ...patch } : p));
  };
  const modifierIdentitePersonne = (index: number, identite: Identite) => modifierPersonne(index, { identite });
  const modifierTuteur = (patch: Partial<Tuteur>) => setTuteur((current) => ({ ...current, ...patch }));
  const modifierIdentiteTuteur = (identite: Identite) => setTuteur((current) => ({ ...current, identite }));

  const validerEtape = (etapeCible = etape) => {
    const manquants: string[] = [];
    if (etapeCible === 1) {
      if (!tuteur.nom.trim()) manquants.push("nom du tuteur");
      if (!tuteur.prenoms.trim()) manquants.push("prénoms du tuteur");
      if (!tuteur.adresse.trim()) manquants.push("adresse complète");
      if (tuteur.residenceType === "ci" && !tuteur.departement.trim()) manquants.push("département");
      if (tuteur.residenceType === "diaspora" && !tuteur.paysResidence.trim()) manquants.push("pays de résidence");
      if (!telephoneValide(tuteur.whatsapp)) manquants.push("numéro WhatsApp du tuteur (au moins 8 chiffres)");
      if (!tuteur.photo) manquants.push("photo récente du tuteur");
      if (!tuteur.identite.recto) manquants.push("recto ou page d'identité de la pièce du tuteur");
      if (!tuteur.identite.numeroPiece.trim()) manquants.push("numéro de pièce du tuteur");
      if (!["passeport", "autre"].includes(tuteur.identite.typePiece) && !tuteur.identite.verso) manquants.push("verso de la pièce du tuteur");
    }
    if (etapeCible === 2) {
      if (personnes.length < 1) manquants.push("au moins une personne couverte");
      personnes.forEach((personne, index) => {
        const numero = index + 1;
        if (!personne.nomComplet.trim()) manquants.push("nom de la personne couverte " + numero);
        if (!personne.identite.recto) manquants.push("recto de la pièce de la personne " + numero);
        if (!personne.identite.numeroPiece.trim()) manquants.push("numéro de pièce de la personne " + numero);
        if (!["passeport", "autre"].includes(personne.identite.typePiece) && !personne.identite.verso) manquants.push("verso de la pièce de la personne " + numero);
      });
    }
    if (etapeCible === 3) {
      if (!ayantDroit.nomComplet.trim()) manquants.push("nom complet de l'ayant droit");
      if (!ayantDroit.filiation.trim()) manquants.push("lien de parenté de l'ayant droit");
      if (!ayantDroit.adresse.trim()) manquants.push("adresse de l'ayant droit");
      if (!telephoneValide(ayantDroit.whatsapp)) manquants.push("numéro WhatsApp de l'ayant droit (au moins 8 chiffres)");
    }
    if (etapeCible === 4 && !signature) manquants.push("signature du demandeur");
    if (manquants.length) {
      setMessage("À compléter : " + manquants.join(" ; ") + ".");
      return false;
    }
    setMessage("");
    return true;
  };
  const suivant = () => { if (validerEtape()) setEtape((n) => Math.min(5, n + 1)); };
  const preparerDossier = async (e: FormEvent) => {
    e.preventDefault();
    if (envoi || ![1, 2, 3, 4].every((numeroEtape) => validerEtape(numeroEtape))) return;
    setEnvoi(true); setMessage("");
    try {
      const idDossier = adhesionId;
      const { photo, identite, ...tuteurInfos } = tuteur;
      const payload = {
        formule,
        tuteur: {
          ...tuteurInfos,
          nom: majuscules(tuteurInfos.nom),
          prenoms: majuscules(tuteurInfos.prenoms),
          adresse: premiereLettreMajuscule(tuteurInfos.adresse),
          formule,
          identite: { typePiece: identite.typePiece, numeroPiece: identite.numeroPiece },
        },
        personnes: personnes.map(({ identite: piece, ...personne }) => ({
          ...personne,
          nomComplet: majuscules(personne.nomComplet),
          identite: { typePiece: piece.typePiece, numeroPiece: piece.numeroPiece },
        })),
        ayantDroit: {
          ...ayantDroit,
          nomComplet: majuscules(ayantDroit.nomComplet),
          adresse: premiereLettreMajuscule(ayantDroit.adresse),
        },
      };
      const signatureBlob = await (await fetch(signature)).blob();
      const extensionSignature = signatureBlob.type === "image/jpeg" ? "jpg" : signatureBlob.type === "image/webp" ? "webp" : "png";
      const signatureFile = new File([signatureBlob], "signature-demandeur." + extensionSignature, { type: signatureBlob.type || "image/png" });
      const fichiers: Array<{ file: File | null; memberIndex: number | null; type: string }> = [
        { file: signatureFile, memberIndex: null, type: "signature_demandeur" },
        { file: photo, memberIndex: null, type: "photo_tuteur" },
        { file: identite.recto, memberIndex: null, type: "identite_tuteur_recto" },
        { file: identite.verso, memberIndex: null, type: "identite_tuteur_verso" },
        ...personnes.flatMap((p, index) => [
          { file: p.identite.recto, memberIndex: index, type: "identite_membre_recto" },
          { file: p.identite.verso, memberIndex: index, type: "identite_membre_verso" },
        ]),
      ];
      const documents: Array<{ memberIndex: number | null; type: string; key: string; fileName: string; contentType: string }> = [];
      const piecesAEnvoyer = fichiers.filter((item) => item.file);
      setProgression({ phase: "Téléversement sécurisé des pièces", fait: 0, total: piecesAEnvoyer.length });
      for (let index = 0; index < piecesAEnvoyer.length; index += 3) {
        const lot = piecesAEnvoyer.slice(index, index + 3);
        const resultats = await Promise.all(lot.map(async ({ file, memberIndex, type }) => {
          const uploaded = file as File;
          const piece = await televerserDocumentPublic(idDossier, uploaded);
          setProgression((current) => ({ ...current, fait: current.fait + 1 }));
          return { memberIndex, type, key: piece.key, fileName: uploaded.name, contentType: piece.contentType };
        }));
        documents.push(...resultats);
      }
      setProgression({ phase: "Enregistrement du dossier dans le registre", fait: piecesAEnvoyer.length, total: piecesAEnvoyer.length });
      // L’API Neon utilise directement le rôle anonyme prévu pour les demandes publiques.
      const { data, error } = await neon.rpc("creer_adhesion_publique", {
        _id: idDossier,
        _tuteur: payload.tuteur,
        _membres: payload.personnes,
        _ayant_droit: payload.ayantDroit,
        _documents: documents,
      });
      if (error) throw error;
      const result = data as { numero?: string; membres?: string[] };
      const numero = result.numero ?? "";
      setReference(numero);
      setPrepare(true);
      setMessage("Votre demande est enregistrée. La mutuelle va examiner votre dossier.");
      setProgression({ phase: "Demande enregistrée", fait: documents.length, total: documents.length });
      try { await supprimerBrouillonAdhesion(); } catch (draftError) { console.warn("Suppression du brouillon après enregistrement :", draftError); }
      setTuteur(tuteurVide);
      setPersonnes([{ id: 1, nomComplet: "", identite: identiteVide() }]);
      setAyantDroit(ayantDroitVide);
      setSignature("");
      setEtape(1);
      setSectionsOuvertes([1]);
      setBrouillonEtat("enregistre");
      void (async () => {
        try {
          const { genererFicheAdhesionPdf, blobVersDataUrl } = await import("@/lib/adhesionPdf");
          const fiche = await genererFicheAdhesionPdf({
            numero, formule: FORMULES[formule].label, statut: "en_attente",
            photoDataUrl: await blobVersDataUrl(photo),
            signatureDataUrl: signature,
            dateDemande: new Date().toLocaleDateString("fr-FR"),
            tuteur: { nom: payload.tuteur.nom, prenoms: payload.tuteur.prenoms, adresse: payload.tuteur.adresse, email: payload.tuteur.email, whatsapp: payload.tuteur.whatsapp, secondaire: payload.tuteur.secondaire, typePiece: payload.tuteur.identite.typePiece, numeroPiece: payload.tuteur.identite.numeroPiece, departement: payload.tuteur.departement, paysResidence: payload.tuteur.paysResidence },
            membres: payload.personnes.map((personne, index) => ({
              nomComplet: personne.nomComplet,
              typePiece: personne.identite.typePiece,
              numeroPiece: personne.identite.numeroPiece,
              verifyUrl: result.membres?.[index + 1] ? "/verify/" + result.membres[index + 1] : undefined,
            })),
            ayantDroit: { nomComplet: payload.ayantDroit.nomComplet, filiation: payload.ayantDroit.filiation, adresse: payload.ayantDroit.adresse, whatsapp: payload.ayantDroit.whatsapp, secondaire: payload.ayantDroit.secondaire },
          });
          const nomFiche = "Fiche-adhesion-" + numero + ".pdf";
          const cleFiche = (await televerserDocumentPublic(idDossier, new File([fiche], nomFiche, { type: "application/pdf" }))).key;
          const { error: ficheError } = await neon.rpc("enregistrer_fiche_adhesion_publique", { _adhesion_id: idDossier, _object_key: cleFiche, _file_name: nomFiche });
          if (ficheError) throw ficheError;
          if (fichePdfUrl) URL.revokeObjectURL(fichePdfUrl);
          setFichePdfUrl(URL.createObjectURL(fiche));
        } catch (pdfError) {
          console.error("Génération de la fiche PDF après enregistrement:", pdfError);
        }
      })();
      if (!estBureau) {
        try {
          await ouvrirAccesMembre(numero, tuteur.whatsapp);
          navigate("/me?welcome=1", { replace: true });
        } catch (accessError) {
          console.error("Accès membre après adhésion enregistrée:", accessError);
          navigate("/login?reference=" + encodeURIComponent(numero) + "&telephone=" + encodeURIComponent(tuteur.whatsapp), { replace: true });
        }
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Impossible d’enregistrer la demande. Réessayez.");
    } finally {
      setEnvoi(false);
      window.setTimeout(() => setProgression({ phase: "", fait: 0, total: 0 }), 1800);
    }
  };
  return (
    <AuthAwareLayout area={user ? (estBureau ? "bureau" : "member") : "public"}>
      <PageTitre titre="Demande d’adhésion" sous="Préparez votre dossier, les personnes couvertes et les coordonnées de votre ayant droit." />
      <div className="container max-w-5xl py-8 sm:py-12">
        {!prepare && <p className="mb-3 text-right text-xs text-muted-foreground" role="status">{brouillonEtat === "enregistre" ? "Brouillon enregistré automatiquement sur cet appareil." : brouillonEtat === "erreur" ? "Sauvegarde locale impossible. Vérifiez le stockage de votre navigateur." : brouillonEtat === "enregistrement" ? "Enregistrement du brouillon…" : "Préparation du brouillon…"}</p>}
        <div className="mb-6 grid grid-cols-5 gap-2" aria-label="Étapes du formulaire">
          {["Tuteur", "Personnes", "Ayant droit", "Signature", "Récap"].map((label, i) => (
            <div key={label} className={`rounded-lg px-2 py-3 text-center text-xs font-semibold sm:text-sm ${etape === i + 1 ? "bg-primary text-primary-foreground" : etape > i + 1 ? "bg-accent/15 text-foreground" : "bg-muted text-muted-foreground"}`}>
              <span className="block text-[10px] opacity-70">ÉTAPE {i + 1}</span>{label}
            </div>
          ))}
        </div>

        <div id="adhesion-workflow" className="grid scroll-mt-24 gap-6 lg:grid-cols-[minmax(0,1fr)_260px]">
          <form onSubmit={preparerDossier} className="space-y-5">
            {!prepare && <>
            {etape === 1 && <>
              <Bloc titre="Coordonnées du tuteur" >
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1"><Label htmlFor="tuteur-nom">Nom *</Label><Input id="tuteur-nom" required value={tuteur.nom} onChange={(e) => modifierTuteur({ nom: majuscules(e.target.value) })} /></div>
                  <div className="space-y-1"><Label htmlFor="tuteur-prenoms">Prénoms *</Label><Input id="tuteur-prenoms" required value={tuteur.prenoms} onChange={(e) => modifierTuteur({ prenoms: majuscules(e.target.value) })} /></div>
                  <div className="space-y-1 sm:col-span-2"><Label htmlFor="tuteur-adresse">Adresse complète *</Label><Input id="tuteur-adresse" required value={tuteur.adresse} onChange={(e) => modifierTuteur({ adresse: premiereLettreMajuscule(e.target.value) })} placeholder="Adresse complète" /></div>
                  <div className="space-y-1"><Label htmlFor="tuteur-email">E-mail (facultatif)</Label><Input id="tuteur-email" type="email" value={tuteur.email} onChange={(e) => modifierTuteur({ email: e.target.value })} /></div>
                  <div className="space-y-1 sm:col-span-2"><Label>Lieu de résidence *</Label><div className="flex gap-2">
                    <Button type="button" size="sm" variant={tuteur.residenceType === "ci" ? "default" : "outline"} onClick={() => modifierTuteur({ residenceType: "ci", paysResidence: "Côte d’Ivoire" })}>Côte d’Ivoire</Button>
                    <Button type="button" size="sm" variant={tuteur.residenceType === "diaspora" ? "default" : "outline"} onClick={() => modifierTuteur({ residenceType: "diaspora", departement: "", paysResidence: "" })}>Diaspora</Button>
                  </div></div>
                  {tuteur.residenceType === "ci" ? <div className="space-y-1 sm:col-span-2"><Label htmlFor="tuteur-departement">Département *</Label><select id="tuteur-departement" required className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" value={tuteur.departement} onChange={(e) => modifierTuteur({ departement: e.target.value })}><option value="">Sélectionner un département</option>{DEPARTEMENTS_CI.map((d) => <option key={d} value={d}>{d}</option>)}</select></div> : <div className="space-y-1 sm:col-span-2"><Label htmlFor="tuteur-pays">Pays de résidence *</Label><select id="tuteur-pays" required className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" value={tuteur.paysResidence} onChange={(e) => modifierTuteur({ paysResidence: e.target.value })}><option value="">Sélectionner un pays</option>{PAYS_INDICATIFS.filter((p) => p.code !== "CI").map((p) => <option key={p.code} value={p.nom}>{p.nom}</option>)}</select></div>}
                  <Telephone label="Téléphone WhatsApp *" required value={tuteur.whatsapp} onChange={(whatsapp) => modifierTuteur({ whatsapp })} />
                  <div className="sm:col-span-2"><Telephone label="Téléphone secondaire (facultatif)" value={tuteur.secondaire} onChange={(secondaire) => modifierTuteur({ secondaire })} /></div>
                </div>
              </Bloc>
              <Bloc titre="Photo et pièce d'identité du tuteur" >
                <ChampFichier label="Photo récente du tuteur" file={tuteur.photo} accept="image/*" required onChange={(photo) => modifierTuteur({ photo })} />
                <PieceIdentite prefix="tuteur" value={tuteur.identite} onChange={modifierIdentiteTuteur} />
              </Bloc>
            </>}

            {etape === 2 && <Bloc titre="Personnes couvertes" >
              {personnes.map((p, i) => (
                <details
                  key={p.id}
                  open={sectionsOuvertes.includes(p.id)}
                  onToggle={(event) => {
                    const ouvert = event.currentTarget.open;
                    setSectionsOuvertes((current) => ouvert
                      ? (current.includes(p.id) ? current : [...current, p.id])
                      : current.filter((id) => id !== p.id));
                  }}
                  className="space-y-3 rounded-xl border p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <summary className="min-w-0 flex-1 cursor-pointer font-bold">Personne couverte {i + 1} — {p.nomComplet || "Compléter la fiche"}</summary>
                    {i > 0 && (
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                        onClick={() => {
                          setPersonnes((current) => current.filter((personne) => personne.id !== p.id));
                          setSectionsOuvertes((current) => current.filter((id) => id !== p.id));
                          setMessage("");
                        }}
                      >
                        Supprimer cette personne
                      </Button>
                    )}
                  </div>
                  <div className="space-y-1"><Label htmlFor={`personne-${p.id}`}>Nom complet *</Label><Input id={`personne-${p.id}`} required value={p.nomComplet} onChange={(e) => modifierPersonne(i, { nomComplet: majuscules(e.target.value) })} placeholder="Nom et prénoms" /></div>
                  <PieceIdentite prefix={`personne-${p.id}`} value={p.identite} onChange={(identite) => modifierIdentitePersonne(i, identite)} />
                </details>
              ))}
              <Button type="button" variant="outline" onClick={() => {
                const last = personnes[personnes.length - 1];
                const complet = last.nomComplet.trim() && last.identite.recto && last.identite.numeroPiece.trim() && (["passeport", "autre"].includes(last.identite.typePiece) || last.identite.verso);
                if (!complet) { setMessage("Complétez d’abord les informations obligatoires de la personne précédente."); return; }
                setMessage("");
                const nouvellePersonne = { id: Date.now(), nomComplet: "", identite: identiteVide() };
                setPersonnes((current) => [...current, nouvellePersonne]);
                setSectionsOuvertes((current) => [...current, nouvellePersonne.id]);
              }}>＋ Ajouter une personne</Button>
              
            </Bloc>}

            {etape === 3 && <Bloc titre="Ayant droit" >
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1 sm:col-span-2"><Label htmlFor="ayant-nom">Nom complet *</Label><Input id="ayant-nom" required value={ayantDroit.nomComplet} onChange={(e) => setAyantDroit((current) => ({ ...current, nomComplet: majuscules(e.target.value) }))} /></div>
                <div className="space-y-1"><Label htmlFor="ayant-filiation">Filiation / lien de parenté *</Label><Select value={ayantDroit.filiation} onValueChange={(filiation) => setAyantDroit((current) => ({ ...current, filiation }))}><SelectTrigger id="ayant-filiation" aria-label="Filiation / lien de parenté"><SelectValue placeholder="Sélectionner le lien de parenté" /></SelectTrigger><SelectContent><SelectItem value="Conjoint(e)">Conjoint(e)</SelectItem><SelectItem value="Enfant">Enfant</SelectItem><SelectItem value="Père">Père</SelectItem><SelectItem value="Mère">Mère</SelectItem><SelectItem value="Frère">Frère</SelectItem><SelectItem value="Sœur">Sœur</SelectItem><SelectItem value="Grand-parent">Grand-parent</SelectItem><SelectItem value="Petit-enfant">Petit-enfant</SelectItem><SelectItem value="Autre membre de la famille">Autre membre de la famille</SelectItem><SelectItem value="Autre">Autre</SelectItem></SelectContent></Select></div>
                <div className="space-y-1 sm:col-span-2"><Label htmlFor="ayant-adresse">Adresse complète *</Label><Input id="ayant-adresse" required value={ayantDroit.adresse} onChange={(e) => setAyantDroit((current) => ({ ...current, adresse: premiereLettreMajuscule(e.target.value) }))} /></div>
                <Telephone label="Téléphone WhatsApp *" required value={ayantDroit.whatsapp} onChange={(whatsapp) => setAyantDroit((current) => ({ ...current, whatsapp }))} />
                <Telephone label="Téléphone secondaire (facultatif)" value={ayantDroit.secondaire} onChange={(secondaire) => setAyantDroit((current) => ({ ...current, secondaire }))} />
              </div>
            </Bloc>}

            {etape === 4 && <Bloc titre="Signature du demandeur" description="Signez directement dans la zone ou ajoutez une image de votre signature depuis vos fichiers ou votre appareil photo.">
              <div className="space-y-4">
                <div className="rounded-xl border bg-slate-50 p-3"><p className="mb-2 text-sm font-semibold text-slate-700">Signer à l’écran</p><SignaturePad value={signature} onChange={setSignature}/><p className="mt-2 text-xs text-slate-500">Utilisez votre doigt sur téléphone ou votre souris sur ordinateur.</p></div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="flex cursor-pointer flex-col gap-2 rounded-xl border p-4 text-sm font-semibold text-[#10275a] transition hover:border-orange-400"><span>Importer une signature</span><span className="text-xs font-normal text-slate-500">Choisir une image dans vos fichiers</span><input type="file" accept="image/png,image/jpeg,image/webp" className="block w-full text-xs text-slate-600" onChange={(event) => importerSignature(event.target.files?.[0])}/></label>
                  <label className="flex cursor-pointer flex-col gap-2 rounded-xl border p-4 text-sm font-semibold text-[#10275a] transition hover:border-orange-400"><span>Prendre une photo</span><span className="text-xs font-normal text-slate-500">Photographier votre signature avec l’appareil</span><input type="file" accept="image/png,image/jpeg,image/webp" capture="environment" className="block w-full text-xs text-slate-600" onChange={(event) => importerSignature(event.target.files?.[0])}/></label>
                </div>
                {signature && <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-blue-200 bg-blue-50 p-3"><div><p className="text-sm font-semibold text-[#163f78]">Signature prête</p><p className="text-xs text-slate-600">Elle sera jointe au dossier et à la fiche PDF.</p></div><Button type="button" variant="outline" onClick={() => setSignature("")}>Effacer la signature</Button></div>}
              </div>
            </Bloc>}

            {etape === 5 && <Bloc titre="Récap" >
              <div className="space-y-3 text-sm">
                <p><b>Tuteur :</b> {tuteur.nom} {tuteur.prenoms}</p>
                <p><b>Adresse :</b> {tuteur.adresse}</p>
                <p><b>WhatsApp :</b> {tuteur.whatsapp}</p>
                <p><b>Pièce :</b> {tuteur.identite.typePiece} — {tuteur.identite.numeroPiece}</p>
                <div className="border-t pt-3"><b>Personnes couvertes :</b>{resume.personnes.length ? resume.personnes.map((nom) => <p key={nom}>{nom}</p>) : <p>À compléter</p>}</div>
                <div className="border-t pt-3"><b>Ayant droit :</b> {ayantDroit.nomComplet}<p>{ayantDroit.filiation} · {ayantDroit.adresse}</p><p>{ayantDroit.whatsapp} · {ayantDroit.secondaire || "—"}</p></div>
                <div className="border-t pt-3"><b>Effectif total :</b> {effectifTotal} personne(s), tuteur compris</div><div><b>Formule :</b> {resume.formule}</div>
              </div>
            </Bloc>}

            </>}
            {envoi && <div className="rounded-lg border bg-muted/40 p-3" role="status" aria-live="polite">
              <div className="flex items-center justify-between gap-3 text-sm font-semibold"><span>{progression.phase || "Préparation de la demande…"}</span><span>{progression.total ? progression.fait + "/" + progression.total : ""}</span></div>
              {progression.total > 0 && <div className="mt-2 h-2 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-accent transition-all" style={{ width: Math.min(100, progression.fait / progression.total * 100) + "%" }}/></div>}
              <p className="mt-2 text-xs text-muted-foreground">Ne fermez pas cette page pendant la transmission des documents.</p>
            </div>}
            {message && <p className="rounded-lg bg-secondary p-3 text-sm font-semibold" role="status">{message}</p>}
            {prepare && <div className="rounded-xl border border-emerald-300 bg-emerald-50 p-4 text-sm text-emerald-950">
              <b>Demande enregistrée.</b> Référence : <strong>{reference}</strong>. Votre dossier et ses pièces ont été transmis à la mutuelle pour examen.
              {fichePdfUrl && <a className="mt-3 inline-flex rounded-md bg-primary px-4 py-2 font-semibold text-primary-foreground" href={fichePdfUrl} download={"LE-GARROT-" + reference + ".pdf"}>Télécharger ma fiche PDF</a>}
              <a className="mt-3 ml-3 inline-flex rounded-md border px-4 py-2 font-semibold" href="/signup">Créer mon accès adhérent</a>
              {estBureau && <Button type="button" className="mt-3" onClick={() => { setPrepare(false); setReference(""); setMessage(""); setFichePdfUrl(""); setAdhesionId(crypto.randomUUID()); }}>Nouvelle adhésion</Button>}
            </div>}
            {!prepare && <div className="flex flex-wrap justify-between gap-3">
              <Button type="button" variant="outline" disabled={etape === 1} onClick={() => { setMessage(""); setEtape((n) => n - 1); }}>Précédent</Button>
              {etape < 5
                ? <Button type="button" onClick={suivant} className="bg-accent text-accent-foreground">Continuer</Button>
                : <Button type="submit" disabled={envoi} className="bg-accent text-accent-foreground">{envoi ? "Transmission…" : "Transmettre la demande"}</Button>}
            </div>}
          </form>

          <aside className="order-first h-fit space-y-2 rounded-xl border bg-card p-3 shadow-sm lg:order-last lg:sticky lg:top-24">
            <h2 className="font-bold text-sm">Résumé des droits</h2><p className="text-xs text-muted-foreground">{effectifTotal} personne(s), tuteur compris</p>
            <div><p className="text-xs text-muted-foreground">Droit d'adhésion</p><p className="text-base font-extrabold">{formatFCFA(adhesion)}</p></div>
            <div><p className="text-xs text-muted-foreground">Droits de carence sur 8 mois</p><p className="text-base font-extrabold">{formatFCFA(carences)}</p></div>
            <div><p className="text-xs text-muted-foreground">Échéance de carence</p><p className="text-base font-extrabold">{formatFCFA(mensuel)} / 30 jours</p></div>
            <div className="border-t pt-3"><p className="text-xs text-muted-foreground">Total des droits sur le cycle</p><p className="text-xl font-extrabold">{formatFCFA(total)}</p></div>
            <p className="text-xs leading-relaxed text-muted-foreground">Les droits d'adhésion et de carence ne sont pas remboursables. Le paiement et l'ouverture des carences interviendront selon la procédure validée par la mutuelle.</p>
          </aside>
        </div>
      </div>
    </AuthAwareLayout>
  );
}