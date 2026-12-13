export type CanalTelephone = "sms" | "whatsapp";

export function choisirCanalTelephone(numero: string): CanalTelephone {
  const normalise = numero.replace(/[\s().-]/g, "");
  return normalise.startsWith("+225") || normalise.startsWith("225")
    ? "sms"
    : "whatsapp";
}

export const FOURNISSEURS_NOTIFICATIONS = {
  push: { nom: "Notifications push", statut: "interface_prete" },
  senndo: { nom: "Senndo — SMS et WhatsApp appairé", statut: "identifiants_attendus" },
  brevo: { nom: "Brevo — e-mails et modèles", statut: "identifiants_attendus" },
  resend: { nom: "Resend — e-mails transactionnels", statut: "identifiants_attendus" },
} as const;

export const REGLES_NOTIFICATION = [
  "Un numéro ivoirien (+225) reçoit le message téléphonique par SMS.",
  "Un numéro international reçoit le message téléphonique par WhatsApp.",
  "Un même événement ne déclenche jamais un SMS et un WhatsApp simultanément.",
  "Les identifiants des fournisseurs restent exclusivement côté serveur.",
] as const;
