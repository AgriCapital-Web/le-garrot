import { useSyncExternalStore } from "react";
import { FORMULES, cleIdentite, situationCarences, ageAns, issueDeces, date2eAdhesion, type Formule } from "./mutuelle";

export type StatutAdhesion = "attente_paiement" | "active" | "suspendue";
export interface Membre {
  id: string; nom: string; prenoms: string; dateNaissance: string; lien: string;
  statut: "actif" | "decede" | "remplace"; carenceDebut: string; carencesPayees: number; inscritLe: string; remplaceId?: string;
}
export type TypePaiement = "adhesion" | "carence" | "reconstitution" | "remboursement_pret";
export interface Paiement { id: string; adhesionId: string; type: TypePaiement; montant: number; date: string; ref: string; liéA?: string }
export interface Adhesion {
  id: string; numero: string; nom: string; prenoms: string; telephone: string; whatsapp: string; email?: string;
  commune: string; formule: Formule; membres: Membre[]; statut: StatutAdhesion; createdAt: string;
}
export type EtapeDossier = "soumis" | "verification" | "valide" | "refuse" | "paye";
export interface Dossier {
  id: string; adhesionId: string; membreId: string; dateDeces: string; declarant: string; telephoneDeclarant: string;
  pieces: string[]; commentaire: string; etape: EtapeDossier; issue: ReturnType<typeof issueDeces>;
  historique: { date: string; etape: EtapeDossier; note: string }[]; createdAt: string;
}
export interface Pret {
  id: string; adhesionId: string; montant: number; mois: number; motif: string;
  statut: "demande" | "approuve" | "refuse" | "solde"; createdAt: string;
}
export interface Reconstitution { id: string; dossierId: string; montantParAdherent: number; createdAt: string }
export interface Relance { id: string; adhesionId: string; canal: "whatsapp" | "sms"; motif: string; date: string }
interface Data { adhesions: Adhesion[]; paiements: Paiement[]; dossiers: Dossier[]; prets: Pret[]; reconstitutions: Reconstitution[]; relances: Relance[] }

// Stockage provisoire dans le navigateur, en attendant la base de données en ligne.
const KEY = "legarrot-data-v2";
const vide: Data = { adhesions: [], paiements: [], dossiers: [], prets: [], reconstitutions: [], relances: [] };
let data: Data = load();
const subs = new Set<() => void>();
function load(): Data {
  try { return { ...vide, ...(JSON.parse(localStorage.getItem(KEY) || "") as Data) }; } catch { return vide; }
}
function commit(next: Data) { data = next; localStorage.setItem(KEY, JSON.stringify(data)); subs.forEach((f) => f()); }
const uid = () => crypto.randomUUID();
const now = () => new Date().toISOString();
const ref = () => `PAY-${Date.now().toString(36).toUpperCase()}`;
export const useData = () => useSyncExternalStore((f) => (subs.add(f), () => subs.delete(f)), () => data);
export const getData = () => data;

export class ErreurMetier extends Error {}

export function personneExiste(nom: string, prenoms: string, naissance: string) {
  const k = cleIdentite(nom, prenoms, naissance);
  return data.adhesions.some((a) => a.membres.some((m) => m.statut !== "remplace" && cleIdentite(m.nom, m.prenoms, m.dateNaissance) === k));
}

type NouveauMembre = Pick<Membre, "nom" | "prenoms" | "dateNaissance" | "lien">;
export function creerAdhesion(a: Omit<Adhesion, "id" | "numero" | "statut" | "createdAt" | "membres"> & { membres: NouveauMembre[] }) {
  const cles = a.membres.map((m) => cleIdentite(m.nom, m.prenoms, m.dateNaissance));
  if (new Set(cles).size !== cles.length) throw new ErreurMetier("La même personne ne peut pas être inscrite deux fois.");
  for (const m of a.membres) if (personneExiste(m.nom, m.prenoms, m.dateNaissance)) throw new ErreurMetier(`${m.prenoms} ${m.nom} est déjà inscrit(e) à la mutuelle.`);
  const t = new Date();
  const membres: Membre[] = a.membres.map((m, i) => {
    const d = i === 0 ? t : date2eAdhesion(t);
    return { ...m, id: uid(), statut: "actif", carenceDebut: d.toISOString(), inscritLe: d.toISOString(), carencesPayees: 0 };
  });
  const ad: Adhesion = { ...a, membres, id: uid(), numero: `MAG-${String(data.adhesions.length + 1).padStart(5, "0")}`, statut: "attente_paiement", createdAt: now() };
  commit({ ...data, adhesions: [ad, ...data.adhesions] });
  return ad;
}

export function payerAdhesion(id: string) {
  const a = data.adhesions.find((x) => x.id === id)!;
  const p: Paiement = { id: uid(), adhesionId: id, type: "adhesion", montant: FORMULES[a.formule].montant, date: now(), ref: ref() };
  commit({ ...data, paiements: [p, ...data.paiements], adhesions: data.adhesions.map((x) => (x.id === id ? { ...x, statut: "active" } : x)) });
  return p;
}

/** Paiement de carence : réparti entre les membres actifs. */
export function payerCarence(id: string, montant: number) {
  const a = data.adhesions.find((x) => x.id === id)!;
  const actifs = a.membres.filter((m) => m.statut === "actif");
  const part = montant / Math.max(1, actifs.length);
  const p: Paiement = { id: uid(), adhesionId: id, type: "carence", montant, date: now(), ref: ref() };
  commit({ ...data, paiements: [p, ...data.paiements], adhesions: data.adhesions.map((x) => x.id !== id ? x : { ...x, membres: x.membres.map((m) => m.statut === "actif" ? { ...m, carencesPayees: m.carencesPayees + part } : m) }) });
}

export function payerReconstitution(adhesionId: string, reconstitutionId: string, montant: number) {
  const p: Paiement = { id: uid(), adhesionId, type: "reconstitution", montant, date: now(), ref: ref(), liéA: reconstitutionId };
  commit({ ...data, paiements: [p, ...data.paiements] });
}
export function rembourserPret(adhesionId: string, pretId: string, montant: number) {
  const p: Paiement = { id: uid(), adhesionId, type: "remboursement_pret", montant, date: now(), ref: ref(), liéA: pretId };
  const pret = data.prets.find((x) => x.id === pretId)!;
  const deja = totalRembourse(pretId) + montant;
  commit({ ...data, paiements: [p, ...data.paiements], prets: data.prets.map((x) => (x.id === pretId && deja >= pret.montant ? { ...x, statut: "solde" } : x)) });
}
export const totalRembourse = (pretId: string) => data.paiements.filter((p) => p.liéA === pretId && p.type === "remboursement_pret").reduce((s, p) => s + p.montant, 0);

/** Situation d'un membre : carences et reconstitutions dues. */
export function situationMembre(a: Adhesion, m: Membre, d: Data = data) {
  const parPers = FORMULES[a.formule].carences / FORMULES[a.formule].personnes;
  const formuleMembre: Formule = "individuelle";
  const ratio = parPers / FORMULES.individuelle.carences;
  const s = situationCarences(formuleMembre, new Date(m.carenceDebut), m.carencesPayees / ratio);
  return { ...s, montantRetard: s.montantRetard * ratio };
}
export function reconstitutionsDues(a: Adhesion, d: Data = data) {
  return d.reconstitutions.filter((r) => new Date(r.createdAt) > new Date(a.createdAt) && !d.paiements.some((p) => p.adhesionId === a.id && p.liéA === r.id) && d.dossiers.find((x) => x.id === r.dossierId)?.adhesionId !== a.id);
}
export function situationAdhesion(a: Adhesion, d: Data = data) {
  const actifs = a.membres.filter((m) => m.statut === "actif");
  const sits = actifs.map((m) => situationMembre(a, m, d));
  const recons = reconstitutionsDues(a, d);
  const retardCarences = sits.reduce((s, x) => s + x.montantRetard, 0);
  const retardRecons = recons.reduce((s, r) => s + r.montantParAdherent, 0);
  return { sits, recons, retardCarences, retardRecons, aJour: a.statut === "active" && retardCarences === 0 && retardRecons === 0, ancienneteMois: Math.max(0, ...sits.map((s) => s.moisPayes)) };
}

export function declarerDeces(p: { adhesionId: string; membreId: string; dateDeces: string; declarant: string; telephoneDeclarant: string; pieces: string[]; commentaire: string }) {
  const a = data.adhesions.find((x) => x.id === p.adhesionId)!;
  const m = a.membres.find((x) => x.id === p.membreId)!;
  if (data.dossiers.some((d) => d.membreId === m.id && d.etape !== "refuse")) throw new ErreurMetier("Un dossier existe déjà pour ce membre.");
  const s = situationMembre(a, m);
  const sa = situationAdhesion(a);
  const issue = issueDeces({ formule: a.formule, carencesTerminees: s.terminees, aJour: sa.aJour, age: ageAns(new Date(m.dateNaissance), new Date(p.dateDeces)) });
  const d: Dossier = { ...p, id: uid(), etape: "soumis", issue, historique: [{ date: now(), etape: "soumis", note: "Dossier déposé" }], createdAt: now() };
  commit({ ...data, dossiers: [d, ...data.dossiers] });
  return d;
}
export function avancerDossier(id: string, etape: EtapeDossier, note = "") {
  let next = { ...data, dossiers: data.dossiers.map((d) => (d.id === id ? { ...d, etape, historique: [...d.historique, { date: now(), etape, note }] } : d)) };
  const d = next.dossiers.find((x) => x.id === id)!;
  if (etape === "valide" || etape === "paye") {
    next = { ...next, adhesions: next.adhesions.map((a) => a.id !== d.adhesionId ? a : { ...a, membres: a.membres.map((m) => (m.id === d.membreId ? { ...m, statut: "decede" } : m)) }) };
  }
  commit(next);
}
/** Remplacement du défunt : pas de nouvelle adhésion, carences à zéro. */
export function remplacerMembre(adhesionId: string, ancienId: string, n: NouveauMembre) {
  if (personneExiste(n.nom, n.prenoms, n.dateNaissance)) throw new ErreurMetier("Cette personne est déjà inscrite à la mutuelle.");
  const m: Membre = { ...n, id: uid(), statut: "actif", carenceDebut: now(), inscritLe: now(), carencesPayees: 0, remplaceId: ancienId };
  commit({ ...data, adhesions: data.adhesions.map((a) => a.id !== adhesionId ? a : { ...a, membres: [...a.membres.map((x) => (x.id === ancienId ? { ...x, statut: "remplace" as const } : x)), m] }) });
}
export function lancerReconstitution(dossierId: string, montantParAdherent: number) {
  commit({ ...data, reconstitutions: [{ id: uid(), dossierId, montantParAdherent, createdAt: now() }, ...data.reconstitutions] });
}
export function demanderPret(p: Omit<Pret, "id" | "statut" | "createdAt">) {
  commit({ ...data, prets: [{ ...p, id: uid(), statut: "demande", createdAt: now() }, ...data.prets] });
}
export const majPret = (id: string, statut: Pret["statut"]) => commit({ ...data, prets: data.prets.map((p) => (p.id === id ? { ...p, statut } : p)) });
export function noterRelance(r: Omit<Relance, "id" | "date">) {
  commit({ ...data, relances: [{ ...r, id: uid(), date: now() }, ...data.relances] });
}
export const trouverAdherent = (numero: string, tel: string) =>
  data.adhesions.find((a) => a.numero.toLowerCase() === numero.trim().toLowerCase() && a.telephone.replace(/\D/g, "").endsWith(tel.replace(/\D/g, "").slice(-8)));
