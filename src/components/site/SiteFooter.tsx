import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { ArrowUpRight, MapPin, Phone, Mail } from "lucide-react";
import { CONTACTS, WHATSAPP } from "@/lib/mutuelle";
import { Logo } from "./Logo";

export const SiteFooter = () => (
  <footer className="bg-[#091b45] text-white">
    <div className="container grid gap-12 py-14 md:grid-cols-2 lg:grid-cols-[1.3fr_.8fr_.9fr] lg:py-16">
      <div>
        <div className="inline-flex rounded-xl bg-white px-3 py-2"><Logo className="h-14" /></div>
        <p className="mt-5 max-w-sm text-sm leading-7 text-white/70">La solidarité qui vous relève, la mutuelle qui vous soutient. Une organisation d’assistance au service de ses membres et de leurs familles.</p>
        <Link to="/notre-mutuelle" className="mt-5 inline-flex items-center gap-2 text-sm font-bold text-orange-300 hover:text-orange-200">Découvrir LE GARROT <ArrowUpRight className="h-4 w-4" /></Link>
      </div>
      <div>
        <p className="text-xs font-extrabold uppercase tracking-[.18em] text-orange-300">Explorer</p>
        <div className="mt-5 grid gap-3 text-sm text-white/75">
          <Link className="hover:text-white" to="/notre-mutuelle">La mutuelle</Link><Link className="hover:text-white" to="/piliers">Prestations</Link><Link className="hover:text-white" to="/fonctionnement">Fonctionnement</Link><Link className="hover:text-white" to="/faq">Questions fréquentes</Link><Link className="hover:text-white" to="/simulateur">Repères et estimations</Link>
        </div>
      </div>
      <div>
        <p className="text-xs font-extrabold uppercase tracking-[.18em] text-orange-300">Nous joindre</p>
        <div className="mt-5 space-y-4 text-sm text-white/75">
          {CONTACTS.map((c) => <a key={c} href={`tel:${c.replace(/\s/g, "")}`} className="flex items-center gap-3 hover:text-white"><Phone className="h-4 w-4 text-orange-300" />{c}</a>)}
          <a href={`https://wa.me/${WHATSAPP}`} target="_blank" rel="noreferrer" className="flex items-center gap-3 hover:text-white"><Mail className="h-4 w-4 text-orange-300" />Écrire au Bureau</a>
          <p className="flex items-start gap-3"><MapPin className="mt-0.5 h-4 w-4 shrink-0 text-orange-300" />Côte d’Ivoire</p>
        </div>
        <Button asChild className="mt-6 bg-orange-500 font-bold text-white hover:bg-orange-600"><Link to="/contact">Page contact <ArrowUpRight className="ml-2 h-4 w-4" /></Link></Button>
      </div>
    </div>
    <div className="border-t border-white/10"><div className="container flex flex-col gap-2 py-5 text-xs text-white/50 sm:flex-row sm:items-center sm:justify-between"><p>© {new Date().getFullYear()} Mutuelle d’Assistance LE GARROT. Tous droits réservés.</p><p>Solidarité · Respect · Confiance · Proximité</p></div></div>
  </footer>
);
