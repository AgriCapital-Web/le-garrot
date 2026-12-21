import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { MemberAppLayout } from "@/components/app/AppLayout";
import { FORMULES, formatFCFA, carenceMensuelle, plafondPret, type Formule } from "@/lib/mutuelle";
import { useDataQuery, useRafraichir, situationAdhesion, issueDossier, declarerDeces, demanderPret, totalRembourse, ouvrirPiece, ErreurMetier, type TypePaiement } from "@/lib/store";
import { payer, verifierDisponibilitePaiement } from "@/lib/kkiapay";
import { useAuth } from "@/lib/auth";
import { activerNotificationsPush } from "@/lib/pushNotifications";
import { telechargerDocument, televerserDocument } from "@/lib/storage";
import { supabase } from "@/integrations/supabase/client";
import { SignaturePad } from "@/components/adhesion/SignaturePad";

const ETAPES = ["soumis", "verification", "valide", "paye"];
async function chargerFicheMembrePublique(membreId: string): Promise<{ photo: string } | null> {
  const { data, error } = await supabase.rpc("verifier_membre_public", { _membre_id: membreId });
  if (error || !data || typeof data !== "object") return null;
  const photoKey = (data as Record<string, unknown>).photo_key;
  if (typeof photoKey !== "string" || !photoKey) return null;
  const { data: photo, error: photoError } = await supabase.storage.from("pieces-adhesion").createSignedUrl(photoKey, 3600);
  return !photoError && photo?.signedUrl ? { photo: photo.signedUrl } : null;
}


export default function Espace() {
  const { user } = useAuth(); const location = useLocation(); const navigate = useNavigate(); const q = useDataQuery(user?.id, false); const raf = useRafraichir();
  const [bienvenue, setBienvenue] = useState(false);
  useEffect(() => {
    if (q.isLoading || !q.data || new URLSearchParams(location.search).get("welcome") !== "1") return;
    setBienvenue(true);
    const timer = window.setTimeout(() => {
      setBienvenue(false);
      navigate("/me", { replace: true });
    }, 15000);
    return () => window.clearTimeout(timer);
  }, [location.search, navigate, q.isLoading, q.data]);
  useEffect(() => {
    if (!bienvenue) return;
    const video = document.querySelector<HTMLVideoElement>(".garrot-welcome-video");
    if (!video) return;
    const relancer = () => {
      video.muted = true;
      video.loop = true;
      video.playsInline = true;
      void video.play().catch(() => undefined);
    };
    relancer();
    video.addEventListener("canplay", relancer);
    video.addEventListener("loadeddata", relancer);
    document.addEventListener("visibilitychange", relancer);
    return () => {
      video.removeEventListener("canplay", relancer);
      video.removeEventListener("loadeddata", relancer);
      document.removeEventListener("visibilitychange", relancer);
    };
  }, [bienvenue]);
  const page = location.pathname.split("/").filter(Boolean).pop() || "me";
  const activePage = page === "me" ? "overview" : page;
  const showPage = (name: string) => activePage === name;
  const d = q.data; const [msg, setMsg] = useState(""); const [pushMsg, setPushMsg] = useState("");
  const [paiementDisponible, setPaiementDisponible] = useState(false);
  const [modeReconstitutions, setModeReconstitutions] = useState<"integral" | "partiel">("integral");
  const [montantReconstitutions, setMontantReconstitutions] = useState("");
  const adhesionId = d?.adhesions.find((x) => x.userId === user?.id)?.id;
  const [signatureMembre, setSignatureMembre] = useState("");
  const [signatureEnregistree, setSignatureEnregistree] = useState<boolean | null>(null);
  const [profilOuvert, setProfilOuvert] = useState(false);
  const [profilTelephone, setProfilTelephone] = useState("");
  const [profilWhatsapp, setProfilWhatsapp] = useState("");
  const [profilSecondaire, setProfilSecondaire] = useState("");
  const [profilEmail, setProfilEmail] = useState("");
  const [profilPhoto, setProfilPhoto] = useState<File | null>(null);
  const [profilPhotoApercu, setProfilPhotoApercu] = useState("");
  const [profilEnCours, setProfilEnCours] = useState(false);
  const [pdfEnCours, setPdfEnCours] = useState(false);
  useEffect(() => {
    if (!adhesionId) { setSignatureEnregistree(null); return; }
    let actif = true;
    void supabase.from("adhesion_documents").select("id")
      .eq("adhesion_id", adhesionId).eq("document_type", "signature_demandeur").maybeSingle()
      .then(
        ({ data, error }) => { if (actif) setSignatureEnregistree(!error && Boolean(data)); },
        () => { if (actif) setSignatureEnregistree(false); }
      );
    return () => { actif = false; };
  }, [adhesionId]);
  const [notifications, setNotifications] = useState<Array<{ id: string; titre: string; message: string; type: string; created_at: string; lu: boolean }>>([]);
  const dernierIdNotification = useRef<string | null>(null);
  const [decesValides, setDecesValides] = useState<Array<{ id: string; membre_id: string; nom: string; prenoms: string; date_deces: string; date_validation: string; nombre_reconstitutions: number }>>([]);
  const [decesPopup, setDecesPopup] = useState<Array<{ id: string; membre_id: string; nom: string; prenoms: string; date_deces: string; date_validation: string; photo: string }>>([]);
  useEffect(() => {
    let actif = true;
    void verifierDisponibilitePaiement().then((disponible) => { if (actif) setPaiementDisponible(disponible); });
    return () => { actif = false; };
  }, []);
  useEffect(() => {
    if (!adhesionId) { setNotifications([]); setDecesValides([]); return; }
    let actif = true;
    const chargerNotifications = async (alerter = false) => {
      const { data, error } = await supabase.from("notifications").select("id,titre,message,type,created_at,lu").eq("adhesion_id", adhesionId).order("created_at", { ascending: false }).limit(20);
      if (!actif || error || !data) return;
      const liste = data as Array<{ id: string; titre: string; message: string; type: string; created_at: string; lu: boolean }>;
      const plusRecent = liste[0]?.id ?? null;
      if (alerter && dernierIdNotification.current) {
        const nouvelles = liste.filter((n) => n.id !== dernierIdNotification.current);
        if (nouvelles.length && "Notification" in window && Notification.permission === "granted") {
          const reg = await navigator.serviceWorker.ready.catch(() => null);
          for (const n of nouvelles.reverse()) reg?.showNotification(n.titre || "LE GARROT", { body: n.message, icon: "/pwa-icon-192.png", badge: "/pwa-icon-192.png", data: { url: "/me/notifications" }, tag: n.id });
        }
      }
      if (plusRecent) dernierIdNotification.current = plusRecent;
      setNotifications(liste);
    };
    void chargerNotifications(false);
    const timerNotifications = window.setInterval(() => { void chargerNotifications(true); }, 30000);
    void (async () => {
      const { data, error } = await supabase.rpc("lister_deces_annonces_publics_v2");
      if (!actif || error || !data) return;
      const annonces = data as Array<{ id: string; membre_id: string; nom: string; prenoms: string; date_deces: string; date_validation: string; nombre_reconstitutions: number }>;
      setDecesValides(annonces);
      const recentes = annonces.filter((item) => {
        try { return !sessionStorage.getItem("garrot-deces-vu-" + item.id); } catch { return true; }
      });
      const avecPhotos = await Promise.all(recentes.map(async (item) => ({
        ...item,
        photo: (await chargerFicheMembrePublique(item.membre_id).catch(() => null))?.photo || "",
      })));
      if (actif) setDecesPopup(avecPhotos);
    })();
    return () => { actif = false; window.clearInterval(timerNotifications); };
  }, [adhesionId, q.dataUpdatedAt]);
  const [dec, setDec] = useState({ membreId: "", dateDeces: "", declarant: "", telephoneDeclarant: "", commentaire: "" }); const [fichiers, setFichiers] = useState<File[]>([]);
  const [pret, setPret] = useState({ montant: 50000, mois: 5, motif: "" });
if (!d && q.isLoading) return <MemberAppLayout><p className="p-10 text-center">Chargement…</p></MemberAppLayout>;
  if (!d && q.error) return <MemberAppLayout><div className="mx-auto max-w-3xl p-8"><h1 className="text-xl font-bold">Espace membre</h1><p className="mt-3 text-sm text-destructive">Impossible de charger vos données. {q.error instanceof Error ? q.error.message : "Vérifiez votre connexion puis réessayez."}</p><Button className="mt-4" variant="outline" onClick={() => void q.refetch()}>Réessayer</Button></div></MemberAppLayout>;
  if (!d) return <MemberAppLayout><div className="p-8 text-center text-sm text-slate-600">Aucune donnée disponible pour le moment.</div></MemberAppLayout>;
  const a = d.adhesions.find((x) => x.userId === user?.id);
  if (!a) return <MemberAppLayout><div className="border-b bg-white px-4 py-3 sm:px-6"><h1 className="text-lg font-bold">Espace Membre</h1></div><div className="container py-12 text-center"><p>Aucune adhésion n’est encore liée à ce compte.</p><div className="mt-4 flex flex-wrap justify-center gap-2"><Button asChild className="bg-accent text-accent-foreground"><Link to="/signup">Activer mon espace</Link></Button><Button asChild variant="outline"><Link to="/join">Adhérer</Link></Button></div></div></MemberAppLayout>;
  const s = situationAdhesion(a, d);
  const telechargerFicheMembre = async () => {
    setPdfEnCours(true);
    setMsg("");
    try {
      const { data: documents, error: documentsError } = await supabase.from("adhesion_documents")
        .select("document_type,object_key")
        .eq("adhesion_id", a.id);
      if (documentsError) throw new ErreurMetier(documentsError.message);
      let signatureDocument = (documents ?? []).find((document) => document.document_type === "signature_demandeur");
      if (!signatureDocument?.object_key) {
        if (!signatureMembre) throw new ErreurMetier("Veuillez signer dans la zone prévue avant de générer votre fiche.");
        const signatureBlob = await (await fetch(signatureMembre)).blob();
        const signatureFile = new File([signatureBlob], "signature-demandeur.png", { type: "image/png" });
        const objectKey = await televerserDocument(a.id, "pieces-adhesion", signatureFile);
        const { error: signatureError } = await supabase.rpc("enregistrer_signature_membre", {
          _adhesion_id: a.id,
          _object_key: objectKey,
          _file_name: signatureFile.name,
          _content_type: signatureFile.type,
        });
        if (signatureError) throw new ErreurMetier(signatureError.message);
        signatureDocument = { document_type: "signature_demandeur", object_key: objectKey };
        setSignatureEnregistree(true);
      }
      const photoDocument = (documents ?? []).find((document) => document.document_type === "photo_tuteur");
      const signatureBlob = await telechargerDocument(a.id, "pieces-adhesion", signatureDocument.object_key);
      const photoBlob = photoDocument?.object_key
        ? await telechargerDocument(a.id, "pieces-adhesion", photoDocument.object_key)
        : null;
      const { genererFicheAdhesionPdf, blobVersDataUrl } = await import("@/lib/adhesionPdf");
      const fiche = await genererFicheAdhesionPdf({
        numero: a.numero,
        formule: FORMULES[a.formule].label,
        statut: a.validationStatut ?? "en_attente",
        dateDemande: new Date(a.createdAt).toLocaleDateString("fr-FR"),
        photoDataUrl: photoBlob ? await blobVersDataUrl(photoBlob) : undefined,
        signatureDataUrl: await blobVersDataUrl(signatureBlob),
        tuteur: {
          nom: a.nom, prenoms: a.prenoms, adresse: a.adresse ?? a.commune,
          email: a.email, whatsapp: a.whatsapp, secondaire: a.telephoneSecondaire,
          typePiece: a.tuteurTypePiece, numeroPiece: a.tuteurNumeroPiece,
          departement: a.departement, paysResidence: a.paysResidence,
        },
        membres: a.membres.filter((m) => m.lien !== "Tuteur").map((m) => ({
          nomComplet: [m.prenoms, m.nom].filter(Boolean).join(" "),
          typePiece: m.typePiece, numeroPiece: m.numeroPiece, verifyUrl: "/verify/" + m.id,
        })),
        ayantDroit: {
          nomComplet: a.ayantDroitNom ?? "", filiation: a.ayantDroitFiliation,
          adresse: a.ayantDroitAdresse ?? "", whatsapp: a.ayantDroitWhatsapp ?? "",
          secondaire: a.ayantDroitSecondaire, email: a.ayantDroitEmail,
        },
      }, a.statut === "active" && a.validationStatut === "valide");
      if (!(fiche instanceof Blob) || fiche.size < 1000) throw new Error("Le PDF généré est vide ou incomplet. Réessayez.");
      const url = URL.createObjectURL(fiche);
      const lien = document.createElement("a");
      lien.href = url;
      lien.download = "Fiche-adhesion-" + a.numero + ".pdf";
      lien.type = "application/pdf";
      document.body.appendChild(lien);
      lien.click();
      lien.remove();
      // Certains navigateurs/PWA lisent le blob après le clic : ne pas le révoquer trop tôt.
      window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
      setMsg("Votre fiche PDF a été générée et téléchargée.");
    } catch (error) {
      setMsg(error instanceof TypeError ? "Le service de documents est momentanément injoignable. Réessayez." : error instanceof Error ? error.message : "Impossible de générer votre fiche PDF.");
    } finally {
      setPdfEnCours(false);
    }
  };
  const action = async (f: () => Promise<unknown>, ok = "Enregistré.") => { setMsg(""); try { await f(); setMsg(ok); raf(); } catch (x) { setMsg(x instanceof TypeError ? "Le service est momentanément injoignable. Vérifiez votre connexion et réessayez." : x instanceof ErreurMetier || x instanceof Error ? x.message : "Une erreur est survenue."); } };
  const regler = (montant: number, type: TypePaiement, lieA?: string) => action(() => payer({ montant, type, adhesionId: a.id, lieA, telephone: a.telephone }), "Paiement confirmé.");
  const enregistrerProfil = async () => {
    if (profilEnCours) return;
    setProfilEnCours(true); setMsg("");
    try {
      if (profilTelephone.replace(/\D/g, "").length < 8 || profilWhatsapp.replace(/\D/g, "").length < 8) throw new Error("Renseignez un téléphone et un WhatsApp valides.");
      if (profilSecondaire.trim() && profilSecondaire.replace(/\D/g, "").length < 8) throw new Error("Le téléphone secondaire est invalide.");
      const tuteur = a.membres.find((m) => m.lien === "Tuteur");
      if (!tuteur) throw new Error("Fiche du tuteur introuvable.");
      let photoKey: string | null = null;
      if (profilPhoto) photoKey = await televerserDocument(a.id, "pieces-adhesion", profilPhoto);
      const { error } = await supabase.rpc("modifier_profil_membre", {
        _telephone: profilTelephone.trim(), _whatsapp: profilWhatsapp.trim(),
        _telephone_secondaire: profilSecondaire.trim(), _email: profilEmail.trim(),
        _photo_key: photoKey, _photo_file_name: profilPhoto?.name ?? null,
        _photo_content_type: profilPhoto?.type ?? null,
      });
      if (error) throw new ErreurMetier(error.message);
      if (profilPhoto) setProfilPhotoApercu(URL.createObjectURL(profilPhoto));
      setProfilOuvert(false); setProfilPhoto(null); setMsg("Votre profil a été mis à jour.");
      window.dispatchEvent(new Event("garrot-profile-updated"));
      raf();
    } catch (error) {
      setMsg(error instanceof TypeError ? "Le service est momentanément injoignable. Vérifiez votre connexion et réessayez." : error instanceof Error ? error.message : "La mise à jour du profil a échoué.");
    } finally { setProfilEnCours(false); }
  };
  const carte = "rounded-2xl border bg-card p-6 space-y-3";
  const plafond = plafondPret(s.ancienneteMois);
  return (
    <MemberAppLayout><div className="border-b bg-white px-4 py-3 sm:px-6"><div className="flex flex-wrap items-center justify-between gap-3"><div><h1 className="text-xl font-bold">{({ overview: "Mon espace", adhesion: "Mon adhésion", carences: "Carences et reconstitutions", prets: "Mes prêts", deces: "Déclarer un décès", paiements: "Mes paiements", notifications: "Mes notifications" } as Record<string,string>)[activePage] || "Mon espace"}</h1><p className="mt-1 text-xs text-slate-500">{a.numero} · {a.statut === "attente_paiement" ? "Adhésion à payer" : s.retardCarences + s.retardRecons > 0 ? "En retard" : s.sits.some((x) => !x.terminees) ? "Carence en cours" : "À jour"}</p></div><div className="flex flex-wrap items-center gap-2"><Button type="button" size="sm" variant="outline" onClick={() => { setProfilTelephone(a.telephone); setProfilWhatsapp(a.whatsapp || a.telephone); setProfilSecondaire(a.telephoneSecondaire || ""); setProfilEmail(a.email || ""); setProfilPhoto(null); setProfilPhotoApercu(""); setProfilOuvert(true); void supabase.from("adhesion_documents").select("object_key").eq("adhesion_id", a.id).eq("document_type", "photo_tuteur").order("created_at", { ascending: false }).limit(1).maybeSingle().then(async ({ data, error }) => { if (error || !data?.object_key) return; const { data: blob } = await supabase.storage.from("pieces-adhesion").download(data.object_key); if (blob) setProfilPhotoApercu(URL.createObjectURL(blob)); }, () => undefined); }}>Modifier mon profil</Button>{activePage === "overview" && <Button asChild size="sm" className="bg-orange-500 text-white hover:bg-orange-600"><Link to="/me/paiements">Effectuer un paiement</Link></Button>}{activePage === "adhesion" && a.statut === "attente_paiement" && <Button type="button" size="sm" disabled={!paiementDisponible} onClick={() => regler((a.montantAdhesion ?? FORMULES[a.formule as Formule].montant), "adhesion")}>Payer</Button>}</div></div></div>
      <div className="container space-y-2 py-4">{q.error && <p role="status" className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">Certaines données n’ont pas pu être actualisées. Les dernières données disponibles restent affichées. <button type="button" className="ml-1 font-bold underline" onClick={() => void q.refetch()}>Réessayer</button></p>}{showPage("overview") && location.search.includes("welcome=1") && <section role="status" aria-live="polite" className="rounded-2xl border border-[#244b7d]/20 bg-[#f3f7fc] p-4 text-[#183858] shadow-sm sm:p-5"><p className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#b77a22]">Bienvenue dans votre espace membre</p><p className="mt-1 text-base font-bold sm:text-lg">Votre accès LE GARROT est prêt.</p><div className="mt-3 grid gap-2 sm:grid-cols-2"><div className="rounded-lg border border-[#244b7d]/10 bg-white p-3"><p className="text-[11px] text-slate-500">Identifiant membre</p><p className="mt-1 break-all text-base font-bold">{a.numero}</p></div><div className="rounded-lg border border-[#244b7d]/10 bg-white p-3"><p className="text-[11px] text-slate-500">Téléphones enregistrés</p><p className="mt-1 text-sm font-semibold">WhatsApp : {a.whatsapp || a.telephone}</p><p className="text-sm font-semibold">Secondaire : {a.telephoneSecondaire || "Non renseigné"}</p></div></div></section>}{msg && <p className="rounded-lg bg-secondary p-3 font-semibold">{msg}</p>}</div>
      {showPage("overview")&&<section className="container grid gap-3 py-3">
        <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
          <article className="rounded-xl border bg-white p-3"><p className="text-[10px] font-bold uppercase tracking-wide text-slate-500">Situation du dossier</p><p className="mt-1 text-base font-extrabold text-[#10275a]">{a.statut==="active"?"Actif":a.statut==="attente_paiement"?"À régler":a.statut}</p><p className="text-[11px] text-slate-500">{a.validationStatut==="valide"?"Adhésion validée":"Validation en cours"}</p></article>
          <article className="rounded-xl border bg-white p-3"><p className="text-[10px] font-bold uppercase tracking-wide text-slate-500">Personnes inscrites</p><p className="mt-1 text-base font-extrabold text-[#10275a]">{a.effectifTotal??a.membres.length}</p><p className="text-[11px] text-slate-500">Tuteur et sous-tuteurs</p></article>
          <article className="rounded-xl border bg-white p-3"><p className="text-[10px] font-bold uppercase tracking-wide text-slate-500">Carences restantes</p><p className="mt-1 text-base font-extrabold text-[#10275a]">{formatFCFA(s.carencesRestantes)}</p><p className="text-[11px] text-slate-500">{s.sits.filter((x)=>x.terminees).length}/{s.sits.length} personnes à jour</p></article>
          <article className="rounded-xl border bg-white p-3"><p className="text-[10px] font-bold uppercase tracking-wide text-slate-500">Montants en retard</p><p className={"mt-1 text-base font-extrabold "+(s.retardCarences+s.retardRecons>0?"text-red-700":"text-[#10275a]")}>{formatFCFA(s.retardCarences+s.retardRecons)}</p><p className="text-[11px] text-slate-500">Carences et reconstitutions</p></article>
        </div>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          <Link to="/me/adhesion" className="flex items-center justify-between rounded-xl border bg-white p-3 transition hover:border-orange-300"><span><b className="block text-sm text-[#10275a]">Mon adhésion</b><span className="text-[11px] text-slate-500">Dossier et signature</span></span><span className="text-lg text-orange-500">›</span></Link>
          <Link to="/me/carences" className="flex items-center justify-between rounded-xl border bg-white p-3 transition hover:border-orange-300"><span><b className="block text-sm text-[#10275a]">Carences</b><span className="text-[11px] text-slate-500">Échéances et reconstitutions</span></span><span className="text-lg text-orange-500">›</span></Link>
          <Link to="/me/prets" className="flex items-center justify-between rounded-xl border bg-white p-3 transition hover:border-orange-300"><span><b className="block text-sm text-[#10275a]">Mes prêts</b><span className="text-[11px] text-slate-500">{d.prets.filter((p)=>p.adhesionId===a.id).length} dossier(s)</span></span><span className="text-lg text-orange-500">›</span></Link>
          <Link to="/me/deces" className="flex items-center justify-between rounded-xl border bg-white p-3 transition hover:border-orange-300"><span><b className="block text-sm text-[#10275a]">Déclarer un décès</b><span className="text-[11px] text-slate-500">Déposer un dossier</span></span><span className="text-lg text-orange-500">›</span></Link>
        </div>
        {(s.retardCarences+s.retardRecons)>0&&<p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-900">Votre dossier présente un montant en retard de {formatFCFA(s.retardCarences+s.retardRecons)}.</p>}
      </section>}
      <div className="container space-y-3 pb-4">{showPage("notifications") && <>
        <section className="flex flex-col gap-3 rounded-2xl border bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
          <div><h2 className="font-bold text-[#10275a]">Alertes sur cet appareil</h2>{pushMsg && <p role="status" className="mt-2 text-sm font-medium text-slate-700">{pushMsg}</p>}</div>
          <Button variant="outline" onClick={async () => { setPushMsg(""); try { const result = await activerNotificationsPush(a.id); setPushMsg(result.message); } catch (error) { setPushMsg(error instanceof Error ? error.message : "Activation impossible."); } }}>Activer les alertes</Button>
        </section>
        </>}
        {showPage("notifications") && decesValides.length > 0 && <section className="rounded-2xl border bg-white p-4">
          <h2 className="font-bold">Décès validés dans la mutuelle</h2>
          
          <div className="mt-2 divide-y">{decesValides.map((deces) => <article key={deces.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
            <span><b>{deces.prenoms} {deces.nom}</b> — décès le {new Date(deces.date_deces).toLocaleDateString("fr-FR")}, validé le {new Date(deces.date_validation).toLocaleDateString("fr-FR")}</span>
            <span className="font-semibold">{deces.nombre_reconstitutions} appel(s) de reconstitution</span>
          </article>)}</div>
        </section>}
        {showPage("notifications") && notifications.length > 0 && <section className="rounded-2xl border bg-white p-4">
          <h2 className="font-bold">Notifications de la mutuelle</h2>
          <div className="mt-2 divide-y">{notifications.map((n) => <article key={n.id} className="py-3">
            <div className="flex flex-wrap items-center justify-between gap-2"><b>{n.titre}</b><span className="text-xs text-slate-500">{new Date(n.created_at).toLocaleDateString("fr-FR")}</span></div>
            <p className="mt-1 text-sm text-slate-600">{n.message}</p>
          </article>)}</div>
        </section>}
      </div>
      <div className="container grid gap-3 pb-4">
        {showPage("adhesion") && <section className={carte + " lg:grid lg:grid-cols-2 lg:items-start lg:gap-6"}><div className="space-y-2"><h2 className="text-xl font-bold">Mon dossier d’adhésion</h2><p className="text-sm text-slate-600">Identifiant : <b>{a.numero}</b></p><p className="text-sm text-slate-600">Statut : <b>{a.statut === "active" ? "Adhésion active" : a.statut === "attente_paiement" ? "En attente de paiement" : a.statut}</b></p><p className="text-sm text-slate-600">Sous-tuteurs : <b>{a.effectifTotal ?? a.membres.length}</b>, tuteur compris.</p><p className="text-sm text-slate-600">Téléphone : <b>{a.telephone}</b></p></div><div className="space-y-3 border-t pt-4 lg:border-l lg:border-t-0 lg:pl-6">
            <div><h3 className="font-semibold text-[#10275a]">Signature du demandeur</h3><p className="mt-1 text-xs text-slate-500">Signez pour compléter votre fiche d’adhésion.</p></div>
            {signatureEnregistree === false && <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3">
              <p className="text-sm font-semibold text-[#10275a]">Signature du demandeur</p>
              <SignaturePad value={signatureMembre} onChange={setSignatureMembre} />
              <p className="text-xs text-slate-500">Signez avec votre doigt sur téléphone ou avec votre souris sur ordinateur. Votre signature sera conservée dans votre dossier sécurisé.</p>
            </div>}
            {signatureEnregistree === null && <p className="text-xs text-slate-500">Vérification de votre signature…</p>}
            <Button disabled={pdfEnCours || signatureEnregistree === null || (signatureEnregistree === false && !signatureMembre)} onClick={() => void telechargerFicheMembre()}>
              {pdfEnCours ? "Préparation de la fiche…" : signatureEnregistree ? "Télécharger ma fiche PDF" : "Enregistrer ma signature et télécharger"}
            </Button>
          </div></section>}
        {showPage("carences") && <section id="carences" className={carte}><h2 className="text-xl font-bold">Carences</h2>
          <p className="rounded-lg bg-slate-50 p-3 text-sm text-slate-700">
            Solde total des carences : <b>{formatFCFA(s.carencesRestantes)}</b>.
            {s.retardCarences > 0 ? <span className="ml-1 font-semibold text-red-700">Échéances échues : {formatFCFA(s.retardCarences)}.</span> : <span className="ml-1">Aucune échéance échue à ce jour.</span>}
            <span className="ml-1">Une échéance de 2 000 FCFA par personne est prévue tous les 30 jours, pendant huit échéances.</span>
          </p>
          {a.membres.filter((m) => m.statut === "actif").map((m, i) => <p key={m.id}>{m.prenoms} {m.nom} : {s.sits[i].moisPayes}/8 échéances {s.sits[i].retardMois > 0 && <b className="text-destructive">· retard {formatFCFA(s.sits[i].montantRetard)}</b>}</p>)}
          <Button disabled={!paiementDisponible || a.statut !== "active" || s.sits.every((x) => x.moisPayes >= 8)} onClick={() => regler(carenceMensuelle(a.formule, a.effectifTotal), "carence")}>Payer une échéance ({formatFCFA(carenceMensuelle(a.formule, a.effectifTotal))})</Button>
          <div className="border-t pt-3">
            <h3 className="font-semibold">Reconstitutions à régler</h3>
            <p className={s.retardRecons > 0 ? "text-sm font-bold text-destructive" : "text-sm text-muted-foreground"}>
              {s.retardRecons > 0 ? "Montant total en attente : " + formatFCFA(s.retardRecons) + ". L’assistance reste suspendue jusqu’au règlement complet." : "Aucune reconstitution impayée."}
            </p>
            {s.retardRecons > 0 && <div className="space-y-3 rounded-xl border p-3">
              <label className="flex items-center gap-2 text-sm"><input type="radio" name="mode-reconstitution" checked={modeReconstitutions === "integral"} onChange={() => setModeReconstitutions("integral")} /> Paiement intégral — {formatFCFA(s.retardRecons)}</label>
              <label className="flex items-center gap-2 text-sm"><input type="radio" name="mode-reconstitution" checked={modeReconstitutions === "partiel"} onChange={() => setModeReconstitutions("partiel")} /> Paiement partiel</label>
              {modeReconstitutions === "partiel" && <input className="w-full rounded-lg border px-3 py-2 text-sm" type="number" min={1} max={s.retardRecons} value={montantReconstitutions} onChange={(e) => setMontantReconstitutions(e.target.value)} placeholder="Montant à régler en FCFA" />}
              <Button disabled={!paiementDisponible || (modeReconstitutions === "partiel" && (!Number.isFinite(Number(montantReconstitutions)) || Number(montantReconstitutions) <= 0 || Number(montantReconstitutions) > s.retardRecons))}>Payer les reconstitutions</Button>
            </div>}
            {s.recons.map((r) => <p key={r.id} className="border-t py-2 text-sm">Appel de reconstitution : {formatFCFA(r.montantRestant ?? r.montantParAdherent)}</p>)}
          </div>
        </section>}
        {showPage("prets") && <section id="prets" className={carte}><h2 className="text-xl font-bold">Prêts scolaires</h2>
          <p className="text-sm text-muted-foreground">Plafond actuel : {formatFCFA(plafond)}</p>
          <div className="flex gap-2"><Input type="number" aria-label="Montant" value={pret.montant} onChange={(e) => setPret({ ...pret, montant: +e.target.value })} /><Input type="number" aria-label="Mois" min={1} max={24} value={pret.mois} onChange={(e) => setPret({ ...pret, mois: +e.target.value })} /></div>
          <Input placeholder="Motif" value={pret.motif} onChange={(e) => setPret({ ...pret, motif: e.target.value })} />
          <Button disabled={plafond === 0 || pret.montant > plafond} onClick={() => action(() => demanderPret({ adhesionId: a.id, ...pret }), "Demande envoyée au bureau.")}>{plafond === 0 ? "Disponible après 8 mois de carences" : "Demander"}</Button>
          {d.prets.filter((p) => p.adhesionId === a.id).map((p) => { const r = totalRembourse(d, p.id); return <div key={p.id} className="border-t pt-2 text-sm"><p>{formatFCFA(p.montant)} sur {p.mois} mois · <b>{p.statut}</b> · remboursé {formatFCFA(r)} / reste {formatFCFA(Math.max(0, p.montant - r))}</p>
            {p.statut === "approuve" && <Button size="sm" variant="outline" disabled={!paiementDisponible} onClick={() => regler(Math.min(Math.ceil(p.montant / p.mois), p.montant - r), "remboursement_pret", p.id)}>Rembourser {formatFCFA(Math.min(Math.ceil(p.montant / p.mois), p.montant - r))}</Button>}</div>; })}
        </section>}
        {showPage("deces") && <section id="deces" className={carte}><h2 className="text-xl font-bold">Dossier décès</h2>
          <select className="w-full rounded border p-2" aria-label="Membre concerné" value={dec.membreId} onChange={(e) => setDec({ ...dec, membreId: e.target.value })}><option value="">Membre concerné</option>{a.membres.filter((m) => m.statut === "actif").map((m) => <option key={m.id} value={m.id}>{m.prenoms} {m.nom}</option>)}</select>
          <Input type="date" max={new Date().toISOString().slice(0,10)} aria-label="Date du décès" required value={dec.dateDeces} onChange={(e) => setDec({ ...dec, dateDeces: e.target.value })} />
          <Input placeholder="Déclarant" required value={dec.declarant} onChange={(e) => setDec({ ...dec, declarant: e.target.value })} />
          <Input placeholder="Téléphone du déclarant" type="tel" required value={dec.telephoneDeclarant} onChange={(e) => setDec({ ...dec, telephoneDeclarant: e.target.value })} />
          <label className="block text-sm">Pièces justificatives (certificat de décès…)<Input type="file" required multiple accept="image/*,application/pdf" onChange={(e) => setFichiers(Array.from(e.target.files ?? []))} /></label>
          <Button disabled={!dec.membreId || !dec.dateDeces || !dec.declarant.trim() || dec.telephoneDeclarant.replace(/\D/g, "").length < 8 || fichiers.length === 0} onClick={() => action(() => declarerDeces(d, { adhesionId: a.id, ...dec, fichiers }), "Dossier déposé.")}>Déposer le dossier</Button>
          {d.dossiers.filter((x) => x.adhesionId === a.id).map((x) => { const i = issueDossier(x, d); return <div key={x.id} className="border-t pt-2 text-sm">
            <p className="flex flex-wrap gap-1">{ETAPES.map((e) => <span key={e} className={`rounded-full px-2 ${ETAPES.indexOf(e) <= ETAPES.indexOf(x.etape) ? "bg-accent text-accent-foreground" : "bg-muted"}`}>{e}</span>)}{x.etape === "refuse" && <span className="rounded-full bg-destructive px-2 text-destructive-foreground">refusé</span>}</p>
            <p>{i.type === "assistance" ? `Assistance nette : ${formatFCFA(i.net)}` : i.raison}</p>
            {x.pieces.map((p) => <button key={p} className="mr-2 underline" onClick={() => ouvrirPiece(p, a.id)}>Pièce</button>)}</div>; })}
        </section>}
        {showPage("paiements") && <section id="paiements" className={carte}><h2 className="text-xl font-bold">Paiements</h2>
          {d.paiements.filter((p) => p.adhesionId === a.id).map((p) => <p key={p.id} className="text-sm">{new Date(p.date).toLocaleDateString("fr-FR")} · {p.type} · {formatFCFA(p.montant)}</p>)}
        </section>}
        {showPage("overview") && <section className="space-y-3 rounded-2xl border bg-white p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-lg font-bold text-[#10275a]">Situation de mon adhésion</h2><p className="text-sm text-slate-500">{a.numero} · {a.statut === "active" ? "Active" : a.statut === "attente_paiement" ? "En attente de paiement" : a.statut}</p></div><div className="rounded-xl bg-orange-50 px-4 py-3 text-right"><p className="text-[11px] font-semibold uppercase tracking-wide text-orange-800">Reste à régler</p><p className="text-xl font-extrabold tabular-nums text-[#10275a]">{formatFCFA(s.totalDu)}</p></div></div>
          <div className="grid gap-2 rounded-xl border border-slate-200 bg-slate-50/60 p-3 text-sm sm:grid-cols-2">
            <div className="flex justify-between gap-3"><span className="text-slate-600">Frais d’adhésion</span><b className="tabular-nums">{formatFCFA(s.adhesionRestante)}</b></div>
            <div className="flex justify-between gap-3"><span className="text-slate-600">Carences restantes</span><b className="tabular-nums">{formatFCFA(s.carencesRestantes)}</b></div>
            <div className="flex justify-between gap-3"><span className="text-slate-600">Reconstitutions</span><b className="tabular-nums">{formatFCFA(s.retardRecons)}</b></div>
            <div className="flex justify-between gap-3"><span className="text-slate-600">Prêts approuvés à rembourser</span><b className="tabular-nums">{formatFCFA(s.pretsRestants)}</b></div>
            <div className="flex justify-between gap-3 border-t border-slate-200 pt-2 sm:col-span-2"><span className="font-bold text-[#10275a]">Dont carences déjà échues</span><b className="tabular-nums text-orange-700">{formatFCFA(s.retardCarences)}</b></div>
          </div>
          <div className="grid gap-3 md:grid-cols-3">
            <div className="rounded-xl border p-4"><h3 className="text-sm font-bold">Progression des carences</h3><div className="mt-4 flex items-center gap-4"><div className="grid h-24 w-24 shrink-0 place-items-center rounded-full" style={{background:`conic-gradient(#f97316 0 ${s.sits.length ? s.sits.reduce((n,x)=>n+x.moisPayes,0)/(s.sits.length*8)*100 : 0}%, #e2e8f0 0)`}}><div className="grid h-14 w-14 place-items-center rounded-full bg-white text-center"><b className="text-lg">{s.sits.length ? Math.round(s.sits.reduce((n,x)=>n+x.moisPayes,0)/(s.sits.length*8)*100) : 0}%</b></div></div><div className="text-xs text-slate-500"><p><b className="text-slate-800">{s.sits.reduce((n,x)=>n+x.moisPayes,0)}</b> échéances réglées</p><p className="mt-1">{s.sits.length*8} au total</p></div></div></div>
            <div className="rounded-xl border p-4"><h3 className="text-sm font-bold">Montants en attente</h3><div className="mt-4 space-y-4 text-xs"><div><div className="mb-1 flex justify-between"><span>Carences</span><b>{formatFCFA(s.retardCarences)}</b></div><div className="h-2 rounded-full bg-slate-100"><div className="h-2 rounded-full bg-orange-500" style={{width:`${Math.min(100,s.retardCarences/Math.max(1,s.retardCarences+s.retardRecons)*100)}%`}}/></div></div><div><div className="mb-1 flex justify-between"><span>Reconstitutions</span><b>{formatFCFA(s.retardRecons)}</b></div><div className="h-2 rounded-full bg-slate-100"><div className="h-2 rounded-full bg-[#10275a]" style={{width:`${Math.min(100,s.retardRecons/Math.max(1,s.retardCarences+s.retardRecons)*100)}%`}}/></div></div></div></div>
            <div className="rounded-xl border p-4"><h3 className="text-sm font-bold">Historique des paiements</h3><p className="mt-4 text-2xl font-extrabold tabular-nums text-[#10275a]">{formatFCFA(d.paiements.filter(p=>p.adhesionId===a.id).reduce((n,p)=>n+p.montant,0))}</p><p className="mt-1 text-xs text-slate-500">{d.paiements.filter(p=>p.adhesionId===a.id).length} opération(s) enregistrée(s)</p><Link to="/me/paiements" className="mt-4 inline-flex text-xs font-semibold text-orange-700 hover:underline">Consulter les paiements</Link></div>
          </div>
        </section>}

      </div>
      {profilOuvert&&<div className="fixed inset-0 z-[130] grid place-items-center overflow-y-auto bg-slate-950/65 p-3 backdrop-blur-sm" role="presentation" onMouseDown={(e)=>{if(e.target===e.currentTarget&&!profilEnCours)setProfilOuvert(false);}}>
        <form role="dialog" aria-modal="true" aria-labelledby="profil-membre-title" onSubmit={(e)=>{e.preventDefault();void enregistrerProfil();}} className="w-full max-w-xl space-y-4 rounded-2xl bg-white p-5 shadow-2xl sm:p-6">
          <div className="flex items-start justify-between gap-3 border-b pb-3"><div><p className="text-[10px] font-extrabold uppercase tracking-wider text-orange-600">Espace membre</p><h2 id="profil-membre-title" className="text-xl font-extrabold text-[#10275a]">Mon profil</h2><p className="text-xs text-slate-500">Les modifications sont reportées sur votre fiche membre.</p></div><Button type="button" variant="outline" size="sm" disabled={profilEnCours} onClick={()=>setProfilOuvert(false)}>Fermer</Button></div>
          <div className="flex justify-center"><label aria-label="Modifier la photo du profil" className="relative grid h-28 w-28 cursor-pointer place-items-center overflow-hidden rounded-[26px] border-l-[5px] border-b-[5px] border-l-orange-500 border-b-orange-500 border-t-[5px] border-r-[5px] border-t-blue-600 border-r-blue-600 bg-slate-50"><input type="file" accept="image/jpeg,image/png,image/webp" className="absolute inset-0 z-10 h-full w-full cursor-pointer opacity-0" onChange={(e)=>{const file=e.target.files?.[0]??null;if(file&&file.size>10*1024*1024){setMsg("La photo ne doit pas dépasser 10 Mo.");e.currentTarget.value="";return;}setProfilPhoto(file);if(file)setProfilPhotoApercu(URL.createObjectURL(file));}}/>{profilPhotoApercu?<img src={profilPhotoApercu} alt="Aperçu de la photo du profil" className="absolute inset-0 h-full w-full object-cover"/>:<svg viewBox="0 0 24 24" aria-hidden="true" className="h-8 w-8 text-slate-400" fill="none" stroke="currentColor" strokeWidth="1.6"><path d="M4 7.5h3l1.5-2h7l1.5 2h3A1.5 1.5 0 0 1 21.5 9v9A1.5 1.5 0 0 1 20 19.5H4A1.5 1.5 0 0 1 2.5 18V9A1.5 1.5 0 0 1 4 7.5Z"/><circle cx="12" cy="13" r="3.5"/></svg>}</label></div>
          <div className="grid gap-3 sm:grid-cols-2"><div><label className="mb-1 block text-xs font-semibold text-slate-600">Téléphone principal</label><Input type="tel" required value={profilTelephone} onChange={(e)=>setProfilTelephone(e.target.value)}/></div><div><label className="mb-1 block text-xs font-semibold text-slate-600">WhatsApp</label><Input type="tel" required value={profilWhatsapp} onChange={(e)=>setProfilWhatsapp(e.target.value)}/></div><div><label className="mb-1 block text-xs font-semibold text-slate-600">Téléphone secondaire</label><Input type="tel" value={profilSecondaire} onChange={(e)=>setProfilSecondaire(e.target.value)}/></div><div><label className="mb-1 block text-xs font-semibold text-slate-600">Adresse e-mail</label><Input type="email" value={profilEmail} onChange={(e)=>setProfilEmail(e.target.value)}/></div></div>
          <div className="flex justify-end gap-2 border-t pt-3"><Button type="button" variant="outline" disabled={profilEnCours} onClick={()=>setProfilOuvert(false)}>Annuler</Button><Button type="submit" disabled={profilEnCours}>{profilEnCours?"Enregistrement…":"Enregistrer les modifications"}</Button></div>
        </form>
      </div>}
      {showPage("overview") && decesPopup.length > 0 && <div className="fixed inset-0 z-[120] grid place-items-center overflow-y-auto bg-[#071735]/75 p-3 backdrop-blur-sm" role="presentation">
        <section role="dialog" aria-modal="true" aria-labelledby="deces-popup-title" className="relative grid w-full max-w-2xl overflow-hidden rounded-2xl bg-white shadow-2xl sm:grid-cols-[.9fr_1.1fr]">
          <div className="relative min-h-[220px] bg-[#10275a] sm:min-h-[340px]">
            {decesPopup[0].photo ? <img src={decesPopup[0].photo} alt={decesPopup[0].prenoms + " " + decesPopup[0].nom} className="absolute inset-0 h-full w-full object-cover"/> : <div className="absolute inset-0 grid place-items-center text-5xl text-orange-300">✦</div>}
            <div className="absolute inset-0 bg-gradient-to-t from-[#071735]/75 via-transparent to-transparent"/>
            <p className="absolute bottom-4 left-4 text-[10px] font-extrabold uppercase tracking-[.22em] text-white/90">LE GARROT · En mémoire</p>
          </div>
          <div className="flex min-w-0 flex-col justify-center p-5 sm:p-7">
            <p className="text-[10px] font-extrabold uppercase tracking-[.2em] text-orange-600">Annonce de la mutuelle</p>
            <h2 id="deces-popup-title" className="mt-3 text-xl font-extrabold leading-tight text-[#10275a]">En mémoire de {decesPopup[0].prenoms} {decesPopup[0].nom}</h2>
            <p className="mt-3 text-sm leading-6 text-slate-600">La Mutuelle LE GARROT s’associe à la peine de la famille et de ses proches.</p>
            <p className="mt-4 text-xs font-semibold text-slate-500">Décès déclaré le {new Date(decesPopup[0].date_deces).toLocaleDateString("fr-FR")}</p>
            <button type="button" onClick={() => { try { sessionStorage.setItem("garrot-deces-vu-" + decesPopup[0].id, "1"); } catch { /* Le dialogue reste fermable sans stockage local. */ } setDecesPopup((items) => items.slice(1)); }} className="mt-6 inline-flex h-10 items-center justify-center rounded-lg bg-[#10275a] px-4 text-sm font-bold text-white transition hover:bg-[#193b78]">Fermer</button>
          </div>
        </section>
      </div>}
            {bienvenue && <div className="fixed inset-0 z-[200] grid place-items-center bg-[#061632]/90 p-4 backdrop-blur-xl" role="dialog" aria-modal="true" aria-labelledby="garrot-welcome-title">
        <section className="w-full max-w-md overflow-hidden rounded-[2rem] border border-white/20 bg-white text-center shadow-2xl">
          <div className="relative overflow-hidden bg-[#071735] px-6 py-8">
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_40%,rgba(249,115,22,.24),transparent_65%)]" />
            <video src="/816921794_1797417111897304.mp4" autoPlay muted loop playsInline preload="auto" poster="/logo-le-garrot.png" aria-label="Logo animé de LE GARROT" className="garrot-welcome-video relative mx-auto h-36 w-full max-w-[260px] object-contain" />
            <img src="/logo-le-garrot.png" alt="Logo LE GARROT" className="garrot-welcome-static relative mx-auto hidden h-36 w-full max-w-[260px] object-contain" />
          </div>
          <div className="px-6 py-7">
            <p className="text-[10px] font-extrabold uppercase tracking-[.2em] text-orange-600">LE GARROT 2.0</p>
            <h2 id="garrot-welcome-title" className="mt-3 text-2xl font-black leading-tight text-[#10275a]">Bienvenue dans votre espace membre</h2>
            <p className="mt-3 text-sm leading-6 text-slate-600">Votre adhésion a bien été enregistrée. Retrouvez ici le suivi de votre dossier et les services de la mutuelle.</p>
            <div className="mt-6 h-1.5 overflow-hidden rounded-full bg-slate-100"><div className="garrot-welcome-progress h-full origin-left rounded-full bg-orange-500" style={{ animation: "garrotWelcomeProgress 15s linear forwards" }} /></div>
            <style>{"@keyframes garrotWelcomeProgress{from{transform:scaleX(1)}to{transform:scaleX(0)}}@media(prefers-reduced-motion:reduce){.garrot-welcome-video{display:none}.garrot-welcome-static{display:block!important}.garrot-welcome-progress{animation:none!important}}"}</style>
          </div>
        </section>
      </div>}
</MemberAppLayout>);
}
