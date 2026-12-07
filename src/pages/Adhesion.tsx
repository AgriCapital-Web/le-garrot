import { useState } from "react";
import { Link } from "react-router-dom";
import { Plus, Trash2, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SiteHeader } from "@/components/site/SiteHeader";
import { FORMULES, formatFCFA, type Formule } from "@/lib/mutuelle";
import { creerAdhesion, type Adhesion as Ad, type AyantDroit } from "@/lib/store";

export default function Adhesion() {
  const [formule, setFormule] = useState<Formule>("individuelle");
  const [ayants, setAyants] = useState<AyantDroit[]>([]);
  const [fait, setFait] = useState<Ad | null>(null);

  const submit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const g = (k: string) => String(f.get(k) || "").trim();
    setFait(creerAdhesion({ nom: g("nom"), prenoms: g("prenoms"), telephone: g("telephone"), email: g("email") || undefined,
      commune: g("commune"), formule, conjoint: formule === "duo" ? g("conjoint") : undefined, ayantsDroit: ayants.filter((a) => a.nom) }));
  };

  if (fait) return (
    <div className="min-h-screen"><SiteHeader />
      <div className="container max-w-xl py-20 text-center">
        <CheckCircle2 className="mx-auto h-16 w-16 text-success" />
        <h1 className="mt-6 text-3xl font-bold">Demande d'adhésion enregistrée</h1>
        <p className="mt-3 text-muted-foreground">Votre numéro d'adhérent provisoire :</p>
        <p className="mt-2 font-display text-4xl font-extrabold text-accent">{fait.numero}</p>
        <p className="mt-4 text-muted-foreground">Droit d'adhésion à régler : <b>{formatFCFA(FORMULES[fait.formule].montant)}</b>. Un membre du bureau vous contactera pour valider votre dossier.</p>
        <Button asChild className="mt-8"><Link to="/espace">Accéder à mon espace</Link></Button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-secondary/50"><SiteHeader />
      <form onSubmit={submit} className="container max-w-3xl space-y-8 py-14">
        <div><h1 className="text-3xl font-bold md:text-4xl">Devenir adhérent</h1><p className="mt-2 text-muted-foreground">Remplissez ce formulaire en quelques minutes.</p></div>
        <section className="grid gap-4 sm:grid-cols-2">
          {(Object.keys(FORMULES) as Formule[]).map((k) => (
            <button type="button" key={k} onClick={() => setFormule(k)}
              className={`rounded-2xl border-2 bg-card p-6 text-left transition ${formule === k ? "border-accent shadow-soft" : "border-transparent"}`}>
              <p className="font-semibold text-accent">Formule {FORMULES[k].label}</p>
              <p className="font-display text-2xl font-bold">{formatFCFA(FORMULES[k].montant)}</p>
              <p className="text-sm text-muted-foreground">{FORMULES[k].description}</p>
            </button>
          ))}
        </section>
        <section className="grid gap-4 rounded-2xl bg-card p-6 sm:grid-cols-2">
          <div><Label htmlFor="nom">Nom</Label><Input id="nom" name="nom" required /></div>
          <div><Label htmlFor="prenoms">Prénoms</Label><Input id="prenoms" name="prenoms" required /></div>
          <div><Label htmlFor="telephone">Téléphone</Label><Input id="telephone" name="telephone" type="tel" required placeholder="07 00 00 00 00" /></div>
          <div><Label htmlFor="email">Email (facultatif)</Label><Input id="email" name="email" type="email" /></div>
          <div><Label htmlFor="commune">Commune / Ville</Label><Input id="commune" name="commune" required /></div>
          {formule === "duo" && <div><Label htmlFor="conjoint">Nom du conjoint</Label><Input id="conjoint" name="conjoint" required /></div>}
        </section>
        <section className="space-y-3 rounded-2xl bg-card p-6">
          <div className="flex items-center justify-between"><h2 className="text-xl font-bold">Ayants droit</h2>
            <Button type="button" variant="outline" size="sm" onClick={() => setAyants([...ayants, { nom: "", lien: "" }])}><Plus className="h-4 w-4" /> Ajouter</Button></div>
          {ayants.length === 0 && <p className="text-sm text-muted-foreground">Ajoutez les personnes qui bénéficieront de l'assistance.</p>}
          {ayants.map((a, i) => (
            <div key={i} className="flex gap-2">
              <Input aria-label="Nom de l'ayant droit" placeholder="Nom complet" value={a.nom} onChange={(e) => setAyants(ayants.map((x, j) => j === i ? { ...x, nom: e.target.value } : x))} />
              <Input aria-label="Lien de parenté" placeholder="Lien (enfant, parent…)" value={a.lien} onChange={(e) => setAyants(ayants.map((x, j) => j === i ? { ...x, lien: e.target.value } : x))} />
              <Button type="button" variant="ghost" size="icon" aria-label="Retirer" onClick={() => setAyants(ayants.filter((_, j) => j !== i))}><Trash2 className="h-4 w-4" /></Button>
            </div>
          ))}
        </section>
        <Button type="submit" size="lg" className="w-full bg-accent text-accent-foreground hover:bg-accent/90">Envoyer ma demande · {formatFCFA(FORMULES[formule].montant)}</Button>
      </form>
    </div>
  );
}
