/**
 * renderFiche.ts — point d'entrée unique côté serveur.
 * La connexion PostgreSQL est fournie par le serveur applicatif (DATABASE_URL).
 */
import { generateFicheAdhesion } from "./generateFicheAdhesion";
import { getAssets } from "./fiche-assets";
import { getFicheData } from "./getFicheData";
import type { Sql } from "./getFicheData";

export async function renderFiche(adhesionId: string, sql: Sql): Promise<{ pdf: Uint8Array; reference: string }> {
  if (!sql) throw new Error("Connexion Neon indisponible.");
  const data = await getFicheData(sql, adhesionId);
  const pdf = await generateFicheAdhesion(data, await getAssets());
  return { pdf, reference: data.reference };
}
