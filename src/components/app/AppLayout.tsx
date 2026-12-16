import { useState, type ReactNode } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { ArrowLeft, Bell, ChevronUp, ClipboardList, CreditCard, FileText, Home, LogOut, MoreHorizontal, Newspaper, Settings, ShieldCheck, Users, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { neon } from "@/integrations/neon/client";
import { useAuth } from "@/lib/auth";
import { SiteLayout } from "@/components/site/SiteLayout";

type Area = "member" | "bureau";
type Item = { label: string; href: string; icon: typeof Home; permission?: string };

export function AppLayout({ area, children }: { area: Area; children: ReactNode }) {
  const { user, roles, permissions } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [moreOpen, setMoreOpen] = useState(false);
  const base = area === "bureau" ? "/be" : "/me";
  const items: Item[] = area === "bureau" ? [
    { label: "Vue d‚Äôensemble", href: base, icon: Home, permission: "dashboard.view" },
    { label: "Actualit√©s", href: "/be/actualites", icon: Newspaper, permission: "communication.manage" },
    { label: "Adh√©sions", href: base + "/adhesions", icon: ClipboardList, permission: "adhesions.view" },
    { label: "Adh√©rents", href: base + "/adherents", icon: Users, permission: "members.view" },
    { label: "Paiements", href: base + "/paiements", icon: CreditCard, permission: "payments.view" },
    { label: "Dossiers d√©c√®s", href: base ∂ªßq´^