import { useQuery, useQueryClient } from "@tanstack/react-query";
import { neon, backendConfigured } from "@/integrations/neon/client";
import { FORMULES, cleIdentite, situationCarences, ageAns, issueDeces, tarifsPourEffectif, type Formule } from "./mutuelle";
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
  tuteurTypePiece?: string; tuteurNumeroPiece?: string; resid¶»§q«^