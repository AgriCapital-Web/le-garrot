import { neon } from "@/integrations/neon/client";

/**
 * Vérifie le couple identifiant/téléphone côté serveur, ouvre une session
 * membre anonyme Neon, puis rattache cette session à la fiche existante.
 */
export async function ouvrirAccesMembre(numero: string, telephone: string): Promise<void> {
  const reference = numero.trim().toUpperCase();
  const phone = telephone.trim();
  const response = await fetch("/api/auth/member-login", {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ numero: reference, telephone: phone }),
    cache: "no-store",
  });
  const validation = await response.json().catch(() => ({})) as { ok?: boolean; error?: string };
  if (!response.ok || !validation.ok) {
    throw new Error(validation.error || "Identifiant membre ou numéro de téléphone incorrect.");
  }

  const before = await neon.auth.getSession();
  const nouvelleSession = !before.data.session;
  if (nouvelleSession) {
    const { error } = await neon.auth.signInAnonymously();
    if (error) throw new Error("Impossible d’ouvrir votre espace pour le moment. Réessayez.");
  }

  const { error } = await neon.rpc("lier_compte_adhesion", {
    _numero: reference,
    _telephone: phone,
  });
  if (error) {
    if (nouvelleSession) await neon.auth.signOut();
    throw new Error(error.message || "Les informations ne correspondent pas à une adhésion.");
  }
}
