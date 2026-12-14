import html2canvas from "html2canvas";
import { jsPDF } from "jspdf";

export type FicheAdhesion = {
  numero: string;
  formule: string;
  statut: "en_attente" | "valide" | "refuse";
  dateDemande: string;
  tuteur: { nom: string; prenoms: string; adresse: string; email?: string; whatsapp: string; secondaire?: string; typePiece?: string; numeroPiece?: string };
  membres: Array<{ nomComplet: string; dateNaissance: string; typePiece?: string; numeroPiece?: string }>;
  ayantDroit: { nomComplet: string; adresse: string; whatsapp: string; secondaire?: string; email?: string };
};

const esc = (value: unknown) => String(value ?? "—").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c] ?? c));
const field = (label: string, value: unknown) => '<div class="field"><span>' + esc(label) + '</span><strong>' + esc(value || "Non renseigné") + '</strong></div>';

export async function genererFicheAdhesionPdf(data: FicheAdhesion, officielle = false): Promise<Blob> {
  const root = document.createElement("div");
  root.style.cssText = "position:fixed;left:-12000px;top:0;width:794px;background:#fff;z-index:-1;";
  const members = data.membres.map((m, i) => '<section class="member"><h3>Personne couverte ' + (i + 1) + '</h3>' + field("Nom et prénoms", m.nomComplet) + field("Date de naissance", m.dateNaissance) + field("Pièce d’identité", m.typePiece) + field("Numéro de pièce", m.numeroPiece) + '</section>').join("");
  root.innerHTML = '<style>*{box-sizing:border-box}.sheet{width:794px;min-height:1123px;padding:52px 58px 44px;color:#1f2937;font:14px Arial,sans-serif;background:#fff}.top{display:flex;align-items:center;gap:20px;border-bottom:3px solid #176b45;padding-bottom:18px}.logo{width:100px;height:100px;object-fit:contain}.brand h1{margin:0;color:#145c3b;font-size:27px}.brand p{margin:6px 0 0;color:#4b5563;font-size:12px}.title{text-align:center;margin:24px 0}.title h2{font-size:21px;margin:0 0 8px}.ref{font-weight:bold;color:#145c3b}.status{margin-top:8px;font-size:11px;font-weight:bold}.block{margin:18px 0}.block h3{font-size:14px;color:#145c3b;border-bottom:1px solid #d1d5db;padding-bottom:7px}.field{display:flex;justify-content:space-between;gap:15px;padding:7px 0;border-bottom:1px solid #edf0f2;font-size:12px}.field span{color:#6b7280}.field strong{text-align:right;color:#174ea6;font-family:"Segoe Print","Comic Sans MS",cursive;font-weight:600}.member{border:1px solid #e5e7eb;border-radius:8px;padding:10px 14px;margin:10px 0}.member h3{margin:0 0 6px;color:#145c3b;font-size:13px}.signatures{display:flex;justify-content:space-between;gap:25px;margin-top:26px;min-height:155px}.sign{width:48%;text-align:center;font-size:11px}.sign img{display:block;margin:8px auto;object-fit:contain}.signature{max-width:220px;max-height:100px}.stamp{max-width:130px;max-height:130px}.foot{margin-top:24px;padding-top:10px;border-top:1px solid #d1d5db;text-align:center;color:#6b7280;font-size:10px}</style><main class="sheet"><header class="top"><img class="logo" src="/logo-le-garrot.png"/><div class="brand"><h1>MUTUELLE LE GARROT</h1><p>Mutuelle de solidarité et de prévoyance<br/>Fiche administrative d’adhésion</p></div></header><div class="title"><h2>' + (officielle ? "FICHE OFFICIELLE D’ADHÉSION" : "RÉCÉPISSÉ DE DEMANDE D’ADHÉSION") + '</h2><div class="ref">Référence : ' + esc(data.numero) + '</div><div class="status">' + (officielle ? "DOSSIER VALIDÉ PAR LE BUREAU" : data.statut === "refuse" ? "DOSSIER REFUSÉ" : "DEMANDE ENREGISTRÉE — EN ATTENTE DE VALIDATION") + '</div></div><section class="block"><h3>Informations du tuteur</h3>' + field("Nom", data.tuteur.nom) + field("Prénoms", data.tuteur.prenoms) + field("Adresse", data.tuteur.adresse) + field("Téléphone / WhatsApp", data.tuteur.whatsapp) + field("Téléphone secondaire", data.tuteur.secondaire) + field("E-mail", data.tuteur.email) + field("Pièce d’identité", data.tuteur.typePiece) + field("Numéro de pièce", data.tuteur.numeroPiece) + '</section><section class="block"><h3>Personnes couvertes</h3>' + members + '</section><section class="block"><h3>Ayant droit</h3>' + field("Nom et prénoms", data.ayantDroit.nomComplet) + field("Adresse", data.ayantDroit.adresse) + field("Téléphone / WhatsApp", data.ayantDroit.whatsapp) + field("Téléphone secondaire", data.ayantDroit.secondaire) + field("E-mail", data.ayantDroit.email) + '</section><section class="block">' + field("Formule", data.formule) + field("Date de la demande", data.dateDemande) + '</section>' + (officielle ? '<div class="signatures"><div class="sign"><b>Le Président</b><img class="signature" src="/Signature%20S.%20KONAN%20_%20Legal%20Form.PNG"/><div>Signature</div></div><div class="sign"><b>Cachet de la Mutuelle</b><img class="stamp" src="/Cachet%20AgriCapital.png"/><div>Cachet</div></div></div>' : "") + '<footer class="foot">Mutuelle LE GARROT · Développé par IKOFFI_Dev — Inocent KOFFI · +225 07 59 56 60 87 · ' + esc(data.numero) + '</footer></main>';
  document.body.appendChild(root);
  try {
    const canvas = await html2canvas(root.querySelector(".sheet") as HTMLElement, { scale: 2, backgroundColor: "#ffffff", useCORS: true });
    const pdf = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
    const width = 210;
    const height = canvas.height * width / canvas.width;
    pdf.addImage(canvas.toDataURL("image/jpeg", 0.94), "JPEG", 0, 0, width, height, undefined, "FAST");
    return pdf.output("blob");
  } finally {
    document.body.removeChild(root);
  }
}
