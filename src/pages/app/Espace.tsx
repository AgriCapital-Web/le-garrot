import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SiteLayout, PageTitre } from "@/components/site/SiteLayout";
import { formatFCFA, carenceMensuelle } from "@/lib/mutuelle";
import { useData, trouverAdherent, situationAdhesion, payerCarence, declarerDeces, demanderPret, rembourserPret, totalRembourse, ErreurMetier } from "@/lib/store";

export default function Espace() {
  const d = useData();
  const [num, setNum] = useState(""); const [tel, setTel] = useState(""); const [id, setId] = useState<string | null>(null);
  const [dec, setDec] = useState({ membreId: "", dateDeces: "", declarant: "", telephoneDeclarant: "" });
  const [pret, setPret] = useState({ montant: 50000, mois: 5, motif: "" });
  const a = d.adhesions.find((x) => x.id === id);
  if (!a) return (
    <SiteLayout><PageTitre titre="Espace Membre" />
      <form className="container max-w-md space-y-3 py-12" onSubmit={(e) => { e.preventDefault(); setId(trouverAdherent(num, tel)?.id ?? null); }}>
        <Input placeholder="Numéro d'adhérent (MAG-00001)" value={num} onChange={(e) => setNum(e.target.value)} />
        <Input placeholder="Téléphone" value={tel} onChange={(e) => setTel(e.target.value)} />
        <Button type="submit" className="w-full">Se connecter</Button>
      </form></SiteLayout>);
  const s = situationAdhesion(a, d);
  const carte = "rounded-2xl border bg-card p-6 space-y-3";
  return (
    <SiteLayout><PageTitre titre={`${a.prenoms} ${a.nom}`} sous={`${a.numero} · ${s.aJour ? "À jour" : "En retard"}`} />
      <div className="container grid gap-6 py-10 lg:grid-cols-2">
        <section className={carte}><h2 className="text-xl font-bold">Carences</h2>
          {a.membres.filter((m) => m.statut === "actif").map((m, i) => <p key={m.id}>{m.prenoms} {m.nom} : {s.sits[i].moisPayes}/8 mois {s.sits[i].retardMois > 0 && <b className="text-destructive">· retard {formatFCFA(s.sits[i].montantRetard)}</b>}</p>)}
          <Button onClick={() => payerCarence(a.id, carenceMensuelle(a.formule))}>Payer 1 mois ({formatFCFA(carenceMensuelle(a.formule))})</Button>
          {s.recons.map((r) => <p key={r.id}>Reconstitution due : {formatFCFA(r.montantParAdherent)}</p>)}
        </section>
        <section className={carte}><h2 className="text-xl font-bold">Prêts</h2>
          <div className="flex gap-2"><Input type="number" value={pret.montant} onChange={(e) => setPret({ ...pret, montant: +e.target.value })} /><Input type="number" value={pret.mois} onChange={(e) => setPret({ ...pret, mois: +e.target.value })} /></div>
          <Button disabled={s.ancienneteMois < 8} onClick={() => demanderPret({ adhesionId: a.id, ...pret })}>{s.ancienneteMois < 8 ? "Disponible après 8 mois" : "Demander"}</Button>
          {d.prets.filter((p) => p.adhesionId === a.id).map((p) => <p key={p.id}>{formatFCFA(p.montant)} · {p.statut} · remboursé {formatFCFA(totalRembourse(p.id))} {p.statut === "approuve" && <Button size="sm" variant="outline" onClick={() => rembourserPret(a.id, p.id, Math.ceil(p.montant / p.mois))}>Rembourser</Button>}</p>)}
        </section>
        <section className={carte}><h2 className="text-xl font-bold">Dossier décès</h2>
          <select className="w-full rounded border p-2" value={dec.membreId} onChange={(e) => setDec({ ...dec, membreId: e.target.value })}><option value="">Membre concerné</option>{a.membres.filter((m) => m.statut === "actif").map((m) => <option key={m.id} value={m.id}>{m.prenoms} {m.nom}</option>)}</select>
          <Input type="date" value={dec.dateDeces} onChange={(e) => setDec({ ...dec, dateDeces: e.target.value })} />
          <Input placeholder="Déclarant" value={dec.declarant} onChange={(e) => setDec({ ...dec, declarant: e.target.value })} />
          <Input placeholder="Téléphone du déclarant" value={dec.telephoneDeclarant} onChange={(e) => setDec({ ...dec, telephoneDeclarant: e.target.value })} />
          <Button disabled={!dec.membreId || !dec.dateDeces} onClick={() => { try { declarerDeces({ adhesionId: a.id, ...dec, pieces: [], commentaire: "" }); } catch (x) { alert(x instanceof ErreurMetier ? x.message : "Erreur"); } }}>Déposer le dossier</Button>
          {d.dossiers.filter((x) => x.adhesionId === a.id).map((x) => <p key={x.id}>Étape : <b>{x.etape}</b> · {x.issue.type === "assistance" ? `net ${formatFCFA(x.issue.net)}` : x.issue.raison}</p>)}
        </section>
        <section className={carte}><h2 className="text-xl font-bold">Paiements</h2>
          {d.paiements.filter((p) => p.adhesionId === a.id).map((p) => <p key={p.id} className="text-sm">{new Date(p.date).toLocaleDateString("fr-FR")} · {p.type} · {formatFCFA(p.montant)}</p>)}
        </section>
      </div></SiteLayout>);
}
