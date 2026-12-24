/** Normalise les noms et prénoms : majuscules latines sans signes diacritiques. */
export function nomPrenomSansAccent(value: string): string {
  return value.normalize("NFD").replace(/\p{M}/gu, "").toLocaleUpperCase("fr-FR");
}

/** Compatibilité avec les formulaires existants : les noms sont sans accents. */
export function majuscules(value: string): string {
  return nomPrenomSansAccent(value);
}

/** Détermine si un champ est destiné à un nom ou un prénom humain. */
export function estChampNomPrenom(descripteurs: string[]): boolean {
  const valeurs = descripteurs.map((v) =>
    String(v ?? "").normalize("NFD").replace(/\p{M}/gu, "").toLocaleLowerCase("fr-FR").replace(/[_-]+/g, " ").replace(/[’\x27]/g, " ").replace(/\s+/g, " ").trim()
  ).filter(Boolean);
  if (!valeurs.length) return false;
  const texte = valeurs.join(" ");
  if (/\b(utilisateur|username|identifiant|login|e mail|email|mot de passe|password|entreprise|societe|structure|organisation|projet|fichier|document|compte|role)\b/.test(texte)) {
    // Un libellé générique « Nom » ne doit jamais transformer un identifiant ou un nom d’organisation.
    if (!/\b(first name|given name|last name|family name|prenom|nom de famille|nom complet|nom du membre|nom de l adherent|nom de l adherente|nom du demandeur|nom du tuteur|nom du beneficiaire)\b/.test(texte)) return false;
  }
  if (/\b(first name|given name|last name|family name|full name|name|prenom|prenoms)\b/.test(texte)) return true;
  return valeurs.some((v) =>
    /^(nom|noms|nom complet|nom de famille)$/.test(v) ||
    /^nom (du|de la|de l) (membre|adherent|adherente|demandeur|demandeuse|tuteur|tutrice|beneficiaire|assure|assuree|responsable|parent|enfant|contact)$/.test(v)
  );
}

/** Met uniquement la première lettre de l’adresse en majuscule, sans modifier le reste. */
export function premiereLettreMajuscule(value: string): string {
  return value.replace(/^(\s*)(\p{L})/u, (_match, espaces: string, lettre: string) => espaces + lettre.toLocaleUpperCase("fr-FR"));
}

/** Normalise les identifiants techniques et adresses e-mail en minuscules. */
export function minuscules(value: string): string {
  return value.toLocaleLowerCase("en-US");
}
