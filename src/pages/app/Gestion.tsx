import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { ScanLine, Search } from "lucide-react";
import MemberScanner from "@/components/MemberScanner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { BureauAppLayout } from "@/components/app/AppLayout";
import { formatFCFA, lienWhatsApp, lienSMS } from "@/lib/mutuelle";
import { useDataQuery, useRafraichir, situationAdhesion, issueDossier, avancerDossier, majPret, noterRelance, ouvrirPiece, remplacerMembre, archiverAdhesion, retirerMembre, type Dossier, type EtapeDossier } from "@/lib/store";

import { televerserDocument, telechargerDocument } from "@/lib/storage";
import { useAuth } from "@/lib/auth";
import { GestionDonnees } from "@/components/app/GestionDonnees";
import { neon } from "@/integrations/neon/client";

type NotificationAdmin = { id: string; titre: string; message: string; type: string; lu: boolean; created_at: string; delivery_status: string; delivery_channel: string; sent_at: string | null };

export default function Gestion() {
  const { user, estBureau, roles, permissions } = useAuth(); const q = useDataQuery(user?.id, estBureau); const raf = useRafraichir();
  const location = useLocation();
  const routeModules: Record<string,string> = { "/be":"overview", "/be/adhesions":"adhesions", "/be/adherents":"members", "/be/paiements":"payments", "/be/deces":"deaths", "/be/prets":"loans", "/be/relances":"contribut¶»§q«^