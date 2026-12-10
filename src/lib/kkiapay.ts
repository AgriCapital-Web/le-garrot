import { FunctionsHttpError } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import type { TypePaiement } from "./store";

declare global { interface Window { openKkiapayWidget?: (o: Record<string, unknown>) => void; addSuccessListener?: (cb: (r: { transactionId: string }) => void) => void; addFailedListener?: (cb: (r: unknown) => void) => void } }
let script: Promise<void> | null = null;
const charger = () => (script ??= new Promise<void>((ok, ko) => { const s = document.createElement("script"); s.src = "https://cdn.kkiapay.me/k.js"; s.onload = () => ok(); s.onerror = () => ko(new Error("Impossible de charger Kkiapay")); document.body.appendChild(s); }));

/** Ouvre le paiement Mobile Money puis fait vérifier la transaction par le serveur. */
export async function payer(p: { montant: number; type: TypePaiement; adhesionId: string; lieA?: string; telephone?: string }) {
  const [, cfg] = await Promise.all([charger(), supabase.functions.invoke("kkiapay-verify", { method: "GET" })]);
  if (!cfg.data?.publicKey) throw new Error("Paiement indisponible pour le moment.");
  const transactionId = await new Promise<string>((ok, ko) => {
    window.addSuccessListener?.((r) => ok(r.transactionId));
    window.addFailedListener?.(() => ko(new Error("Paiement annulé ou refusé.")));
    window.openKkiapayWidget!({ amount: Math.ceil(p.montant), key: cfg.data.publicKey, sandbox: cfg.data.sandbox, phone: p.telephone?.replace(/\D/g, "").slice(-10), position: "center", theme: "#F28C28" });
  });
  const { error } = await supabase.functions.invoke("kkiapay-verify", { body: { transactionId, type: p.type, adhesionId: p.adhesionId, lieA: p.lieA } });
  if (error) { const t = error instanceof FunctionsHttpError ? await error.context.text() : error.message; throw new Error(JSON.parse(t || "{}").error ?? t); }
}
