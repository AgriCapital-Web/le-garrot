import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase, backendConfigured } from "@/integrations/supabase/client";
import { FORMULES, CARENCE_MOIS, CARENCE_PAR_PERSONNE, cleIdentite, situationCarences, ageAns, issueDeces, tarifsPourEffectif, type Formule } from "./mutuelle";
import { televerserDocument, ouvrirDocument } from "./storage";

export type StatutAdhesion = "attente_paiement" | "active" | "suspendue" | "archivee";
export interface Membre {
  id: string; nom: string; prenoms: string; dateNaissance: string | null; lien: string; typePiece?: string; numeroPiece?: string;
  statut: "actif" | "decede" | "remplace" | "retire"; retireAt?: string; motifRetrait?: string; carenceDebut: string; carencesPayees: number; inscritLe: string; remplaceId?: string;
}
export type TypePaiement = "adhesion" | "carence" | "reconstitution" | "remboursement_pret";
export interface Paiement { id: string; adhesionId: string; type: TypePaiement; montant: number; date: string; ref: string; lieA?: string }
export interface Adhesion {
  id: string; numero: string; nom: string; prenoms: string; telephone: string; whatsapp: string; email?: string;
  commune: string; formule: Formule; membres: Membre[]; statut: StatutAdhesion; createdAt: string; userId: string | null;
  adresse?: string; telephoneSecondaire?: string; ayantDroitNom?: string; ayantDroitAdresse?: string;
  ayantDroitWhatsapp?: string; ayantDroitSecondaire?: string; ayantDroitEmail?: string;
  tuteurTypePiece?: string; tuteurNumeroPiece?: string; residenceType?: "ci" | "diaspora"; departement?: string; paysResidence?: string;
  validationStatut?: "en_attente" | "valide" | "refuse"; validationNote?: string; archiveAt?: string; archiveReason?: string;
  effectifTotal?: number; montantAdhesion?: number; montantCarences?: number; ayantDroitFiliation?: string;
}
export type EtapeDossier = "soumis" | "verification" | "valide" | "refuse" | "paye";
export interface Dossier {
  id: string; adhesionId: string; membreId: string; dateDeces: string; declarant: string; telephoneDeclarant: string;
  pieces: string[]; commentaire: string; etape: EtapeDossier; historique: { date: string; etape: EtapeDossier; note: string }[]; createdAt: string;
}
export interface Pret { id: string; adhesionId: string; montant: number; mois: number; motif: string; statut: "demande" | "approuve" | "refuse" | "solde" | "annule"; createdAt: string }
export interface Reconstitution { id: string; dossierId: string; adhesionId?: string; montantParAdherent: number; montantRestant?: number; createdAt: string }
export interface Relance { id: string; adhesionId: string; canal: string; motif: string; date: string; statut: string }
export interface Data { adhesions: Adhesion[]; paiements: Paiement[]; dossiers: Dossier[]; prets: Pret[]; reconstitutions: Reconstitution[]; relances: Relance[] }
const vide: Data = { adhesions: [], paiements: [], dossiers: [], prets: [], reconstitutions: [], relances: [] };
export class ErreurMetier extends Error {}
const ok = <T,>(r: { data: T | null; error: { message: string } | null }, label: string) => {
  if (r.error) throw new ErreurMetier(label + " : " + (/failed to fetch|networkerror|load failed/i.test(r.error.message) ? "connexion au service indisponible. Réessayez dans quelques instants." : r.error.message));
  return (r.data ?? []) as T;
};
async function charger(userId: string, estBureau: boolean): Promise<Data> {
  if (!backendConfigured) throw new ErreurMetier("Service de données indisponible.");
  const base = supabase.from("adhesions").select("*").order("created_at", { ascending: false });
  const ar = estBureau ? await base : await base.eq("user_id", userId);
  const a = ok(ar, "Lecture des adhésions");
  const ids = a.map((x) => String(x.id));
  const empty = { data: [], error: null };
  const [m, p, d, pr, rc, rl] = await Promise.all([
    ids.length ? supabase.from("membres").select("*").in("adhesion_id", ids).order("created_at") : Promise.resolve(empty),
    ids.length ? supabase.from("paiements").select("*").in("adhesion_id", ids).order("created_at", { ascending: false }) : Promise.resolve(empty),
    ids.length ? supabase.from("dossiers").select("*").in("adhesion_id", ids).order("created_at", { ascending: false }) : Promise.resolve(empty),
    ids.length ? supabase.from("prets").select("*").in("adhesion_id", ids).order("created_at", { ascending: false }) : Promise.resolve(empty),
    // Les politiques RLS limitent déjà les lignes aux reconstitutions visibles
    // par le membre connecté ou par le Bureau. Éviter le filtre OR composé
    // qui peut être rejeté par le parseur PostgREST selon le nombre d'adhésions.
    supabase.from("reconstitutions").select("*").order("created_at", { ascending: false }),
    estBureau && ids.length ? supabase.from("relances").select("*").in("adhesion_id", ids).order("created_at", { ascending: false }) : Promise.resolve(empty),
  ]);
  const membres = ok(m, "Lecture des membres").map((x) => ({ id: x.id, adhesionId: x.adhesion_id, nom: x.nom, prenoms: x.prenoms, dateNaissance: x.date_naissance ?? null, lien: x.lien, typePiece: x.type_piece ?? undefined, numeroPiece: x.numero_piece ?? undefined, statut: x.statut as Membre["statut"], retireAt: x.retire_at ?? undefined, motifRetrait: x.motif_retrait ?? undefined, carenceDebut: x.carence_debut, inscritLe: x.inscrit_le, carencesPayees: Number(x.carences_payees), remplaceId: x.remplace_id ?? undefined }));
  return {
    adhesions: a.map((x) => {
      const membresAdhesion = membres.filter((y) => y.adhesionId === x.id);
      const effectif = x.effectif_total == null
        ? Math.max(1, membresAdhesion.length + (membresAdhesion.some((m) => m.lien === "Tuteur") ? 0 : 1))
        : Number(x.effectif_total);
      const tarifs = tarifsPourEffectif(effectif);
      const membresAvecInfosTuteur = membresAdhesion.map((m) => m.lien === "Tuteur" ? { ...m, typePiece: m.typePiece ?? x.tuteur_type_piece ?? undefined, numeroPiece: m.numeroPiece ?? x.tuteur_numero_piece ?? undefined } : m);
      return {
        id: x.id, userId: x.user_id, numero: x.numero, nom: x.nom, prenoms: x.prenoms,
        telephone: x.telephone, whatsapp: x.whatsapp, email: x.email ?? undefined,
        commune: x.commune, adresse: x.adresse, telephoneSecondaire: x.telephone_secondaire,
        ayantDroitNom: x.ayant_droit_nom, ayantDroitFiliation: x.ayant_droit_filiation ?? "",
        ayantDroitAdresse: x.ayant_droit_adresse, ayantDroitWhatsapp: x.ayant_droit_whatsapp,
        ayantDroitSecondaire: x.ayant_droit_secondaire, ayantDroitEmail: x.ayant_droit_email,
        tuteurTypePiece: x.tuteur_type_piece, tuteurNumeroPiece: x.tuteur_numero_piece,
        residenceType: (x.residence_type ?? "ci") as Adhesion["residenceType"],
        departement: x.departement ?? "", paysResidence: x.pays_residence ?? "Côte d’Ivoire",
        validationStatut: (["en_attente", "valide", "refuse"].includes(x.validation_statut) ? x.validation_statut : "en_attente") as Adhesion["validationStatut"],
        validationNote: x.validation_note ?? "", archiveAt: x.archive_at ?? undefined,
        archiveReason: x.motif_archive ?? undefined, effectifTotal: effectif,
        montantAdhesion: x.montant_adhesion == null ? tarifs.montant : Number(x.montant_adhesion),
        montantCarences: x.montant_carences == null ? tarifs.carences : Number(x.montant_carences),
        formule: x.formule as Formule, statut: x.statut as StatutAdhesion,
        createdAt: x.created_at, membres: membresAvecInfosTuteur,
      };
    }),
    paiements: ok(p, "Lecture des paiements").map((x) => ({ id: x.id, adhesionId: x.adhesion_id, type: x.type as TypePaiement, montant: Number(x.montant), date: x.created_at, ref: x.transaction_id, lieA: x.lie_a ?? undefined })),
    dossiers: ok(d, "Lecture des dossiers").map((x) => ({ id: x.id, adhesionId: x.adhesion_id, membreId: x.membre_id, dateDeces: x.date_deces, declarant: x.declarant, telephoneDeclarant: x.telephone_declarant, pieces: x.pieces, commentaire: x.commentaire, etape: x.etape as EtapeDossier, historique: (x.historique as Dossier["historique"]) ?? [], createdAt: x.created_at })),
    prets: ok(pr, "Lecture des prêts").map((x) => ({ id: x.id, adhesionId: x.adhesion_id, montant: Number(x.montant), mois: x.mois, motif: x.motif, statut: x.statut as Pret["statut"], createdAt: x.created_at })),
    reconstitutions: ok(rc, "Lecture des reconstitutions").map((x) => ({ id: x.id, dossierId: x.dossier_id, adhesionId: x.adhesion_id ?? undefined, montantParAdherent: Number(x.montant_par_adherent), createdAt: x.created_at })),
    relances: ok(rl, "Lecture des relances").map((x) => ({ id: x.id, adhesionId: x.adhesion_id, canal: x.canal, motif: x.motif, date: x.created_at, statut: x.statut })),
  };
}
export const useDataQuery = (userId?: string, estBureau = false) => useQuery({
  queryKey: ["mutuelle", userId, estBureau], enabled: Boolean(userId),
  queryFn: () => { if (!userId) throw new ErreurMetier("Session requise."); return charger(userId, estBureau); },
  staleTime: 0, retry: 3, retryDelay: (attempt) => Math.min(1000 * 2 ** attempt, 8000), refetchInterval: 20000, refetchIntervalInBackground: true, refetchOnMount: "always", refetchOnWindowFocus: true, refetchOnReconnect: true,
});
export const useData = () => useDataQuery().data ?? vide;
export const useRafraichir = () => { const qc = useQueryClient(); return () => qc.invalidateQueries({ queryKey: ["mutuelle"] }); };

type NouveauMembre = Pick<Membre, "nom" | "prenoms" | "lien"> & { dateNaissance: string };
export async function creerAdhesion(a: { nom: string; prenoms: string; telephone: string; whatsapp: string; email: string; commune: string; formule: Formule; membres: NouveauMembre[] }) {
  const cles = a.membres.map((m) => cleIdentite(m.nom, m.prenoms, m.dateNaissance));
  if (new Set(cles).size !== cles.length) throw new ErreurMetier("La même personne ne peut pas être inscrite deux fois.");
  const { membres, ...t } = a;
  const { data, error } = await supabase.rpc("creer_adhesion", { _tuteur: t, _membres: membres.map((m, i) => ({ ...m, cleIdentite: cles[i] })) });
  if (error) throw new ErreurMetier(error.code === "23505" ? "Une des personnes est déjà inscrite à la mutuelle." : error.message);
  if (!data) throw new ErreurMetier("Adhésion non enregistrée.");
  return data;
}

/** Situation d'un membre : carences et reconstitutions dues. */
export function situationMembre(a: Adhesion, m: Membre) {
  return situationCarences("individuelle", new Date(m.carenceDebut), m.carencesPayees);
}
export function reconstitutionsDues(a: Adhesion, d: Data) {
  return d.reconstitutions.flatMap((r) => {
    const concerneCetteAdhesion = r.adhesionId
      ? r.adhesionId === a.id
      : new Date(r.createdAt) > new Date(a.createdAt)
        && d.dossiers.find((x) => x.id === r.dossierId)?.adhesionId !== a.id;
    if (!concerneCetteAdhesion) return [];
    const montantPaye = d.paiements
      .filter((p) => p.adhesionId === a.id && p.lieA === r.id && p.type === "reconstitution")
      .reduce((total, p) => total + p.montant, 0);
    const montantRestant = Math.max(0, r.montantParAdherent - montantPaye);
    return montantRestant > 0 ? [{ ...r, montantRestant }] : [];
  });
}
export function situationAdhesion(a: Adhesion, d: Data) {
  const membresActifs = a.membres.filter((m) => m.statut === "actif");
  const sits = membresActifs.map((m) => situationMembre(a, m));
  const recons = reconstitutionsDues(a, d);
  const retardCarences = sits.reduce((s, x) => s + x.montantRetard, 0);
  const retardRecons = recons.reduce((s, r) => s + (r.montantRestant ?? r.montantParAdherent), 0);

  // Le solde global inclut les sommes restant à payer, y compris les échéances
  // de carence à venir. Les retards échus restent calculés séparément.
  const adhesionDejaPayee = d.paiements
    .filter((p) => p.adhesionId === a.id && p.type === "adhesion")
    .reduce((total, p) => total + p.montant, 0);
  const adhesionRestante = Math.max(0, (a.montantAdhesion ?? FORMULES[a.formule].montant) - adhesionDejaPayee);
  const carencesRestantes = membresActifs.reduce(
    (total, membre) => total + Math.max(0, CARENCE_MOIS * CARENCE_PAR_PERSONNE - membre.carencesPayees),
    0
  );
  const pretsRestants = d.prets
    .filter((pret) => pret.adhesionId === a.id && pret.statut === "approuve")
    .reduce((total, pret) => {
      const rembourse = d.paiements
        .filter((p) => p.adhesionId === a.id && p.type === "remboursement_pret" && p.lieA === pret.id)
        .reduce((s, p) => s + p.montant, 0);
      return total + Math.max(0, pret.montant - rembourse);
    }, 0);
  const totalDu = adhesionRestante + carencesRestantes + retardRecons + pretsRestants;
  const aJour = a.statut === "active"
    && adhesionRestante === 0
    && retardCarences === 0
    && retardRecons === 0
    && pretsRestants === 0;

  return {
    sits, recons, retardCarences, retardRecons,
    adhesionRestante, carencesRestantes, pretsRestants, totalDu,
    aJour,
    ancienneteMois: Math.max(0, ...sits.filter((s) => s.terminees).map((s) => s.ancienneteMois)),
  };
}
/** Issue calculée à partir des données réelles (jamais saisie par l'adhérent). */
export function issueDossier(x: Dossier, d: Data) {
  const a = d.adhesions.find((y) => y.id === x.adhesionId); const m = a?.membres.find((y) => y.id === x.membreId);
  if (!a || !m) return { type: "refus" as const, raison: "Membre introuvable" };
  return issueDeces({ formule: a.formule, carencesTerminees: situationMembre(a, m).terminees, aJour: situationAdhesion(a, d).aJour, ancienneteAns: ageAns(new Date(m.inscritLe), new Date(x.dateDeces)), effectif: a.effectifTotal });
}
export const totalRembourse = (d: Data, pretId: string) => d.paiements.filter((p) => p.lieA === pretId && p.type === "remboursement_pret").reduce((s, p) => s + p.montant, 0);

export async function declarerDeces(d: Data, p: { adhesionId: string; membreId: string; dateDeces: string; declarant: string; telephoneDeclarant: string; commentaire: string; fichiers: File[] }) {
  if (!p.adhesionId || !p.membreId || !p.dateDeces || !p.declarant.trim() || p.telephoneDeclarant.replace(/\D/g, "").length < 8) throw new ErreurMetier("Renseignez le membre concerné, la date du décès, le déclarant et un numéro de téléphone valide.");
  if (Number.isNaN(Date.parse(p.dateDeces)) || new Date(p.dateDeces + "T00:00:00").getTime() > Date.now()) throw new ErreurMetier("La date du décès est invalide.");
  if (!p.fichiers.length) throw new ErreurMetier("Ajoutez au moins une pièce justificative du décès.");
  if (d.dossiers.some((x) => x.membreId === p.membreId && x.etape !== "refuse")) throw new ErreurMetier("Un dossier existe déjà pour ce membre.");
  const pieces: string[] = [];
  let photoKey: string | null = null;
  for (const f of p.fichiers) {
    if (f.size > 10 * 1024 * 1024 || !["application/pdf", "image/jpeg", "image/png", "image/webp"].includes(f.type)) throw new ErreurMetier("Pièce acceptée : PDF, JPG, PNG ou WebP, 10 Mo maximum.");
    const key = await televerserDocument(p.adhesionId, "pieces-deces", f);
    pieces.push(key);
    if (!photoKey && f.type.startsWith("image/")) photoKey = key;
  }
  ok(await supabase.from("dossiers").insert({ adhesion_id: p.adhesionId, membre_id: p.membreId, date_deces: p.dateDeces, declarant: p.declarant, telephone_declarant: p.telephoneDeclarant, commentaire: p.commentaire, pieces, photo_key: photoKey, historique: [{ date: new Date().toISOString(), etape: "soumis", note: "Dossier déposé" }] }), "Enregistrement du dossier");
}
export async function ouvrirFicheAdhesion(adhesionId: string) {
  const { data, error } = await supabase.from("adhesion_documents").select("object_key").eq("adhesion_id", adhesionId).eq("document_type", "fiche_adhesion_pdf").maybeSingle();
  if (error) throw new ErreurMetier(error.message);
  if (!data?.object_key) throw new ErreurMetier("La fiche officielle n’a pas encore été validée par le Bureau.");
  await ouvrirDocument(adhesionId, "pieces-adhesion", data.object_key);
}
export async function ouvrirPiece(chemin: string, adhesionId?: string) {
  if (!adhesionId) throw new ErreurMetier("Dossier introuvable.");
  await ouvrirDocument(adhesionId, "pieces-deces", chemin);
}
export async function avancerDossier(x: Dossier, etape: EtapeDossier, note = "") {
  ok(await supabase.from("dossiers").update({ etape, historique: [...x.historique, { date: new Date().toISOString(), etape, note }] }).eq("id", x.id), "Mise à jour du dossier");
}
/** Remplacement du défunt : pas de nouvelle adhésion, carences à zéro. */
export async function archiverAdhesion(adhesionId: string, raison: string) {
  const { error } = await supabase.rpc("archiver_adhesion", { _adhesion_id: adhesionId, _raison: raison });
  if (error) throw new ErreurMetier(error.message);
}
export async function retirerMembre(membreId: string, raison: string) {
  const { error } = await supabase.rpc("retirer_membre", { _membre_id: membreId, _raison: raison });
  if (error) throw new ErreurMetier(error.message);
}
export async function remplacerMembre(adhesionId: string, ancienId: string, n: NouveauMembre) {
  const { error } = await supabase.rpc("remplacer_membre", { _adhesion_id: adhesionId, _ancien_id: ancienId, _membre: { ...n, cleIdentite: cleIdentite(n.nom, n.prenoms, n.dateNaissance) } });
  if (error) throw new ErreurMetier(error.code === "23505" ? "Cette personne est déjà inscrite à la mutuelle." : error.message);
}
export const demanderPret = async (p: { adhesionId: string; montant: number; mois: number; motif: string }) => { ok(await supabase.from("prets").insert({ adhesion_id: p.adhesionId, montant: p.montant, mois: p.mois, motif: p.motif }), "Création de la demande de prêt"); };
export const majPret = async (id: string, statut: Pret["statut"]) => { ok(await supabase.from("prets").update({ statut }).eq("id", id), "Mise à jour du prêt"); };
export const noterRelance = async (r: { adhesionId: string; canal: string; motif: string }) => { ok(await supabase.from("relances").insert({ adhesion_id: r.adhesionId, canal: r.canal, motif: r.motif }), "Enregistrement de la relance"); };
