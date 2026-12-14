const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function resolveAccountEmail(identifier: string): Promise<string> {
  const value = identifier.trim().toLowerCase();
  if (!value) throw new Error("Saisissez votre nom d’utilisateur ou votre adresse e-mail.");
  if (EMAIL_RE.test(value)) return value;

  const response = await fetch("/api/auth/resolve-identifier", {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ identifier: value }),
    cache: "no-store",
  });
  const result = await response.json().catch(() => ({})) as { email?: string; error?: string };
  if (!response.ok || !result.email) {
    throw new Error(result.error || "Identifiant ou mot de passe incorrect.");
  }
  return result.email.toLowerCase();
}
