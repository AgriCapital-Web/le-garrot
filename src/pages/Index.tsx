import { Link } from "react-router-dom";
import { useState } from "react";
import { HeartHandshake, GraduationCap, Users, ShieldCheck, Gift, PartyPopper, Tent, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { SiteHeader } from "@/components/site/SiteHeader";
import { SiteFooter } from "@/components/site/SiteFooter";
import { ASSISTANCE_DECES, FORMULES, echeancierPret, formatFCFA } from "@/lib/mutuelle";

const piliers = [
  { icon: HeartHandshake, titre: "Assistance décès", texte: `Un secours financier rapide de ${formatFCFA(ASSISTANCE_DECES.min)} à ${formatFCFA(ASSISTANCE_DECES.max)} versé aux ayants droit, avec des démarches simplifiées.` },
  { icon: GraduationCap, titre: "Prêt scolaire à 0 %", texte: "Une avance sans usure pour la rentrée de vos enfants. Vous remboursez exactement ce que vous avez emprunté." },
  { icon: Users, titre: "Vie de communauté", texte: "Des moments forts pour se retrouver : fêtes, sorties et activités pour toute la famille." },
];
const activites = [
  { icon: Gift, t: "Arbre de Noël des enfants" }, { icon: PartyPopper, t: "Dîners gala" },
  { icon: Tent, t: "Colonies de vacances" }, { icon: Sun, t: "Sorties détente" },
];

export default function Index() {
  const [montant, setMontant] = useState(150000);
  const [mois, setMois] = useState(6);
  const e = echeancierPret(montant, mois);
  return (
    <div className="min-h-screen">
      <SiteHeader />
      <section className="bg-hero text-primary-foreground">
        <div className="container grid items-center gap-10 py-20 md:py-28 lg:grid-cols-[1.2fr_1fr]">
          <div>
            <p className="inline-flex rounded-full bg-accent/20 px-4 py-1 text-sm font-semibold text-accent-foreground ring-1 ring-accent">Mutuelle d'Assistance</p>
            <h1 className="mt-6 text-4xl font-extrabold leading-tight md:text-6xl">La solidarité qui vous relève, <span className="text-accent">la mutuelle qui vous soutient.</span></h1>
            <p className="mt-6 max-w-xl text-lg text-primary-foreground/80">Protégez votre famille dans les moments difficiles et préparez sereinement l'avenir de vos enfants.</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button asChild size="lg" className="bg-accent text-accent-foreground hover:bg-accent/90"><Link to="/adhesion">Adhérer maintenant</Link></Button>
              <Button asChild size="lg" variant="outline" className="border-primary-foreground/40 bg-transparent text-primary-foreground hover:bg-primary-foreground/10"><a href="#piliers">Découvrir nos assistances</a></Button>
            </div>
          </div>
          <div className="grid gap-4">
            {Object.entries(FORMULES).map(([k, f]) => (
              <div key={k} className="rounded-2xl bg-card p-6 text-card-foreground shadow-soft">
                <p className="text-sm font-semibold uppercase tracking-wide text-accent">Formule {f.label}</p>
                <p className="mt-1 font-display text-3xl font-bold">{formatFCFA(f.montant)}</p>
                <p className="text-muted-foreground">{f.description} · droit d'adhésion</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="piliers" className="container py-20">
        <h2 className="text-3xl font-bold md:text-4xl">Nos trois assistances</h2>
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

      <section id="simulateur" className="bg-secondary py-20">
        <div className="container grid gap-10 lg:grid-cols-2">
          <div>
            <h2 className="text-3xl font-bold md:text-4xl">Simulez votre prêt scolaire</h2>
            <p className="mt-3 text-muted-foreground">Aucun intérêt, aucun frais caché : votre remboursement est partagé en mensualités égales.</p>
            <div className="mt-8 space-y-8">
              <div>
                <div className="flex justify-between font-semibold"><span>Montant</span><span>{formatFCFA(montant)}</span></div>
                <Slider className="mt-3" min={25000} max={500000} step={5000} value={[montant]} onValueChange={(v) => setMontant(v[0])} />
              </div>
              <div>
                <div className="flex justify-between font-semibold"><span>Durée</span><span>{mois} mois</span></div>
                <Slider className="mt-3" min={1} max={10} step={1} value={[mois]} onValueChange={(v) => setMois(v[0])} />
              </div>
            </div>
          </div>
          <div className="rounded-2xl bg-primary p-8 text-primary-foreground shadow-soft">
            <p className="text-primary-foreground/70">Mensualité</p>
            <p className="font-display text-5xl font-extrabold text-accent">{formatFCFA(e.mensualite)}</p>
            <dl className="mt-8 grid grid-cols-2 gap-4">
              <div><dt className="text-primary-foreground/70">Total remboursé</dt><dd className="text-xl font-bold">{formatFCFA(e.total)}</dd></div>
              <div><dt className="text-primary-foreground/70">Intérêts</dt><dd className="text-xl font-bold">0 FCFA</dd></div>
            </dl>
            <p className="mt-6 text-sm text-primary-foreground/70">Réservé aux parents et tuteurs adhérents. Simulation indicative.</p>
          </div>
        </div>
      </section>

      <section id="communaute" className="container py-20">
        <h2 className="text-3xl font-bold md:text-4xl">Une communauté vivante</h2>
        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {activites.map((a) => (
            <div key={a.t} className="flex items-center gap-3 rounded-xl border bg-card p-5"><a.icon className="text-accent" /><span className="font-semibold">{a.t}</span></div>
          ))}
        </div>
        <div className="mt-14 flex flex-col items-start justify-between gap-6 rounded-2xl bg-hero p-10 text-primary-foreground md:flex-row md:items-center">
          <div className="flex items-center gap-4"><ShieldCheck className="h-10 w-10 text-accent" /><p className="font-display text-2xl font-bold">Solidarité · Respect · Confiance · Proximité</p></div>
          <Button asChild size="lg" className="bg-accent text-accent-foreground hover:bg-accent/90"><Link to="/adhesion">Rejoindre la mutuelle</Link></Button>
        </div>
      </section>
      <SiteFooter />
    </div>
  );
}
