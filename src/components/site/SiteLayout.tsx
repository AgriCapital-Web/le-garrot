import type { ReactNode } from "react";
import { SiteHeader } from "./SiteHeader";
import { SiteFooter } from "./SiteFooter";
import { WhatsAppButton } from "./WhatsAppButton";
import { Garrot } from "./Garrot";

export const SiteLayout = ({ children }: { children: ReactNode }) => (
  <div className="flex min-h-screen flex-col bg-white">
    <SiteHeader />
    <main className="flex-1">{children}</main>
    <SiteFooter />
    <WhatsAppButton />
    <Garrot />
  </div>
);

export const PageTitre = ({ titre, sous }: { titre: string; sous?: string }) => (
  <section className="relative isolate overflow-hidden bg-[#10275a] text-white">
    <div className="absolute -right-24 -top-36 -z-0 h-96 w-96 rounded-full border border-white/10" />
    <div className="absolute -bottom-48 left-1/3 -z-0 h-96 w-96 rounded-full border border-white/10" />
    <div className="container relative z-10 py-14 md:py-20">
      <p className="text-xs font-extrabold uppercase tracking-[.2em] text-orange-300">Mutuelle d’Assistance LE GARROT</p>
      <h1 className="mt-4 max-w-4xl text-3xl font-extrabold leading-tight md:text-5xl">{titre}</h1>
      {sous && <p className="mt-4 max-w-2xl text-base leading-8 text-white/75 md:text-lg">{sous}</p>}
    </div>
  </section>
);
