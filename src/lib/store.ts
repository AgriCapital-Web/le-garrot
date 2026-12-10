import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { FORMULES, cleIdentite, situationCarences, ageAns, issueDeces, date2eAdhesion, type Formule } from "./mutuelle";

export type StatutAdhesion = "attente_paiement" | "active" | "suspendue";
export interface Membre {
  id: string; nom: string; prenoms: string; dateNaissance: string; lien: string;
  statut: "actif" | "decede" | "remplace"; carenceDebut: string; carencesPayees: number; inscritLe: string; remplaceId?: string;
}
export type TypePaiement = "adhesion" | "carence" | "reconstitution" | "remboursement_pret";
export interface Paiement { id: string; adhesionId: string; type: TypePaiement; montant: number; date: string; ref: string; lieA?: string }
export interface Adhesion {
  id: string; numero: string; nom: string; prenoms: string; telephone: string; whatsapp: string; email?: string;
  commune: string; formule: Formule; membres: Membre[]; statut: StatutAdhesion; createdAt: string; userId: string;
}
export type EtapeDossier = "soumis" | "verification" | "valide" | "refuse" | "paye";
export interface Dossier {
  id: string; adhesionId: string; membreId: string; dateDeces: string; declarant: string; telephoneDeclarant: string;
  pieces: string[]; commentaire: string; etape: EtapeDossier; historique: { date: string; etape: EtapeDossier; note: string }[]; createdAt: string;
}
export interface Pret { id: string; adhesionId: string; montant: number; mois: number; motif: string; statut: "demande" | "approuve" | "refuse" | "solde"; createdAt: string }
export interface Reconstitution { id: string; dossierId: string; montantParAdherent: number; createdAt: string }
export interface Relance { id: string; adhesionId: string; canal: string; motif: string; date: string }
export interface Data { adhesions: Adhesion[]; paiements: Paiement[]; dossiers: Dossier[]; prets: Pret[]; reconstitutions: Reconstitution[]; relances: Relance[] }
const vide: Data = { adhesions: [], paiements: [], dossiers: [], prets: [], reconstitutions: [], relances: [] };
export class ErreurMetier extends Error {}
const ok = <T,>(r: { data: T | null; error: { message: string } | null }) => { if (r.error) throw new ErreurMetier(r.error.message); return (r.data ?? []) as T; };

async function charger(): Promise<Data> {
  const [a, m, p, d, pr, rc, rl] = await Promise.all([
    supabase.from("adhesions").select("*").order("created_at", { ascending: false }),
    supabase.from("membres").select("*").order("created_at"),
    supabase.from("paiements").select("*").order("created_at", { ascending: false }),
    supabase.from("dossiers").select("*").order("created_at", { ascending: false }),
    supabase.from("prets").select("*").order("created_at", { ascending: false }),
    supabase.from("reconstitutions").select("*").order("created_at", { ascending: false }),
    supabase.from("relances").select("*").order("created_at", { ascending: false }),
  ]);
  const membres = ok(m).map((x) => ({ id: x.id, adhesionId: x.adhesion_id, nom: x.nom, prenoms: x.prenoms, dateNaissance: x.date_naissance, lien: x.lien, statut: x.statut as Membre["statut"], carenceDebut: x.carence_debut, inscritLe: x.inscrit_le, carencesPayees: Number(x.carences_payees), remplaceId: x.remplace_id ?? undefined }));
  return {
    adhesions: ok(a).map((x) => ({ id: x.id, userId: x.user_id, numero: x.numero, nom: x.nom, prenoms: x.prenoms, telephone: x.telephone, whatsapp: x.whatsapp, email: x.email ?? undefined, commune: x.commune, formule: x.formule as Formule, statut: x.statut as StatutAdhesion, createdAt: x.created_at, membres: membres.filter((y) => y.adhesionId === x.id) })),
    paiements: ok(p).map((x) => ({ id: x.id, adhesionId: x.adhesion_id, type: x.type as TypePaiement, montant: Number(x.montant), date: x.created_at, ref: x.transaction_id, lieA: x.lie_a ?? undefined })),
    dossiers: ok(d).map((x) => ({ id: x.id, adhesionId: x.adhesion_id, membreId: x.membre_id, dateDeces: x.date_deces, declarant: x.declarant, telephoneDeclarant: x.telephone_declarant, pieces: x.pieces, commentaire: x.commentaire, etape: x.etape as EtapeDossier, historique: (x.historique as Dossier["historique"]) ?? [], createdAt: x.created_at })),
    prets: ok(pr).map((x) => ({ id: x.id, adhesionId: x.adhesion_id, montant: Number(x.montant), mois: x.mois, motif: x.motif, statut: x.statut as Pret["statut"], createdAt: x.created_at })),
    reconstitutions: ok(rc).map((x) => ({ id: x.id, dossierId: x.dossier_id, montantParAdherent: Number(x.montant_par_adherent), createdAt: x.created_at })),
    relances: ok(rl).map((x) => ({ id: x.id, adhesionId: x.adhesion_id, canal: x.canal, motif: x.motif, date: x.created_at })),
  };
}
export const useDataQuery = () => useQuery({ queryKey: ["mutuelle"], queryFn: charger });
export const useData = () => useDataQuery().data ?? vide;
export const useRafraichir = () => { const qc = useQueryClient(); return () => qc.invalidateQueries({ queryKey: ["mutuelle"] }); };

type NouveauMembre = Pick<Membre, "nom" | "prenoms" | "dateNaissance" | "lien">;
export async function creerAdhesion(a: { nom: string; prenoms: string; telephone: string; whatsapp: string; email: string; commune: string; formule: Formule; membres: NouveauMembre[] }) {
  const cles = a.membres.map((m) => cleIdentite(m.nom, m.prenoms, m.dateNaissance));
  if (new Set(cles).size !== cles.length) throw new ErreurMetier("La même personne ne peut pas être inscrite deux fois.");
  const { membres, ...t } = a;
  const { data: ad, error } = await supabase.from("adhesions").insert({ ...t, email: t.email || null }).select().single();
  if (error) throw new ErreurMetier(error.message);
  const now = new Date();
  const { error: e2 } = await supabase.from("membres").insert(membres.map((m, i) => {
    const d = (i === 0 ? now : date2eAdhesion(now)).toISOString();
    return { adhesion_id: ad.id, nom: m.nom.trim(), prenoms: m.prenoms.trim(), date_naissance: m.dateNaissance, lien: m.lien, cle_identite: cles[i], carence_debut: d, inscrit_le: d };
  }));
  if (e2) throw new ErreurMetier(e2.code === "23505" ? "Une des personnes est déjà inscrite à la mutuelle : la double inscription est interdite." : e2.message);
  return ad;
}

/** Situation d'un membre : carences et reconstitutions dues. */
export function situationMembre(a: Adhesion, m: Membre) {
  const ratio = FORMULES[a.formule].carences / FORMULES[a.formule].personnes / FORMULES.individuelle.carences;
  const s = situationCarences("individuelle", new Date(m.carenceDebut), m.carencesPayees / ratio);
  return { ...s, montantRetard: s.montantRetard * ratio };
}
export function reconstitutionsDues(a: Adhesion, d: Data) {
  return d.reconstitutions.filter((r) => new Date(r.createdAt) > new Date(a.createdAt) && !d.paiements.some((p) => p.adhesionId === a.id && p.lieA === r.id) && d.dossiers.find((x) => x.id === r.dossierId)?.adhesionId !== a.id);
}
export function situationAdhesion(a: Adhesion, d: Data) {
  const sits = a.membres.filter((m) => m.statut === "actif").map((m) => situationMembre(a, m));
  const recons = reconstitutionsDues(a, d);
  const retardCarences = sits.reduce((s, x) => s + x.montantRetard, 0);
  const retardRecons = recons.reduce((s, r) => s + r.montantParAdherent, 0);
  return { sits, recons, retardCarences, retardRecons, aJour: a.statut === "active" && retardCarences === 0 && retardRecons === 0, ancienneteMois: Math.max(0, ...sits.map((s) => s.moisPayes)) };
}
/** Issue calculée à partir des données réelles (jamais saisie par l'adhérent). */
export function issueDossier(x: Dossier, d: Data) {
  const a = d.adhesions.find((y) => y.id === x.adhesionId); const m = a?.membres.find((y) => y.id === x.membreId);
  if (!a || !m) return { type: "refus" as const, raison: "Membre introuvable" };
  return issueDeces({ formule: a.formule, carencesTerminees: situationMembre(a, m).terminees, aJour: situationAdhesion(a, d).aJour, age: ageAns(new Date(m.dateNaissance), new Date(x.dateDeces)) });
}
export const totalRembourse = (d: Data, pretId: string) => d.paiements.filter((p) => p.lieA === pretId && p.type === "remboursement_pret").reduce((s, p) => s + p.montant, 0);

export async function declarerDeces(d: Data, p: { adhesionId: string; membreId: string; dateDeces: string; declarant: string; telephoneDeclarant: string; commentaire: string; fichiers: File[] }) {
  if (d.dossiers.some((x) => x.membreId === p.membreId && x.etape !== "refuse")) throw new ErreurMetier("Un dossier existe déjà pour ce membre.");
  const pieces: string[] = [];
  for (const f of p.fichiers) {
    const chemin = `${p.adhesionId}/${crypto.randomUUID()}-${f.name.replace(/[^\w.-]/g, "_")}`;
    const { error } = await supabase.storage.from("pieces-deces").upload(chemin, f);
    if (error) throw new ErreurMetier(error.message);
    pieces.push(chemin);
  }
  ok(await supabase.from("dossiers").insert({ adhesion_id: p.adhesionId, membre_id: p.membreId, date_deces: p.dateDeces, declarant: p.declarant, telephone_declarant: p.telephoneDeclarant, commentaire: p.commentaire, pieces, historique: [{ date: new Date().toISOString(), etape: "soumis", note: "Dossier déposé" }] }));
}
export async function ouvrirPiece(chemin: string) {
  const { data } = await supabase.storage.from("pieces-deces").createSignedUrl(chemin, 300);
  if (data) window.open(data.signedUrl, "_blank");
}
export async function avancerDossier(x: Dossier, etape: EtapeDossier, note = "") {
  ok(await supabase.from("dossiers").update({ etape, historique: [...x.historique, { date: new Date().toISOString(), etape, note }] }).eq("id", x.id));
  if (etape === "valide") ok(await supabase.from("membres").update({ statut: "decede" }).eq("id", x.membreId));
}
/** Remplacement du défunt : pas de nouvelle adhésion, carences à zéro. */
export async function remplacerMembre(adhesionId: string, ancienId: string, n: NouveauMembre) {
  ok(await supabase.from("membres").update({ statut: "remplace" }).eq("id", ancienId));
  const { error } = await supabase.from("membres").insert({ adhesion_id: adhesionId, nom: n.nom, prenoms: n.prenoms, date_naissance: n.dateNaissance, lien: n.lien, cle_identite: cleIdentite(n.nom, n.prenoms, n.dateNaissance), remplace_id: ancienId });
  if (error) throw new ErreurMetier(error.code === "23505" ? "Cette personne est déjà inscrite à la mutuelle." : error.message);
}
export const lancerReconstitution = async (dossierId: string, montant: number) => { ok(await supabase.from("reconstitutions").insert({ dossier_id: dossierId, montant_par_adherent: montant })); };
export const demanderPret = async (p: { adhesionId: string; montant: number; mois: number; motif: string }) => { ok(await supabase.from("prets").insert({ adhesion_id: p.adhesionId, montant: p.montant, mois: p.mois, motif: p.motif })); };
export const majPret = async (id: string, statut: Pret["statut"]) => { ok(await supabase.from("prets").update({ statut }).eq("id", id)); };
export const noterRelance = async (r: { adhesionId: string; canal: string; motif: string }) => { ok(await supabase.from("relances").insert({ adhesion_id: r.adhesionId, canal: r.canal, motif: r.motif })); };
