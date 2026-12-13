import { Link } from "react-router-dom";
import { HeartHandshake, GraduationCap, Users, ShieldCheck, Gift, PartyPopper, Sun } from "lucide-react";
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
      <section className="bg-hero text-primary-foreground">
        <div className="container grid items-center gap-10 py-20 md:py-28 lg:grid-cols-[1.2fr_1fr]">
          <div>
            <p className="inline-flex rounded-full bg-accent/20 px-4 py-1 text-sm font-semibold text-accent-foreground ring-1 ring-accent">Mutuelle d’Assistance</p>
            <h1 className="mt-6 text-4xl font-extrabold leading-tight md:text-6xl">La solidarité qui vous relève, <span className="text-accent">la mutuelle qui vous soutient.</span></h1>
            <p className="mt-6 max-w-xl text-lg text-primary-foreground/80">Une solidarité organisée pour accompagner les familles adhérentes dans les moments difficiles et renforcer les liens entre les membres.</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button asChild size="lg" className="bg-accent text-accent-foreground hover:bg-accent/90"><Link to="/adhesion">Découvrir l’adhésion</Link></Button>
              <Button asChild size="lg" variant="outline" className="border-primary-foreground/40 bg-transparent text-primary-foreground hover:bg-primary-foreground/10"><Link to="/piliers">Comprendre nos prestations</Link></Button>
            </div>
          </div>
          <div className="grid gap-4">
            {Object.entries(FORMULES).map(([k, f]) => (
              <div key={k} className="rounded-2xl bg-card p-6 text-card-foreground shadow-soft">
                <p className="text-sm font-semibold uppercase tracking-wide text-accent">Formule {f.label}</p>
                <p className="mt-1 font-display text-3xl font-bold">{formatFCFA(f.montant)}</p>
                <p className="text-muted-foreground">{f.description} · droit d’adhésion</p>
                <p className="mt-2 text-sm text-muted-foreground">Carences : {formatFCFA(f.carences)} sur huit mois</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="container py-20">
        <h2 className="text-3xl font-bold md:text-4xl">Les engagements de la mutuelle</h2>
        <div className="mt-10 grid gap-6 md:grid-cols-3">
          {piliers.map((p) => (
            <article key={p.titre} className="rounded-2xl border bg-card p-7 shadow-soft">
              <span className="grid h-12 w-12 place-items-center rounded-xl bg-accent/15 text-accent"><p.icon /></span>
              <h3 className="mt-5 text-xl font-bold">{p.titre}</h3>
              <p className="mt-2 text-muted-foreground">{p.texte}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="bg-secondary py-16">
        <div className="container flex flex-col items-start justify-between gap-6 md:flex-row md:items-center">
          <div className="max-w-2xl">
            <h2 className="text-3xl font-bold">Connaître les conditions et les montants</h2>
            <p className="mt-3 text-muted-foreground">Consultez les règles d’adhésion, les carences et les prestations. Les conditions détaillées des prêts sont confirmées par le Bureau.</p>
          </div>
          <Button asChild size="lg" className="bg-accent text-accent-foreground"><Link to="/simulateur">Voir les repères</Link></Button>
        </div>
      </section>

      <section className="container py-20">
        <h2 className="text-3xl font-bold md:text-4xl">Une communauté qui se retrouve</h2>
        <p className="mt-3 max-w-2xl text-muted-foreground">La mutuelle organise des moments de partage pour les adhérents tuteurs et leurs familles.</p>
        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {activites.map((a) => (
            <div key={a.t} className="flex items-center gap-3 rounded-xl border bg-card p-5"><a.icon className="text-accent" /><span className="font-semibold">{a.t}</span></div>
          ))}
        </div>
        <div className="mt-14 flex flex-col items-start justify-between gap-6 rounded-2xl bg-hero p-10 text-primary-foreground md:flex-row md:items-center">
          <div className="flex items-center gap-4"><ShieldCheck className="h-10 w-10 text-accent" /><p className="font-display text-2xl font-bold">Solidarité · Respect · Confiance · Proximité</p></div>
          <Button asChild size="lg" className="bg-accent text-accent-foreground hover:bg-accent/90"><Link to="/adhesion">Rejoindre la mutuelle</Link></Button>
        </div>
      </section>
    </SiteLayout>
  );
}
