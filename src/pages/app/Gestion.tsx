import { Button } from "@/components/ui/button";
import { SiteHeader } from "@/components/site/SiteHeader";
import { FORMULES, formatFCFA } from "@/lib/mutuelle";
import { majAdhesion, majDemande, useData } from "@/lib/store";

export default function Gestion() {
  const { adhesions, demandes } = useData();
  const caisse = adhesions.filter((a) => a.paye).reduce((s, a) => s + FORMULES[a.formule].montant, 0);
  const stats = [
    { l: "Adhérents", v: adhesions.length }, { l: "Dossiers à valider", v: adhesions.filter((a) => a.statut === "en_attente").length },
    { l: "Demandes en attente", v: demandes.filter((d) => d.statut === "en_attente").length }, { l: "Caisse (adhésions)", v: formatFCFA(caisse) },
  ];
  return (
    <div className="min-h-screen bg-secondary/50"><SiteHeader />
      <div className="container space-y-8 py-10">
        <h1 className="text-3xl font-bold">Tableau de bord du bureau</h1>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {stats.map((s) => <div key={s.l} className="rounded-2xl bg-card p-5 shadow-soft"><p className="text-muted-foreground">{s.l}</p><p className="font-display text-3xl font-bold">{s.v}</p></div>)}
        </div>
        <section className="rounded-2xl bg-card p-6">
          <h2 className="text-xl font-bold">Adhésions</h2>
          {adhesions.length === 0 && <p className="mt-2 text-muted-foreground">Aucune adhésion.</p>}
          {adhesions.map((a) => (
            <div key={a.id} className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t pt-3">
              <span><b>{a.numero}</b> · {a.prenoms} {a.nom} · {FORMULES[a.formule].label} · {a.telephone}</span>
              <span className="flex gap-2">
                <Button size="sm" variant="outline" onClick={() => majAdhesion(a.id, { paye: !a.paye })}>{a.paye ? "Payé ✓" : "Marquer payé"}</Button>
                {a.statut === "en_attente" && <><Button size="sm" onClick={() => majAdhesion(a.id, { statut: "validee" })}>Valider</Button>
                <Button size="sm" variant="destructive" onClick={() => majAdhesion(a.id, { statut: "refusee" })}>Refuser</Button></>}
              </span>
            </div>
          ))}
        </section>
        <section className="rounded-2xl bg-card p-6">
          <h2 className="text-xl font-bold">Demandes d'assistance</h2>
          {demandes.length === 0 && <p className="mt-2 text-muted-foreground">Aucune demande.</p>}
          {demandes.map((d) => { const a = adhesions.find((x) => x.id === d.adhesionId); return (
            <div key={d.id} className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t pt-3">
              <span><b>{d.type === "deces" ? "Décès" : "Prêt scolaire"}</b> · {a?.numero} · {formatFCFA(d.montant)} · {d.details}</span>
              {d.statut === "en_attente" ? <span className="flex gap-2"><Button size="sm" onClick={() => majDemande(d.id, "validee")}>Valider</Button>
                <Button size="sm" variant="destructive" onClick={() => majDemande(d.id, "refusee")}>Refuser</Button></span> : <b>{d.statut === "validee" ? "Validée" : "Refusée"}</b>}
            </div>); })}
        </section>
      </div>
    </div>
  );
}
