import { Link, NavLink } from "react-router-dom";
import { Menu, X, ChevronDown } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Logo } from "./Logo";

const liens = [
  { to: "/", label: "Accueil" },
  { to: "/notre-mutuelle", label: "La mutuelle" },
  { to: "/piliers", label: "Prestations" },
  { to: "/fonctionnement", label: "Fonctionnement" },
  { to: "/faq", label: "FAQ" },
  { to: "/simulateur", label: "Simulateur" },
  { to: "/contact", label: "Contact" },
];
const cls = ({ isActive }: { isActive: boolean }) => `text-[13px] font-bold transition-colors ${isActive ? "text-orange-600" : "text-slate-600 hover:text-[#10275a]"}`;

export function SiteHeader() {
  const [open, setOpen] = useState(false);
  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/95 shadow-sm backdrop-blur-xl">
      <div className="container flex h-[78px] items-center justify-between gap-4">
        <Link to="/" aria-label="Accueil LE GARROT" className="shrink-0"><Logo className="h-14" /></Link>
        <nav aria-label="Navigation principale" className="hidden items-center gap-5 xl:flex">
          {liens.map((l) => <NavLink key={l.to} to={l.to} end className={cls}>{l.label}</NavLink>)}
        </nav>
        <div className="hidden items-center gap-2 xl:flex">
          <Button asChild variant="ghost" className="font-bold text-[#10275a] hover:bg-slate-100"><Link to="/connexion">Se connecter <ChevronDown className="ml-1 h-3.5 w-3.5" /></Link></Button>
          <Button asChild className="h-11 rounded-xl bg-orange-500 px-5 font-bold text-white shadow-sm hover:bg-orange-600"><Link to="/adhesion">Adhérer <ArrowUpRightIcon /></Link></Button>
        </div>
        <button type="button" className="grid h-10 w-10 place-items-center rounded-lg border border-slate-200 text-[#10275a] xl:hidden" onClick={() => setOpen((v) => !v)} aria-label={open ? "Fermer le menu" : "Ouvrir le menu"} aria-expanded={open}>{open ? <X /> : <Menu />}</button>
      </div>
      {open && <div className="border-t border-slate-100 bg-white px-5 pb-6 pt-4 shadow-lg xl:hidden"><nav aria-label="Navigation mobile" className="container flex flex-col gap-1">{liens.map((l) => <NavLink key={l.to} to={l.to} end onClick={() => setOpen(false)} className={({ isActive }) => `rounded-lg px-3 py-3 text-sm font-bold ${isActive ? "bg-orange-50 text-orange-700" : "text-slate-700 hover:bg-slate-50"}`}>{l.label}</NavLink>)}<div className="mt-3 grid grid-cols-2 gap-2"><Button asChild variant="outline" onClick={() => setOpen(false)}><Link to="/connexion">Connexion</Link></Button><Button asChild className="bg-orange-500 text-white hover:bg-orange-600" onClick={() => setOpen(false)}><Link to="/adhesion">Adhérer</Link></Button></div></nav></div>}
    </header>
  );
}

function ArrowUpRightIcon() {
  return <span aria-hidden="true" className="ml-2 text-base leading-none">↗</span>;
}
