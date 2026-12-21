import { formatDateFr } from "./generateFicheAdhesion.js";
import type { FicheData } from "./generateFicheAdhesion.js";
import { loadImage } from "./loadImage.js";

type NullableText = string | null | undefined;
type AdhesionRow = {
  reference: string;
  validated_at?: Date | string | null;
  valide_le?: Date | string | null;
  created_at: Date | string;
  photo_b64?: NullableText;
  ayant_droit_nom?: NullableText;
  ayant_droit_filiation?: NullableText;
  ayant_droit_adresse?: NullableText;
  ayant_droit_whatsapp?: NullableText;
  ayant_droit_secondaire?: NullableText;
  nom?: NullableText;
  prenoms?: NullableText;
  adresse?: NullableText;
  commune?: NullableText;
  departement?: NullableText;
  pays_residence?: NullableText;
  email?: NullableText;
  whatsapp?: NullableText;
  telephone?: NullableText;
  telephone_secondaire?: NullableText;
  tuteur_type_piece?: NullableText;
  tuteur_numero_piece?: NullableText;
  formule?: NullableText;
  signature_b64?: NullableText;
  signed_at?: Date | string | null;
};
type CoveredRow = { nom?: NullableText; prenoms?: NullableText; type_piece?: NullableText; numero_piece?: NullableText };
export type Sql = (strings: TemplateStringsArray, ...values: unknown[]) => Promise<Record<string, unknown>[]>;

export async function getFicheData(sql: Sql, adhesionId: string, authorization?: string): Promise<FicheData> {
  const [adhesionRow] = await sql`select * from public.adhesions where id = ${adhesionId} and archive_at is null`;
  if (!adhesionRow) throw new Error("Adhésion introuvable.");
  const a = adhesionRow as unknown as AdhesionRow;

  const coveredRows = await sql`
    select nom, prenoms, type_piece, numero_piece
    from public.membres
    where adhesion_id = ${adhesionId}
      and lien <> 'Tuteur'
      and statut not in ('remplace','retire')
      and retire_at is null
    order by inscrit_le, created_at, id
  `;
  const covered = coveredRows as CoveredRow[];
  const [photoDocument] = await sql`
    select object_key from public.adhesion_documents
    where adhesion_id = ${adhesionId} and document_type = 'photo_tuteur'
    order by created_at desc limit 1
  `;
  const [signatureDocument] = await sql`
    select object_key from public.adhesion_documents
    where adhesion_id = ${adhesionId} and document_type = 'signature_demandeur'
    order by created_at desc limit 1
  `;

  const beneficiaries = a.ayant_droit_nom ? [{
    nom_prenoms: a.ayant_droit_nom,
    filiation: a.ayant_droit_filiation,
    adresse: a.ayant_droit_adresse,
    telephone: a.ayant_droit_whatsapp,
    telephone_secondaire: a.ayant_droit_secondaire,
  }] : [];

  return {
    reference: a.reference,
    date: a.validated_at ?? a.valide_le ?? a.created_at,
    sections: [
      {
        kind: "fields",
        title: "Adhérent principal / Tuteur",
        side: { type: "photo", image: await loadImage(a.photo_b64 ?? (photoDocument?.object_key ? 'private:' + String(photoDocument.object_key) : null), authorization) },
        fields: [
          { label: "Nom", value: a.nom },
          { label: "Prénoms", value: a.prenoms },
          { label: "Adresse", value: a.adresse || a.commune, full: true },
          { label: "Département / Pays", value: [a.departement, a.pays_residence].filter(Boolean).join(" — ") },
          { label: "E-mail", value: a.email },
          { label: "Téléphone / WhatsApp", value: a.whatsapp || a.telephone },
          { label: "Téléphone secondaire", value: a.telephone_secondaire },
          { label: "Pièce d’identité", value: a.tuteur_type_piece },
          { label: "Numéro de pièce", value: a.tuteur_numero_piece },
        ],
      },
      {
        kind: "table",
        title: "Personnes couvertes",
        columns: [
          { key: "nom", label: "Nom et prénoms", weight: 3 },
          { key: "piece_type", label: "Pièce d’identité", weight: 1.4 },
          { key: "piece_numero", label: "N° de pièce", weight: 1.6 },
        ],
        rows: covered.map((p) => ({
          nom: [p.prenoms, p.nom].filter(Boolean).join(" "),
          piece_type: p.type_piece,
          piece_numero: p.numero_piece,
        })),
      },
      {
        kind: "table",
        title: "Ayants droit",
        emptyText: "Aucun ayant droit déclaré.",
        columns: [
          { key: "nom", label: "Nom et prénoms", weight: 2.2 },
          { key: "filiation", label: "Filiation", weight: 1.2 },
          { key: "adresse", label: "Adresse", weight: 1.6 },
          { key: "tel", label: "Téléphone / WhatsApp", weight: 1.6 },
          { key: "tel2", label: "Tél. secondaire", weight: 1.4 },
        ],
        rows: beneficiaries.map((b) => ({
          nom: b.nom_prenoms,
          filiation: b.filiation,
          adresse: b.adresse,
          tel: b.telephone,
          tel2: b.telephone_secondaire,
        })),
      },
      {
        kind: "fields",
        title: "Informations de l’adhésion",
        side: {
          type: "qr",
          text: `MUTUELLE-LE-GARROT|${a.reference}|${a.nom} ${a.prenoms}|${formatDateFr(a.created_at)}`,
          caption: a.reference,
        },
        fields: [
          { label: "Formule", value: a.formule },
          { label: "Date de la demande", value: formatDateFr(a.created_at) },
          { label: "Date de validation", value: formatDateFr(a.validated_at ?? a.valide_le) },
        ],
      },
    ],
    signature: {
      image: await loadImage(a.signature_b64 ?? (signatureDocument?.object_key ? 'private:' + String(signatureDocument.object_key) : null), authorization),
      place: a.commune || a.departement || a.pays_residence,
      signedAt: a.signed_at ?? a.created_at,
    },
  };
}
