import { Link } from "react-router-dom";
import { Phone, MessageCircle } from "lucide-react";
import { CONTACTS, WHATSAPP } from "@/lib/mutuelle";
import { Logo } from "./Logo";

export const SiteFooter = () => (
  <footer className="bg-[#0b1e45] text-white">
    <div className="container grid gap-8 py-10 md:grid-cols-[1.2fr_.8fr] md:items-center md:py-12">
      <div className="min-w-0">
        <Link to="/" aria-label="Accueil LE GARROT" className="inline-flex rounded-lg bg-white px-3 py-1.5"><Logo className="h-11" /></Link>
        <p className="mt-3 max-w-md text-sm leading-6 text-white/65">Mutuelle d’Assistance et de Solidarité. Une organisation au service de ses membres et de leurs familles.</p>
      </div>
      <div className="flex flex-col gap-3 md:items-end">
        <p className="text-xs font-semibold uppercase tracking-[.14em] text-white/50">Nous joindre</p>
        <div className="flex flex-wrap gap-x-5 gap-y-3">
          {CONTACTS.map((c) => <a key={c} href={`tel:${c.replace(/\s/g, "")}`} className="inline-flex items-center gap-2 text-sm font-semibold text-white/85 transition hover:text-white"><Phone className="h-4 w-4" />{c}</a>)}
          <a href={`https://wa.me/${WHATSAPP}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 text-sm font-semibold text-white/85 transition hover:text-white"><MessageCircle className="h-4 w-4" />WhatsApp</a>
        </div>
        <div className="flex flex-wrap gap-4 text-xs text-white/55">
          <Link to="/about" className="hover:text-white">La mutuelle</Link>
          <Link to="/services" className="hover:text-white">Prestations</Link>
          <Link to="/actualites" className="hover:text-white">Actualités</Link>
          <Link to="/faq" className="hover:text-white">FAQ</Link>
          <Link to="/contact" className="hover:text-white">Contact</Link>
          <Link to="/login" className="hover:text-white">Espace membre</Link>
        </div>
      </div>
    </div>
    <div className="border-t border-white/10"><div className="container flex flex-col items-center gap-2 py-4 text-center text-xs text-white/60 sm:flex-row sm:items-center sm:justify-between sm:text-left">
      <span>© {new Date().getFullYear()} LE GARROT. Tous droits réservés.</span>
      <span>Développé par <strong className="font-semibold text-orange-400">IKOFFI_Dev</strong> — Inocent KOFFI · +225 07 59 56 60 87</span>
    </div></div>
  </footer>
);
