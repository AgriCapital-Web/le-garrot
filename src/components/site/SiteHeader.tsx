import { Link, NavLink } from "react-router-dom";
import { Menu, X } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Logo } from "./Logo";

const liens = [
  { to: "/#piliers", label: "Nos assistances" },
  { to: "/#simulateur", label: "Prêt scolaire" },
  { to: "/#communaute", label: "Communauté" },
  { to: "/#contact", label: "Contact" },
];

export function SiteHeader() {
  const [open, setOpen] = useState(false);
  return (
    <header className="sticky top-0 z-40 border-b bg-card/90 backdrop-blur">
      <div className="container flex h-20 items-center justify-between gap-4">
        <Link to="/" aria-label="Accueil"><Logo className="h-14" /></Link>
        <nav className="hidden items-center gap-7 text-sm font-semibold lg:flex">
          {liens.map((l) => <a key={l.to} href={l.to} className="text-foreground/80 hover:text-accent">{l.label}</a>)}
        </nav>
        <div className="hidden items-center gap-2 lg:flex">
          <Button asChild variant="ghost"><NavLink to="/espace">Espace adhérent</NavLink></Button>
          <Button asChild className="bg-accent text-accent-foreground hover:bg-accent/90"><Link to="/adhesion">Adhérer</Link></Button>
        </div>
        <button className="lg:hidden" onClick={() => setOpen(!open)} aria-label="Menu">{open ? <X /> : <Menu />}</button>
      </div>
      {open && (
        <div className="container flex flex-col gap-3 pb-5 lg:hidden">
          {liens.map((l) => <a key={l.to} href={l.to} onClick={() => setOpen(false)} className="font-semibold">{l.label}</a>)}
          <Button asChild variant="outline"><Link to="/espace">Espace adhérent</Link></Button>
          <Button asChild className="bg-accent text-accent-foreground"><Link to="/adhesion">Adhérer</Link></Button>
        </div>
      )}
    </header>
  );
}
