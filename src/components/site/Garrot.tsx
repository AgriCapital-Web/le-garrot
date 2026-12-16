import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { MessageCircle, Send, X, LoaderCircle } from "lucide-react";
import { CONTACTS, FORMULES, CARENCE_MOIS, PRET, formatFCFA } from "@/lib/mutuelle";

type Msg = { de: "garrot" | "moi"; texte: string; lien?: { to: string; label: string } };
const SUGG = ["Combien coûte l'adhésion ?", "Les carences", "Reconstitutions", "Assistance décès", "Prêt scolaire", "Comment adhérer ?", "Actualités", "Contact"];

function reponseLocale(question: string): string | null {
  const q = question.toLocaleLowerCase("fr").normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  if (/bonjour|salut|bonsoir|merci/.test(q) && q.length < 45) return "Bonjour et bienvenue sur LE GARROT. Je peux vous renseigner sur les formules, les carences, l’assistance décès, les prêts et les démarches. Quelle information recherchez-vous ?";
  if (/adhesion|tarif|cout|prix|formule|combien.*payer/.test(q)) return "Voici les droits d’adhésion :\n" + Object.values(FORMULES).map(f => "• " + f.label + " : " + formatFCFA(f.montant)).join("\n") + "\nChaque personne supplémentaire au-delà de cinq personnes est facturée 5 000 FCFA. Les carences sont calculées séparément.";
  if (/carence|echeance/.test(q)) return "La période de carence comprend " + CARENCE_MOIS + " échéances espacées de 30 jours. Le montant est de 2 000 FCFA par personne et par échéance, tuteur compris. La carence n’est clôturée qu’après paiement des huit échéances dues pour toutes les personnes de l’adhésion.";
  if (/pret|scolaire|etudiant|eleve/.test(q)) return "Après les huit mois de carence, le plafond de prêt commence à " + formatFCFA(PRET.min) + ", augmente de 50 000 FCFA par année supplémentaire d’ancienneté et peut atteindre " + formatFCFA(PRET.plafond) + ". Toute demande reste soumise aux règles et à la validation du Bureau Exécutif.";
  if (/deces|assistance|remplacement|reconstitution/.test(q)) return "L’assistance décès est conditionnée à la fin des carences et à la régularité de toutes les reconstitutions exigibles. Les montants bruts prévus sont de 750 000 FCFA de 9 mois à moins de 6 ans, 850 000 FCFA de 6 à moins de 10 ans et 1 000 000 FCFA à partir de 10 ans. Le Bureau Exécutif examine et valide chaque dossier.";
  if (/reconstitution|appel de fonds/.test(q)) return "Après la carence, chaque décès validé déclenche une reconstitution de 2 000 FCFA par personne active de l’adhésion, tuteur compris. Un paiement partiel réduit le solde, mais la situation reste à régulariser tant que tout le montant exigible n’est pas payé.";
  if (/condition|eligible|a jour|suspension/.test(q)) return "Pour bénéficier de l’assistance, les huit échéances de carence doivent être achevées et intégralement réglées. Le membre doit également être à jour de ses reconstitutions exigibles. Le Bureau Exécutif valide chaque dossier.";
  if (/inscrire|inscription|adherer|rejoindre/.test(q)) return "Pour commencer une adhésion, rendez-vous sur /join. Renseignez le tuteur et les personnes à couvrir, puis suivez les étapes affichées. Le Bureau Exécutif examine ensuite le dossier.";
  if (/connexion|connecter|espace membre|mon compte|identifiant/.test(q)) return "L’Espace Membre est accessible depuis /login. Vérifiez vos identifiants et ne communiquez jamais votre mot de passe ni un code de vérification.";
  if (/contact|telephone|whatsapp|bureau/.test(q)) return "Vous pouvez joindre le Bureau Exécutif au " + CONTACTS.join(" ou au ") + ". Le premier numéro est également disponible sur WhatsApp.";
  return null;
}

export function Garrot() {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [sending, setSending] = useState(false);
  const [msgs, setMsgs] = useState<Msg[]>([{ de: "garrot", texte: "Bonjour, je suis Garrot, l’assistant de la mutuelle LE GARROT. Je peux vous renseigner sur les adhésions, les carences, les reconstitutions, les prestations et les démarches." }]);
  const messages = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const zone = messages.current;
    if (zone) zone.scrollTop = zone.scrollHeight;
  }, [msgs, open, sending]);

  const envoyer = async (value: string) => {
    const question = value.trim();
    if (!question || sending) return;
    const next = [...msgs, { de: "moi" as const, texte: question }];
    setMsgs(next);
    setQ("");
    setSending(true);
    try {
      const response = await fetch("/api/assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: next.slice(1).slice(-10).map((message) => ({ role: message.de === "moi" ? "user" : "assistant", content: message.texte })),
        }),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok || typeof payload.reply !== "string") {
        throw new Error(typeof payload.error === "string" ? payload.error : "Je ne peux pas répondre pour le moment.");
      }
      setMsgs((current) => [...current, { de: "garrot", texte: payload.reply }]);
    } catch {
      const locale = reponseLocale(question);
      setMsgs((current) => [...current, {
        de: "garrot",
        texte: locale || "Je ne peux pas traiter cette question pour le moment. Le Bureau Exécutif pourra vous confirmer cette information.",
        lien: { to: "/contact", label: "Contacter le Bureau" },
      }]);
    } finally {
      setSending(false);
    }
  };

  return (
    <>
      <button type="button" onClick={() => setOpen(!open)} aria-label={open ? "Fermer Garrot" : "Parler à Garrot"}
        aria-expanded={open}
        className="fixed bottom-[calc(1rem+env(safe-area-inset-bottom))] right-4 z-50 flex h-14 items-center gap-2 rounded-full bg-[#173b69] px-5 font-semibold text-white shadow-lg transition hover:bg-[#102b50] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6b91bd] focus-visible:ring-offset-2 sm:bottom-[calc(1.25rem+env(safe-area-inset-bottom))] sm:right-5">
        {open ? <X className="h-5 w-5" /> : <MessageCircle className="h-5 w-5" />}<span className="hidden sm:inline">Garrot</span>
      </button>
      {open && (
        <section role="dialog" aria-label="Assistant Garrot" aria-modal="false"
          className="fixed inset-x-3 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-50 flex h-[min(72dvh,38rem)] min-h-0 flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl sm:inset-x-auto sm:right-5 sm:w-[min(24rem,calc(100vw-2rem))]">
          <header className="shrink-0 bg-[#102b50] p-4 text-white">
            <div className="flex items-center justify-between gap-3">
              <div><p className="font-semibold text-lg">Garrot</p><p className="text-xs text-white/75">Assistant de la mutuelle LE GARROT</p></div>
              <span className="rounded-full border border-white/25 px-2 py-1 text-[10px] font-semibold">Moteur interne</span>
            </div>
          </header>
          <div ref={messages} aria-live="polite" aria-relevant="additions" className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain p-4">
            {msgs.map((message, index) => (
              <div key={index} className={`max-w-[88%] rounded-2xl px-4 py-3 text-sm leading-6 ${message.de === "moi" ? "ml-auto bg-[#173b69] text-white" : "bg-slate-100 text-slate-800"}`}>
                <p className="whitespace-pre-wrap break-words">{message.texte}</p>
                {message.lien && <Link to={message.lien.to} onClick={() => setOpen(false)} className="mt-2 inline-flex font-semibold text-[#1e5a98] underline underline-offset-2">{message.lien.label}</Link>}
              </div>
            ))}
            {sending && <div className="flex items-center gap-2 text-sm text-slate-500" role="status"><LoaderCircle className="h-4 w-4 animate-spin" />Garrot prépare une réponse…</div>}
          </div>
          <div className="flex shrink-0 gap-2 overflow-x-auto px-3 pb-2">
            {SUGG.map((suggestion) => <button type="button" key={suggestion} disabled={sending} onClick={() => void envoyer(suggestion)} className="shrink-0 rounded-full border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:border-[#7896b9] disabled:opacity-50">{suggestion}</button>)}
          </div>
          <form onSubmit={(event) => { event.preventDefault(); void envoyer(q); }} className="flex shrink-0 gap-2 border-t border-slate-200 p-3">
            <input value={q} onChange={(event) => setQ(event.target.value)} placeholder="Votre question…" aria-label="Votre question"
              autoComplete="off" enterKeyHint="send" disabled={sending} className="min-w-0 flex-1 rounded-full border border-slate-200 bg-white px-4 py-2.5 text-sm text-slate-900 outline-none transition focus:border-[#557da8] focus:ring-2 focus:ring-[#dce8f4] disabled:bg-slate-50" />
            <button type="submit" aria-label="Envoyer" disabled={!q.trim() || sending} className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-[#173b69] text-white transition hover:bg-[#102b50] disabled:opacity-50"><Send className="h-4 w-4" /></button>
          </form>
          <p className="shrink-0 px-4 pb-2 text-[10px] text-slate-400">Pour une décision sur votre dossier, contactez le Bureau : {CONTACTS[0]}.</p>
        </section>
      )}
    </>
  );
}
