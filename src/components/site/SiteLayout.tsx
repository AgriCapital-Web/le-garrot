import type { ReactNode } from "react";
import { SiteHeader } from "./SiteHeader";
import { SiteFooter } from "./SiteFooter";
import { WhatsAppButton } from "./WhatsAppButton";
import { Garrot } from "./Garrot";

export const SiteLayout = ({ children }: { children: ReactNode }) => (
  <div className="flex min-h-screen flex-col">
    <SiteHeader />
    <main className="flex-1">{children}</main>
    <SiteFooter />
    <WhatsAppButton />
    <Garrot />
  </div>
);
export const PageTitre = ({ titre, sous }: { titre: string; sous?: string }) => (
  <section className="bg-hero text-primary-foreground">
    <div className="container py-14 md:py-20">
      <h1 className="text-4xl font-extrabold md:text-5xl">{titre}</h1>
      {sous && <p className="mt-4 max-w-2xl text-lg text-primary-foreground/80">{sous}</p>}
    </div>
  </section>
);
