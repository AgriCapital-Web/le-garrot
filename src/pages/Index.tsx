import { Link } from "react-router-dom";
import { HeartHandshake, GraduationCap, Users, ShieldCheck, Gift, PartyPopper, Sun, ArrowUpRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SiteLayout } from "@/components/site/SiteLayout";
import { FORMULES, formatFCFA } from "@/lib/mutuelle";

const piliers = [
  { icon: HeartHandshake, titre: "Assistance décès", texte: "Une assistance financière accordée selon l’ancienneté du membre et sous réserve que ses droits soient à jour." },
  { icon: GraduationCap, titre: "Prêt", texte: "Une aide financière sous forme de prêt, dont le montant évolue selon l’ancienneté et les règles de la mutuelle." },
  { icon: Users, titre: "Vie de communauté", texte: "Des activités organisées pour les familles adhérentes et les enfants." },
];

const activites = [
  { icon: Gift, t: "Arbre de Noël des enfants" },
  { icon: PartyPopper, t: "Dîners gala" },
  { icon: Sun, t: "Sorties détente" },
];

export default function Index() {
  return (
    <SiteLayout>
      <section className="relative overflow-hidden bg-hero text-primary-foreground">
        <div className="pointer-events-none absolute -right-24 -top-28 h-80 w-80 rounded-full border border-white/10" />
        <div className="pointer-events-none absolute -bottom-40 left-1/3 h-96 w-96 rounded-full border border-white/10" />
        <div className="container relative grid items-center gap-10 py-16 md:py-24 lg:grid-cols-[1.05fr_.95fr]">
          <div className="max-w-2xl">
            <p className="inline-flex items-center gap-2 rounded-full bg-white/10 px-4 py-2 text-sm font-semibold ring-1 ring-white/20">
              <span className="h-2 w-2 rounded-full bg-accent" /> Mutuelle d’Assistance et de Solidarité
            </p>
            <h1 className="mt-6 text-4xl font-extrabold leading-[1.08] md:text-6xl">
              La solidarité qui vous relève, <span className="text-orange-300">la mutuelle qui vous soutient.</span>
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-primary-foreground/80">
              Une solidarité organisée pour accompagner les familles adhérentes dans les moments difficiles et renforcer les liens entre les membres.
            </p>
            <div className="mt-8 flex w-full flex-nowrap gap-2 sm:gap-3">
              <Button asChild size="lg" className="min-w-0 flex-1 whitespace-nowrap bg-accent px-2 text-xs text-accent-foreground hover:bg-accent/90 sm:px-4 sm:text-sm">
                <Link to="/adhesion" className="inline-flex items-center justify-center">
                  Découvrir l’adhésion <ArrowUpRight className="ml-1 h-3 w-3 shrink-0 sm:ml-2 sm:h-4 sm:w-4" />
                </Link>
              </Button>
              <Button asChild size="lg" variant="outline" className="min-w-0 flex-1 whitespace-nowrap border-primary-foreground/40 bg-transparent px-2 text-xs text-primary-foreground hover:bg-primary-foreground/10 sm:px-4 sm:text-sm">
                <Link to="/piliers" className="inline-flex items-center justify-center">Nos prestations</Link>
              </Button>
            </div>
            <div className="mt-10 flex flex-wrap gap-x-8 gap-y-3 text-sm font-semibold text-primary-foreground/75">
              <span className="flex items-center gap-2"><ShieldCheck className="h-4 w-4 text-orange-300" /> Règles claires</span>
              <span className="flex items-center gap-2"><Users className="h-4 w-4 text-orange-300" /> Familles accompagnées</span>
              <span className="flex items-center gap-2"><HeartHandshake className="h-4 w-4 text-orange-300" /> Solidarité organisée</span>
            </div>
          </div>

          <div className="mx-auto w-full max-w-[560px]">
            <div className="overflow-hidden rounded-[2rem] border border-white/20 bg-white/10 p-3 shadow-2xl backdrop-blur-sm sm:p-5">
              <div className="rounded-[1.5rem] bg-white p-2">
                <img
                  src="/illustrations/famille-solidarite.svg"
                  alt="Illustration d’une famille réunie autour d’un symbole de solidarité"
                  className="animate-garrot-float block h-auto w-full"
                  width="720"
                  height="560"
                  fetchPriority="high"
                  decoding="async"
                />
              </div>
              <div className="grid gap-3 pt-4 sm:grid-cols-2">
                {Object.entries(FORMULES).map(([k, f]) => (
                  <div key={k} className="rounded-2xl bg-card p-4 text-card-foreground shadow-soft">
                    <p className="text-xs font-bold uppercase tracking-wide text-accent">Formule {f.label}</p>
                    <p className="mt-1 font-display text-2xl font-extrabold">{formatFCFA(f.montant)}</p>
                    <p className="mt-1 text-xs text-muted-foreground">Droit d’adhésion</p>
                    <p className="mt-2 border-t pt-2 text-xs text-muted-foreground">Carences : {formatFCFA(f.carences)} sur huit mois</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="container py-16 md:py-20">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-sm font-bold uppercase tracking-[.18em] text-accent">Nos engagements</p>
          <h2 className="mt-3 text-3xl font-extrabold md:text-4xl">Une mutuelle construite autour des familles</h2>
          <p className="mt-4 text-muted-foreground">Des prestations définies et une communauté qui avance dans un esprit d’entraide.</p>
        </div>
        <div className="mt-10 grid gap-5 md:grid-cols-3">
          {piliers.map((p) => (
            <article key={p.titre} className="group rounded-2xl border bg-card p-7 shadow-soft transition duration-300 hover:-translate-y-1 hover:border-accent/40">
              <span className="grid h-12 w-12 place-items-center rounded-xl bg-accent/15 text-accent"><p.icon className="h-6 w-6" /></span>
              <h3 className="mt-5 text-xl font-bold">{p.titre}</h3>
              <p className="mt-2 leading-relaxed text-muted-foreground">{p.texte}</p>
              <Link to="/piliers" className="mt-5 inline-flex items-center gap-2 text-sm font-bold text-primary transition group-hover:text-accent">En savoir plus <ArrowUpRight className="h-4 w-4" /></Link>
            </article>
          ))}
        </div>
      </section>

      <section className="bg-secondary py-16">
        <div className="container grid items-center gap-8 lg:grid-cols-[1fr_320px]">
          <div className="max-w-2xl">
            <p className="text-sm font-bold uppercase tracking-[.18em] text-accent">Vie de communauté</p>
            <h2 className="mt-3 text-3xl font-extrabold md:text-4xl">Des moments qui rapprochent les familles</h2>
            <p className="mt-4 text-muted-foreground">La mutuelle organise des moments de partage pour les adhérents tuteurs et leurs familles.</p>
            <div className="mt-7 grid gap-3 sm:grid-cols-3">
              {activites.map((a) => (
                <div key={a.t} className="flex items-center gap-3 rounded-xl border bg-card p-4">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-accent/10 text-accent"><a.icon className="h-5 w-5" /></span>
                  <span className="text-sm font-semibold">{a.t}</span>
                </div>
              ))}
            </div>
          </div>
          <img src="/illustrations/entraide.svg" alt="Illustration de mains réunies autour d’un cœur" className="mx-auto w-full max-w-[320px]" width="520" height="420" loading="lazy" decoding="async" />
        </div>
      </section>

      <section className="container py-16 md:py-20">
        <div className="flex flex-col items-start justify-between gap-6 rounded-3xl bg-hero p-7 text-primary-foreground shadow-soft md:flex-row md:items-center md:p-10">
          <div className="flex items-start gap-4">
            <ShieldCheck className="mt-1 h-10 w-10 shrink-0 text-orange-300" />
            <div>
              <p className="text-sm font-bold uppercase tracking-[.16em] text-orange-200">LE GARROT</p>
              <h2 className="mt-2 text-2xl font-extrabold md:text-3xl">Solidarité · Respect · Confiance · Proximité</h2>
              <p className="mt-2 text-primary-foreground/75">Prenez connaissance des conditions et des prestations de la mutuelle.</p>
            </div>
          </div>
          <Button asChild size="lg" className="shrink-0 bg-accent text-accent-foreground hover:bg-accent/90">
            <Link to="/adhesion">Rejoindre la mutuelle</Link>
          </Button>
        </div>
      </section>
    </SiteLayout>
  );
}
