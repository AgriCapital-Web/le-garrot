/**
 * renderFiche.ts — point d'entrée unique côté serveur :
 *     const { pdf, reference } = await renderFiche(adhesionId);
 * Lit Neon, génère le PDF (≈ 0,3 s) et renvoie les octets. Rien n'est stocké : la fiche est toujours à jour.
 * Variable d'environnement requise : DATABASE_URL (chaîne de connexion Neon).
 */
import { neon } from '@neondatabase/serverless';
import { generateFicheAdhesion } from './generateFicheAdhesion';
import { getAssets } from './fiche-assets';
import { getFicheData } from './getFicheData';
import type { Sql } from './getFicheData';

export async function renderFiche(adhesionId: string, sqlOverride?: Sql): Promise<{ pdf: Uint8Array; reference: string }> {
  const sql: Sql = sqlOverride ?? (neon(process.env.DATABASE_URL!) as unknown as Sql);
  const data = await getFicheData(sql, adhesionId);
  const pdf = await generateFicheAdhesion(data, await getAssets());
  return { pdf, reference: data.reference };
}
