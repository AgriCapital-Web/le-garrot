import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AuthAwareLayout } from "@/components/app/AppLayout";
import { PageTitre } from "@/components/site/SiteLayout";
import { useAuth } from "@/lib/auth";
import { ouvrirAccesMembre } from "@/lib/member-access";
import { formatFCFA, tarifsPourEffectif, formulePourEffectif } from "@/lib/mutuelle";
import { PAYS_INDICATIFS } from "@/data/countries";
import { supabase, supabaseRpc } from "@/integrations/supabase/client";
import { televerserDocumentPublic } from "@/lib/storage";
import { photoToJpegDataUrl } from "@/lib/adhesion-image";
import { SignaturePad } from "@/components/adhesion/SignaturePad";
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

function Bloc({ titre, description, action, children }: { titre: string; description?: string; action?: ReactNode; children: ReactNode }) {
  return <section className="space-y-4 rounded-2xl border bg-card p-5 shadow-sm sm:p-6">
    <div className="flex items-start justify-between gap-3"><div><h2 className="text-lg font-bold">{titre}</h2>{description && <p className="mt-1 text-sm text-muted-foreground">{description}</p>}</div>{action}</div>
    {children}
  </section>;
}

export default function Adhesion() {
  const { user, estBureau } = useAuth();
  const navigate = useNavigate();
  const [etape, setEtape] = useState(1);
  const [signature, setSignature] = useState("");
  const [tuteur, setTuteur] = useState<Tuteur>(tuteurVide);
  const [tuteurEnregistre, setTuteurEnregistre] = useState<Tuteur | null>(null);
  const [sectionsOuvertes, setSectionsOuvertes] = useState<number[]>([1]);
  useEffect(() => { document.getElementById("adhesion-workflow")?.scrollIntoView({ block: "start", behavior: "instant" }); }, [etape]);
  const [personnes, setPersonnes] = useState<PersonneCouverte[]>([{ id: 1, nomComplet: "", identite: identiteVide() }]);
  const [ayantDroit, setAyantDroit] = useState<AyantDroit>(ayantDroitVide);
  const [message, setMessage] = useState("");
  const [prepare, setPrepare] = useState(false);
  const [reference, setReference] = useState("");
  const [resumePaiement, setResumePaiement] = useState<{ adhesion: number; sousTuteurs: number } | null>(null);
  const [envoi, setEnvoi] = useState(false);
  const [adhesionId, setAdhesionId] = useState<string>(() => crypto.randomUUID());
  const [brouillonCharge, setBrouillonCharge] = useState(false);
  const [brouillonEtat, setBrouillonEtat] = useState<"chargement" | "enregistrement" | "enregistre" | "erreur">("chargement");
  const [progression, setProgression] = useState({ phase: "", fait: 0, total: 0 });
  const photoTuteurUrl = useMemo(() => {
    const photo = prepare && tuteurEnregistre ? tuteurEnregistre.photo : tuteur.photo;
    return photo ? URL.createObjectURL(photo) : "";
  }, [prepare, tuteur.photo, tuteurEnregistre]);
  useEffect(() => () => { if (photoTuteurUrl) URL.revokeObjectURL(photoTuteurUrl); }, [photoTuteurUrl]);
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
  const resume = useMemo(() => ({
    personnes: personnes.map((p) => p.nomComplet).filter(Boolean),
  }), [personnes]);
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
      if (personnes.length < 1) manquants.push("au moins un sous-tuteur");
      personnes.forEach((personne, index) => {
        const numero = index + 1;
        if (!personne.nomComplet.trim()) manquants.push("nom du sous-tuteur " + numero);
        if (!personne.identite.recto) manquants.push("recto de la pièce du sous-tuteur " + numero);
        if (!personne.identite.numeroPiece.trim()) manquants.push("numéro de pièce du sous-tuteur " + numero);
        if (!["passeport", "autre"].includes(personne.identite.typePiece) && !personne.identite.verso) manquants.push("verso de la pièce du sous-tuteur " + numero);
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
    const identitesDossier = [
      { nom: "Tuteur", numero: tuteur.identite.numeroPiece },
      ...personnes.map((personne, index) => ({ nom: personne.nomComplet || `Sous-tuteur ${index + 1}`, numero: personne.identite.numeroPiece })),
    ];
    const identitesNormalisees = new Map<string, string>();
    for (const identite of identitesDossier) {
      const numero = identite.numero.trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
      if (!numero) {
        setMessage(`Le numéro de pièce de ${identite.nom} est vide. Renseignez-le avant de soumettre le dossier.`);
        return;
      }
      const dejaSaisiPar = identitesNormalisees.get(numero);
      if (dejaSaisiPar) {
        setMessage(`Le même numéro de pièce est saisi pour ${dejaSaisiPar} et ${identite.nom}. Chaque personne doit avoir sa propre pièce d’identité.`);
        return;
      }
      identitesNormalisees.set(numero, identite.nom);
    }
    setEnvoi(true); setMessage("");
    try {
      const idDossier = adhesionId;
      const { photo, identite, ...tuteurInfos } = tuteur;
      if (!photo) throw new Error("La photo du tuteur est obligatoire.");
      const photoB64 = await photoToJpegDataUrl(photo);
      const payload = {
        formule,
        tuteur: {
          ...tuteurInfos,
          email: tuteurInfos.email.trim().toLowerCase(),
          photoB64,
          signatureB64: signature,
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
      for (let index = 0; index < piecesAEnvoyer.length; index += 2) {
        const lot = piecesAEnvoyer.slice(index, index + 2);
        const resultats = await Promise.all(lot.map(async ({ file, memberIndex, type }) => {
          const uploaded = file as File;
          const piece = await televerserDocumentPublic(idDossier, uploaded);
          setProgression((current) => ({ ...current, fait: current.fait + 1 }));
          return { memberIndex, type, key: piece.key, fileName: uploaded.name, contentType: piece.contentType };
        }));
        documents.push(...resultats);
      }
      setProgression({ phase: "Enregistrement du dossier dans le registre", fait: piecesAEnvoyer.length, total: piecesAEnvoyer.length });
      // Le SDK Supabase choisit automatiquement le jeton anonyme autorisé
      // lorsque le demandeur n'a pas de session membre.
      const { data, error } = await supabaseRpc<{ numero?: string; membres?: string[] }>("creer_adhesion_publique", {
        _id: idDossier,
        _tuteur: payload.tuteur,
        _membres: payload.personnes,
        _ayant_droit: payload.ayantDroit,
        _documents: documents,
      });
      if (error) throw error;
      const result = data as { numero?: string; membres?: string[] };
      const numero = result.numero ?? "";
      if (!numero) throw new Error("La demande a été enregistrée sans référence exploitable. Contactez le Bureau Exécutif.");
      setReference(numero);
      setResumePaiement({ adhesion, sousTuteurs: personnes.length });
      setProgression({ phase: "Demande enregistrée", fait: documents.length, total: documents.length });
      const tuteurSoumis = { ...tuteur, identite: { ...tuteur.identite } };
      setTuteurEnregistre(tuteurSoumis);
      try { await supprimerBrouillonAdhesion(); } catch (draftError) { console.warn("Suppression du brouillon après enregistrement :", draftError); }
      setTuteur(tuteurVide);
      setPersonnes([{ id: 1, nomComplet: "", identite: identiteVide() }]);
      setAyantDroit(ayantDroitVide);
      setSignature("");
      setEtape(1);
      setSectionsOuvertes([1]);
      setAdhesionId(crypto.randomUUID());
      setPrepare(true);

      if (!estBureau) {
        try {
          await ouvrirAccesMembre(numero, tuteurSoumis.whatsapp);
          navigate("/me?welcome=1", { replace: true });
          return;
        } catch (authError) {
          console.error("Ouverture automatique de l’espace membre impossible après adhésion :", authError);
          setPrepare(true);
          setMessage("Félicitations ! Votre adhésion à la Mutuelle d’Assistance LE GARROT a été enregistrée avec succès. Votre dossier est créé. Vous pouvez accéder à votre tableau de bord membre pour consulter votre espace et suivre les prochaines étapes.");
          return;
        }
      }

      setPrepare(true);
      setMessage("Votre demande est enregistrée. Son statut est : en attente de paiement.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Impossible d’enregistrer la demande. Réessayez.");
    } finally {
      setEnvoi(false);
      window.setTimeout(() => setProgression({ phase: "", fait: 0, total: 0 }), 1800);
    }
  };
  return (
    <AuthAwareLayout area={user ? (estBureau ? "bureau" : "member") : "public"}>
      <PageTitre titre="Adhésion" />
      <div className="container max-w-5xl py-8 sm:py-12">
        <div className="mb-6 grid grid-cols-5 gap-2" aria-label="Étapes du formulaire">
          {["Tuteur", "Sous-tuteurs", "Ayant droit", "Signature", "Récap"].map((label, i) => (
            <div key={label} className={`rounded-lg px-2 py-3 text-center text-xs font-semibold sm:text-sm ${etape === i + 1 ? "bg-primary text-primary-foreground" : etape > i + 1 ? "bg-accent/15 text-foreground" : "bg-muted text-muted-foreground"}`}>
              <span className="block text-[10px] opacity-70">ÉTAPE {i + 1}</span>{label}
            </div>
          ))}
        </div>

        <div id="adhesion-workflow" className="scroll-mt-24">
          <form onSubmit={preparerDossier} className="space-y-5">
            {!prepare && <>
            {etape === 1 && <>
              <Bloc titre="Coordonnées du tuteur" >
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1"><Label htmlFor="tuteur-nom">Nom *</Label><Input id="tuteur-nom" required value={tuteur.nom} onChange={(e) => modifierTuteur({ nom: majuscules(e.target.value) })} /></div>
                  <div className="space-y-1"><Label htmlFor="tuteur-prenoms">Prénoms *</Label><Input id="tuteur-prenoms" required value={tuteur.prenoms} onChange={(e) => modifierTuteur({ prenoms: majuscules(e.target.value) })} /></div>
                  <div className="space-y-1 sm:col-span-2"><Label htmlFor="tuteur-adresse">Adresse complète *</Label><Input id="tuteur-adresse" required value={tuteur.adresse} onChange={(e) => modifierTuteur({ adresse: premiereLettreMajuscule(e.target.value) })} placeholder="Adresse complète" /></div>
                  <div className="space-y-1 sm:col-span-2"><Label>Lieu de résidence *</Label><div className="flex gap-2">
                    <Button type="button" size="sm" variant={tuteur.residenceType === "ci" ? "default" : "outline"} onClick={() => modifierTuteur({ residenceType: "ci", paysResidence: "Côte d’Ivoire" })}>Côte d’Ivoire</Button>
                    <Button type="button" size="sm" variant={tuteur.residenceType === "diaspora" ? "default" : "outline"} onClick={() => modifierTuteur({ residenceType: "diaspora", departement: "", paysResidence: "" })}>Diaspora</Button>
                  </div></div>
                  {tuteur.residenceType === "ci" ? <div className="space-y-1 sm:col-span-2"><Label htmlFor="tuteur-departement">Département *</Label><select id="tuteur-departement" required className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" value={tuteur.departement} onChange={(e) => modifierTuteur({ departement: e.target.value })}><option value="">Sélectionner un département</option>{DEPARTEMENTS_CI.map((d) => <option key={d} value={d}>{d}</option>)}</select></div> : <div className="space-y-1 sm:col-span-2"><Label htmlFor="tuteur-pays">Pays de résidence *</Label><select id="tuteur-pays" required className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" value={tuteur.paysResidence} onChange={(e) => modifierTuteur({ paysResidence: e.target.value })}><option value="">Sélectionner un pays</option>{PAYS_INDICATIFS.filter((p) => p.code !== "CI").map((p) => <option key={p.code} value={p.nom}>{p.nom}</option>)}</select></div>}
                </div>
              </Bloc>
              <Bloc titre="Coordonnées et photo du tuteur">
                <div className="grid grid-cols-1 items-stretch gap-3 sm:grid-cols-[minmax(160px,0.82fr)_minmax(0,1.6fr)]">
                  <label aria-label="Ajouter la photo du tuteur" className="relative flex min-h-[180px] w-full cursor-pointer items-center justify-center overflow-hidden rounded-[26px] border-l-[5px] border-b-[5px] border-l-orange-500 border-b-orange-500 border-t-[5px] border-r-[5px] border-t-blue-600 border-r-blue-600 bg-slate-50">
                    <input type="file" accept="image/jpeg,image/png,image/webp" required={!tuteur.photo} className="absolute inset-0 z-10 h-full w-full cursor-pointer opacity-0" onChange={(e) => { const file = e.target.files?.[0] ?? null; if (file && file.size > 10 * 1024 * 1024) { setMessage("La photo ne doit pas dépasser 10 Mo."); e.currentTarget.value = ""; return; } modifierTuteur({ photo: file }); }} />
                    {photoTuteurUrl ? <img src={photoTuteurUrl} alt="Aperçu de la photo du tuteur" className="absolute inset-0 h-full w-full object-cover" /> : <svg viewBox="0 0 24 24" aria-hidden="true" className="h-8 w-8 text-slate-400" fill="none" stroke="currentColor" strokeWidth="1.6"><path d="M4 7.5h3l1.5-2h7l1.5 2h3A1.5 1.5 0 0 1 21.5 9v9A1.5 1.5 0 0 1 20 19.5H4A1.5 1.5 0 0 1 2.5 18V9A1.5 1.5 0 0 1 4 7.5Z"/><circle cx="12" cy="13" r="3.5"/></svg>}
                  </label>
                  <div className="grid min-w-0 grid-cols-1 content-between gap-3">
                    <Telephone label="Téléphone principal *" required value={tuteur.whatsapp} onChange={(whatsapp) => modifierTuteur({ whatsapp })} />
                    <Telephone label="Téléphone secondaire" value={tuteur.secondaire} onChange={(secondaire) => modifierTuteur({ secondaire })} />
                    <div className="space-y-1"><Label htmlFor="tuteur-email">Adresse e-mail</Label><Input id="tuteur-email" type="email" value={tuteur.email} onChange={(e) => modifierTuteur({ email: e.target.value.toLowerCase() })} /></div>
                  </div>
                </div>
              </Bloc>
              <Bloc titre="Pièce d'identité du tuteur">
                <PieceIdentite prefix="tuteur" value={tuteur.identite} onChange={modifierIdentiteTuteur} />
              </Bloc>
            </>}

            {etape === 2 && <Bloc titre="Sous-tuteurs" >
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
                    <summary className="min-w-0 flex-1 cursor-pointer font-bold">Sous-tuteur {i + 1} — {p.nomComplet || "Compléter la fiche"}</summary>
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
                        Supprimer ce sous-tuteur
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
              }}>＋ Ajouter un sous-tuteur</Button>
              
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

            {etape === 4 && <Bloc titre="Signature du demandeur" action={<button type="button" onClick={() => { setSignature(""); setMessage(""); }} disabled={!signature} aria-label="Effacer la signature" title="Effacer la signature" className="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-slate-500 transition hover:bg-red-50 hover:text-red-600 disabled:cursor-not-allowed disabled:opacity-30"><Trash2 className="h-4 w-4" /></button>}>
              <div className="space-y-4">
                <SignaturePad value={signature} onChange={setSignature} />
                <label className="inline-flex min-h-11 cursor-pointer items-center justify-center rounded-lg border border-slate-200 bg-white px-4 text-sm font-semibold text-[#10275a] transition hover:border-orange-400 hover:bg-slate-50">
                  Importer une signature
                  <input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={(event) => { importerSignature(event.target.files?.[0]); event.currentTarget.value = ""; }} />
                </label>
              </div>
            </Bloc>}

            {etape === 5 && <Bloc titre="Récapitulatif de votre adhésion" >
              <div className="grid grid-cols-[minmax(0,1fr)_112px] items-start gap-4 sm:grid-cols-[minmax(0,1fr)_176px] sm:gap-6">
                <div className="min-w-0 space-y-3 text-sm">
                  <p><b>Tuteur :</b> {tuteur.nom} {tuteur.prenoms}</p>
                  <p><b>Adresse :</b> {tuteur.adresse}</p>
                  <p><b>WhatsApp :</b> {tuteur.whatsapp}</p>
                  <p><b>Pièce :</b> {tuteur.identite.typePiece} — {tuteur.identite.numeroPiece || "Numéro manquant"}</p>
                  <div className="border-t pt-3"><b>Sous-tuteurs :</b>{personnes.length ? personnes.map((personne, index) => <div key={personne.id} className="mt-1"><p>{personne.nomComplet || `Sous-tuteur ${index + 1}`}</p><p className="text-xs text-muted-foreground">Pièce : {personne.identite.typePiece} — {personne.identite.numeroPiece || "Numéro manquant"}</p></div>) : <p>À compléter</p>}</div>
                  <div className="border-t pt-3"><b>Ayant droit :</b> {ayantDroit.nomComplet}<p>{ayantDroit.filiation} · {ayantDroit.adresse}</p><p>{ayantDroit.whatsapp} · {ayantDroit.secondaire || "—"}</p></div>
                  <div className="border-t pt-3"><b>Effectif total :</b> {effectifTotal} personne(s), tuteur compris</div>
                  <div className="border-t pt-3 space-y-2"><p className="font-semibold">Droit d’adhésion</p><p>Vous + {personnes.length} sous-tuteur{personnes.length > 1 ? "s" : ""} = <strong>{formatFCFA(adhesion)}</strong></p><p className="text-xs leading-relaxed text-muted-foreground">Les droits d’adhésion et de carence ne sont pas remboursables. Le paiement et l’ouverture des carences interviendront selon la procédure validée par la mutuelle.</p></div>
                </div>
                <div className="sticky top-24 justify-self-end w-full max-w-[112px] overflow-hidden rounded-xl border border-border bg-muted shadow-sm sm:max-w-[176px]">
                  {photoTuteurUrl ? <img src={photoTuteurUrl} alt={`Photo de ${tuteurEnregistre?.prenoms ?? ""} ${tuteurEnregistre?.nom ?? ""}`} className="aspect-[4/5] w-full object-cover object-[center_18%]" /> : <div className="grid aspect-[4/5] place-items-center text-xs text-muted-foreground">Photo non disponible</div>}
                  <p className="truncate px-2 py-2 text-center text-[10px] font-semibold text-foreground sm:text-xs">{tuteur.prenoms} {tuteur.nom}</p>
                </div>
              </div>
            </Bloc>}

            </>}
            {envoi && <div className="rounded-lg border bg-muted/40 p-3" role="status" aria-live="polite">
              <div className="flex items-center justify-between gap-3 text-sm font-semibold"><span>{progression.phase || "Préparation de la demande…"}</span><span>{progression.total ? progression.fait + "/" + progression.total : ""}</span></div>
              {progression.total > 0 && <div className="mt-2 h-2 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-accent transition-all" style={{ width: Math.min(100, progression.fait / progression.total * 100) + "%" }}/></div>}
              <p className="mt-2 text-xs text-muted-foreground">Ne fermez pas cette page pendant la transmission des documents.</p>
            </div>}
            {message && !prepare && <p className="rounded-lg bg-secondary p-3 text-sm font-semibold" role="status">{message}</p>}
            {prepare && <div className="rounded-xl border border-emerald-300 bg-emerald-50 p-4 text-sm text-emerald-950">
              <div className="grid grid-cols-[minmax(0,1fr)_104px] items-start gap-4 sm:grid-cols-[minmax(0,1fr)_156px] sm:gap-6">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <b className="text-base">Adhésion enregistrée avec succès</b>
                    <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-900">En attente de paiement</span>
                  </div>
                  <p className="mt-2 leading-relaxed">Félicitations ! Votre adhésion à la Mutuelle d’Assistance LE GARROT est bien enregistrée. Votre dossier est créé dans le registre de la mutuelle. Vous pouvez accéder à votre tableau de bord membre pour consulter votre espace et suivre les prochaines étapes.</p>
                  <p className="mt-3">Référence : <strong className="font-bold">{reference}</strong></p>
                  {resumePaiement && <div className="mt-4 grid gap-2 rounded-lg bg-white/80 p-3">
                    <p className="text-base">Droit d’adhésion : <strong>Vous + {resumePaiement.sousTuteurs} sous-tuteur{resumePaiement.sousTuteurs > 1 ? "s" : ""} = {formatFCFA(resumePaiement.adhesion)}</strong></p>
                    <p className="text-xs leading-relaxed text-muted-foreground">Les droits d’adhésion et de carence ne sont pas remboursables. Le paiement et l’ouverture des carences interviendront selon la procédure validée par la mutuelle.</p>
                  </div>}
                  <p className="mt-3 text-xs leading-5">Le paiement n’est pas encore confirmé. Le dossier restera en attente jusqu’à l’enregistrement d’un règlement vérifié.</p>
                  {estBureau ? <Button type="button" className="mt-3" onClick={() => { setPrepare(false); setReference(""); setResumePaiement(null); setMessage(""); setTuteurEnregistre(null); setTuteur(tuteurVide); setPersonnes([{ id: 1, nomComplet: "", identite: identiteVide() }]); setAyantDroit(ayantDroitVide); setSignature(""); setEtape(1); setSectionsOuvertes([1]); setAdhesionId(crypto.randomUUID()); }}>Nouvelle adhésion</Button> : <Button type="button" className="mt-3 bg-[#10275a] text-white hover:bg-[#193b78]" onClick={() => navigate("/login?reference=" + encodeURIComponent(reference) + "&telephone=" + encodeURIComponent(tuteurEnregistre?.whatsapp ?? ""), { replace: true })}>Accéder à mon tableau de bord</Button>}
                </div>
                <div className="sticky top-24 justify-self-end w-full max-w-[104px] overflow-hidden rounded-xl border border-emerald-200 bg-white shadow-sm sm:max-w-[156px]">
                  {photoTuteurUrl ? <img src={photoTuteurUrl} alt={`Photo de ${tuteur.prenoms} ${tuteur.nom}`} className="aspect-[4/5] w-full object-cover object-[center_18%]" /> : <div className="grid aspect-[4/5] place-items-center text-xs text-muted-foreground">Photo non disponible</div>}
                  <p className="truncate px-2 py-2 text-center text-[10px] font-semibold sm:text-xs">{tuteurEnregistre?.prenoms} {tuteurEnregistre?.nom}</p>
                </div>
              </div>
            </div>}
            {!prepare && <div className="flex flex-wrap justify-between gap-3">
              <Button type="button" variant="outline" disabled={etape === 1} onClick={() => { setMessage(""); setEtape((n) => n - 1); }}>Précédent</Button>
              {etape < 5
                ? <Button type="button" onClick={suivant} className="bg-accent text-accent-foreground">Continuer</Button>
                : <Button type="submit" disabled={envoi} className="bg-[#10275a] text-white hover:bg-[#193b78]">{envoi ? "Envoi en cours…" : "Soumettre mon adhésion"}</Button>}
            </div>}
          </form>


        </div>
      </div>
    </AuthAwareLayout>
  );
}