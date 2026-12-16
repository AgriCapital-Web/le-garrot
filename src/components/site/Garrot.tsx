import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { MessageCircle, Send, X, LoaderCircle } from "lucide-react";
import { CONTACTS } from "@/lib/mutuelle";

type Msg = { de: "garrot" | "moi"; texte: string; lien?: { to: string; label: string } };
const SUGG = ["Combien coûte l'adhésion ?", "Les carences", "Assistance décès", "Prêt scolaire", "Contact"];

export function Garrot() {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [sending, setSending] = useState(false);
  const [msgs, setMsgs] = useState<Msg[]>([{ de: "garrot", texte: "Bonjour, je suis Garrot, l’assistant de la mutuelle LE GARROT. Posez-moi vos questions sur l’adhésion, les carences ou les prestations." }]);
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
          messages: next.slice(1).slice(-10).map((message) => ({ role: message.de === "moi" ? "user" : "assistant", c���q�^