import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { SiteLayout, PageTitre } from "@/components/site/SiteLayout";
import { chargerFicheMembrePublique } from "@/lib/storage";
type MembrePublic = { id: string; nom: string; numero: string };
export default function Verify() {
  const { memberId = "" } = useParams();
  const [membre, setMembre] = useState<MembrePublic | null>(null);
  const [photo, setPhoto] = useState("");
  const [etat, setEtat] = useState<"loading" | "found" | "missing">("loading");
  useEffect(() => {
    let actif = true; setEtat("loading"); setMembre(null); setPhoto("");
    if (!/^[0-9a-f-]{36}$/i.test(memberId)) { setEtat("missing"); return; }
    void chargerFicheMembrePublique(memberId).then((result) => { if (!actif) return; setMembre(result.membre); setPhoto(result.photo); setEtat("found"); }).catch(() => { if (actif) setEtat("missing"); });
    return () => { actif = false; };
  }, [memberId]);
  return <SiteLayout><PageTitre titre="Vérification d’adhérent" sous="Consultation publique des informations d’identification."/><section className="container max-w-2xl py-12">
    {etat === "loading" && <p className="rounded-xl border p-6 text-center">Vérification en cours…</p>}
    {etat === "missing" && <div className="rounded-2xl border p-8 text-center"><h2 className="text-xl font-bold">Aucun adhérent vérifiable</h2><p className="mt-2 text-sm text-muted-foreground">Ce code ne correspond pas à une adhésion validée.</p></div>}
    {etat === "found" && membre && <article className="overflow-hidden rounded-2xl border bg-card shadow-sm"><div className="flex items-center gap-5 border-b p-6">{photo ? <img src={photo} alt={membre.nom} className="h-28 w-24 rounded-xl object-cover"/> : <div className="grid h-28 w-24 place-items-center rounded-xl bg-muted text-xs">Photo</div>}<div className="min-w-0"><p className="text-xs font-bold uppercase tracking-wider text-accent">Adhérent vérifié</p><h2 className="mt-2 text-xl font-extrabold">{membre.nom}</h2><p className="mt-1 text-sm text-muted-foreground">N° adhérent : {membre.numero}</p><p className="text-xs text-muted-foreground">ID membre : {membre.id.slice(0,8).toUpperCase()}</p></div></div><div className="border-t px-6 py-4 text-xs text-muted-foreground">Cette page confirme uniquement l’identité et le numéro d’adhérent. Les coordonnées personnelles restent confidentielles.</div></article>}
  </section></SiteLayout>;
}
