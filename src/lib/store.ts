import { useSyncExternalStore } from "react";
import type { Formule } from "./mutuelle";

export type Statut = "en_attente" | "validee" | "refusee";
export interface AyantDroit { nom: string; lien: string }
export interface Adhesion {
  id: string; numero: string; nom: string; prenoms: string; telephone: string; email?: string;
  commune: string; formule: Formule; conjoint?: string; ayantsDroit: AyantDroit[];
  statut: Statut; paye: boolean; createdAt: string;
}
export type TypeDemande = "deces" | "pret_scolaire";
export interface Demande {
  id: string; adhesionId: string; type: TypeDemande; montant: number; mois?: number;
  details: string; statut: Statut; createdAt: string;
}
interface Data { adhesions: Adhesion[]; demandes: Demande[] }

// Stockage provisoire dans le navigateur, en attendant la base de données en ligne.
const KEY = "legarrot-data-v1";
let data: Data = load();
const subs = new Set<() => void>();
function load(): Data {
  try { return JSON.parse(localStorage.getItem(KEY) || "") as Data; } catch { return { adhesions: [], demandes: [] }; }
}
function commit(next: Data) { data = next; localStorage.setItem(KEY, JSON.stringify(data)); subs.forEach((f) => f()); }
const uid = () => crypto.randomUUID();

export const useData = () => useSyncExternalStore((f) => (subs.add(f), () => subs.delete(f)), () => data);

export function creerAdhesion(a: Omit<Adhesion, "id" | "numero" | "statut" | "paye" | "createdAt">) {
  const numero = `MAG-${String(data.adhesions.length + 1).padStart(5, "0")}`;
  const ad: Adhesion = { ...a, id: uid(), numero, statut: "en_attente", paye: false, createdAt: new Date().toISOString() };
  commit({ ...data, adhesions: [ad, ...data.adhesions] });
  return ad;
}
export const majAdhesion = (id: string, p: Partial<Adhesion>) =>
  commit({ ...data, adhesions: data.adhesions.map((a) => (a.id === id ? { ...a, ...p } : a)) });
export function creerDemande(d: Omit<Demande, "id" | "statut" | "createdAt">) {
  commit({ ...data, demandes: [{ ...d, id: uid(), statut: "en_attente", createdAt: new Date().toISOString() }, ...data.demandes] });
}
export const majDemande = (id: string, statut: Statut) =>
  commit({ ...data, demandes: data.demandes.map((d) => (d.id === id ? { ...d, statut } : d)) });
export const trouverAdherent = (numero: string, tel: string) =>
  data.adhesions.find((a) => a.numero.toLowerCase() === numero.trim().toLowerCase() && a.telephone.replace(/\s/g, "") === tel.replace(/\s/g, ""));
