export type EtatPush = { autorisation: NotificationPermission | "indisponible"; pretServeur: boolean; message: string };

export async function activerNotificationsPush(_adhesionId?: string): Promise<EtatPush> {
  if (typeof window === "undefined" || !("Notification" in window) || !("serviceWorker" in navigator)) {
    return { autorisation: "indisponible", pretServeur: false, message: "Les alertes de ce navigateur ne sont pas disponibles." };
  }
  const autorisation = await Notification.requestPermission();
  if (autorisation !== "granted") {
    return { autorisation, pretServeur: false, message: "Autorisez les notifications dans les paramètres du navigateur." };
  }
  try {
    await navigator.serviceWorker.register("/sw.js");
    await navigator.serviceWorker.ready;
    return { autorisation, pretServeur: true, message: "Les notifications sont activées sur cet appareil." };
  } catch {
    return { autorisation, pretServeur: false, message: "Les alertes du navigateur n’ont pas pu être initialisées." };
  }
}
