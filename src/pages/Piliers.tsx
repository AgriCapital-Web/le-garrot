import { Link } from "react-router-dom";
import { HeartHandshake, GraduationCap, Users, ShieldCheck, RefreshCw, CalendarClock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SiteLayout, PageTitre } from "@/components/site/SiteLayout";
import { formatFCFA, CARENCE_MOIS, PRET } from "@/lib/mutuelle";

const carte = "rounded-2xl border bg-card p-6 shadow-soft space-y-4";

export default function Piliers() {
  return (
    <SiteLayout>
      <PageTitre
        titre="Comprendre la mutuelle"
        sous="Les conditions d’adhésion, les périodes de carence et les prestations de la Mutuelle d’Assistance LE GARROT."
      />

      <section className="container py-10">
        <div className="grid items-center gap-8 overflow-hidden rounded-3xl bg-secondary p-6 md:grid-cols-[1fr_280px] md:p-10">
          <div className="max-w-2xl">
            <p className="text-sm font-bold uppercase tracking-[.18em] text-accent">Entraide et protection</p>
            <h2 className="mt-3 text-2xl font-extrabold md:text-3xl">Une organisation pensée pour accompagner les membres et leurs proches.</h2>
            <p className="mt-4 text-muted-foreground">Les droits, les délais et les conditions sont présentés clairement pour permettre à chaque famille de connaître le fonctionnement de la mutuelle.</p>
          </div>
          <img src="/illustrations/entraide.svg" alt="Mains réunies autour d’un cœur" className="mx-auto w-full max-w-[260px]" width="520" height="420" loading="lazy" decoding="async" />
        </div>
      </section>

      <section className="container pb-12">
        <div className="grid gap-6 md:grid-cols-2">
          <article className={carte}>
            <h2 className="text-xl font-bold">Adhésion</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl bg-secondary p-4">
                <p className="text-sm text-muted-foreground">Une personne</p>
                <p className="text-2xl font-extrabold">{formatFCFA(10000)}</p>
              </div>
              <div className="rounded-xl bg-secondary p-4">
                <p className="text-sm text-muted-foreground">Deux personnes</p>
                <p className="text-2xl font-extrabold">{formatFCFA(15000)}</p>
              </div>
            </div>
            <p className="text-sm text-muted-foreground">
              Pour une adhésion individuelle, la deuxième adhésion intervient une semaine après la première.
              Une même personne ne peut être inscrite qu’une seule fois.
            </p>
          </article>

          <article className={carte}>
            <h2 className="text-xl font-bold">Carences</h2>
            <p>
              La période de carence est de <b>{CARENCE_MOIS} mois</b>.
            </p>
            <ul className="space-y-2">
              <li className="flex justify-between gap-3"><span>Une personne</span><b>{formatFCFA(4000)}</b></li>
              <li className="flex justify-between gap-3"><span>Deux personnes</span><b>{formatFCFA(8000)}</b></li>
            </ul>
            <p className="text-sm text-muted-foreground">
              Les carences permettent d’ouvrir les droits à l’assistance, sous réserve que l’adhérent soit à jour de ses obligations.
            </p>
          </article>
        </div>
      </section>

      <section className="bg-secondary py-12">
        <div className="container grid gap-6 lg:grid-cols-2">
          <article className={carte}>
            <HeartHandshake className="h-9 w-9 text-accent" />
            <h2 className="text-2xl font-bold">Assistance financière en cas de décès</h2>
            <p className="text-sm text-muted-foreground">
              Elle concerne le décès d’un membre ayant terminé ses carences et étant à jour de ses droits : adhésion, carences et reconstitution.
            </p>
            <div className="divide-y">
              <div className="flex justify-between gap-3 py-3"><span>De 9 mois à 5 ans</span><b>{formatFCFA(750000)}</b></div>
              <div className="flex justify-between gap-3 py-3"><span>De 6 à 9 ans</span><b>{formatFCFA(850000)}</b></div>
              <div className="flex justify-between gap-3 py-3"><span>À partir de 10 ans</span><b>{formatFCFA(1000000)}</b></div>
            </div>
            <p className="text-sm text-muted-foreground">
              En fin de carences, les droits d’adhésion et de carences du remplaçant sont déduits de l’assistance versée.
              Le remplaçant doit ensuite accomplir un nouveau cycle de huit mois de carences avant toute assistance.
            </p>
          </article>

          <article className={carte}>
            <RefreshCw className="h-9 w-9 text-accent" />
            <h2 className="text-2xl font-bold">Remplacement et reconstitution</h2>
            <h3 className="font-semibold">Décès pendant les carences</h3>
            <p className="text-sm text-muted-foreground">
              Le membre est remplacé par une autre personne. Aucune nouvelle adhésion n’est à payer ; les carences du remplaçant reprennent à zéro.
            </p>
            <h3 className="font-semibold">Appels de reconstitution</h3>
            <p className="text-sm text-muted-foreground">
              Après les huit mois de carences, les adhérents tuteurs concernés et à jour reçoivent un message indiquant le montant à reconstituer à la suite d’un décès.
            </p>
            <p className="rounded-xl bg-secondary p-4 text-sm">
              Dans l’Espace Membre, chacun consulte uniquement les appels qui le concernent. Le Bureau autorisé dispose de la vue complète.
            </p>
          </article>
        </div>
      </section>

      <section className="container grid gap-6 py-12 md:grid-cols-2">
        <article className={carte}>
          <GraduationCap className="h-9 w-9 text-accent" />
          <h2 className="text-2xl font-bold">Prêt</h2>
          <p>
            Le dispositif prévoit des prêts à partir de {formatFCFA(PRET.min)}, avec une évolution du montant selon l’ancienneté, dans la limite du plafond fixé par la mutuelle.
          </p>
          <p className="text-sm text-muted-foreground">
            Les conditions précises d’accès et de progression sont communiquées par le Bureau selon les règles en vigueur.
          </p>
        </article>
        <article className={carte}>
          <Users className="h-9 w-9 text-accent" />
          <h2 className="text-2xl font-bold">Vie de communauté</h2>
          <ul className="space-y-2 text-sm">
            <li>Arbre de Noël organisé à tour de rôle, avec des jouets offerts aux enfants des adhérents tuteurs.</li>
            <li>Sortie détente ou dîner gala organisé par la mutuelle.</li>
          </ul>
          <CalendarClock className="h-8 w-8 text-accent" />
        </article>
      </section>

      <section className="container pb-14">
        <div className="flex flex-col items-start gap-4 rounded-2xl bg-secondary p-6 md:flex-row md:items-center">
          <ShieldCheck className="h-10 w-10 shrink-0 text-primary" />
          <div className="flex-1">
            <p className="font-semibold">Les droits versés ne sont pas remboursables.</p>
            <p className="text-sm text-muted-foreground">Cette règle concerne l’adhésion, les carences et les reconstitutions.</p>
          </div>
          <Button asChild className="bg-accent text-accent-foreground">
            <Link to="/adhesion">Adhérer</Link>
          </Button>
        </div>
      </section>
    </SiteLayout>
  );
}
