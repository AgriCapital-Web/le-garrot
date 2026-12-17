/**
 * Exemples d'intégration côté React. À adapter aux pages existantes (routes d'API = celles de votre serveur).
 */
import { useRef, useState } from 'react';
import { SignaturePad, SignaturePadHandle } from './SignaturePad';

const blobToDataUrl = (b: Blob) =>
  new Promise<string>((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result as string); r.onerror = rej; r.readAsDataURL(b); });

/* ── 1. Étape « Signature » du formulaire d'inscription ─────────────────────── */
export function SignatureStep({ adhesionId, onDone }: { adhesionId: string; onDone: () => void }) {
  const pad = useRef<SignaturePadHandle>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const save = async () => {
    setError(null);
    const blob = await pad.current?.toPngBlob();
    if (!blob) { setError('Veuillez signer dans le cadre avant de continuer.'); return; }
    setSaving(true);
    // ADAPTER : route serveur qui fait  update adhesions set signature_b64 = <data URL>, signed_at = now() where id = <id>
    const r = await fetch(`/api/adhesions/${adhesionId}/signature`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ signature: await blobToDataUrl(blob) }),
    });
    setSaving(false);
    if (!r.ok) { setError("Échec de l'enregistrement de la signature."); return; }
    onDone();
  };

  return (
    <div className="space-y-3">
      <p className="text-sm">Je certifie l’exactitude des informations fournies. <b>Lu et approuvé.</b></p>
      <SignaturePad ref={pad} />
      {error && <p className="text-sm text-red-600">{error}</p>}
      <div className="flex gap-2">
        <button type="button" onClick={() => pad.current?.clear()} className="border rounded px-3 py-2">Effacer</button>
        <button type="button" onClick={save} disabled={saving} className="rounded px-3 py-2 bg-blue-700 text-white">
          {saving ? 'Enregistrement…' : 'Valider ma signature'}
        </button>
      </div>
    </div>
  );
}

/* ── 2. Bouton administrateur : ouvrir la fiche PDF ────────────────────────── */
export function FichePdfButton({ adhesionId }: { adhesionId: string }) {
  return (
    <a href={`/api/fiche/${adhesionId}`} target="_blank" rel="noreferrer" className="rounded px-3 py-2 bg-blue-700 text-white inline-block">
      Fiche d’adhésion (PDF)
    </a>
  );
}

/* ── 3. Photo : convertir en JPEG réduit avant l'envoi (WebP/HEIC ne passent pas dans le PDF) ── */
export async function photoToJpegDataUrl(file: File, maxSide = 700, quality = 0.88): Promise<string> {
  const bmp = await createImageBitmap(file);
  const s = Math.min(1, maxSide / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * s); c.height = Math.round(bmp.height * s);
  c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', quality); // à stocker dans adhesions.photo_b64
}
