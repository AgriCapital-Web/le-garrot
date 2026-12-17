/**
 * loadImage.ts — transforme « n'importe quelle référence d'image » en octets (Uint8Array).
 * Accepte : data URL (data:image/png;base64,…), base64 brut, URL http(s) (Vercel Blob, Cloudinary, S3…),
 * chaîne hexadécimale Postgres bytea (\x89504e…), ou des octets déjà prêts.
 * Renvoie null si vide ou illisible (le PDF affiche alors « PHOTO » ou une zone de signature vide).
 */
export async function loadImage(v: unknown): Promise<Uint8Array | null> {
  try {
    if (!v) return null;
    if (v instanceof Uint8Array) return v;
    if (typeof v !== 'string') return null;
    const s = v.trim();
    const privateBlob = s.startsWith("private:");
    const imageUrl = privateBlob ? s.slice("private:".length) : s;
    if (/^https?:\/\//i.test(imageUrl)) {
      const token = privateBlob ? process.env.BLOB_READ_WRITE_TOKEN : undefined;
      const r = await fetch(imageUrl, token ? { headers: { Authorization: "Bearer " + token } } : undefined);
      return r.ok ? new Uint8Array(await r.arrayBuffer()) : null;
    }
    if (/^\\x[0-9a-f]+$/i.test(s)) {
      const hex = s.slice(2);
      const out = new Uint8Array(hex.length / 2);
      for (let i = 0; i < out.length; i++) out[i] = parseInt(hex.substr(i * 2, 2), 16);
      return out;
    }
    const bin = atob(s.replace(/^data:[^;]+;base64,/, '').replace(/\s/g, ''));
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  } catch (e) {
    console.warn('[fiche] image illisible', e);
    return null;
  }
}
