import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { MessageCircle, Send, X } from "lucide-react";
import { CONTACTS, formatFCFA } from "@/lib/mutuelle";

type Msg = { de: "garrot" | "moi"; texte: string; lien?: { to: string; label: string } };
const REPONSES: { mots: string[]; texte: string; lien?: Msg["lien"] }[] = [
  { mots: ["adhe", "inscri", "rejoind", "prix", "combien"], texte: `L'adhésion coûte ${formatFCFA(10000)} pour 1 personne ou ${formatFCFA(15000)} pour 2 personnes. La 2e personne est inscrite une semaine après la 1re.`, lien: { to: "/adhesion", label: "Adhérer maintenant" } },
  { mots: ["carence", "cotis", "mensu", "8 mois"], texte: `Les carences : ${formatFCFA(8000)} pour 2 personnes sur 8 mois, soit ${formatFCFA(1000)} par mois. Après les 8 mois, les droits à l’assistance dépendent aussi de votre régularité et des règles de la mutuelle.`, lien: { to: "/simulateur", label: "Simuler mes carences" } },
  { mots: ["deces", "décès", "assistance", "mort", "funé"], texte: `Assistance décès pour un membre à jour : 750 000 FCFA (9 mois–5 ans), 850 000 FCFA (6–9 ans), 1 000 000 FCFA (10 ans et plus). L'adhésion et les carences du remplaçant sont retenues.`, lien: { to: "/espace", label: "Déclarer un décès" } },
  { mots: ["recons"], texte: "Après les huit mois de carences, les adhérents tuteurs concernés et à jour reçoivent un message précisant le montant à reconstituer. Chaque adhérent consulte uniquement ses propres appels dans son Espace Membre ; le Bureau dispose de la vue complète." },
  { mots: ["rempla"], texte: "Si un décès survient pendant les carences, le membre est remplacé par une autre personne : pas de nouvelle adhésion, mais les carences reprennent à zéro." },
  { mots: ["pret", "prêt", "école", "scolaire", "emprunt"], texte: "Le montant du prêt évolue selon votre ancienneté et les conditions fixées par la mutuelle. Contactez le Bureau pour connaître les conditions d’accès en vigueur.", lien: { to: "/simulateur", label: "Simuler un prêt" } },
  { mots: ["noel", "noël", "jouet", "gala", "sortie", "dîner", "activ"], texte: "La mutuelle organise un Arbre de Noël tournant avec des jouets pour les enfants des adhérents tuteurs, ainsi qu’une sortie détente ou un dîner gala." },
  { mots: ["rembours"], texte: "Aucun droit n'est remboursable : ni l'adhésion, ni les carences, ni la reconstitution." },
  { mots: ["double", "deux fois"], texte: "Une même personne ne peut pas être inscrite deux fois à la mutuelle." },
  { mots: ["contact", "appel", "telephone", "téléphone", "joindre", "whatsapp"], texte: `Appelez-nous au ${CONTACTS.join(" ou ")}, ou écrivez-nous sur WhatsApp.`, lien: { to: "/contact", label: "Nous contacter" } },
  { mots: ["espace", "suivi", "compte", "connect"], texte: "Dans votre Espace Membre, suivez vos carences, vos prêts, vos remboursements et vos dossiers avec votre numéro d'adhérent et votre téléphone.", lien: { to: "/espace", label: "Ouvrir mon espace" } },
];
const SUGG = ["Combien coûte l'adhésion ?", "Les carences", "Assistance décès", "Prêt", "Contact"];
const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\\u0300-\\u036f]/g, "");

function repondre(q: string): Msg {
  const n = norm(q);
  const r = REPONSES.find((x) => x.mots.some((m) => n.includes(norm(m))));
  if (/^(bonjour|salut|bonsoir|hello)/.test(n)) return { de: "garrot", texte: "Bonjour ! Je suis Garrot. Posez-moi vos questions sur l'adhésion, les carences, l'assistance décès ou le prêt." };
  return r ? { de: "garrot", texte: r.texte, lien: r.lien } : { de: "garrot", texte: `Je n'ai pas bien compris. Essayez « adhésion », « carences », « décès » ou « prêt », ou appelez le ${CONTACTS[0]}.` };
}

export function Garrot() {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [msgs, setMsgs] = useState<Msg[]>([{ de: "garrot", texte: "Bonjour, je suis Garrot, votre assistant. Comment puis-je vous aider ?" }]);
  const messages = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const zone = messages.current;
    if (zone) zone.scrollTop = zone.scrollHeight;
  }, [msgs, open]);
  const envoyer = (t: string) => {
    const question = t.trim();
    if (!question) return;
    setMsgs((m) => [...m, { de: "moi", texte: question }, repondre(question)]);
    setQ("");
  };
  return (
    <>
      <button type="button" onClick={() => setOpen(!open)} aria-label={open ? "Fermer Garrot" : "Parler à Garrot"}
        aria-expanded={open}
        className="fixed bottom-5 right-5 z-50 flex h-14 items-center gap-2 rounded-full bg-accent px-5 font-display font-bold text-accent-foreground shadow-soft hover:bg-accent/90">
        {open ? <X /> : <MessageCircle />}<span className="hidden sm:inline">Garrot</span>
      </button>
      {open && (
        <section role="dialog" aria-label="Assistant Garrot" aria-modal="false"
          className="fixed inset-x-3 bottom-24 z-50 flex h-[min(70dvh,36rem)] min-h-0 flex-col overflow-hidden rounded-2xl border bg-card shadow-soft sm:inset-x-auto sm:right-5 sm:w-96">
          <header className="shrink-0 bg-hero p-4 text-primary-foreground">
            <p className="font-display text-lg font-bold">Garrot</p>
            <p className="text-sm text-primary-foreground/75">Assistant virtuel de la mutuelle</p>
          </header>
          <div ref={messages} className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain p-4">
            {msgs.map((m, i) => (
              <div key={i} className={`max-w-[85%] rounded-2xl px-4 py-2 text-sm ${m.de === "moi" ? "ml-auto bg-primary text-primary-foreground" : "bg-secondary"}`}>
                {m.texte}
                {m.lien && <Link to={m.lien.to} onClick={() => setOpen(false)} className="mt-2 block font-semibold text-accent">{m.lien.label} →</Link>}
              </div>
            ))}
          </div>
          <div className="flex shrink-0 gap-2 overflow-x-auto px-4 pb-2">
            {SUGG.map((s) => <button type="button" key={s} onClick={() => envoyer(s)} className="shrink-0 rounded-full border px-3 py-1 text-xs font-semibold hover:border-accent">{s}</button>)}
          </div>
          <form onSubmit={(e) => { e.preventDefault(); e.stopPropagation(); envoyer(q); }} className="flex shrink-0 gap-2 border-t p-3">
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Votre question…" aria-label="Votre question"
              autoComplete="off" enterKeyHint="send" className="min-w-0 flex-1 rounded-full border bg-background px-4 py-2 text-sm outline-none focus:border-accent" />
            <button type="submit" aria-label="Envoyer" disabled={!q.trim()} className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground disabled:opacity-50"><Send className="h-4 w-4" /></button>
          </form>
        </section>
      )}
    </>
  );
}
