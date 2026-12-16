import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, ArrowRight, CheckCircle2, HeartHandshake, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { neon } from "@/integrations/neon/client";

type Reponses = Record<string, string | string[]>;
const db = neon as unknown as { rpc: (fn: string, args: Record<string, unknown>) => Promise<{ error: { message?: string } | null }> };
const choix = [
  { key: "connaissance", title: "Connaissez-vous la Mutuelle d’Assistance LE GARROT ?", options: ["Oui, je la connais bien", "J’en ai déjà entendu parler", "Je la découvre aujourd’hui"] },
  { key: "statut", title: "Quelle est votre relation avec LE GARROT ?", options: ["Je suis membre", "Je ne suis pas membre", "J’ai été membre", "Je ne sais pas"] },
  { key: "information", title: "Comment trouvez-vous les informations de la mutuelle ?", options: ["WhatsApp", "Les responsables ou les membres", "Le site legarrot.ci", "Les réseaux sociaux", "Je ne reçois pas encore d’informations"] },
  { key: "numerique", title: "Avez-vous déjà utilisé les services numériques de LE GARROT 2.0 ?", options: ["Oui, régulièrement", "Oui, une ou deux fois", "Pas encore", "Je ne savais pas qu’ils existaient"] },
  { key: "attentes", title: "Qu’aimeriez-vous voir évoluer en priorité ?", options: ["Un meilleur suivi de mon adhésion", "Des informations et notifications plus régulières", "Des démarches plus simples en ligne", "Un meilleur suivi des paiements", "Plus de transparence sur les activités", "Davantage de services aux membres", "Un meilleur accompagnement et support"] },
];
export function QuestionnaireAvis() {
  const [ouvert, setOuvert] = useState(false);
  const [etape, setEtape] = useState(0);
  const [reponses, setReponses] = useState<Reponses>({});
  const [suggestion, setSuggestion] = useState("");
  const [envoi, setEnvoi] = useState(false);
  const [termine, setTermine] = useState(false);
  const [erreur, setErreur] = useState("");
  useEffect(() => {
    try { if (sessionStorage.getItem("garrot-avis-v1")) return; } catch { /* stockage de session indisponible */ }
    const timer = window.setTimeout(() => { setOuvert(true); try { sessionStorage.setItem("garrot-avis-v1", "ouvert"); } catch { /* sans blocage */ } }, 120000);
    return () => window.clearTimeout(timer);
  }, []);
  const fermer = () => { setOuvert(false); try { sessionStorage.setItem("garrot-avis-v1", "ferme"); } catch { /* sans blocage */ } };
  const courante = choix[Math.min(etape, choix.length - 1)];
  const selection = reponses[courante?.key];
  const selectionMultiple = Array.isArray(selection) ? selection : [];
  const autorise = etape === 4 ? selectionMultiple.length > 0 : Boolean(selection);
  const progression = useMemo(() => Math.round(((etape + 1) / 6) * 100), [etape]);
  const choisir = (value: string) => {
    if (etape === 4) setReponses(prev => ({ ...prev, attentes: selectionMultiple.includes(value) ? selectionMultiple.filter(x => x !== value) : [...selectionMultiple, value] }));
    else setReponses(prev => ({ ...prev, [courante.key]: value }));
  };
  const envoyer = async () => {
    setEnvoi(true); setErreur("");
    const statut = reponses.statut === "Je suis membre" ? "membre" : reponses.statut === "Je ne suis pas membre" ? "non_membre" : reponses.statut === "J’ai été membre" ? "ancien_membre" : "ne_sait_pas";
    try {
      const { error } = await db.rpc("enregistrer_avis_visiteur", { _type: statut, _reponses: { ...reponses, suggestion: suggestion.trim() }, _page: window.location.pathname });
      if (error) throw error;
      setTermine(true);
    } catch (e) { setErreur(e instanceof Error ? e.message : "Votre réponse n’a pas pu être enregistrée. Réessayez."); }
    finally { setEnvoi(false); }
  };
  if (!ouvert) return null;
  return <div className="fixed inset-0 z-[100] flex items-end justify-center bg-[#071735]/70 p-0 backdrop-blur-md sm:items-center sm:p-5" role="dialog" aria-modal="true" aria-labelledby="garrot-avis-title">
    <div className="relative max-h-[94dvh] w-full max-w-2xl overflow-y-auto rounded-t-[2rem] border border-white/40 bg-white shadow-[0_30px_100px_rgba(0,0,0,.35)] sm:rounded-[2rem]">
      <div className="absolute inset-x-0 top-0 h-1.5 bg-slate-100"><div className="h-full rounded-full bg-orange-500 transition-all duration-500" style={{ width: termine ? "100%" : progression + "%" }} /></div>
      <button type="button" onClick={fermer} aria-label="Fermer le questionnaire" className="absolute right-4 top-5 z-10 grid h-10 w-10 place-items-center rounded-full bg-slate-100 text-slate-600 transition hover:bg-slate-200"><X className="h-5 w-5" /></button>
      <div className="p-6 pt-9 sm:p-10 sm:pt-12">
        <div className="flex items-center gap-3">
          <span className="grid h-12 w-12 place-items-center rounded-2xl bg-[#10275a] text-white shadow-lg shadow-blue-950/15"><HeartHandshake className="h-6 w-6" /></span>
          <div><p className="text-[11px] font-extrabold uppercase tracking-[.2em] text-orange-600">Votre parole compte</p><p className="text-sm font-bold text-[#10275a]">LE GARROT 2.0</p></div>
        </div>
        {termine ? <div className="py-12 text-center animate-[garrot-question-in_500ms_ease_both]"><span className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-emerald-50 text-emerald-600"><CheckCircle2 className="h-9 w-9" /></span><h2 id="garrot-avis-title" className="mt-6 text-3xl font-black text-[#10275a]">Merci pour votre avis.</h2><p className="mx-auto mt-3 max-w-md leading-7 text-slate-600">Votre retour aidera le Bureau Exécutif à mieux comprendre les attentes et à faire évoluer les services de la mutuelle.</p><Button onClick={fermer} className="mt-8 h-12 bg-[#10275a] px-7 font-bold hover:bg-[#193b7e]">Terminer</Button></div> :
        <div key={etape} className="animate-[garrot-question-in_450ms_cubic-bezier(.2,.8,.2,1)_both]">
          <div className="mt-8 flex items-center justify-between text-xs font-bold text-slate-400"><span>QUESTION {etape + 1} / 6</span><span>{progression}%</span></div>
          {etape < 5 ? <>
            <h2 id="garrot-avis-title" className="mt-4 max-w-xl text-2xl font-black leading-tight text-[#10275a] sm:text-3xl">{courante.title}</h2>
            <div className={"mt-7 grid gap-3 " + (etape === 4 ? "sm:grid-cols-2" : "")}>
              {courante.options.map(option => { const actif = etape === 4 ? selectionMultiple.includes(option) : selection === option; return <button key={option} type="button" onClick={() => choisir(option)} aria-pressed={actif} className={"group flex min-h-[58px] items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-left text-sm font-semibold transition duration-300 hover:-translate-y-0.5 hover:border-orange-300 hover:shadow-md " + (actif ? "border-orange-400 bg-orange-50 text-[#10275a] shadow-sm" : "border-slate-200 bg-white text-slate-700")}><span>{option}</span><span className={"grid h-6 w-6 shrink-0 place-items-center rounded-full border transition " + (actif ? "border-orange-500 bg-orange-500 text-white" : "border-slate-300 text-transparent group-hover:border-orange-300")}>{etape === 4 ? <CheckCircle2 className="h-4 w-4" /> : <span className="h-2 w-2 rounded-full bg-current" />}</span></button>; })}
            </div>
          </> : <>
            <h2 id="garrot-avis-title" className="mt-4 max-w-xl text-2xl font-black leading-tight text-[#10275a] sm:text-3xl">Une idée, une attente ou une suggestion à partager ?</h2>
            <p className="mt-3 text-sm leading-6 text-slate-600">Cette réponse est facultative. Ne renseignez aucune donnée personnelle.</p>
            <textarea value={suggestion} onChange={e => setSuggestion(e.target.value)} maxLength={1200} rows={5} placeholder="Votre suggestion pour faire évoluer LE GARROT…" className="mt-6 w-full resize-y rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm leading-7 outline-none transition focus:border-orange-400 focus:ring-2 focus:ring-orange-100" />
          </>}
          {erreur && <p role="alert" className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-700">{erreur}</p>}
          <div className="mt-8 flex items-center justify-between gap-3 border-t border-slate-100 pt-5">
            <button type="button" onClick={() => etape === 0 ? fermer() : setEtape(v => v - 1)} className="inline-flex items-center gap-2 rounded-xl px-3 py-3 text-sm font-semibold text-slate-500 hover:bg-slate-100">{etape === 0 ? "Plus tard" : <><ArrowLeft className="h-4 w-4" /> Retour</>}</button>
            {etape === 5 ? <Button onClick={() => void envoyer()} disabled={envoi} className="h-12 bg-orange-500 px-6 font-bold text-white hover:bg-orange-600">{envoi ? "Envoi…" : "Envoyer mon avis"} <ArrowRight className="ml-2 h-4 w-4" /></Button> : <Button onClick={() => setEtape(v => v + 1)} disabled={!autorise} className="h-12 bg-[#10275a] px-6 font-bold hover:bg-[#193b7e]">Continuer <ArrowRight className="ml-2 h-4 w-4" /></Button>}
          </div>
        </div>}
        <p className="mt-6 text-center text-[11px] leading-5 text-slate-400">Questionnaire anonyme · Vos réponses servent uniquement à améliorer la vie de la mutuelle.</p>
      </div>
    </div>
  </div>;
}
