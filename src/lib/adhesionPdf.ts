
export type FicheAdhesion = {
  numero: string;
  formule: string;
  statut: "en_attente" | "valide" | "refuse";
  dateDemande: string;
  photoDataUrl?: string;
  signatureDataUrl?: string;
  tuteur: { nom: string; prenoms: string; adresse: string; email?: string; whatsapp: string; secondaire?: string; typePiece?: string; numeroPiece?: string; departement?: string; paysResidence?: string };
  membres: Array<{ nomComplet: string; typePiece?: string; numeroPiece?: string; verifyUrl?: string; photoDataUrl?: string }>;
  ayantDroit: { nomComplet: string; filiation?: string; adresse: string; whatsapp: string; secondaire?: string; email?: string };
};

const esc = (value: unknown) => String(value ?? "—").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c] ?? c));
const field = (label: string, value: unknown) => '<div class="field"><span>' + esc(label) + '</span><strong>' + esc(value || "Non renseigné") + '</strong></div>';

export function blobVersDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => typeof reader.result === "string" ? resolve(reader.result) : reject(new Error("Lecture de la photo impossible."));
    reader.onerror = () => reject(new Error("Lecture de la photo impossible."));
    reader.readAsDataURL(blob);
  });
}

export async function genererFicheAdhesionPdf(data: FicheAdhesion, officielle = false): Promise<Blob> {
  const [{ default: html2canvas }, { jsPDF }, { QRCodeSVG }, { createElement }, { renderToStaticMarkup }] = await Promise.all([
    import("html2canvas"), import("jspdf"), import("qrcode.react"), import("react"), import("react-dom/server"),
  ]);
  const root = document.createElement("div");
  root.style.cssText = "position:fixed;left:-12000px;top:0;width:794px;background:#fff;z-index:-1;";
  const members = data.membres.map((m, i) => { const qr = m.verifyUrl ? renderToStaticMarkup(createElement(QRCodeSVG, { value: m.verifyUrl, size: 320, level: "H", includeMargin: true })) : ""; const memberPhoto = m.photoDataUrl ? '<img class="member-photo" src="' + m.photoDataUrl + '" alt="Photo du membre"/>' : ""; return '<article class="member"><div class="member-head"><h3>Personne couverte ' + (i + 1) + '</h3><div class="member-media">' + memberPhoto + '<div class="member-qr">' + qr + '</div></div></div><div class="grid">' + field("Nom et prénoms", m.nomComplet) + field("Pièce d’identité", m.typePiece) + field("Numéro de pièce", m.numeroPiece) + '</div></article>'; }).join("");
  const photo = data.photoDataUrl
    ? '<img class="photo" src="' + data.photoDataUrl + '" alt="Photo de l’adhérent"/>'
    : '<div class="photo photo-empty">PHOTO</div>';
  root.innerHTML = '<style>*{box-sizing:border-box}.sheet{position:relative;isolation:isolate;width:794px;padding:34px 46px 38px;color:#17212b;font:13px Arial,sans-serif;background:#fff}.sheet:before{content:"";position:absolute;z-index:-1;inset:0;background:url("/logo-le-garrot.png") center 54%/390px auto no-repeat;opacity:.045;pointer-events:none}.top{display:flex;align-items:center;gap:18px;border-bottom:3px solid #176b45;padding-bottom:14px;background:#fff}.logo{width:78px;height:78px;object-fit:contain;background:#fff;padding:5px;border-radius:6px}.brand h1{margin:0;color:#145c3b;font-size:24px;letter-spacing:.3px}.brand p{margin:5px 0 0;color:#64748b;font-size:11px;line-height:1.5}.title{text-align:center;margin:17px 0 14px}.title h2{font-size:18px;margin:0 0 6px;color:#182b24}.ref{font-weight:bold;color:#145c3b;font-size:12px}.status{margin-top:5px;font-size:10px;font-weight:bold;letter-spacing:.4px;color:#52645a}.block{margin:13px 0}.block h3{font-size:12px;color:#145c3b;border-bottom:1px solid #cbd5d1;padding-bottom:5px;margin:0 0 5px;text-transform:uppercase;letter-spacing:.35px}.identity{display:grid;grid-template-columns:1fr 112px;gap:18px;align-items:start}.photo{width:104px;height:124px;object-fit:cover;border:1px solid #d8e1dc;border-radius:7px;background:#f3f6f4}.photo-empty{display:flex;align-items:center;justify-content:center;color:#94a3a0;font-size:10px}.field{display:flex;justify-content:space-between;gap:12px;padding:5px 0;border-bottom:1px solid #edf0f2;font-size:11px;min-height:24px}.field span{color:#64748b;flex:0 0 42%}.field strong{text-align:right;color:#174ea6;font-family:"Segoe Print","Comic Sans MS",cursive;font-weight:600;overflow-wrap:anywhere}.member{border:1px solid #dfe7e2;border-radius:7px;padding:8px 11px;margin:7px 0;break-inside:avoid}.member-head{display:flex;align-items:center;justify-content:space-between}.member-media{display:flex;align-items:center;gap:8px}.member-photo{width:56px;height:68px;object-fit:cover;border:1px solid #d8e1dc;border-radius:5px}.member h3{margin:0 0 4px;color:#145c3b;font-size:11px}.member-qr svg{display:block;width:88px;height:88px}.grid{display:grid;grid-template-columns:1fr 1fr;column-gap:18px}.signatures{display:flex;justify-content:space-between;gap:25px;margin-top:18px;min-height:130px;break-inside:avoid}.sign{width:48%;text-align:center;font-size:10px}.sign img{display:block;margin:7px auto;object-fit:contain}.signature{max-width:200px;max-height:82px}.stamp{max-width:112px;max-height:112px}.foot{margin-top:18px;padding-top:8px;border-top:1px solid #d1d5db;text-align:center;color:#64748b;font-size:9px}</style><main class="sheet"><header class="top"><img class="logo" src="/logo-le-garrot.png" alt="Logo LE GARROT"/><div class="brand"><h1>MUTUELLE LE GARROT</h1><p>Mutuelle de solidarité et de prévoyance<br/>Fiche administrative d’adhésion</p></div></header><div class="title"><h2>' + (officielle ? "FICHE OFFICIELLE D’ADHÉSION" : "RÉCÉPISSÉ DE DEMANDE D’ADHÉSION") + '</h2><div class="ref">Référence : ' + esc(data.numero) + '</div><div class="status">' + (officielle ? "DOSSIER VALIDÉ PAR LE BUREAU" : data.statut === "refuse" ? "DOSSIER REFUSÉ" : "DEMANDE ENREGISTRÉE — EN ATTENTE DE VALIDATION") + '</div></div><section class="block"><h3>Adhérent principal / tuteur</h3><div class="identity"><div>' + field("Nom", data.tuteur.nom) + field("Prénoms", data.tuteur.prenoms) + field("Adresse", data.tuteur.adresse) + field("Département / Pays", data.tuteur.departement || data.tuteur.paysResidence) + field("Téléphone / WhatsApp", data.tuteur.whatsapp) + field("Téléphone secondaire", data.tuteur.secondaire) + field("E-mail", data.tuteur.email) + field("Pièce d’identité", data.tuteur.typePiece) + field("Numéro de pièce", data.tuteur.numeroPiece) + '</div>' + photo + '</div></section><section class="block"><h3>Personnes couvertes (' + data.membres.length + ')</h3>' + members + '</section><section class="block"><h3>Ayant droit</h3>' + field("Nom et prénoms", data.ayantDroit.nomComplet) + field("Filiation", data.ayantDroit.filiation) + field("Adresse", data.ayantDroit.adresse) + field("Téléphone / WhatsApp", data.ayantDroit.whatsapp) + field("Téléphone secondaire", data.ayantDroit.secondaire) + '</section><section class="block"><h3>Informations de l’adhésion</h3>' + field("Formule", data.formule) + field("Date de la demande", data.dateDemande) + '</section>' + (data.signatureDataUrl ? '<div class="signatures"><div class="sign"><b>Signature du demandeur</b><img class="signature" src="' + data.signatureDataUrl + '"/></div></div>' : "") + (officielle ? '<div class="signatures"><div class="sign"><b>Le Président</b><img class="signature" src="/Signature%20S.%20KONAN%20_%20Legal%20Form.PNG"/><div>Signature</div></div><div class="sign"><b>Cachet de la Mutuelle</b><img class="stamp" src="/Cachet%20AgriCapital.png"/><div>Cachet</div></div></div>' : "") + '<footer class="foot">Mutuelle LE GARROT · Développé par IKOFFI_Dev — Inocent KOFFI · +225 07 59 56 60 87 · ' + esc(data.numero) + '</footer></main>';
  document.body.appendChild(root);
  try {
    const element = root.querySelector(".sheet") as HTMLElement;
    await Promise.all(Array.from(element.querySelectorAll<HTMLImageElement>("img")).map((img) => img.decode().catch(() => undefined)));
    const canvas = await html2canvas(element, { scale: 2, backgroundColor: "#ffffff", useCORS: true, logging: false });
    const pdf = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4", compress: true });
    const pageHeightPx = Math.floor(canvas.width * 297 / 210);
    let page = 0;
    for (let y = 0; y < canvas.height; y += pageHeightPx) {
      if (page > 0) pdf.addPage("a4", "portrait");
      const sliceHeight = Math.min(pageHeightPx, canvas.height - y);
      const slice = document.createElement("canvas");
      slice.width = canvas.width;
      slice.height = sliceHeight;
      const context = slice.getContext("2d");
      if (!context) throw new Error("Impossible de préparer la page PDF.");
      context.fillStyle = "#ffffff";
      context.fillRect(0, 0, slice.width, slice.height);
      context.drawImage(canvas, 0, y, canvas.width, sliceHeight, 0, 0, canvas.width, sliceHeight);
      pdf.addImage(slice.toDataURL("image/jpeg", 0.92), "JPEG", 0, 0, 210, sliceHeight * 210 / canvas.width, undefined, "FAST");
      pdf.setFont("helvetica", "normal");
      pdf.setFontSize(8);
      pdf.setTextColor(110, 120, 116);
      pdf.text("LE GARROT · " + data.numero + " · " + (page + 1), 105, 292, { align: "center" });
      page++;
    }
    return pdf.output("blob");
  } finally {
    document.body.removeChild(root);
  }
}