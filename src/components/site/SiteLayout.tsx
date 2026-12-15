import type { ReactNode } from "react";
import { SiteHeader } from "./SiteHeader";
import { SiteFooter } from "./SiteFooter";
import { WhatsAppButton } from "./WhatsAppButton";
import { Garrot } from "./Garrot";

export const SiteLayout = ({ children }: { children: ReactNode }) => (
  <div className="flex min-h-screen flex-col bg-white">
    <SiteHeader />
    <main className="min-w-0 flex-1">{children}</main>
    <SiteFooter />
    <WhatsAppButton />
    <Garrot />
  </div>
);

export const PageTitre = ({ titre, sous }: { titre: string; sous?: string }) => (
  <section className="relative overflow-hidden bg-[#10275a] text-white">
    <div className="pointer-events-none absolute inset-y-0 right-0 w-1/3 bg-gradient-to-l from-white/[.06] to-transparent" />
    <div className="container relative py-12 sm:py-14 md:py-16">
      <p className="text-xs font-bold uppercase tracking-[.16em] text-orange-400">Mutuelle d’Assistance LE GARROT</p>
      <h1 className="mt-4 max-w-4xl text-balance text-3xl font-bold leading-tight sm:text-4xl md:text-5xl">{titre}</h1>
      {sous && <p className="mt-4 max-w-2xl text-sm leading-7 text-white/75 sm:text-base sm:leading-8">{sous}</p>}
    </div>
  </section>
);
