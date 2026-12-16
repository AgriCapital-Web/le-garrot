import type { ReactNode } from "react";
import { useLocation } from "react-router-dom";
import { SiteHeader } from "./SiteHeader";
import { SiteFooter } from "./SiteFooter";
import { WhatsAppButton } from "./WhatsAppButton";
import { Garrot } from "./Garrot";

const APP_ACCESS_PATHS = new Set(["/join", "/adhesion", "/signup", "/login", "/be/login", "/reset"]);
const AppAccessFooter = () => (
  <footer className="mt-auto border-t border-slate-200 bg-white px-4 py-4 text-center">
    <p className="text-sm font-extrabold tracking-wide text-[#10275a]">LE GARROT 2.0</p>
    <p className="mt-1 text-xs font-medium text-slate-600">
      Support - <a className="whitespace-nowrap hover:text-[#10275a]" href="tel:+2250502022805">(+225) 05 02 02 28 05</a>
      <span aria-hidden="true"> / </span>
      <a className="whitespace-nowrap hover:text-[#10275a]" href="tel:+2250709253090">07 09 25 30 90</a>
    </p>
  </footer>
);

export const SiteLayout = ({ children, chrome = true }: { children: ReactNode; chrome?: boolean }) => {
  const { pathname } = useLocation();
  const appAccess = APP_ACCESS_PATHS.has(pathname);
  const publicChrome = chrome && !appAccess;
  return (
    <div className="flex min-h-screen flex-col bg-white">
      {publicChrome && <SiteHeader />}
      <main className="min-w-0 flex-1">{children}</main>
      {appAccess && <AppAccessFooter />}
      {publicChrome && <><SiteFooter /><WhatsAppButton /><Garrot /></>}
    </div>
  );
};

export const PageTitre = ({ titre, sous }: { titre: string; sous?: string }) => (
  <section className="relative overflow-hidden bg-[#10275a] text-white">
    <div className="pointer-events-none absolute inset-y-0 right-0 w-1/3 bg-gradient-to-l from-white/[.06] to-transparent" />
    <div className="container relative py-9 sm:py-11 md:py-13">
      <p className="text-xs font-bold uppercase tracking-[.16em] text-orange-400">Mutuelle d’Assistance LE GARROT</p>
      <h1 className="mt-4 max-w-4xl text-balance text-3xl font-extrabold leading-tight sm:text-4xl md:text-[2.75rem]">{titre}</h1>
      {sous && <p className="mt-3 max-w-3xl text-sm leading-6 text-white/75 sm:text-base sm:leading-7">{sous}</p>}
    </div>
  </section>
);

export const PageSections = ({ links }: { links: { id: string; label: string }[] }) => (
  <nav aria-label="Sections de la page" className="border-b border-slate-200 bg-white">
    <div className="container flex gap-2 overflow-x-auto py-3">
      {links.map(link => <a key={link.id} href={`#${link.id}`} className="shrink-0 rounded-full border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-600 transition hover:border-orange-400 hover:text-[#10275a]">{link.label}</a>)}
    </div>
  </nav>
);
