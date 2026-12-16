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
  whatsapp: string; secondaire: string; photo: Fil¶»§q«^