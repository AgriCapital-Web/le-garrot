export type EtatPush = { autorisation: NotificationPermission | "indisponible"; pretServeur: boolean; message: string };

export async function activerNotificationsPush(): Promise<EtatPush> {
  if (typeof window === "undefined" || !("Notification" in window) || !("serviceWorker" in navigator)) {
    return { autorisation: "indisponible", pretServeur: false, message: "Ce navigateur ne prend pas en charge les notifications push." };
  }
  const autorisation = await Notification.requestPermission();
  if (autorisation !== "granted") {
    return { autorisation, pretServeur: false, message: "Autorisation de notification non accordée." };
  }
  await navigator.serviceWorker.register("/sw.js");
  return {
    autorisation,
    pretServeur: Boolean(import.meta.env.VITE_VAPID_PUBLIC_KEY),
    message: import.meta.env.VITE_VAPID_PUBLIC_KEY
      ? "Le navigateur est autorisé. L'enregistrement de l'abonnement sera finalisé avec le serveur."
      : "Le navigateur est autorisé. La clé publique push et le raccordement serveur restent à configurer.",
  };
}
