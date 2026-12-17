import type { Data } from "@/lib/store";

type ExportKind = "adhesions" | "membres" | "paiements" | "dossiers" | "prets" | "reconstitutions" | "relances";

const colonnes: Record<ExportKind, { nom: string; lignes: (data: Data) => Record<string, unknown>[] }> = {
  adhesions: { nom: "adhesions", lignes: (d) => d.adhesions.map((a) => ({
    reference: a.numero, statut: a.statut, validation: a.validationStatut, nom: a.nom, prenoms: a.prenoms,
    telephone: a.telephone, whatsapp: a.whatsapp, email: a.email, adresse: a.adresse, commune: a.commune,
    residence: a.residenceType, departement: a.departement, pays: a.paysResidence, formule: a.formule,
    effectif_total: a.effectifTotal, montant_adhesion: a.montantAdhesion, montant_carences: a.montantCarences,
    ayant_droit: a.ayantDroitNom, filiation: a.ayantDroitFiliation, ayant_droit_telephone: a.ayantDroitWhatsapp,
    cree_le: a.createdAt,
  })) },
  membres: { nom: "tuteurs", lignes: (d) => d.adhesions.flatMap((a) => a.membres.filter((m) => m.lien === "Tuteur" && m.statut !== "retire").map((m) => ({
    reference_adhesion: a.numero, membre_id: m.id, nom: m.nom, prenoms: m.prenoms, lien: m.lien,
    statut: m.statut, type_piece: m.typePiece, numero_piece: m.numeroPiece, carences_payees: m.carencesPayees,
    carence_debut: m.carenceDebut, inscrit_le: m.inscritLe, motif_retrait: m.motifRetrait,
  }))) },
  paiements: { nom: "paiements", lignes: (d) => d.paiements.map((p) => ({
    paiement_id: p.id, reference_adhesion: d.adhesions.find((a) => a.id === p.adhesionId)?.numero,
    type: p.type, montant_fcfa: p.montant, reference_transaction: p.ref, lie_a: p.lieA, date: p.date,
  })) },
  dossiers: { nom: "dossiers_deces", lignes: (d) => d.dossiers.map((x) => ({
    dossier_id: x.id, reference_adhesion: d.adhesions.find((a) => a.id === x.adhesionId)?.numero,
    membre_id: x.membreId, date_deces: x.dateDeces, declarant: x.declarant,
    telephone_declarant: x.telephoneDeclarant, etape: x.etape, nombre_pieces: x.pieces.length,
    commentaire: x.commentaire, cree_le: x.createdAt, historique: JSON.stringify(x.historique),
  })) },
  prets: { nom: "prets", lignes: (d) => d.prets.map((p) => ({
    pret_id: p.id, reference_adhesion: d.adhesions.find((a) => a.id === p.adhesionId)?.numero,
    montant_fcfa: p.montant, duree_mois: p.mois, motif: p.motif, statut: p.statut, cree_le: p.createdAt,
  })) },
  reconstitutions: { nom: "reconstitutions", lignes: (d) => d.reconstitutions.map((r) => ({
    reconstitution_id: r.id, reference_adhesion: d.adhesions.find((a) => a.id === r.adhesionId)?.numero,
    dossier_id: r.dossierId, montant_par_adherent_fcfa: r.montantParAdherent, cree_le: r.createdAt,
  })) },
  relances: { nom: "relances", lignes: (d) => d.relances.map((r) => ({
    relance_id: r.id, reference_adhesion: d.adhesions.find((a) => a.id === r.adhesionId)?.numero,
    canal: r.canal, motif: r.motif, statut: r.statut, date: r.date,
  })) },
};

function telecharger(nom: string, contenu: Blob) {
  const url = URL.createObjectURL(contenu);
  const lien = document.createElement("a");
  lien.href = url;
  lien.download = nom;
  lien.style.display = "none";
  document.body.appendChild(lien);
  lien.click();
  lien.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exporterCSV(data: Data, type: ExportKind) {
  const rows = colonnes[type].lignes(data);
  const headers = rows.length ? Object.keys(rows[0]) : ["aucune_donnee"];
  const csv = [headers, ...rows.map((row) => headers.map((key) => row[key] ?? ""))]
    .map((row) => row.map((value) => {
      const raw = typeof value === "string" ? value : String(value);
      const safe = typeof value === "string" && /^\s*[=+\-@]/.test(raw) ? "'" + raw : raw;
      return '"' + safe.replace(/"/g, '""') + '"';
    }).join(";"))
    .join("\r\n");
  telecharger("LE-GARROT-" + colonnes[type].nom + "-" + new Date().toISOString().slice(0, 10) + ".csv",
    new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" }));
}

export function exporterToutJSON(data: Data, journal: unknown[] = []) {
  const exportable = {
    exporte_le: new Date().toISOString(),
    format: "LE GARROT — Export administratif",
    adhesions: colonnes.adhesions.lignes(data),
    membres: colonnes.membres.lignes(data),
    paiements: colonnes.paiements.lignes(data),
    dossiers: colonnes.dossiers.lignes(data),
    prets: colonnes.prets.lignes(data),
    reconstitutions: colonnes.reconstitutions.lignes(data),
    relances: colonnes.relances.lignes(data),
    journal_operations: journal,
  };
  telecharger("LE-GARROT-export-complet-" + new Date().toISOString().slice(0, 10) + ".json",
    new Blob([JSON.stringify(exportable, null, 2)], { type: "application/json;charset=utf-8" }));
}

export type { ExportKind };
