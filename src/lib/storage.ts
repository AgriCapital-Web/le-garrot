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
  void bucket;
  if (!file.size || file.size > 10 * 1024 * 1024) throw new Error("Le fichier doit peser entre 1 octet et 10 Mo.");
  const extension = file.name.toLowerCase().split(".").pop();
  const contentType = file.type === "image/jpg" ? "image/jpeg" : file.type || ({
    jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp", pdf: "application/pdf",
  } as Record<string, string>)[extension ?? ""];
  if (!contentType || !["application/pdf", "image/jpeg", "image/png", "image/webp"].includes(contentType)) throw new Error("Format de fichier non accepté.");
  const { data: sessionData } = await neon.auth.getSession();
  const token = sessionData.session?.access_token;
  if (!token) throw new Error("Connexion requise pour téléverser ce document.");
  const response = await fetchAvecReessais("/api/adhesion-storage?action=upload", {
    method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + token },
    body: JSON.stringify({ adhesionId, fileName: file.name, contentType, size: file.size }),
  }, file.name);
  const result = await response.json() as { url?: string; key?: string; contentType?: string; error?: string };
  if (!response.ok || !result.url || !result.key) throw new Error(result.error || "Impossible de préparer le téléversement.");
  const upload = await fetchAvecReessais(result.url, { method: "PUT", headers: { "Content-Type": contentType }, body: file }, file.name);
  if (!upload.ok) throw new Error("Le stockage privé a refusé le fichier (HTTP " + upload.status + ").");
  return result.key;
}
async function requeteDocumentPrive(action: "download" | "member-photo", payload: Record<string, unknown>) {
  const { data } = await neon.auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new Error("Connexion requise pour accéder à ce document.");
  const response = await fetch("/api/adhesion-storage?action=" + action, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: "Bearer " + token },
    body: JSON.stringify(payload),
  });
  if (!response.ok) {
    const result = await response.clone().json().catch(() => ({})) as { error?: string };
    throw new Error(result.error || "Impossible d’accéder au document privé.");
  }
  return response;
}
export async function ouvrirDocument(adhesionId: string, bucket: "pieces-deces" | "pieces-adhesion", key: string) {
  if (key.startsWith("private:")) {
    const response = await requeteDocumentPrive("download", { adhesionId, key });
    const url = URL.createObjectURL(await response.blob());
    const opened = window.open(url, "_blank", "noopener,noreferrer");
    if (!opened) {
      const link = document.createElement("a");
      link.href = url; link.target = "_blank"; link.rel = "noopener noreferrer"; link.click();
    }
    return;
  }
  const signed = await signedRequest({ adhesionId, bucket, operation: "download", key });
  window.open(signed.url, "_blank", "noopener,noreferrer");
}

export async function chargerPhotoDecesPublique(dossierId: string): Promise<string> {
  if (!functionUrl) throw new Error("Service photo indisponible.");
  const { data } = await neon.auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new Error("Connexion requise.");
  const response = await fetch(functionUrl + "/storage/presign-death-photo", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: "Bearer " + token },
    body: JSON.stringify({ dossierId }),
  });
  const result = await response.json() as { url?: string; error?: string };
  if (!response.ok || !result.url) throw new Error(result.error || "Photo de l’annonce indisponible.");
  return result.url;
}

async function fetchAvecReessais(url: string, init: RequestInit, nomPiece: string) {
  let dernierMessage = "";
  for (let tentative = 0; tentative < 3; tentative++) {
    try {
      const response = await fetch(url, init);
      if (response.ok || (response.status !== 429 && response.status < 500)) return response;
      const detail = await response.clone().json().catch(() => null) as { error?: string } | null;
      dernierMessage = detail?.error || ("Le serveur de stockage a répondu HTTP " + response.status + ".");
    } catch (error) {
      dernierMessage = error instanceof TypeError ? "Le service de stockage est injoignable depuis cet appareil." : error instanceof Error ? error.message : "Connexion au service de stockage interrompue.";
    }
    if (tentative < 2) await new Promise((resolve) => setTimeout(resolve, 500 * (tentative + 1)));
  }
  throw new Error("Le service de stockage n’a pas pu traiter « " + nomPiece + " ». " + (dernierMessage || "Réessayez dans quelques instants."));
}

export async function televerserDocumentPublic(adhesionId: string, file: File) {
  if (!file.size) throw new Error("Le fichier « " + file.name + " » est vide.");
  if (file.size > 10 * 1024 * 1024) throw new Error("La pièce « " + file.name + " » dépasse la limite de 10 Mo.");
  const extension = file.name.toLowerCase().split(".").pop();
  const contentType = file.type === "image/jpg" ? "image/jpeg" : file.type || ({
    jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp", pdf: "application/pdf",
  } as Record<string, string>)[extension ?? ""];
  if (!contentType || !["application/pdf", "image/jpeg", "image/png", "image/webp"].includes(contentType)) {
    throw new Error("Format non accepté pour « " + file.name + " ». Utilisez JPG, PNG, WebP ou PDF.");
  }
  const response = await fetchAvecReessais("/api/adhesion-storage?action=upload", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ adhesionId, fileName: file.name, contentType, size: file.size, publicUpload: true }),
  }, file.name);
  const result = await response.json() as { url?: string; key?: string; contentType?: string; error?: string };
  if (!response.ok || !result.url || !result.key) throw new Error(result.error || "Impossible de préparer le transfert sécurisé de « " + file.name + " ».");
  const upload = await fetchAvecReessais(result.url, { method: "PUT", headers: { "Content-Type": contentType }, body: file }, file.name);
  if (!upload.ok) throw new Error("Le stockage privé a refusé « " + file.name + " » (HTTP " + upload.status + ").");
  return { key: result.key, contentType: result.contentType || contentType };
}

export async function telechargerDocument(adhesionId: string, bucket: "pieces-deces" | "pieces-adhesion", key: string): Promise<Blob> {
  if (key.startsWith("private:")) return (await requeteDocumentPrive("download", { adhesionId, key })).blob();
  const signed = await signedRequest({ adhesionId, bucket, operation: "download", key });
  const response = await fetch(signed.url!);
  if (!response.ok) throw new Error("Impossible de récupérer la photo de l’adhérent.");
  return response.blob();
}

export async function chargerFicheMembrePublique(membreId: string): Promise<{ membre: { id: string; nom: string; numero: string; telephone: string; adresse: string }; photo: string }> {
  let session = (await neon.auth.getSession()).data.session;
  let sessionAnonyme = false;
  if (!session) { const result = await neon.auth.signInAnonymously(); if (result.error || !result.data.session) throw new Error("Vérification indisponible."); session = result.data.session; sessionAnonyme = true; }
  try {
    const { data, error } = await neon.rpc("verifier_membre_public", { _membre_id: membreId });
    const membre = (Array.isArray(data) ? data[0] : data) as { id: string; nom: string; numero: string; telephone: string; adresse: string } | null;
    if (error || !membre?.id) throw new Error("Aucun adhérent vérifiable.");
    let photo = "";
    try {
      const privateResponse = await fetch("/api/adhesion-storage?action=member-photo", { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + session.access_token }, body: JSON.stringify({ memberId: membreId }) });
      if (privateResponse.ok && privateResponse.headers.get("content-type")?.startsWith("image/")) {
        photo = URL.createObjectURL(await privateResponse.blob());
      } else if (functionUrl) {
        const response = await fetch(functionUrl + "/storage/presign-member-photo", { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + session.access_token }, body: JSON.stringify({ memberId: membreId }) });
        const result = await response.json() as { url?: string; error?: string };
        if (response.ok && result.url) photo = result.url;
      }
    } catch { /* L’identification reste disponible si le service photo est momentanément indisponible. */ }
    return { membre, photo };
  } finally { if (sessionAnonyme) await neon.auth.signOut(); }
}
