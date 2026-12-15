import { Link, NavLink } from "react-router-dom";
import { Menu, X } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Logo } from "./Logo";

const liens = [
  { to: "/", label: "Accueil" },
  { to: "/about", label: "La mutuelle" },
  { to: "/services", label: "Prestations" },
  { to: "/actualites", label: "Actualités" },
  { to: "/how", label: "Fonctionnement" },
  { to: "/faq", label: "FAQ" },
  { to: "/contact", label: "Contact" },
];
const cls = ({ isActive }: { isActive: boolean }) =>
  "whitespace-nowrap text-[13px] font-semibold transition-colors " +
  (isActive ? "text-[#244b87]" : "text-slate-600 hover:text-[#10275a]");

export function SiteHeader() {
  const [open, setOpen] = useState(false);
  return <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/95 backdrop-blur-xl">
    <div className="container flex min-h-[72px] items-center justify-between gap-4">
      <Link to="/" aria-label="Accueil LE GARROT" className="shrink-0"><Logo className="h-12" /></Link>
      <nav aria-label="Navigation principale" className="hidden items-center gap-6 lg:flex">
        {liens.map((l) => <NavLink key={l.to} to={l.to} end className={cls}>{l.label}</NavLink>)}
      </nav>
      <div className="hidden items-center gap-2 lg:flex">
        <Button asChild variant="ghost" className="font-semibold text-[#10275a]"><Link to="/login">Connexion</Link></Button>
        <Button asChild className="h-10 rounded-lg bg-[#10275a] px-5 font-semibold text-white hover:bg-[#193b7e]"><Link to="/join">Demander une adhésion</Link></Button>
      </div>
      <button type="button" className="grid h-10 w-10 place-items-center rounded-lg border border-slate-200 text-[#10275a] transition hover:bg-slate-50 lg:hidden" onClick={() => setOpen((v) => !v)} aria-label={open ? "Fermer le menu" : "Ouvrir le menu"} aria-expanded={open}>
        {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
      </button>
    </div>
    {open && <div className="border-t border-slate-100 bg-white px-4 pb-5 pt-3 shadow-lg lg:hidden">
      <nav aria-label="Navigation mobile" className="container flex flex-col gap-1">
        {liens.map((l) => <NavLink key={l.to} to={l.to} end onClick={() => setOpen(false)} className={({ isActive }) => "rounded-lg px-3 py-3 text-sm font-semibold " + (isActive ? "bg-slate-100 text-[#10275a]" : "text-slate-700 hover:bg-slate-50")}>{l.label}</NavLink>)}
        <div className="mt-3 grid grid-cols-2 gap-2">
          <Button asChild variant="outline" onClick={() => setOpen(false)}><Link to="/login">Connexion</Link></Button>
          <Button asChild className="bg-[#10275a] text-white hover:bg-[#193b7e]" onClick={() => setOpen(false)}><Link to="/join">Adhérer</Link></Button>
        </div>
      </nav>
    </div>}
  </header>;
}
