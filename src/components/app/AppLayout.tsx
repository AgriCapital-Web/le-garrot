import { useEffect, useState, type ReactNode } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { ArrowLeft, Bell, ClipboardList, CreditCard, Download, FileText, Home, LogOut, Settings, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { neon } from "@/integrations/neon/client";
import { useAuth } from "@/lib/auth";
import { isPwaInstallAvailable, promptPwaInstall, subscribePwaInstall } from "@/lib/pwa-install";
import { SiteLayout } from "@/components/site/SiteLayout";
type Area = "member" | "bureau";
type Item = { label: string; href: string; icon: typeof Home };
function InstallButton() {
  const [available, setAvailable] = useState(isPwaInstallAvailable());
  useEffect(() => subscribePwaInstall(() => setAvailable(isPwaInstallAvailable())), []);
  if (!available) return null;
  return <Button type="button" variant="outline" size="sm" onClick={() => void promptPwaInstall().then(() => setAvailable(isPwaInstallAvailable()))}><Download className="mr-2 h-4 w-4" /> Installer LE GARROT</Button>;
}
export function AppLayout({ area, children }: { area: Area; children: ReactNode }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const items: Item[] = area === "bureau" ? [
    { label: "Vue d’ensemble", href: "/admin", icon: Home },
    { label: "Adhésions", href: "/admin#adhesions", icon: ClipboardList },
    { label: "Adhérents", href: "/admin#adherents", icon: Users },
    { label: "Paiements", href: "/admin#paiements", icon: CreditCard },
    { label: "Dossiers décès", href: "/admin#deces", icon: FileText },
    { label: "Prêts", href: "/admin#prets", icon: CreditCard },
    { label: "Relances", href: "/admin#relances", icon: Bell },
    { label: "Notifications", href: "/admin#notifications", icon: Bell },
    { label: "Comptes et accès", href: "/admin#acces", icon: Settings },
  ] : [
    { label: "Mon espace", href: "/me", icon: Home },
    { label: "Carences", href: "/me#carences", icon: ClipboardList },
    { label: "Prêts", href: "/me#prets", icon: CreditCard },
    { label: "Dossiers", href: "/me#deces", icon: FileText },
    { label: "Paiements", href: "/me#paiements", icon: CreditCard },
  ];
  const deconnecter = async () => { await neon.auth.signOut(); navigate(area === "bureau" ? "/bureau/connexion" : "/connexion", { replace: true }); };
  const nom = user?.name || user?.email || (area === "bureau" ? "Bureau" : "Adhérent");
  const actif = (href: string) => {
    if (href === "/admin" || href === "/me") return location.pathname === href;
    return location.pathname === href.split("#")[0] && location.hash === "#" + href.split("#")[1];
  };
  return <div className="min-h-screen bg-slate-50 text-slate-900">
    <header className="sticky top-0 z-40 border-b bg-white/95 shadow-sm backdrop-blur">
      <div className="mx-auto flex min-h-16 max-w-[1600px] items-center justify-between gap-3 px-4 sm:px-6">
        <Link to={area === "bureau" ? "/admin" : "/me"} className="flex min-w-0 items-center gap-3">
          <img src="/logo-le-garrot.png" alt="LE GARROT" className="h-10 w-10 rounded-lg object-contain" />
          <span className="min-w-0"><span className="block text-sm font-extrabold tracking-wide text-[#10275a]">LE GARROT</span><span className="block text-xs text-slate-500">{area === "bureau" ? "Espace Bureau" : "Espace Membre"}</span></span>
        </Link>
        <div className="flex shrink-0 items-center gap-2">
          <InstallButton />
          <Link to="/" className="hidden items-center gap-1 rounded-lg px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 sm:inline-flex"><ArrowLeft className="h-4 w-4" /> Vitrine</Link>
          <Button type="button" size="sm" variant="ghost" onClick={() => void deconnecter()} aria-label="Déconnexion"><LogOut className="h-4 w-4 sm:mr-2" /><span className="hidden sm:inline">Déconnexion</span></Button>
        </div>
      </div>
    </header>
    <div className="mx-auto flex max-w-[1600px]">
      <aside className="sticky top-16 hidden h-[calc(100vh-4rem)] w-64 shrink-0 flex-col border-r bg-white p-4 md:flex">
        <p className="mb-4 truncate px-3 text-xs font-semibold uppercase tracking-wider text-slate-400">{nom}</p>
        <nav className="space-y-1" aria-label={area === "bureau" ? "Navigation bureau" : "Navigation membre"}>
          {items.map((item) => { const Icon = item.icon; return <Link key={item.href} to={item.href} className={"flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition " + (actif(item.href) ? "bg-[#10275a] text-white" : "text-slate-600 hover:bg-slate-100 hover:text-slate-900")}><Icon className="h-4 w-4 shrink-0" /> {item.label}</Link>; })}
        </nav>
        <div className="mt-auto border-t pt-4"><Link to="/" className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-slate-500 hover:bg-slate-100"><ArrowLeft className="h-4 w-4" /> Retour à la vitrine</Link></div>
      </aside>
      <main className="min-w-0 flex-1 pb-24 md:pb-8">{children}</main>
    </div>
    <nav className="fixed inset-x-0 bottom-0 z-40 flex gap-1 overflow-x-auto border-t bg-white px-2 py-2 shadow-[0_-6px_20px_rgba(15,23,42,.06)] md:hidden" aria-label="Navigation application">
      {items.map((item) => { const Icon = item.icon; return <Link key={item.href} to={item.href} className={"flex min-w-[68px] flex-1 flex-col items-center gap-1 rounded-lg px-2 py-1 text-[10px] font-semibold " + (actif(item.href) ? "text-[#10275a]" : "text-slate-500")}><Icon className="h-5 w-5" /><span className="whitespace-nowrap">{item.label}</span></Link>; })}
      <Link to="/" className="flex min-w-[68px] flex-1 flex-col items-center gap-1 rounded-lg px-2 py-1 text-[10px] font-semibold text-slate-500"><ArrowLeft className="h-5 w-5" /><span>Vitrine</span></Link>
    </nav>
  </div>;
}
export function MemberAppLayout({ children }: { children: ReactNode }) { return <AppLayout area="member">{children}</AppLayout>; }
export function BureauAppLayout({ children }: { children: ReactNode }) { return <AppLayout area="bureau">{children}</AppLayout>; }
export function AuthAwareLayout({ area, children }: { area: Area | "public"; children: ReactNode }) {
  if (area === "public") return <SiteLayout>{children}</SiteLayout>;
  return <AppLayout area={area}>{children}</AppLayout>;
}
