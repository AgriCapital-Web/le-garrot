import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, ArrowRight, CheckCircle2, HeartHandshake, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { DEPARTEMENTS_CI } from "@/data/departements-ci";

type Reponses = Record<string, string | string[]>;
type Question = { key: string; title: string; options: string[]; multiple?: boolean };
type Contact = { nom: string; prenoms: string; telephone: string; email: string; departement: string; consentement: boolean };
const db = supabase as unknown as { rpc: <T = unknown>(fn: string, args: Record<string, unknown>) => Promise<{ data: T | null; error: { message?: string } | null }> };
const DEVICE_KEY = "garrot-avis-device-id-v1";
const COMPLETE_KEY = "garrot-avis-complete-v2";
const NE_PLUS_AFFICHER_KEY = "garrot-avis-ne-plus-afficher-v1";
function identifiantAppareil() {
  let id = localStorage.getItem(DEVICE_KEY);
  if (!id) { id = crypto.randomUUID(); localStorage.setItem(DEVICE_KEY, id); }
  return id;
}

const questionConnaissance: Question = {
  key: "connaissance",
  title: "Connaissez-vous la Mutuelle d’Assistance LE GARROT ?",
  options: ["Oui, je la connais bien", "J’en ai déjà entendu parler", "Je la découvre aujourd’hui"],
};
const questionStatut: Question = {
  key: "statut",
  title: "Quelle est votre relation avec LE GARROT ?",
  options: ["Je suis membre", "Je ne suis pas membre"],
};

function parcoursPour(statut: string | undefined): Question[] {
  const commun = [questionConnaissance, questionStatut];
  if (statut === "Je suis membre") return [
    ...commun,
    { key: "information", title: "Par quels moyens recevez-vous les informations de la mutuelle ?", options: ["WhatsApp", "Les responsables ou les membres", "Le site legarrot.ci", "Les réseaux sociaux", "Je ne reçois pas encore assez d’informations"] },
    { key: "numerique", title: "Comment utilisez-vous les services numériques de LE GARROT 2.0 ?", options: ["Régulièrement", "De temps en temps", "Je ne les ai pas encore utilisés", "Je ne les connaissais pas"] },
    { key: "attentes_membre", title: "Quelles améliorations seraient les plus utiles dans votre espace membre ?", options: ["Suivi de mon adhésion et de mes droits", "Consultation des paiements et cotisations", "Notifications et informations", "Démarches plus simples en ligne", "Suivi des demandes d’assistance", "Échanges avec le Bureau Exécutif"], multiple: true },
  ];
  return [
    ...commun,
    { key: "decouverte", title: "Comment avez-vous découvert LE GARROT, ou comment aimeriez-vous en entendre parler ?", options: ["Par un membre ou un proche", "Par WhatsApp", "Sur les réseaux sociaux", "Sur le site legarrot.ci", "Par une rencontre ou une présentation", "Je ne connaissais pas encore la mutuelle"] },
    { key: "informations", title: "Quelles informations vous aideraient à mieux connaître la mutuelle ?", options: ["Les conditions et frais d’adhésion", "Les droits et prestations", "Le fonctionnement de l’assistance", "Les règles de cotisation", "Les démarches d’adhésion", "Les garanties et limites de la mutuelle"], multiple: true },
    { key: "interet", title: "Quels services ou informations pourraient vous intéresser ?", options: ["Une présentation claire de la mutuelle", "Un accompagnement dans les démarches", "Le suivi numérique des démarches", "Les actualités et activités", "Les services destinés aux familles"], multiple: true },
  ];
}

const nettoyerCle = (prev: Reponses, keys: string[]) => {
  const next = { ...prev };
  keys.forEach(key => { delete next[key]; });
  return next;
};

export function QuestionnaireAvis() {
  const [ouvert, setOuvert] = useState(false);
  const [etape, setEtape] = useState(0);
  const [reponses, setReponses] = useState<Reponses>({});
  const [suggestion, setSuggestion] = useState("");
  const [contact, setContact] = useState<Contact>({ nom: "", prenoms: "", telephone: "", email: "", departement: "", consentement: false });
  const [envoi, setEnvoi] = useState(false);
  const [termine, setTermine] = useState(false);
  const [erreur, setErreur] = useState("");
  const questions = useMemo(() => parcoursPour(typeof reponses.statut === "string" ? reponses.statut : undefined), [reponses.statut]);
  const derniereEtape = questions.length;

  useEffect(() => {
    let actif = true;
    let timer: number | undefined;
    const verifier = async () => {
      try {
        if (localStorage.getItem(COMPLETE_KEY) || localStorage.getItem(NE_PLUS_AFFICHER_KEY) || sessionStorage.getItem("garrot-avis-dismissed-v2")) return;
        const appareil = identifiantAppareil();
        const { data, error } = await db.rpc<boolean>("verifier_avis_appareil", { _appareil_id: appareil });
        if (!actif || error || data === true) return;
        timer = window.setTimeout(() => { if (actif) setOuvert(true); }, 30000);
      } catch {
        // Sans confirmation du contrôle anti-doublon, le questionnaire reste masqué.
      }
    };
    void verifier();
    return () => { actif = false; if (timer) window.clearTimeout(timer); };
  }, []);

  const fermer = () => {
    setOuvert(false);
    try { sessionStorage.setItem("garrot-avis-dismissed-v2", "1"); } catch { /* sans blocage */ }
  };
  const nePlusAfficher = () => {
    try {
      localStorage.setItem(NE_PLUS_AFFICHER_KEY, "1");
      setOuvert(false);
    } catch {
      setErreur("Impossible d’enregistrer votre préférence sur cet appareil. Vérifiez les paramètres de stockage du navigateur.");
    }
  };
  const courante = questions[Math.min(etape, questions.length - 1)];
  const selection = courante ? reponses[courante.key] : undefined;
  const selectionMultiple = Array.isArray(selection) ? selection : [];
  const estSuggestion = etape === derniereEtape;
  const telephoneValide = contact.telephone.replace(/[^0-9]/g, "").length >= 8 && contact.telephone.replace(/[^0-9]/g, "").length <= 15;
  const emailValide = !contact.email.trim() || (contact.email.includes("@") && contact.email.lastIndexOf(".") > contact.email.indexOf("@") + 1 && !contact.email.includes(" "));
  const autorise = estSuggestion
    ? Boolean(contact.nom.trim() && contact.prenoms.trim() && telephoneValide && contact.departement && emailValide && contact.consentement)
    : (courante?.multiple ? selectionMultiple.length > 0 : Boolean(selection));
  const progression = Math.round(((etape + 1) / (derniereEtape + 1)) * 100);

  const choisir = (value: string) => {
    if (!courante) return;
    if (courante.key === "statut") {
      setReponses(prev => {
        const next = nettoyerCle(prev, ["information", "numerique", "attentes_membre", "decouverte", "informations", "interet"]);
        return { ...next, statut: value };
      });
      return;
    }
    if (courante.multiple) {
      setReponses(prev => {
        const current = Array.isArray(prev[courante.key]) ? prev[courante.key] as string[] : [];
        return { ...prev, [courante.key]: current.includes(value) ? current.filter(x => x !== value) : [...current, value] };
      });
    } else {
      setReponses(prev => ({ ...prev, [courante.key]: value }));
    }
  };

  const envoyer = async () => {
    setEnvoi(true);
    setErreur("");
    const statut = reponses.statut === "Je suis membre" ? "membre" : "non_membre";
    try {
      const appareil = identifiantAppareil();
      const { error } = await db.rpc("enregistrer_avis_visiteur", {
        _type: statut,
        _reponses: { ...reponses, suggestion: suggestion.trim() },
        _page: window.location.pathname,
        _contact: {
          nom: contact.nom.trim(),
          prenoms: contact.prenoms.trim(),
          telephone: contact.telephone.trim(),
          email: contact.email.trim(),
          departement: contact.departement,
          consentement: contact.consentement,
        },
        _appareil_id: appareil,
      });
      if (error) throw error;
      try { localStorage.setItem(COMPLETE_KEY, "1"); } catch { /* L’empreinte serveur reste prioritaire. */ }
      setTermine(true);
    } catch (e) {
      setErreur(e instanceof Error ? e.message : "Votre réponse n’a pas pu être enregistrée. Réessayez.");
    } finally {
      setEnvoi(false);
    }
  };

  if (!ouvert) return null;
  return <div className="fixed inset-0 z-[100] flex items-end justify-center bg-[#071735]/80 p-0 backdrop-blur-lg animate-[garrot-overlay-in_650ms_ease-out_both] sm:items-center sm:p-5" role="dialog" aria-modal="true" aria-labelledby="garrot-avis-title">
    <div className="relative max-h-[94dvh] w-full max-w-2xl overflow-y-auto rounded-t-[2rem] border border-white/40 bg-white shadow-[0_30px_100px_rgba(0,0,0,.35)] animate-[garrot-dialog-in_850ms_cubic-bezier(.16,1,.3,1)_both] sm:rounded-[2rem]">
      <div className="absolute inset-x-0 top-0 h-1.5 bg-slate-100"><div className="h-full rounded-full bg-orange-500 transition-all duration-500" style={{ width: termine ? "100%" : progression + "%" }} /></div>
      <button type="button" onClick={fermer} aria-label="Fermer le questionnaire" className="absolute right-4 top-5 z-10 grid h-10 w-10 place-items-center rounded-full bg-slate-100 text-slate-600 transition hover:bg-slate-200"><X className="h-5 w-5" /></button>
      <div className="p-5 pt-9 sm:p-9 sm:pt-11">
        <div className="flex items-center gap-3">
          <span className="grid h-12 w-12 place-items-center rounded-2xl bg-[#10275a] text-white shadow-lg shadow-blue-950/15"><HeartHandshake className="h-6 w-6" /></span>
          <div><p className="text-[11px] font-extrabold uppercase tracking-[.2em] text-orange-600">Votre parole compte</p><p className="text-2xl font-black tracking-tight text-[#10275a]">LE GARROT <span className="text-orange-500">2.0</span></p></div>
        </div>
        {termine ? <div className="py-8 text-center animate-[garrot-question-in_750ms_cubic-bezier(.16,1,.3,1)_both]">
          <div className="relative mx-auto mb-7 grid h-36 w-36 place-items-center">
            <span className="absolute inset-0 rounded-full border border-orange-300/80 animate-[garrot-logo-orbit_5s_linear_infinite]" />
            <span className="absolute inset-3 rounded-full bg-orange-50 shadow-[0_0_55px_rgba(242,140,40,.22)] animate-pulse" />
            <video src="/816921794_1797417111897304.mp4" autoPlay muted loop playsInline preload="metadata" poster="/logo-le-garrot.png" aria-label="Logo animé de LE GARROT" className="relative z-10 h-28 w-48 rounded-2xl bg-[#071735] object-contain shadow-xl animate-[garrot-logo-float_3s_ease-in-out_infinite]" />
          </div>
          <span className="mx-auto grid h-10 w-10 place-items-center rounded-full bg-emerald-50 text-emerald-600"><CheckCircle2 className="h-6 w-6" /></span>
          <h2 id="garrot-avis-title" className="mt-5 text-3xl font-black text-[#10275a]">Merci pour le temps que vous avez accordé à LE GARROT.</h2>
          <p className="mx-auto mt-3 max-w-md leading-7 text-slate-600">Votre avis compte. Il aidera le Bureau Exécutif à mieux comprendre les attentes et à faire évoluer les services de la mutuelle.</p>
          <Button onClick={fermer} className="mt-7 h-12 bg-[#10275a] px-7 font-bold hover:bg-[#193b7e]">Terminer</Button>
        </div> : <div key={etape + "-" + String(reponses.statut ?? "debut")} className="animate-[garrot-question-in_400ms_cubic-bezier(.2,.8,.2,1)_both]">
          <div className="mt-6 flex items-center justify-between text-xs font-bold text-slate-400"><span>QUESTION {etape + 1} / {derniereEtape + 1}</span><span>{progression}%</span></div>
          {courante && !estSuggestion ? <>
            <h2 id="garrot-avis-title" className="mt-3 max-w-xl text-2xl font-black leading-tight text-[#10275a] sm:text-3xl">{courante.title}</h2>
            <div className={"mt-5 grid gap-2.5 " + (courante.multiple ? "sm:grid-cols-2" : "")}>
              {courante.options.map(option => {
                const actif = courante.multiple ? selectionMultiple.includes(option) : selection === option;
                return <button key={option} type="button" onClick={() => choisir(option)} aria-pressed={actif} className={"group flex min-h-[54px] items-center justify-between gap-3 rounded-xl border px-4 py-3 text-left text-sm font-semibold transition hover:border-orange-300 hover:shadow-sm " + (actif ? "border-orange-400 bg-orange-50 text-[#10275a]" : "border-slate-200 bg-white text-slate-700")}>
                  <span>{option}</span><span className={"grid h-6 w-6 shrink-0 place-items-center rounded-full border " + (actif ? "border-orange-500 bg-orange-500 text-white" : "border-slate-300 text-transparent")}>{courante.multiple ? <CheckCircle2 className="h-4 w-4" /> : <span className="h-2 w-2 rounded-full bg-current" />}</span>
                </button>;
              })}
            </div>
            {courante.multiple && <p className="mt-2 text-xs text-slate-400">Plusieurs réponses possibles.</p>}
          </> : <>
            <h2 id="garrot-avis-title" className="mt-3 max-w-xl text-2xl font-black leading-tight text-[#10275a] sm:text-3xl">Vos coordonnées</h2>
            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              <label className="space-y-1 text-xs font-semibold text-slate-700">Nom *
                <input required autoComplete="family-name" value={contact.nom} onChange={e => setContact(v => ({ ...v, nom: e.target.value }))} className="h-11 w-full rounded-lg border border-slate-200 px-3 text-sm font-normal outline-none focus:border-orange-400" />
              </label>
              <label className="space-y-1 text-xs font-semibold text-slate-700">Prénom(s) *
                <input required autoComplete="given-name" value={contact.prenoms} onChange={e => setContact(v => ({ ...v, prenoms: e.target.value }))} className="h-11 w-full rounded-lg border border-slate-200 px-3 text-sm font-normal outline-none focus:border-orange-400" />
              </label>
              <label className="space-y-1 text-xs font-semibold text-slate-700">Téléphone *
                <input required type="tel" inputMode="tel" autoComplete="tel" value={contact.telephone} onChange={e => setContact(v => ({ ...v, telephone: e.target.value }))} className="h-11 w-full rounded-lg border border-slate-200 px-3 text-sm font-normal outline-none focus:border-orange-400" />
              </label>
              <label className="space-y-1 text-xs font-semibold text-slate-700">Adresse e-mail (facultatif)
                <input type="email" autoComplete="email" value={contact.email} onChange={e => setContact(v => ({ ...v, email: e.target.value.toLowerCase() }))} className="h-11 w-full rounded-lg border border-slate-200 px-3 text-sm font-normal outline-none focus:border-orange-400" />
              </label>
              <label className="space-y-1 text-xs font-semibold text-slate-700 sm:col-span-2">Département / résidence *
                <select required value={contact.departement} onChange={e => setContact(v => ({ ...v, departement: e.target.value }))} className="h-11 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm font-normal outline-none focus:border-orange-400">
                  <option value="">Sélectionner</option>
                  {DEPARTEMENTS_CI.map(d => <option key={d} value={d}>{d}</option>)}
                  <option value="Diaspora">Diaspora</option>
                </select>
              </label>
              <label className="space-y-1 text-xs font-semibold text-slate-700 sm:col-span-2">Suggestion (facultatif)
                <textarea value={suggestion} onChange={e => setSuggestion(e.target.value)} maxLength={1200} rows={3} placeholder="Votre suggestion…" className="w-full resize-y rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm font-normal leading-6 outline-none focus:border-orange-400" />
              </label>
            </div>
            <label className="mt-3 flex items-start gap-2 text-xs leading-5 text-slate-600"><input type="checkbox" required checked={contact.consentement} onChange={e => setContact(v => ({ ...v, consentement: e.target.checked }))} className="mt-0.5 h-4 w-4 shrink-0 accent-orange-500" />J’accepte d’être recontacté(e) par LE GARROT au sujet de ses services et activités.</label>
          </>}
          {erreur && <p role="alert" className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-700">{erreur}</p>}
          <div className="mt-6 flex items-center justify-between gap-3 border-t border-slate-100 pt-4">
            <button type="button" onClick={() => etape === 0 ? fermer() : setEtape(v => v - 1)} className="inline-flex items-center gap-2 rounded-xl px-3 py-3 text-sm font-semibold text-slate-500 hover:bg-slate-100">{etape === 0 ? "Plus tard" : <><ArrowLeft className="h-4 w-4" /> Retour</>}</button>
            {estSuggestion ? <Button onClick={() => void envoyer()} disabled={envoi} className="h-12 bg-orange-500 px-6 font-bold text-white hover:bg-orange-600">{envoi ? "Envoi…" : "Envoyer mon avis"} <ArrowRight className="ml-2 h-4 w-4" /></Button> : <Button onClick={() => setEtape(v => v + 1)} disabled={!autorise} className="h-12 bg-[#10275a] px-6 font-bold hover:bg-[#193b7e]">Continuer <ArrowRight className="ml-2 h-4 w-4" /></Button>}
          </div>
        </div>}
        <div className="mt-5 flex flex-col items-center gap-2 border-t border-slate-100 pt-4">
          <p className="text-center text-[11px] leading-5 text-slate-400">Vos coordonnées sont accessibles uniquement au Bureau Exécutif autorisé.</p>
          {!termine && <button type="button" onClick={nePlusAfficher} className="rounded-lg px-3 py-2 text-xs font-semibold text-slate-500 underline decoration-slate-300 underline-offset-4 transition hover:bg-slate-50 hover:text-[#10275a]">Ne plus afficher</button>}
        </div>
      </div>
    </div>
  </div>;
}
