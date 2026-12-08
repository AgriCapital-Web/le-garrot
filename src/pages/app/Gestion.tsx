import { useState } from "react";
import { Button } from "@/components/ui/button";
import { SiteLayout, PageTitre } from "@/components/site/SiteLayout";
import { formatFCFA, lienWhatsApp, lienSMS } from "@/lib/mutuelle";
import { useData, situationAdhesion, avancerDossier, lancerReconstitution, majPret, noterRelance } from "@/lib/store";

export default function Gestion() {
  const d = useData();
  const [recon, setRecon] = useState(2000);
  const retards = d.adhesions.map((a) => ({ a, s: situationAdhesion(a, d) })).filter((x) => x.a.statut === "active" && !x.s.aJour);
  const carte = "rounded-2xl border bg-card p-6 space-y-3";
  return (
    <SiteLayout><PageTitre titre="Espace bureau" sous={`${d.adhesions.length} adhérents · ${retards.length} en retard · ${d.dossiers.length} dossiers décès`} />
      <div className="container grid gap-6 py-10 lg:grid-cols-2">
        <section className={carte}><h2 className="text-xl font-bold">Relances cotisations</h2>
          {retards.length === 0 && <p className="text-muted-foreground">Aucun retard.</p>}
          {retards.map(({ a, s }) => { const msg = `Bonjour ${a.prenoms}, LE GARROT vous rappelle un retard de ${formatFCFA(s.retardCarences + s.retardRecons)} (dossier ${a.numero}). Merci de régulariser.`; return (
            <div key={a.id} className="flex flex-wrap items-center gap-2"><span className="flex-1">{a.numero} {a.nom} · {formatFCFA(s.retardCarences + s.retardRecons)}</span>
              <Button asChild size="sm" onClick={() => noterRelance({ adhesionId: a.id, canal: "whatsapp", motif: msg })}><a href={lienWhatsApp(a.whatsapp || a.telephone, msg)} target="_blank" rel="noreferrer">WhatsApp</a></Button>
              <Button asChild size="sm" variant="outline" onClick={() => noterRelance({ adhesionId: a.id, canal: "sms", motif: msg })}><a href={lienSMS(a.telephone, msg)}>SMS</a></Button></div>); })}
        </section>
        <section className={carte}><h2 className="text-xl font-bold">Dossiers décès</h2>
          <label className="text-sm">Montant de reconstitution par adhérent : <input type="number" className="w-24 rounded border px-2" value={recon} onChange={(e) => setRecon(+e.target.value)} /></label>
          {d.dossiers.map((x) => (
            <div key={x.id} className="space-y-1 border-t pt-2"><p>{d.adhesions.find((a) => a.id === x.adhesionId)?.numero} · <b>{x.etape}</b> · {x.issue.type === "assistance" ? `net ${formatFCFA(x.issue.net)}` : x.issue.raison}</p>
              <div className="flex flex-wrap gap-2">
                {x.etape === "soumis" && <Button size="sm" onClick={() => avancerDossier(x.id, "verification")}>Vérifier</Button>}
                {x.etape === "verification" && <><Button size="sm" onClick={() => avancerDossier(x.id, "valide")}>Valider</Button><Button size="sm" variant="outline" onClick={() => avancerDossier(x.id, "refuse")}>Refuser</Button></>}
                {x.etape === "valide" && <><Button size="sm" onClick={() => avancerDossier(x.id, "paye")}>Marquer payé</Button><Button size="sm" variant="outline" onClick={() => lancerReconstitution(x.id, recon)}>Lancer la reconstitution</Button></>}
              </div></div>))}
        </section>
        <section className={carte}><h2 className="text-xl font-bold">Prêts</h2>
          {d.prets.map((p) => <div key={p.id} className="flex flex-wrap items-center gap-2"><span className="flex-1">{d.adhesions.find((a) => a.id === p.adhesionId)?.numero} · {formatFCFA(p.montant)} · {p.statut}</span>
            {p.statut === "demande" && <><Button size="sm" onClick={() => majPret(p.id, "approuve")}>Approuver</Button><Button size="sm" variant="outline" onClick={() => majPret(p.id, "refuse")}>Refuser</Button></>}</div>)}
        </section>
        <section className={carte}><h2 className="text-xl font-bold">Adhérents</h2>
          {d.adhesions.map((a) => <p key={a.id}>{a.numero} · {a.prenoms} {a.nom} · {a.statut}</p>)}
        </section>
      </div></SiteLayout>);
}
