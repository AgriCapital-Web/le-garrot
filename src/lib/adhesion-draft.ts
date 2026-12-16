export type BrouillonAdhesion<Tuteur, Personne, AyantDroit> = {
  adhesionId: string;
  etape: number;
  tuteur: Tuteur;
  personnes: Personne[];
  ayantDroit: AyantDroit;
  sectionsOuvertes: number[];
  signature?: string;
  savedAt: number;
};
const DATABASE = "le-garrot-local";
const STORE = "adhesion-drafts";
const DRAFT_KEY = "public-adhesion";
let fileSaveQueue: Promise<void> = Promise.resolve();
function ouvrirBase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") { reject(new Error("Le stockage local des brouillons n’est pas disponible sur cet appareil.")); return; }
    const request = indexedDB.open(DATABASE, 1);
    request.onupgradeneeded = () => { if (!request.result.objectStoreNames.contains(STORE)) request.result.createObjectStore(STORE, { keyPath: "key" }); };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Ouverture du stockage local impossible."));
    request.onblocked = () => reject(new Error("Le stockage local est momentanément occupé."));
  });
}
export async function chargerBrouillonAdhesion<Tuteur, Personne, AyantDroit>(): Promise<BrouillonAdhesion<Tuteur, Personne, AyantDroit> | null> {
  const db = await ouvrirBase();
  try {
    return await new Promise((resolve, reject) => {
      const transaction = db.transaction(STORE, "readonly");
      const request = transaction.objectStore(STORE).get(DRAFT_KEY);
      request.onsuccess = () => {
        const record = request.result as ({ key: string } & BrouillonAdhesion<Tuteur, Personne, AyantDroit>) | undefined;
        resolve(record ? { adhesionId: record.adhesionId, etape: record.etape, tuteur: record.tuteur, personnes: record.personnes, ayantDroit: record.ayantDroit, sectionsOuvertes: record.sectionsOuvertes ?? [1], signature: record.signature ?? "", savedAt: record.savedAt } : null);
      };
      request.onerror = () => reject(request.error ?? new Error("Lecture du brouillon impossible."));
      transaction.onabort = () => reject(transaction.error ?? new Error("Lecture du brouillon interrompue."));
    });
  } finally { db.close(); }
}
export function enregistrerBrouillonAdhesion<Tuteur, Personne, AyantDroit>(brouillon: Omit<BrouillonAdhesion<Tuteur, Personne, AyantDroit>, "savedAt">): Promise<void> {
  const operation = async () => {
    const db = await ouvrirBase();
    try {
      await new Promise<void>((resolve, reject) => {
        const transaction = db.transaction(STORE, "readwrite");
        transaction.objectStore(STORE).put({ key: DRAFT_KEY, ...brouillon, savedAt: Date.now() });
        transaction.oncomplete = () => resolve();
        transaction.onerror = () => reject(transaction.error ?? new Error("Enregistrement du brouillon impossible."));
        transaction.onabort = () => reject(transaction.error ?? new Error("Enregistrement du brouillon interrompu."));
      });
    } finally { db.close(); }
  };
  // Sérialise les écritures : une sauvegarde plus ancienne ne peut pas écraser la plus récente.
  fileSaveQueue = fileSaveQueue.catch(() => undefined).then(operation);
  return fileSaveQueue;
}
export function supprimerBrouillonAdhesion(): Promise<void> {
  const operation = async () => {
    const db = await ouvrirBase();
    try {
      await new Promise<void>((resolve, reject) => {
        const transaction = db.transaction(STORE, "readwrite");
        transaction.objectStore(STORE).delete(DRAFT_KEY);
        transaction.oncomplete = () => resolve();
        transaction.onerror = () => reject(transaction.error ?? new Error("Suppression du brouillon impossible."));
        transaction.onabort = () => reject(transaction.error ?? new Error("Suppression du brouillon interrompue."));
      });
    } finally { db.close(); }
  };
  fileSaveQueue = fileSaveQueue.catch(() => undefined).then(operation);
  return fileSaveQueue;
}