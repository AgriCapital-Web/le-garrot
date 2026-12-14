import { neon } from "@/integrations/neon/client";
const functionUrl = import.meta.env.VITE_NEON_FUNCTION_URL as string | undefined;

async function signedRequest(payload: Record<string, unknown>) {
  if (!functionUrl) throw new Error("Service de stockage indisponible.");
  const { data } = await neon.auth.getSession();
  const session = data.session as (typeof data.session & { token?: string }) | null;
  const token = session?.access_token ?? session?.token;
  if (!token) throw new Error("Connexion requise.");
  const response = await fetch(functionUrl + "/storage/presign", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: "Bearer " + token },
    body: JSON.stringify(payload),
  });
  const result = await response.json() as { url?: string; key?: string; method?: string; headers?: Record<string, string>; error?: string };
  if (!response.ok || !result.url) throw new Error(result.error ?? "Impossible de préparer le document.");
  return result;
}
export async function televerserDocument(adhesionId: string, bucket: "pieces-deces" | "pieces-adhesion", file: File) {
  const signed = await signedRequest({ adhesionId, bucket, operation: "upload", fileName: file.name, contentType: file.type });
  const response = await fetch(signed.url!, { method: signed.method ?? "PUT", headers: signed.headers, body: file });
  if (!response.ok) throw new Error("Le téléversement du document a échoué.");
  return signed.key!;
}
export async function ouvrirDocument(adhesionId: string, bucket: "pieces-deces" | "pieces-adhesion", key: string) {
  const signed = await signedRequest({ adhesionId, bucket, operation: "download", key });
  window.open(signed.url, "_blank", "noopener,noreferrer");
}

export async function televerserDocumentPublic(adhesionId: string, file: File) {
  if (!functionUrl) throw new Error("Service de stockage indisponible.");
  if (file.size > 10 * 1024 * 1024) throw new Error("Chaque pièce doit faire 10 Mo maximum.");
  if (!["application/pdf", "image/jpeg", "image/png", "image/webp"].includes(file.type)) throw new Error("Format de pièce non accepté.");
  const response = await fetch(functionUrl + "/storage/presign-public", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ adhesionId, fileName: file.name, contentType: file.type }),
  });
  const result = await response.json() as { url?: string; key?: string; error?: string };
  if (!response.ok || !result.url || !result.key) throw new Error(result.error ?? "Impossible de préparer la pièce.");
  const upload = await fetch(result.url, { method: "PUT", headers: { "Content-Type": file.type }, body: file });
  if (!upload.ok) throw new Error("Le téléversement d’une pièce a échoué.");
  return result.key;
}

export async function telechargerDocument(adhesionId: string, bucket: "pieces-deces" | "pieces-adhesion", key: string): Promise<Blob> {
  const signed = await signedRequest({ adhesionId, bucket, operation: "download", key });
  const response = await fetch(signed.url!);
  if (!response.ok) throw new Error("Impossible de récupérer la photo de l’adhérent.");
  return response.blob();
}

export async function chargerFicheMembrePublique(membreId: string): Promise<{ membre: { id: string; nom: string; numero: string; telephone: string; adresse: string }; photo: string }> {
  if (!functionUrl) throw new Error("Service de vérification indisponible.");
  let session = (await neon.auth.getSession()).data.session;
  let sessionAnonyme = false;
  if (!session) { const result = await neon.auth.signInAnonymously(); if (result.error || !result.data.session) throw new Error("Vérification indisponible."); session = result.data.session; sessionAnonyme = true; }
  try {
    const { data, error } = await neon.rpc("verifier_membre_public", { _membre_id: membreId });
    const membre = (Array.isArray(data) ? data[0] : data) as { id: string; nom: string; numero: string; telephone: string; adresse: string } | null;
    if (error || !membre?.id) throw new Error("Aucun adhérent vérifiable.");
    let photo = "";
    try {
      const response = await fetch(functionUrl + "/storage/presign-member-photo", { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + session.access_token }, body: JSON.stringify({ memberId: membreId }) });
      const result = await response.json() as { url?: string; error?: string };
      if (response.ok && result.url) photo = result.url;
    } catch { /* L’identification reste disponible si le service photo est momentanément indisponible. */ }
    return { membre, photo };
  } finally { if (sessionAnonyme) await neon.auth.signOut(); }
}
