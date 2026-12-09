import { useState } from "react";
import { Slider } from "@/components/ui/slider";
import { Input } from "@/components/ui/input";
import { SiteLayout, PageTitre } from "@/components/site/SiteLayout";
import { FORMULES, formatFCFA, echeancierPret, montantAssistance, plafondPret, carenceMensuelle, PRET, type Formule } from "@/lib/mutuelle";

const carte = "rounded-2xl border bg-card p-6 shadow-soft space-y-4";
export default function Simulateur() {
  const [montant, setMontant] = useState(PRET.min); const [mois, setMois] = useState(5);
  const [age, setAge] = useState(12); const [anc, setAnc] = useState(12);
  const e = echeancierPret(montant, mois);
  return (
    <SiteLayout>
      <PageTitre titre="Simulateur" sous="Estimations indicatives selon les règles de la mutuelle." />
      <div className="container grid gap-6 py-12 lg:grid-cols-3">
        <section className={carte}><h2 className="text-xl font-bold">Cotisations</h2>
          {(Object.keys(FORMULES) as Formule[]).map((k) => <div key={k} className="border-t pt-3"><p className="font-semibold">{FORMULES[k].label}</p>
            <p>Adhésion : {formatFCFA(FORMULES[k].montant)}</p><p>Carences : {formatFCFA(FORMULES[k].carences)} ({formatFCFA(carenceMensuelle(k))}/mois × 8)</p>
            <p className="font-bold">Total : {formatFCFA(FORMULES[k].montant + FORMULES[k].carences)}</p></div>)}</section>
        <section className={carte}><h2 className="text-xl font-bold">Assistance décès</h2>
          <label className="text-sm">Âge du membre (ans)</label><Input type="number" min={0} step={0.25} value={age} onChange={(x) => setAge(+x.target.value)} />
          <p className="text-3xl font-extrabold text-accent">{formatFCFA(montantAssistance(age))}</p>
          <p className="text-sm text-muted-foreground">Montant brut, après 8 mois de carences, avant retenue des droits du remplaçant.</p></section>
        <section className={carte}><h2 className="text-xl font-bold">Prêt scolaire 0 %</h2>
          <label className="text-sm">Ancienneté : {anc} mois → plafond {formatFCFA(plafondPret(anc))}</label><Slider min={0} max={120} value={[anc]} onValueChange={([v]) => setAnc(v)} />
          <label className="text-sm">Montant : {formatFCFA(montant)}</label><Slider min={PRET.min} max={PRET.plafond} step={5000} value={[montant]} onValueChange={([v]) => setMontant(v)} />
          <label className="text-sm">Durée : {mois} mois</label><Slider min={1} max={12} value={[mois]} onValueChange={([v]) => setMois(v)} />
          <p>Mensualité : <b>{formatFCFA(e.mensualite)}</b> · Total : <b>{formatFCFA(e.total)}</b></p>
          {montant > plafondPret(anc) && <p className="text-sm font-semibold text-destructive">Au-delà de votre plafond actuel.</p>}</section>
      </div>
    </SiteLayout>);
}
