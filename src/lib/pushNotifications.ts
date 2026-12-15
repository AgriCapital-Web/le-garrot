import { neon } from "@/integrations/neon/client";

export type EtatPush = { autorisation: NotificationPermission | "indisponible"; pretServeur: boolean; message: string };
type UserSession = { user?: { id?: string } };

function decoderCle(value: string): Uint8Array {
  const padded = value.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((value.length + 3) % 4);
  const raw = atob(padded);
  return Uint8Array.from(raw, (char) => char.charCodeAt(0));
}

/** Demande l'autorisation puis enregistre l'abonnement Web Push lié au compte connecté. */
export async function activerNotificationsPush(adhesionId?: string): Promise<EtatPush> {
  if (typeof window === "undefined" || !("Notification" in window) || !("serviceWorker" in navigator) || !("PushManager" in window)) {
    return { autorisation: "indisponible", pretServeur: false, message: "Ce navigateur ne prend pas en charge les notifications push." };
  }
  const autorisation = await Notification.requestPermission();
  if (autorisation !== "granted") return { autorisation, pretServeur: false, message: "Autorisation de notification non accordée." };

  const publicKey = import.meta.env.VITE_VAPID_PUBLIC_KEY as string | undefined;
  if (!publicKey) return { autorisation, pretServeur: false, message: "L’autorisation est accordée. L’activation complète attend la configuration du service push." };

  const { data: sessionData, error: sessionError } = await neon.auth.getSession();
  const session = sessionData.session as unknown as UserSession | null;
  const userId = session?.user?.id;
  if (sessionError || !userId) return { autorisation, pretServeur: false, message: "Reconnectez-vous pour associer les notifications à votre espace membre." };

  const registration = await navigator.serviceWorker.register("/sw.js");
  const ready = await navigator.serviceWorker.ready;
  let subscription = await ready.pushManager.getSubscription();
  if (!subscription) subscription = await ready.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: decoderCle(publicKey).buffer as ArrayBuffer });
  const json = subscription.toJSON();
  const endpoint = json.endpoint;
  const p256dh = json.keys?.p256dh;
  const auth = json.keys?.auth;
  if (!endpoint || !p256dh || !auth) throw new Error("L’abonnement push du navigateur est incomplet.");

  const { error } = await neon.from("push_subscriptions").upsert({
    user_id: userId,
    adhesion_id: adhesionId ?? null,
    endpoint,
    p256dh,
    auth,
    user_agent: navigator.userAgent,
    statut: "actif",
  }, { onConflict: "user_id,endpoint" });
  if (error) throw new Error("Impossible d’enregistrer cet appareil : " + error.message);

  return {
    autorisation,
    pretServeur: Boolean(registration && subscription),
    message: "Cet appareil est enregistré pour les notifications LE GARROT. L’envoi effectif dépend encore de l’activation du serveur d’envoi.",
  };
}
