/**
 * getFicheData.ts — LU DANS NEON, converti en « FicheData » pour le moteur PDF.
 * ────────────────────────────────────────────────────────────────────────────
 * ⚠️ C'EST LE SEUL FICHIER À ADAPTER : remplacer les noms de tables / colonnes marqués ADAPTER
 *    par les vrais. Un champ = une ligne { label, value }. Une colonne de tableau = { key, label, weight }.
 *    Le moteur (generateFicheAdhesion.ts) ne se modifie jamais.
 */
import { formatDateFr } from './generateFicheAdhesion';
import type { FicheData } from './generateFicheAdhesion';
import { loadImage } from './loadImage';

/** Fonction « sql`…` » du driver Neon (@neondatabase/serverless) — ou tout équivalent à gabarits. */
export type Sql = (strings: TemplateStringsArray, ...values: unknown[]) => Promise<any[]>;

export async function getFicheData(sql: Sql, adhesionId: string): Promise<FicheData> {
  // ADAPTER : table principale
  const [a] = await sql`select * from adhesions where id = ${adhesionId}`;
  if (!a) throw new Error(`Adhésion introuvable : ${adhesionId}`);

  // ADAPTER : personnes couvertes et ayants droit (autant de lignes que nécessaire : 1, 5, 10…)
  const covered = await sql`select * from personnes_couvertes where adhesion_id = ${adhesionId} order by created_at`;
  const beneficiaries = await sql`select * from ayants_droit where adhesion_id = ${adhesionId} order by created_at`;

  return {
    reference: a.reference, // GAR-00001, GAR-00002… (attribué à la création, voir setup.sql)
    date: a.validated_at ?? new Date(),
    sections: [
      {
        kind: 'fields',
        title: 'Adhérent principal / Tuteur',
        side: { type: 'photo', image: await loadImage(a.photo_b64) }, // ADAPTER : colonne photo (base64, URL ou data URL)
        fields: [
          { label: 'Nom', value: a.nom },
          { label: 'Prénoms', value: a.prenoms },
          { label: 'Adresse', value: a.adresse, full: true },
          { label: 'Département / Pays', value: [a.departement, a.pays].filter(Boolean).join(' — ') },
          { label: 'E-mail', value: a.email },
          { label: 'Téléphone / WhatsApp', value: a.telephone },
          { label: 'Téléphone secondaire', value: a.telephone_secondaire },
          { label: 'Pièce d’identité', value: a.piece_type },
          { label: 'Numéro de pièce', value: a.piece_numero },
        ],
      },
      {
        kind: 'table',
        title: 'Personnes couvertes',
        columns: [
          { key: 'nom', label: 'Nom et prénoms', weight: 3 },
          { key: 'piece_type', label: 'Pièce d’identité', weight: 1.4 },
          { key: 'piece_numero', label: 'N° de pièce', weight: 1.6 },
        ],
        rows: covered.map((p) => ({ nom: p.nom_prenoms, piece_type: p.piece_type, piece_numero: p.piece_numero })),
      },
      {
        kind: 'table',
        title: 'Ayants droit',
        emptyText: 'Aucun ayant droit déclaré.',
        columns: [
          { key: 'nom', label: 'Nom et prénoms', weight: 2.2 },
          { key: 'filiation', label: 'Filiation', weight: 1.2 },
          { key: 'adresse', label: 'Adresse', weight: 1.6 },
          { key: 'tel', label: 'Téléphone / WhatsApp', weight: 1.6 },
          { key: 'tel2', label: 'Tél. secondaire', weight: 1.4 },
        ],
        rows: beneficiaries.map((b) => ({
          nom: b.nom_prenoms, filiation: b.filiation, adresse: b.adresse, tel: b.telephone, tel2: b.telephone_secondaire,
        })),
      },
      {
        kind: 'fields',
        title: 'Informations de l’adhésion',
        // Le QR peut contenir plus tard une adresse de vérification publique, ex. https://monsite/verifier/GAR-00001
        side: { type: 'qr', text: `MUTUELLE-LE-GARROT|${a.reference}|${a.nom} ${a.prenoms}|${formatDateFr(a.created_at)}`, caption: a.reference },
        fields: [
          { label: 'Formule', value: a.formule },
          { label: 'Date de la demande', value: formatDateFr(a.created_at) },
        ],
      },
    ],
    signature: {
      image: await loadImage(a.signature_b64), // ADAPTER : signature dessinée à l'écran (PNG en base64)
      place: a.lieu_signature ?? a.ville,
      signedAt: a.signed_at ?? a.created_at,
    },
  };
}
