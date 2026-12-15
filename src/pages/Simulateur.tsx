import { useState } from "react";
import { Input } from "@/components/ui/input";
import { SiteLayout, PageTitre } from "@/components/site/SiteLayout";
import { FORMULES, formatFCFA, montantAssistance, carenceMensuelle, PRET, type Formule } from "@/lib/mutuelle";

const carte = "rounded-2xl border bg-card p-5 sm:p-6 shadow-soft space-y-4";

export default function Simulateur() {
  const [anciennete, setAnciennete] = useState(10);
  return (
    <SiteLayout>
      <PageTitre titre="Repères et estimations" sous="Consultez les principaux montants prévus par la Mutuelle d’Assistance LE GARROT." />
      <div className="container grid gap-5 py-10 md:py-12 lg:grid-cols-3">
        <section className={carte}>
          <h2 className="text-xl font-bold">Adhésion et carences</h2>
          {(Object.keys(FORMULES) as Formule[]).map((k) => (
            <div key={k} className="space-y-1 border-t pt-3">
              <p className="font-semibold">{FORMULES[k].label}</p>
              <p>Adhésion : <b>{formatFCFA(FORMULES[k].montant)}</b></p>
              <p>Carences : <b>{formatFCFA(FORMULES[k].carences)}</b> sur huit mois</p>
              <p className="text-sm text-muted-foreground">{formatFCFA(carenceMensuelle(k))} par mois</p>
            </div>
          ))}
          <p className="text-xs text-muted-foreground">Pour une adhésion individuelle, la deuxième adhésion intervient une semaine après la première.</p>
        </section>

        <section className={carte}>
          <h2 className="text-xl font-bold">Assistance décès</h2>
          <label htmlFor="anciennete" className="text-sm">Ancienneté du membre dans la mutuelle (années)</label>
          <Input id="anciennete" type="number" min={0} max={80} step={0.25} value={anciennete} onChange={(e) => setAnciennete(Math.max(0, Number(e.target.value)))} />
          <p className="text-3xl sm:text-4xl font-extrabold text-accent">{formatFCFA(montantAssistance(anciennete))}</p>
          <p className="text-sm text-muted-foreground">Montant brut indicatif, avant déduction des droits du remplaçant et sous réserve que le membre soit à jour.</p>
        </section>

        <section className={carte}>
          <h2 className="text-xl font-bold">Prêt</h2>
          <p>Le dispositif prévoit des prêts à partir de <b>{formatFCFA(PRET.min)}</b>, dont le montant évolue selon l’ancienneté.</p>
          <p className="text-sm text-muted-foreground">Le délai d’accès, le plafond et les modalités de remboursement sont confirmés par la mutuelle selon les règles en vigueur. Cette page ne calcule pas d’échéancier tant que ces conditions ne sont pas définitivement validées.</p>
        </section>
      </div>
    </SiteLayout>
  );
}
