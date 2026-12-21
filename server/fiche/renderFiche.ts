/**
 * Génération PDF côté serveur à partir des données Supabase.
 */
import { generateFicheAdhesion } from "./generateFicheAdhesion.js";
import { getAssets } from "./fiche-assets.js";
import { getFicheData } from "./getFicheData.js";
import type { Sql } from "./getFicheData.js";

export async function renderFiche(adhesionId:string,sql:Sql,authorization?:string):Promise<{pdf:Uint8Array;reference:string}>{
 if(!sql)throw new Error("Connexion Supabase indisponible.");
 const data=await getFicheData(sql,adhesionId,authorization);
 const pdf=await generateFicheAdhesion(data,await getAssets());
 return{pdf,reference:data.reference};
}
