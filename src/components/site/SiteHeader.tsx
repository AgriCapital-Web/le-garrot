import { Link, NavLink, useLocation } from "react-router-dom";
import { Menu, X, ChevronRight } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Logo } from "./Logo";

const liens = [
  { to: "/", label: "Accueil" },
  { to: "/about", label: "La mutuelle" },
  { to: "/services", label: "Prestations" },
  { to: "/how", label: "Fonctionnement" },
  { to: "/actualites", label: "Actualités" },
  { to: "/faq", label: "FAQ" },
  { to: "/contact", label: "Contact" },
];
const cls = ({ isActive }: { isActive: boolean }) =>
  "whitespace-nowrap rounded-md px-1.5 py-2 text-[13px] font-semibold transition-colors " +
  (isActive ? "text-[#10275a]" : "text-slate-600 hover:text-orange-600");

export function SiteHeader() {
  const [open, setOpen] = useState(false);
  const location = useLocation();
  useEffect(() => { setOpen(false); }, [location.pathname, location.search, location.hash]);
  return <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/95 backdrop-blur-xl">
    <div className="container flex min-h-[68px] items-center justify-between gap-3">
      <Link to="/" aria-label="Accueil LE GARROT" className="shrink-0"><Logo className="h-11 sm:h-12" /></Link>
      <nav aria-label="Navigation principale" className="hidden items-center gap-3 xl:flex">
        {liens.map(l => <NavLink key={l.to} to={l.to} end={l.to==="/"} className={cls}>{l.label}</NavLink>)}
      </nav>
      <div className="hidden items-center gap-2 xl:flex">
        <Button asChild variant="ghost" className="h-10 px-3 font-semibold text-[#10275a]"><Link to="/login">Connexion</Link></Button>
        <Button asChild className="h-10 rounded-lg bg-orange-500 px-4 font-semibold text-white hover:bg-orange-600"><Link to="/join">Adhérer</Link></Button>
      </div>
      <button type="button" className="grid h-10 w-10 shrink-0 place-items-center rounded-lg border border-slate-200 text-[#10275a] transition hover:bg-slate-50 xl:hidden" onClick={() => setOpen(v => !v)} aria-label={open ? "Fermer le menu" : "Ouvrir le menu"} aria-expanded={open} aria-controls="garrot-mobile-menu">
        {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
      </button>
    </div>
    {open && <div id="garrot-mobile-menu" className="border-t border-slate-100 bg-white px-4 pb-5 pt-3 shadow-lg xl:hidden">
      <nav aria-label="Navigation mobile" className="container flex flex-col gap-1">
        {liens.map(l => <NavLink key={l.to} to={l.to} end={l.to==="/"} className={({isActive}) => "flex items-center justify-between rounded-lg px-3 py-2.5 text-sm font-semibold transition " + (isActive ? "bg-blue-50 text-[#10275a]" : "text-slate-700 hover:bg-slate-50")}><span>{l.label}</span><ChevronRight className="h-4 w-4 opacity-40"/></NavLink>)}
        <div className="mt-3 grid grid-cols-2 gap-2">
          <Button asChild variant="outline" onClick={() => setOpen(false)}><Link to="/login">Connexion</Link></Button>
          <Button asChild className="bg-orange-500 text-white hover:bg-orange-600" onClick={() => setOpen(false)}><Link to="/join">Demander une adhésion</Link></Button>
        </div>
      </nav>
    </div>}
  </header>;
}