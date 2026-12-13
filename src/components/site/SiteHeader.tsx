import { Link, NavLink } from "react-router-dom";
import { Menu, X } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Logo } from "./Logo";
import { useAuth } from "@/lib/auth";
import { supabase, backendConfigured } from "@/integrations/supabase/client";

const liens = [
  { to: "/", label: "Accueil" },
  { to: "/piliers", label: "Nos Piliers" },
  { to: "/simulateur", label: "Simulateur" },
  { to: "/contact", label: "Contact" },
];
const cls = ({ isActive }: { isActive: boolean }) => (isActive ? "text-accent" : "text-foreground/80 hover:text-accent");

export function SiteHeader() {
  const [open, setOpen] = useState(false);
  const { user, estBureau } = useAuth();
  return (
    <header className="sticky top-0 z-40 border-b bg-card/90 backdrop-blur">
      <div className="container flex h-20 items-center justify-between gap-4">
        <Link to="/" aria-label="Accueil"><Logo className="h-14" /></Link>
        <nav className="hidden items-center gap-7 text-sm font-semibold lg:flex">
          {liens.map((l) => <NavLink key={l.to} to={l.to} end className={cls}>{l.label}</NavLink>)}
        </nav>
        <div className="hidden items-center gap-2 lg:flex">
          {(estBureau || !backendConfigured) && <Button asChild variant="ghost"><NavLink to="/gestion">Bureau</NavLink></Button>}
          <Button asChild variant="ghost"><NavLink to="/espace">Espace Membre</NavLink></Button>
          {user && <Button variant="outline" onClick={() => supabase.auth.signOut()}>Déconnexion</Button>}
          <Button asChild className="bg-accent text-accent-foreground hover:bg-accent/90"><Link to="/adhesion">Adhérer</Link></Button>
        </div>
        <button className="lg:hidden" onClick={() => setOpen(!open)} aria-label="Menu">{open ? <X /> : <Menu />}</button>
      </div>
      {open && (
        <div className="container flex flex-col gap-3 pb-5 lg:hidden">
          {liens.map((l) => <NavLink key={l.to} to={l.to} end onClick={() => setOpen(false)} className={(p) => `font-semibold ${cls(p)}`}>{l.label}</NavLink>)}
          <Button asChild variant="outline"><Link to="/espace">Espace Membre</Link></Button>
          {(estBureau || !backendConfigured) && <Button asChild variant="outline"><Link to="/gestion">Bureau</Link></Button>}
          {user && <Button variant="ghost" onClick={() => supabase.auth.signOut()}>Déconnexion</Button>}
          <Button asChild className="bg-accent text-accent-foreground"><Link to="/adhesion">Adhérer</Link></Button>
        </div>
      )}
    </header>
  );
}
