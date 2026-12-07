import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SiteHeader } from "@/components/site/SiteHeader";
import { FORMULES, formatFCFA } from "@/lib/mutuelle";
import { creerDemande, trouverAdherent, useData, type TypeDemande } from "@/lib/store";

const statutLabel = { en_attente: "En attente", validee: "Validée", refusee: "Refusée" };

export default function Espace() {
  const data = useData();
  const [id, setId] = useState<string | null>(null);
  const [err, setErr] = useState("");
  const ad = data.adhesions.find((a) => a.id === id);

  if (!ad) return (
    <div className="min-h-screen bg-secondary/50"><SiteHeader />
      <form className="container max-w-md space-y-4 py-16" onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget);
        const a = trouverAdherent(String(f.get("numero")), String(f.get("tel"))); a ? setId(a.id) : setErr("Numéro ou téléphone introuvable."); }}>
        <h1 className="text-3xl font-bold">Espace adhérent</h1>
        <div><Label htmlFor="numero">Numéro d'adhérent</Label><Input id="numero" name="numero" placeholder="MAG-00001" required /></div>
        <div><Label htmlFor="tel">Téléphone</Label><Input id="tel" name="tel" required /></div>
        {err && <p className="text-sm text-destructive">{err}</p>}
        <Button className="w-full" type="submit">Accéder</Button>
      </form>
    </div>
  );

  const demandes = data.demandes.filter((d) => d.adhesionId === ad.id);
  return (
    <div className="min-h-screen bg-secondary/50"><SiteHeader />
      <div className="container grid gap-6 py-10 lg:grid-cols-[1fr_1.3fr]">
        <div className="rounded-2xl bg-hero p-7 text-primary-foreground shadow-soft">
          <p className="text-sm text-primary-foreground/70">Carte de membre</p>
          <p className="mt-2 font-display text-2xl font-bold">{ad.prenoms} {ad.nom}</p>
          <p className="font-display text-xl text-accent">{ad.numero}</p>
          <p className="mt-4">Formule {FORMULES[ad.formule].label} · {statutLabel[ad.statut]}</p>
          <p className="text-primary-foreground/70">Droit d'adhésion : {ad.paye ? "réglé" : `${formatFCFA(FORMULES[ad.formule].montant)} à régler`}</p>
        </div>
        <div className="space-y-6">
          <form className="space-y-3 rounded-2xl bg-card p-6" onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget);
            creerDemande({ adhesionId: ad.id, type: f.get("type") as TypeDemande, montant: Number(f.get("montant")) || 0, details: String(f.get("details")) }); e.currentTarget.reset(); }}>
            <h2 className="text-xl font-bold">Nouvelle demande d'assistance</h2>
            <select name="type" aria-label="Type de demande" className="h-10 w-full rounded-md border bg-background px-3">
              <option value="pret_scolaire">Prêt scolaire à 0 %</option><option value="deces">Assistance décès</option>
            </select>
            <Input name="montant" type="number" placeholder="Montant souhaité (FCFA)" aria-label="Montant" />
            <Input name="details" placeholder="Détails (nom du défunt, école de l'enfant…)" aria-label="Détails" required />
            <Button type="submit" className="bg-accent text-accent-foreground hover:bg-accent/90">Envoyer</Button>
          </form>
          <div className="rounded-2xl bg-card p-6">
            <h2 className="text-xl font-bold">Mes demandes</h2>
            {demandes.length === 0 ? <p className="mt-2 text-muted-foreground">Aucune demande pour le moment.</p> :
              demandes.map((d) => <div key={d.id} className="mt-3 flex justify-between border-t pt-3"><span>{d.type === "deces" ? "Assistance décès" : "Prêt scolaire"} · {formatFCFA(d.montant)}</span><b>{statutLabel[d.statut]}</b></div>)}
          </div>
        </div>
      </div>
    </div>
  );
}
