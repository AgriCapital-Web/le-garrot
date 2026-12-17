/**
 * EXEMPLE B — Express / Node classique (ou Vercel function, Render, Railway…)
 */
import express from 'express';
import { renderFiche } from './server/fiche/renderFiche'; // ADAPTER le chemin d'import

const app = express();

// ADAPTER : votre vrai contrôle d'accès administrateur / bureau
function requireAdmin(_req: express.Request, _res: express.Response, next: express.NextFunction) {
  next();
}

app.get('/api/fiche/:id', requireAdmin, async (req, res) => {
  try {
    const { pdf, reference } = await renderFiche(req.params.id);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `inline; filename="Fiche_Adhesion_${reference}.pdf"`);
    res.setHeader('Cache-Control', 'private, no-store');
    res.send(Buffer.from(pdf));
  } catch (e) {
    res.status(500).send(String((e as Error).message));
  }
});

// Réception de la signature dessinée à l'écran : le navigateur envoie { signature: "data:image/png;base64,…" }
app.post('/api/adhesions/:id/signature', express.json({ limit: '2mb' }), async (req, res) => {
  // ADAPTER : update adhesions set signature_b64 = $1, signed_at = now() where id = $2
  res.json({ ok: true });
});
