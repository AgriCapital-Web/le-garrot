/** Normalisation des champs d’identité saisis dans le formulaire d’adhésion. */
export function majuscules(value: string): string {
  return value.toLocaleUpperCase("fr-FR");
}

/** Met uniquement la première lettre de l’adresse en majuscule, sans modifier le reste. */
export function premiereLettreMajuscule(value: string): string {
  return value.replace(/^(\s*)(\p{L})/u, (_match, espaces: string, lettre: string) => espaces + lettre.toLocaleUpperCase("fr-FR"));
}

/** Normalise les identifiants techniques et adresses e-mail en minuscules. */
export function minuscules(value: string): string {
  return value.toLocaleLowerCase("en-US");
}
