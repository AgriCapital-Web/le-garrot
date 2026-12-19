import { neon } from "@/integrations/neon/client";
// Uploads are streamed through the same-origin API; the browser never dereferences a presigned URL.\nasync function envoyerDocument(adhesionId: string, file: File, token?: string) {
  if (!file.size || file.size > 10 * 1024 * 1024) throw new Error("Le fichier doit peser entre 1 octet et 10 Mo.");
  const extension = file.name.toLowerCase().split(".").pop();
  const contentType = file.type === "image/jpg" ? "image/jpeg" : file.type || ({
    jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp", pdf: "application/pdf",
  } as Record<string, string>)[extension ?? ""];
  if (!contentType || !["application/pdf", "image/jpeg", "image/png", "image/webp"].includes(contentType)) throw new Error("Format de fichier non accepté.");
  const params = new URLSearchParams({ action: "upload-file", adhesionId, fileName: file.name });
  if (!token) params.set("publicUpload", "true");
  const headers: Record<string, string> = { "Content-Type": contentType };
  if (token) headers.Authorization = "Bearer " + token;
  const response = await fetchAvecReessais("/api/adhesion-storage?" + params.toString(), {
    method: "POST", headers, body: file,
  }, file.name);
  const result = await response.json().catch(() => null) as { key?: string; contentType?: string; error?: string } | null;
  if (!response.ok || !result?.key?.startsWith("private:")) {
    throw new Error(result?.error || "Le stockage n’a pas confirmé l’enregistrement de « " + file.name + " ».");
  }
  return { key: result.key, contentType: result.contentType || contentType };
}
export async function televerserDocument(adhesionId: string, bucket: "pieces-deces" | "pieces-adhesion", file: File) {
  void bucket;
  const { data: sessionData } = await neon.auth.getSession();
  const token = sessionData.session?.access_token;
  if (!token) throw new Error("Connexion requise pour téléverser ce document.");
  const uploaded = await envoyerDocument(adhesionId, file, token);
  return uploaded.key;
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
  void bucket;
  if (!key.startsWith("private:")) throw new Error("Ce document utilise une ancienne référence de stockage qui n’est plus disponible.");
  const response = await requeteDocumentPrive("download", { adhesionId, key });
  const url = URL.createObjectURL(await response.blob());
  const opened = window.open(url, "_blank", "noopener,noreferrer");
  if (!opened) {
    const link = document.createElement("a");
    link.href = url; link.target = "_blank"; link.rel = "noopener noreferrer"; link.click();
  }
}

export async function chargerPhotoDecesPublique(dossierId: string): Promise<string> {
  let session = (await neon.auth.getSession()).data.session;
  let sessionAnonyme = false;
  if (!session) {
    const result = await neon.auth.signInAnonymously();
    if (result.error || !result.data.session) throw new Error("Vérification indisponible.");
    session = result.data.session;
    sessionAnonyme = true;
  }
  try {
    const response = await fetch("/api/adhesion-storage?action=death-photo", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: "Bearer " + session.access_token },
      body: JSON.stringify({ dossierId }),
    });
    if (!response.ok) {
      const result = await response.clone().json().catch(() => ({})) as { error?: string };
      throw new Error(result.error || "Photo de l’annonce indisponible.");
    }
    return URL.createObjectURL(await response.blob());
  } finally {
    if (sessionAnonyme) await neon.auth.signOut();
  }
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
  const uploaded = await envoyerDocument(adhesionId, file);
  return uploaded;
}

export async function telechargerDocument(adhesionId: string, bucket: "pieces-deces" | "pieces-adhesion", key: string): Promise<Blob> {
  void bucket;
  if (!key.startsWith("private:")) throw new Error("Ce document utilise une ancienne référence de stockage qui n’est plus disponible.");
  return (await requeteDocumentPrive("download", { adhesionId, key })).blob();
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
      }
    } catch { /* L’identification reste disponible si le service photo est momentanément indisponible. */ }
    return { membre, photo };
  } finally { if (sessionAnonyme) await neon.auth.signOut(); }
}
