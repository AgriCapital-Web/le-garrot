import postgres from "postgres";
import { createHash } from "node:crypto";

const ORIGINS = new Set(["https://legarrot.ci", "https://www.legarrot.ci", "https://legarrot.agricapital.ci"]);
const CONTACTS = ["+225 05 02 02 28 05", "+225 07 09 25 30 90"];
const FORMULES = [
  { min: 2, max: 2, label: "Tuteur + 1 personne", adhesion: 11000 },
  { min: 3, max: 3, label: "Tuteur + 2 personnes", adhesion: 16000 },
  { min: 4, max: 4, label: "Tuteur + 3 personnes", adhesion: 21000 },
  { min: 5, max: 5, label: "Tuteur + 4 personnes", adhesion: 26000 },
];
const CARENCE_MOIS = 8;
const CARENCE_PAR_PERSONNE = 2000;
const MAX_MESSAGE = 1800;
const rateWindows = new Map();
let database;

const normalize = (value) => String(value || "").toLocaleLowerCase("fr").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[’']/g, " ").replace(/[^a-z0-9+\s-]/g, " ").replace(/\s+/g, " ").trim();
const money = (value) => new Intl.NumberFormat("fr-FR").format(value).replace(/\u202f|\u00a0/g, " ") + " FCFA";
const getDatabase = () => {
  if (!process.env.DATABASE_URL) return null;
  if (!database) database = postgres(process.env.DATABASE_URL, { max: 1, idle_timeout: 20, connect_timeout: 4, prepare: false });
  return database;
};

function limited(key, maximum = 24) {
  const now = Date.now();
  const old = rateWindows.get(key);
  if (!old || now - old.start > 15 * 60 * 1000) {
    rateWindows.set(key, { start: now, count: 1 });
    if (rateWindows.size > 5000) for (const [k, v] of rateWindows) if (now - v.start > 15 * 60 * 1000) rateWindows.delete(k);
    return true;
  }
  old.count += 1;
  return old.count <= maximum;
}

function nombrePersonnes(question) {
  const digit = question.match(/\b(\d{1,2})\s*(?:personne|personnes|membre|membres|beneficiaire|beneficiaires)\b/);
  if (digit) return Math.max(1, Math.min(100, Number(digit[1]) + (/tuteur/.test(question) ? 1 : 0)));
  const plus = question.match(/\b(?:tuteur\s*\+\s*|tuteur et )?(un|une|deux|trois|quatre|cinq|six|sept|huit|neuf|dix)\s+personnes?\b/);
  const mots = { un: 1, une: 1, deux: 2, trois: 3, quatre: 4, cinq: 5, six: 6, sept: 7, huit: 8, neuf: 9, dix: 10 };
  if (plus) return mots[plus[1]] + (/tuteur/.test(question) ? 1 : 0);
  const total = question.match(/\b(?:pour|avec|inscrire)\s+(\d{1,2})\b/);
  return total ? Math.max(1, Math.min(100, Number(total[1]))) : null;
}

function tarifs(effectif) {
  const n = Math.max(1, Math.min(100, effectif));
  return { effectif: n, adhesion: 6000 + Math.max(0, n - 1) * 5000, carences: n * CARENCE_PAR_PERSONNE * CARENCE_MOIS, parEcheance: n * CARENCE_PAR_PERSONNE };
}

function knowledgeAnswer(question, news, history = []) {
  const q = normalize(question);
  const prior = normalize(history.filter((item) => item.role === "user").slice(-2).map((item) => item.content).join(" "));
  const intent = q + " " + (q.length < 55 ? prior : "");
  if (/^(bonjour|bonsoir|salut|hello|merci|merci beaucoup|ok|d accord)$/.test(q)) {
    return "Bonjour et bienvenue chez LE GARROT. Je suis Garrot, l’assistant d’information de la mutuelle. Je peux vous expliquer les formules, les carences, les reconstitutions, l’assistance décès, les prêts scolaires et les démarches.";
  }

  if (/actualit|nouveaut|publication|evenement|arbre de noel|noel 2026|rentree scolaire/.test(q)) {
    if (news.length) {
      const tokens = q.split(" ").filter((w) => w.length > 3 && !["actualites", "actualite", "dernieres", "publication"].includes(w));
      const found = news.filter((item) => {
        const haystack = normalize(item.titre + " " + item.chapeau + " " + item.categorie);
        return !tokens.length || tokens.some((token) => haystack.includes(token));
      }).slice(0, 4);
      const list = (found.length ? found : news.slice(0, 4)).map((item) => "• " + item.titre + "\n" + item.chapeau + "\nLire : /actualites/" + item.slug).join("\n\n");
      return "Voici les informations publiées récemment par LE GARROT :\n\n" + list;
    }
    return "Je n’ai pas pu charger les dernières publications à cet instant. Vous pouvez consulter la rubrique Actualités : /actualites. Pour une information précise, contactez le Bureau.";
  }

  const n = nombrePersonnes(q) ?? nombrePersonnes(intent);
  if (/combien|tarif|cout|prix|payer|droit d adhesion|adhesion|formule/.test(intent) && (n || /adhesion|formule|tarif|prix|cout/.test(intent))) {
    if (n) {
      const t = tarifs(n);
      return "Pour " + n + " personne" + (n > 1 ? "s" : "") + " au total, tuteur compris :\n• Droit d’adhésion : " + money(t.adhesion) + "\n• Carences sur huit échéances : " + money(t.carences) + "\n• Échéance de carence : " + money(t.parEcheance) + " tous les 30 jours.\n\nLe droit d’adhésion et les carences sont deux montants distincts. Le montant exact est confirmé lors de l’examen du dossier.";
    }
    return "Les droits d’adhésion sont les suivants :\n" + FORMULES.map((f) => "• " + f.label + " : " + money(f.adhesion)).join("\n") + "\n• À partir de cinq personnes au total : " + money(26000) + ", puis 5 000 FCFA par personne supplémentaire.\n\nLes carences sont calculées séparément : 2 000 FCFA par personne et par échéance de 30 jours, pendant huit échéances.";
  }

  if (/carence|delai d attente|attente|huit mois|8 mois|echeance/.test(intent)) {
    if (n) {
      const montant = n * CARENCE_PAR_PERSONNE;
      return "Pour " + n + " personne" + (n > 1 ? "s" : "") + " au total, tuteur compris, la carence représente " + money(montant) + " par échéance de 30 jours, pendant huit échéances, soit " + money(montant * CARENCE_MOIS) + " au total. Le règlement anticipé est possible, mais les huit échéances dues doivent être intégralement réglées pour toutes les personnes.";
    }
    return "La période de carence comprend huit échéances espacées de 30 jours. Chaque échéance est de 2 000 FCFA par personne inscrite, tuteur compris.\n\nExemple : pour cinq personnes au total, l’échéance est de 10 000 FCFA tous les 30 jours, soit 80 000 FCFA sur les huit échéances. Le règlement anticipé est possible, mais la carence n’est considérée comme terminée qu’une fois les huit échéances dues réglées pour toutes les personnes.";
  }

  if (/reconstitution|appel de fonds|cotisation apres|apres carence/.test(intent)) {
    return "Après la période de carence, chaque décès validé par le Bureau Exécutif déclenche une reconstitution de 2 000 FCFA par personne active de l’adhésion, tuteur compris. Le montant dépend donc du nombre de personnes concernées et du nombre de décès validés.\n\nUn règlement partiel réduit le solde, mais la situation reste à régulariser tant que la totalité des reconstitutions exigibles n’est pas payée.";
  }

  if (/pret|scolaire|eleve|etudiant|rentre scolaire/.test(intent)) {
    return "Le prêt scolaire est accessible après huit mois de carence. Le plafond de départ est de 50 000 FCFA, puis augmente de 50 000 FCFA par année supplémentaire d’ancienneté, jusqu’à un maximum de 500 000 FCFA. Toute demande est étudiée individuellement et reste soumise aux règles et à la validation du Bureau Exécutif. Une demande ne vaut pas approbation.";
  }

  if (/deces|obseque|assistance|remplacement|ayant droit|beneficiaire/.test(intent)) {
    return "L’assistance décès dépend de l’ancienneté et de la régularité du membre. Les montants bruts prévus sont :\n• De 9 mois à moins de 6 ans : 750 000 FCFA.\n• De 6 ans à moins de 10 ans : 850 000 FCFA.\n• À partir de 10 ans : 1 000 000 FCFA.\n\nAucune assistance n’est due avant neuf mois. Le membre doit avoir terminé et payé ses carences et être à jour de ses reconstitutions exigibles. Le Bureau Exécutif examine et valide chaque dossier. Le montant net tient compte de la retenue prévue pour le remplacement.";
  }

  if (/condition|eligible|eligibilite|avoir droit|a jour|suspendu|suspension/.test(intent)) {
    return "Pour ouvrir droit à l’assistance, le membre doit avoir achevé et intégralement réglé les huit échéances de carence, puis être à jour de toutes les reconstitutions exigibles. Une reconstitution échue et impayée suspend temporairement le droit à l’assistance jusqu’à sa régularisation. La validation d’un dossier relève du Bureau Exécutif.";
  }

  if (/inscrire|inscription|adherer|comment rejoindre|demande d adhesion|nouveau membre/.test(intent)) {
    return "Pour commencer une adhésion, ouvrez la page Demande d’adhésion : /join. Renseignez les informations du tuteur et des personnes à couvrir, puis suivez les étapes affichées jusqu’à l’enregistrement du dossier. Le Bureau Exécutif examine ensuite la demande. Vous pouvez consulter les conditions de fonctionnement ici : /how.";
  }

  if (/connexion|connecter|mot de passe|espace membre|mon compte|identifiant/.test(intent)) {
    return "L’accès à l’Espace Membre se fait depuis la page de connexion : /login. Après authentification, vous accédez à votre espace personnel. Si la connexion échoue, vérifiez vos identifiants puis réessayez. Ne communiquez jamais votre mot de passe ni un code de vérification à une autre personne.";
  }

  if (/bureau executif|acces de gestion|administrateur|gestion/.test(intent)) {
    return "L’accès de gestion est réservé aux personnes autorisées du Bureau Exécutif. La page de connexion est ici : /be/login. Pour une demande d’accès ou un problème de droits, contactez directement le Bureau.";
  }

  if (/document|piece|justificatif|dossier|pdf|fiche/.test(intent)) {
    return "Les pièces à fournir dépendent de la situation et des personnes inscrites dans le dossier. Suivez la liste indiquée pendant la demande d’adhésion et transmettez uniquement les documents demandés dans l’espace sécurisé. Pour une vérification de dossier ou une fiche PDF, connectez-vous à l’Espace Membre : /login.";
  }

  if (/contact|telephone|whatsapp|appeler|joindre|bureau/.test(intent)) {
    return "Vous pouvez joindre le Bureau Exécutif aux numéros suivants :\n• " + CONTACTS[0] + "\n• " + CONTACTS[1] + "\nLe premier numéro est également disponible sur WhatsApp. Vous pouvez aussi utiliser la page Contact : /contact.";
  }

  if (/fonctionnement|reglement|statut|regle|mutuelle/.test(intent)) {
    return "LE GARROT fonctionne selon des règles communes, un suivi des adhésions et des cotisations, ainsi qu’un examen des dossiers par le Bureau Exécutif. Les principales étapes sont présentées dans la rubrique Fonctionnement : /how. Les prestations et leurs conditions sont détaillées ici : /services.";
  }

  if (/bonjour|salut|qui es tu|qui etes vous|garrot/.test(q)) {
    return "Je suis Garrot, l’assistant d’information de la Mutuelle d’Assistance LE GARROT. Je peux vous guider sur les adhésions, les tarifs, les carences, les reconstitutions, l’assistance décès, les prêts scolaires et les accès en ligne.";
  }

  if (/^combien\b/.test(q) && /personne|membre/.test(q)) {
    return "Pour calculer le montant, j’ai besoin de connaître l’effectif total, tuteur compris. Le droit d’adhésion est de 6 000 FCFA pour le tuteur, puis 5 000 FCFA par personne couverte. Les carences sont calculées séparément à 2 000 FCFA par personne et par échéance pendant huit échéances.";
  }

  return "Je peux vous renseigner sur les droits d’adhésion, les tarifs selon le nombre de personnes, les huit échéances de carence, les reconstitutions, l’assistance décès, les prêts scolaires, les démarches d’adhésion et l’accès à l’Espace Membre.\n\nPouvez-vous préciser votre question ? Pour toute décision concernant un dossier individuel, seul le Bureau Exécutif peut vous confirmer la situation.";
}

async function loadNews() {
  try {
    const sql = getDatabase();
    if (!sql) return [];
    return await sql.unsafe("SELECT titre, chapeau, categorie, slug FROM public.actualites WHERE statut = 'publie' AND publie_le IS NOT NULL AND publie_le <= now() ORDER BY publie_le DESC LIMIT 12");
  } catch (error) {
    console.warn("Garrot: actualités non chargées", error instanceof Error ? error.message : "unknown");
    return [];
  }
}

export default async function handler(req, res) {
  const origin = String(req.headers.origin || "");
  res.setHeader("Cache-Control", "no-store, max-age=0");
  res.setHeader("Vary", "Origin");
  if (origin && ORIGINS.has(origin)) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Access-Control-Allow-Headers", "Content-Type");
    res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  }
  if (req.method === "OPTIONS") return res.status(204).end();
  if (origin && !ORIGINS.has(origin)) return res.status(403).json({ error: "Origine non autorisée." });
  if (req.method !== "POST") return res.status(405).json({ error: "Méthode non autorisée." });

  const supplied = Array.isArray(req.body?.messages) ? req.body.messages : [];
  if (!supplied.length || supplied.length > 12) return res.status(400).json({ error: "Conversation invalide." });
  const messages = supplied.map((item) => ({
    role: item?.role === "assistant" ? "assistant" : "user",
    content: typeof item?.content === "string" ? item.content.trim().slice(0, MAX_MESSAGE) : "",
  })).filter((item) => item.content);
  if (!messages.length || messages[messages.length - 1].role !== "user") return res.status(400).json({ error: "Votre question est vide." });
  if (messages.reduce((total, item) => total + item.content.length, 0) > 9000) return res.status(413).json({ error: "La conversation est trop longue. Recommencez avec une question plus courte." });

  const forwarded = req.headers["x-forwarded-for"];
  const ip = String(Array.isArray(forwarded) ? forwarded[0] : forwarded || req.socket?.remoteAddress || "unknown").split(",")[0].trim();
  const key = createHash("sha256").update("garrot-assistant:" + ip).digest("hex");
  if (!limited(key)) return res.status(429).json({ error: "Vous avez envoyé plusieurs demandes. Réessayez dans quelques minutes." });

  const question = messages[messages.length - 1].content;
  const needsNews = /actualit|nouveaut|publication|evenement|arbre de noel|noel 2026|rentree scolaire/i.test(question);
  const news = needsNews ? await loadNews() : [];
  const reply = knowledgeAnswer(question, news, messages.slice(0, -1));
  return res.status(200).json({ reply, engine: "LE GARROT — moteur interne", updatedAt: new Date().toISOString() });
}
