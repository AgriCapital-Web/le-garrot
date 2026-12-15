import { neon } from "@/integrations/neon/client";

type MemberCredentials = { ok?: boolean; email?: string; password?: string; error?: string };
const messageAuth = (error: unknown, fallback: string) => {
  const value = error as { message?: string; status?: number } | null;
  const message = String(value?.message || "");
  if (/invalid.*(credential|password)|incorrect.*password/i.test(message)) return "L’accès sécurisé du compte doit être resynchronisé. Contactez le bureau pour rétablir votre accès.";
  if (/rate.?limit|too many/i.test(message)) return "Trop de tentatives. Patientez quelques minutes avant de réessayer.";
  return message || fallback;
};

async function verifierIdentite(numero: string, telephone: string): Promise<MemberCredentials> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 12000);
  try {
    const response = await fetch("/api/auth/member-login", {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ numero, telephone }),
      cache: "no-store",
      signal: controller.signal,
    });
    const payload = await response.json().catch(() => ({})) as MemberCredentials;
    if (!response.ok || !payload.ok || !payload.email || !payload.password) {
      throw new Error(payload.error || "Identifiant membre ou numéro de téléphone incorrect.");
    }
    return payload;
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") throw new Error("La vérification prend trop de temps. Vérifiez votre connexion puis réessayez.");
    throw error;
  } finally { window.clearTimeout(timer); }
}

/** Vérifie l'identifiant et l'un des téléphones enregistrés, puis ouvre l'espace membre. */
export async function ouvrirAccesMembre(numero: string, telephone: string): Promise<void> {
  const reference = numero.trim().toUpperCase();
  const phone = telephone.trim();
  const credentials = await verifierIdentite(reference, phone);

  let sessionResult = await neon.auth.getSession();
  const currentEmail = sessionResult.data.session?.user?.email?.toLowerCase();
  if (currentEmail && currentEmail !== credentials.email.toLowerCase()) {
    const signedOut = await neon.auth.signOut();
    if (signedOut.error) throw new Error(messageAuth(signedOut.error, "Impossible de fermer la session précédente."));
    sessionResult = await neon.auth.getSession();
  }

  if (!sessionResult.data.session) {
    let signIn = await neon.auth.signInWithPassword({ email: credentials.email, password: credentials.password });
    if (signIn.error) {
      const signUp = await neon.auth.signUp({
        email: credentials.email,
        password: credentials.password,
        options: { data: { name: "Membre LE GARROT", account_type: "adherent" } },
      });
      if (signUp.error) {
        signIn = await neon.auth.signInWithPassword({ email: credentials.email, password: credentials.password });
        if (signIn.error) throw new Error(messageAuth(signIn.error, "Connexion impossible. Vérifiez vos informations."));
      } else if (!signUp.data.session) {
        // Les comptes membres utilisent une adresse technique : leur identité a déjà
        // été vérifiée par le couple identifiant + téléphone côté serveur.
        await verifierIdentite(reference, phone);
        signIn = await neon.auth.signInWithPassword({ email: credentials.email, password: credentials.password });
        if (signIn.error) throw new Error(messageAuth(signIn.error, "Le compte membre existe mais sa session n'a pas pu être ouverte."));
      }
    }
  }

  const session = await neon.auth.getSession();
  if (!session.data.session || session.data.session.user.email?.toLowerCase() !== credentials.email.toLowerCase()) {
    throw new Error("Votre identité a été reconnue, mais la session sécurisée n’a pas été établie. Réessayez.");
  }

  const { error } = await neon.rpc("lier_compte_adhesion", { _numero: reference, _telephone: phone });
  if (error) throw new Error(messageAuth(error, "Votre espace n’a pas pu être associé. Contactez le bureau."));
}
