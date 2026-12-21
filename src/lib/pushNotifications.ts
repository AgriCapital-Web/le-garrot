import { supabase } from "@/integrations/supabase/client";

export type EtatPush = { autorisation: NotificationPermission | "indisponible"; pretServeur: boolean; message: string };

function vapidKeyBytes(value: string): ArrayBuffer {
  const padded = value.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - value.length % 4) % 4);
  const raw = window.atob(padded);
  const bytes = new Uint8Array(raw.length);
  for (let index = 0; index < raw.length; index++) bytes[index] = raw.charCodeAt(index);
  return bytes.buffer as ArrayBuffer;
}

export async function activerNotificationsPush(adhesionId?: string): Promise<EtatPush> {
  if (typeof window === "undefined" || !("Notification" in window) || !("serviceWorker" in navigator) || !("PushManager" in window)) {
    return { autorisation: "indisponible", pretServeur: false, message: "Les alertes de ce navigateur ne sont pas disponibles." };
  }
  const autorisation = await Notification.requestPermission();
  if (autorisation !== "granted") {
    return { autorisation, pretServeur: false, message: "Autorisez les notifications dans les paramètres du navigateur." };
  }
  try {
    const registration = await navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" });
    await registration.update().catch(() => undefined);
    await navigator.serviceWorker.ready;
    const keyResponse = await fetch("/api/push?operation=key", { cache: "no-store" });
    if (!keyResponse.ok) throw new Error("La clé de notification est indisponible.");
    const keyData = await keyResponse.json() as { publicKey?: string };
    if (!keyData.publicKey) throw new Error("La clé de notification est manquante.");
    const subscription = await registration.pushManager.getSubscription()
      ?? await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: vapidKeyBytes(keyData.publicKey) });

    const { data, error } = await supabase.auth.getSession();
    let accessToken = data.session?.access_token;
    if (error || !accessToken) {
      const refreshed = await supabase.auth.refreshSession();
      if (refreshed.error || !refreshed.data.session?.access_token) {
        throw new Error("La session ne peut pas être renouvelée sur cet appareil. Fermez puis rouvrez votre session.");
      }
      accessToken = refreshed.data.session.access_token;
    }
    const envoyerAbonnement = (token: string) => fetch("/api/push?operation=subscribe", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: "Bearer " + token },
      body: JSON.stringify({ subscription, adhesionId }),
    });
    let saved = await envoyerAbonnement(accessToken);
    if (saved.status === 401) {
      const refreshed = await supabase.auth.refreshSession();
      const refreshedToken = refreshed.data.session?.access_token;
      if (refreshed.error || !refreshedToken) throw new Error("La session ne peut pas être renouvelée. Reconnectez-vous.");
      saved = await envoyerAbonnement(refreshedToken);
    }
    if (!saved.ok) {
      const detail = await saved.json().catch(() => ({})) as { error?: string };
      throw new Error(detail.error || "L’appareil n’a pas pu être enregistré.");
    }
    return { autorisation, pretServeur: true, message: "Les alertes sont activées et cet appareil est enregistré." };
  } catch (error) {
    return { autorisation, pretServeur: false, message: error instanceof Error ? error.message : "Les alertes du navigateur n’ont pas pu être initialisées." };
  }
}
