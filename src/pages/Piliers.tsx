import { Link } from "react-router-dom";
import { HeartHandshake, GraduationCap, Users, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SiteLayout, PageTitre } from "@/components/site/SiteLayout";
import { formatFCFA, CARENCE_MOIS, PRET } from "@/lib/mutuelle";

const carte = "rounded-2xl border bg-card p-6 shadow-soft space-y-3";
export default function Piliers() {
  return (
    <SiteLayout>
      <PageTitre titre="Nos Piliers" sous="Trois engagements concrets pour chaque famille adhérente." />
      <div className="container grid gap-6 py-12 lg:grid-cols-3">
        <section className={carte}><HeartHandshake className="h-10 w-10 text-accent" /><h2 className="text-2xl font-bold">Assistance décès</h2>
          <ul className="space-y-1"><li>9 mois à 5 ans : <b>{formatFCFA(750000)}</b></li><li>6 à 9 ans : <b>{formatFCFA(850000)}</b></li><li>10 ans et plus : <b>{formatFCFA(1000000)}</b></li></ul>
          <p className="text-sm text-muted-foreground">Versée après {CARENCE_MOIS} mois de carences, membre à jour (adhésion, carences, reconstitution). Les droits du remplaçant sont retenus sur l'assistance. Décès pendant les carences : le membre est remplacé, sans nouvelle adhésion, carences remises à zéro.</p></section>
        <section className={carte}><GraduationCap className="h-10 w-10 text-accent" /><h2 className="text-2xl font-bold">Prêt scolaire à 0 %</h2>
          <p>À partir de <b>{formatFCFA(PRET.min)}</b>, le plafond augmente avec l'ancienneté, jusqu'à {formatFCFA(PRET.plafond)}.</p>
          <p className="text-sm text-muted-foreground">Disponible après les {CARENCE_MOIS} mois de carences. Vous remboursez exactement ce que vous empruntez.</p></section>
        <section className={carte}><Users className="h-10 w-10 text-accent" /><h2 className="text-2xl font-bold">Vie de communauté</h2>
          <ul className="list-disc pl-5"><li>Arbre de Noël tournant : jouets pour les enfants des adhérents tuteurs</li><li>Sortie détente ou dîner gala</li></ul></section>
      </div>
      <div className="container pb-14"><div className="flex flex-col items-start gap-4 rounded-2xl bg-secondary p-6 md:flex-row md:items-center">
        <ShieldCheck className="h-10 w-10 text-primary" /><p className="flex-1"><b>Nos principes :</b> une personne ne peut adhérer qu'une seule fois, et aucun droit n'est remboursable (adhésion, carences, reconstitution).</p>
        <Button asChild className="bg-accent text-accent-foreground"><Link to="/adhesion">Adhérer</Link></Button></div></div>
    </SiteLayout>);
}
