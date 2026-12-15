import { neon } from "@/integrations/neon/client";

type MemberCredentials = { ok?: boolean; email?: string; password?: string; error?: string };

/** Vérifie les deux éléments connus du membre puis ouvre sa session existante. */
export async function ouvrirAccesMembre(numero: string, telephone: string): Promise<void> {
  const reference = numero.trim().toUpperCase();
  const response = await fetch("/api/auth/member-login", {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ numero: reference, telephone: telephone.trim() }),
    cache: "no-store",
  });
  const credentials = await response.json().catch(() => ({})) as MemberCredentials;
  if (!response.ok || !credentials.ok || !credentials.email || !credentials.password) {
    throw new Error(credentials.error || "Identifiant membre ou numéro de téléphone incorrect.");
  }

  const before = await neon.auth.getSession();
  const nouvelleSession = !before.data.session;
  if (nouvelleSession) {
    let connexion = await neon.auth.signInWithPassword({
      email: credentials.email,
      password: credentials.password,
    });

    if (connexion.error) {
      const inscription = await neon.auth.signUp({
        email: credentials.email,
        password: credentials.password,
        options: { data: { name: "Membre LE GARROT" } },
      });
      if (inscription.error) {
        connexion = await neon.auth.signInWithPassword({
          email: credentials.email,
          password: credentials.password,
        });
        if (connexion.error) throw new Error("Impossible d’ouvrir votre espace membre. Vérifiez vos informations ou contactez le bureau.");
      } else {
        // Le compte vient d'être créé. Revalider l'identité côté serveur
        // confirme l'adresse technique avant la première ouverture de session.
        const confirmation = await fetch("/api/auth/member-login", {
          method: "POST",
          headers: { "Content-Type": "application/json", Accept: "application/json" },
          body: JSON.stringify({ numero: reference, telephone: telephone.trim() }),
          cache: "no-store",
        });
        if (!confirmation.ok) throw new Error("La validation de votre compte n'a pas abouti. Réessayez.");
      }
    }

    const session = await neon.auth.getSession();
    if (!session.data.session) {
      const retry = await neon.auth.signInWithPassword({
        email: credentials.email,
        password: credentials.password,
      });
      if (retry.error) throw new Error("La session membre n’a pas pu être établie. Réessayez.");
    }
  }

  const { error } = await neon.rpc("lier_compte_adhesion", {
    _numero: reference,
    _telephone: telephone.trim(),
  });
  if (error) throw new Error(error.message || "Les informations ne correspondent pas à une adhésion.");
}
