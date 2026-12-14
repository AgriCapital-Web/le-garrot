import { type MouseEvent } from "react";
import { Link } from "react-router-dom";
import { CONTACTS } from "@/lib/mutuelle";

const ouvrirSiteCreateur = async (event: MouseEvent<HTMLAnchorElement>) => {
  event.preventDefault();
  const controle = new AbortController();
  const delai = window.setTimeout(() => controle.abort(), 2500);

  try {
    await fetch("https://ikoffi.ci", {
      method: "HEAD",
      mode: "no-cors",
      cache: "no-store",
      signal: controle.signal,
    });
    window.location.assign("https://ikoffi.ci");
  } catch {
    window.location.assign("https://ikoffi.agricapital.ci");
  } finally {
    window.clearTimeout(delai);
  }
};

export const SiteFooter = () => (
  <footer className="bg-primary text-primary-foreground">
    <div className="container grid gap-10 py-14 md:grid-cols-4">
      <div className="md:col-span-2">
        <p className="font-display text-2xl font-bold">LE GARROT</p>
        <p className="mt-3 max-w-sm text-primary-foreground/75">
          La solidarité qui vous relève, la mutuelle qui vous soutient.
        </p>
      </div>
      <div>
        <p className="font-display font-semibold text-accent">Permanence</p>
        {CONTACTS.map((c) => (
          <a key={c} href={`tel:${c.replace(/\s/g, "")}`} className="mt-2 block">
            {c}
          </a>
        ))}
      </div>
      <div className="flex flex-col gap-2">
        <p className="font-display font-semibold text-accent">Accès</p>
        <Link to="/notre-mutuelle">La mutuelle</Link>
        <Link to="/piliers">Prestations</Link>
        <Link to="/fonctionnement">Fonctionnement</Link>
        <Link to="/faq">Questions fréquentes</Link>
        <Link to="/adhesion">Devenir membre</Link>
        <Link to="/espace">Espace Membre</Link>
        <Link to="/gestion">Espace Bureau</Link>
      </div>
    </div>
    <p className="border-t border-primary-foreground/15 py-5 text-center text-sm text-primary-foreground/60">
      © {new Date().getFullYear()} Mutuelle d’Assistance LE GARROT — Aucun droit n’est remboursable.
    </p>
    <div className="border-t border-primary-foreground/10 px-4 py-4 text-center text-xs text-primary-foreground/65">
      Développé par{" "}
      <a href="https://ikoffi.ci" onClick={ouvrirSiteCreateur} className="font-semibold text-primary-foreground underline-offset-4 hover:underline">
        IKOFFI_Dev — Inocent KOFFI
      </a>
      {" "}·{" "}
      <a href="https://wa.me/2250759566087" target="_blank" rel="noopener noreferrer" className="hover:text-primary-foreground">
        +225 07 59 56 60 87
      </a>
    </div>
  </footer>
);
