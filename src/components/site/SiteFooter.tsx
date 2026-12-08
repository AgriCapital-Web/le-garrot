import { Link } from "react-router-dom";
import { CONTACTS } from "@/lib/mutuelle";
export const SiteFooter = () => (
  <footer className="bg-primary text-primary-foreground">
    <div className="container grid gap-10 py-14 md:grid-cols-4">
      <div className="md:col-span-2">
        <p className="font-display text-2xl font-bold">MA LE GARROT</p>
        <p className="mt-3 max-w-sm text-primary-foreground/75">La solidarité qui vous relève, la mutuelle qui vous soutient !</p>
      </div>
      <div>
        <p className="font-display font-semibold text-accent">Permanence</p>
        {CONTACTS.map((c) => <a key={c} href={`tel:${c.replace(/\s/g, "")}`} className="mt-2 block">{c}</a>)}
      </div>
      <div className="flex flex-col gap-2">
        <p className="font-display font-semibold text-accent">Accès</p>
        <Link to="/adhesion">Devenir membre</Link>
        <Link to="/espace">Espace Membre</Link>
        <Link to="/gestion">Espace bureau</Link>
      </div>
    </div>
    <p className="border-t border-primary-foreground/15 py-5 text-center text-sm text-primary-foreground/60">© {new Date().getFullYear()} Mutuelle d'Assistance LE GARROT — Aucun droit n'est remboursable (adhésion, carences, reconstitution).</p>
  </footer>
);
