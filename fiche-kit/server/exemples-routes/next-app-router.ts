/**
 * EXEMPLE A — Next.js (App Router) : app/api/fiche/[id]/route.ts
 * Ouvrir  /api/fiche/<id>  dans le navigateur affiche / télécharge le PDF.
 */
import { renderFiche } from '@/server/fiche/renderFiche'; // ADAPTER le chemin d'import

export const runtime = 'nodejs'; // pdf-lib a besoin de Node (pas du runtime « edge »)

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  // ADAPTER : vérifier ici que l'utilisateur est administrateur / bureau (sinon renvoyer 401/403).
  // Cette route expose des données personnelles : elle ne doit JAMAIS être publique.
  const { id } = await ctx.params; // Next 14 : const { id } = ctx.params
  try {
    const { pdf, reference } = await renderFiche(id);
    return new Response(pdf, {
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `inline; filename="Fiche_Adhesion_${reference}.pdf"`,
        'Cache-Control': 'private, no-store',
      },
    });
  } catch (e) {
    return new Response(String((e as Error).message), { status: 500 });
  }
}
