import { Link } from "react-router-dom";
import { Phone, MessageCircle, ArrowUpRight } from "lucide-react";
import { CONTACTS, WHATSAPP } from "@/lib/mutuelle";
import { Logo } from "./Logo";

export const SiteFooter = () => (
  <footer className="bg-[#0b1e45] text-white">
    <div className="container grid gap-9 py-10 sm:grid-cols-2 lg:grid-cols-[1.2fr_.8fr_1fr] lg:gap-12 lg:py-12">
      <div className="min-w-0">
        <Link to="/" aria-label="Accueil LE GARROT" className="inline-flex rounded-lg bg-white px-3 py-1.5"><Logo className="h-10"/></Link>
        <p className="mt-4 max-w-sm text-sm leading-6 text-white/70">Mutuelle d’Assistance et de Solidarité. Un cadre collectif pour accompagner les membres et leurs familles.</p>
      </div>
      <div>
        <p className="text-xs font-bold uppercase tracking-[.14em] text-orange-300">Explorer</p>
        <nav className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 text-sm text-white/75">
          <Link to="/about" className="hover:text-white">La mutuelle</Link><Link to="/services" className="hover:text-white">Prestations</Link>
          <Link to="/how" className="hover:text-white">Fonctionnement</Link><Link to="/actualites" className="hover:text-white">Actualités</Link>
          <Link to="/faq" className="hover:text-white">Questions fréquentes</Link><Link to="/contact" className="hover:text-white">Contact</Link>
          <Link to="/login" className="hover:text-white">Espace membre</Link>
        </nav>
      </div>
      <div className="min-w-0">
        <p className="text-xs font-bold uppercase tracking-[.14em] text-orange-300">Nous joindre</p>
        <div className="mt-4 flex flex-col gap-3">
          {CONTACTS.map(c=><a key={c} href={`tel:${c.replace(/\\s/g,"")}`} className="inline-flex items-center gap-2 text-sm font-semibold text-white/85 hover:text-white"><Phone className="h-4 w-4 text-orange-300"/>{c}</a>)}
          <a href={`https://wa.me/${WHATSAPP}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 text-sm font-semibold text-white/85 hover:text-white"><MessageCircle className="h-4 w-4 text-orange-300"/>Écrire sur WhatsApp <ArrowUpRight className="h-3.5 w-3.5"/></a>
        </div>
      </div>
    </div>
    <div className="border-t border-white/10"><div className="container flex flex-col gap-2 py-4 text-center text-xs text-white/55 sm:flex-row sm:items-center sm:justify-between sm:text-left">
      <span>© {new Date().getFullYear()} LE GARROT. Tous droits réservés.</span>
      <a href="https://ikoffi.agricapital.ci" target="_blank" rel="noopener noreferrer" aria-label="Visiter le site InovDigit Studio (nouvel onglet)" className="inline-flex items-center justify-center gap-0.5 font-semibold transition-colors hover:text-white hover:underline sm:justify-end"><span className="text-white">par InovDigit_</span><span className="text-amber-400">Studio</span><ArrowUpRight className="ml-1 h-3 w-3" aria-hidden="true"/></a>
    </div></div>
  </footer>
);