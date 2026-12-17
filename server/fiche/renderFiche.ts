/**
 * renderFiche.ts — point d'entrée unique côté serveur.
 * La connexion PostgreSQL est fournie par le serveur applicatif (DATABASE_URL).
 */
import { generateFicheAdhesion } from "./generateFicheAdhesion.js";
import { getAssets } from "./fiche-assets.js";
import { getFicheData } from "./getFicheData.js";
import type { Sql } from "./getFicheData.js";

export async function renderFiche(adhesionId: string, sql: Sql): Promise<{ pdf: Uint8Array; reference: string }> {
  if (!sql) throw new Error("Connexion Neon indisponible.");
  const data = await getFicheData(sql, adhesionId);
  const pdf = await generateFicheAdhesion(data, await getAssets());
  return { pdf, reference: data.reference };
}
