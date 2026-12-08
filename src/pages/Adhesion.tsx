import { useState } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SiteLayout, PageTitre } from "@/components/site/SiteLayout";
import { FORMULES, formatFCFA, type Formule } from "@/lib/mutuelle";
import { creerAdhesion, payerAdhesion, ErreurMetier, type Adhesion as Ad } from "@/lib/store";

const vide = { nom: "", prenoms: "", dateNaissance: "", lien: "" };
export default function Adhesion() {
  const [formule, setFormule] = useState<Formule>("individuelle");
  const [t, setT] = useState({ nom: "", prenoms: "", telephone: "", whatsapp: "", email: "", commune: "" });
  const [membres, setMembres] = useState([{ ...vide, lien: "Moi-même" }, { ...vide }]);
  const [ad, setAd] = useState<Ad | null>(null);
  const [paye, setPaye] = useState(false);
  const [err, setErr] = useState("");
  const n = FORMULES[formule].personnes;
  const soumettre = (e: React.FormEvent) => {
    e.preventDefault(); setErr("");
    try { setAd(creerAdhesion({ ...t, formule, membres: membres.slice(0, n) })); }
    catch (x) { setErr(x instanceof ErreurMetier ? x.message : "Erreur"); }
  };
  return (
    <SiteLayout>
      <PageTitre titre="Adhésion" sous="Adhésion, paiement, puis 8 mois de carences avant d'être couvert." />
      <div className="container max-w-3xl py-12">
        {!ad ? (
          <form onSubmit={soumettre} className="space-y-6 rounded-2xl border bg-card p-6">
            <div className="grid gap-3 sm:grid-cols-2">
              {(Object.keys(FORMULES) as Formule[]).map((k) => (
                <button type="button" key={k} onClick={() => setFormule(k)} className={`rounded-xl border p-4 text-left ${formule === k ? "border-accent ring-2 ring-accent" : ""}`}>
                  <p className="font-bold">{FORMULES[k].label}</p><p className="text-2xl font-extrabold">{formatFCFA(FORMULES[k].montant)}</p>
                  <p className="text-sm text-muted-foreground">Carences : {formatFCFA(FORMULES[k].carences)} sur 8 mois</p>
                </button>))}
            </div>
            <h2 className="text-xl font-bold">Adhérent tuteur</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              {(["nom", "prenoms", "telephone", "whatsapp", "email", "commune"] as const).map((k) => (
                <div key={k}><Label htmlFor={k} className="capitalize">{k === "prenoms" ? "Prénoms" : k}</Label>
                  <Input id={k} required={k !== "email" && k !== "whatsapp"} value={t[k]} onChange={(e) => setT({ ...t, [k]: e.target.value })} /></div>))}
            </div>
            {membres.slice(0, n).map((m, i) => (
              <div key={i} className="space-y-3"><h2 className="text-xl font-bold">Membre {i + 1}{i === 1 && <span className="text-sm font-normal text-muted-foreground"> — inscrit une semaine après le 1er</span>}</h2>
                <div className="grid gap-3 sm:grid-cols-2">
                  {(["nom", "prenoms", "dateNaissance", "lien"] as const).map((k) => (
                    <div key={k}><Label>{{ nom: "Nom", prenoms: "Prénoms", dateNaissance: "Date de naissance", lien: "Lien avec le tuteur" }[k]}</Label>
                      <Input required type={k === "dateNaissance" ? "date" : "text"} value={m[k]} onChange={(e) => setMembres(membres.map((x, j) => (j === i ? { ...x, [k]: e.target.value } : x)))} /></div>))}
                </div></div>))}
            {err && <p className="font-semibold text-destructive">{err}</p>}
            <Button type="submit" size="lg" className="w-full bg-accent text-accent-foreground">Continuer vers le paiement</Button>
          </form>
        ) : !paye ? (
          <div className="space-y-4 rounded-2xl border bg-card p-6 text-center">
            <p>Dossier <b>{ad.numero}</b> créé.</p>
            <p className="text-3xl font-extrabold">{formatFCFA(FORMULES[ad.formule].montant)}</p>
            <Button size="lg" className="bg-accent text-accent-foreground" onClick={() => { payerAdhesion(ad.id); setPaye(true); }}>Payer par Mobile Money</Button>
            <p className="text-xs text-muted-foreground">Paiement simulé en attendant la connexion du paiement réel.</p>
          </div>
        ) : (
          <div className="space-y-4 rounded-2xl border bg-card p-6 text-center">
            <h2 className="text-2xl font-bold">Adhésion confirmée</h2>
            <p>Votre numéro : <b>{ad.numero}</b>. Vos 8 mois de carences commencent aujourd'hui.</p>
            <Button asChild><Link to="/espace">Ouvrir mon Espace Membre</Link></Button>
          </div>
        )}
      </div>
    </SiteLayout>
  );
}
