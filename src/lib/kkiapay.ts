import { neon } from "@/integrations/neon/client";
import type { TypePaiement } from "./store";
declare global {
  interface Window {
    openKkiapayWidget?: (options: Record<string, unknown>) => void;
    addSuccessListener?: (callback: (result: { transactionId: string }) => void) => void;
    addFailedListener?: (callback: (result: unknown) => void) => void;
  }
}
let script: Promise<void> | null = null;
const functionUrl = import.meta.env.VITE_NEON_FUNCTION_URL as string | undefined;
const charger = () => (script ??= new Promise<void>((resolve, reject) => {
  const element = document.createElement("script");
  element.src = "https://cdn.kkiapay.me/k.js";
  element.onload = () => resolve();
  element.onerror = () => reject(new Error("Impossible de charger Kkiapay."));
  document.body.appendChild(element);
}));
async function appelServeur(path: string, body?: unknown) {
  if (!functionUrl) throw new Error("Service de paiement indisponible.");
  const { data } = await neon.auth.getSession();
  const session = data.session as (typeof data.session & { token?: string }) | null;
  const token = session?.access_token ?? session?.token;
  const response = await fetch(functionUrl + path, {
    method: body ? "POST" : "GET",
    headers: { "Content-Type": "application/json", ...(token ? { Authorization: "Bearer " + token } : {}) },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const result = await response.json() as { publicKey?: string; sandbox?: boolean; available?: boolean; error?: string };
  if (!response.ok) throw new Error(result.error ?? "Vérification du paiement impossible.");
  return result;
}
export async function verifierDisponibilitePaiement() {
  try {
    const config = await appelServeur("/kkiapay/config");
    return Boolean(config.available && config.publicKey);
  } catch {
    return false;
  }
}

/** Le paiement n'est confirmé qu'après validation serveur auprès de Kkiapay. */
export async function payer(p: { montant: number; type: TypePaiement; adhesionId: string; lieA?: string; telephone?: string }) {
  const [, config] = await Promise.all([charger(), appelServeur("/kkiapay/config")]);
  if (!config.available || !config.publicKey) throw new Error("Le paiement Mobile Money n’est pas encore configuré.");
  const transactionId = await new Promise<string>((resolve, reject) => {
    window.addSuccessListener?.((result) => resolve(result.transactionId));
    window.addFailedListener?.(() => reject(new Error("Paiement annulé ou refusé.")));
    if (!window.openKkiapayWidget || !window.addSuccessListener || !window.addFailedListener) {
      reject(new Error("Le service de paiement n’a pas pu démarrer."));
      return;
    }
    const theme = getComputedStyle(document.documentElement).getPropertyValue("--accent").trim();
    window.openKkiapayWidget({
      amount: Math.ceil(p.montant), key: config.publicKey, sandbox: config.sandbox,
      phone: p.telephone?.replace(/\D/g, ""), position: "center", theme: "hsl(" + theme + ")",
      data: JSON.stringify({ adhesionId: p.adhesionId, type: p.type, lieA: p.lieA }),
    });
  });
  await appelServeur("/kkiapay/verify", { transactionId, type: p.type, adhesionId: p.adhesionId, lieA: p.lieA });
}
