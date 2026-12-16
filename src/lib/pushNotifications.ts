export type EtatPush = { autorisation: NotificationPermission | "indisponible"; pretServeur: boolean; message: string };

/**
 * Active les alertes locales du navigateur. Aucun abonnement Web Push externe,
 * aucune clé VAPID et aucun fournisseur tiers ne sont nécessaires.
 * Les nouvelles notifications sont détectées pendant que l'espace reste ouvert.
 */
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
    return { autorisation, pretServeur: true, message: "Les alertes sont activées. Les nouvelles notifications apparaîtront pendant l’utilisation de votre espace LE GARROT." };
  } catch {
    return { autorisation, pretServeur: false, message: "Les alertes du navigateur n’ont pas pu être initialisées." };
  }
}
