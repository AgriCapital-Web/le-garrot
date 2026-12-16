import fs from "node:fs";
import path from "node:path";
import postgres from "postgres";

const PAGES = {
  "/": {
    title: "LE GARROT | Mutuelle d’Assistance et de Solidarité",
    description: "Une solidarité organisée pour accompagner les familles adhérentes et renforcer les liens entre les membres."
  },
  "/services": {
    title: "Nos prestations | LE GARROT",
    description: "Découvrez les prestations de la Mutuelle LE GARROT : assistance décès, prêt et vie de communauté."
  },
  "/about": {
    title: "La Mutuelle LE GARROT",
    description: "Découvrez les valeurs, l’organisation et la mission de solidarité de la Mutuelle d’Assistance LE GARROT."
  },
  "/how": {
    title: "Fonctionnement de la mutuelle | LE GARROT",
    description: "Les étapes d’adhésion, les carences, l’ouverture des droits et le suivi des prestations."
  },
  "/faq": {
    title: "Questions fréquentes | LE GARROT",
    description: "Les réponses aux questions essentielles sur l’adhésion, les carences et les prestations de la mutuelle."
  },
  "/sim": {
    title: "Repères et estimations | LE GARROT",
    description: "Consultez les montants et les repères prévus par la Mutuelle d’Assistance LE GARROT."
  },
  "/contact": {
    title: "Contacter LE GARROT",
    description: "Contactez la permanence de la Mutuelle LE GARROT par téléphone ou WhatsApp."
  },
  "/join": {
    title: "Demande d’adhésion | LE GARROT",
    description: "Préparez votre demande d’adhésion à la Mutuelle d’Assistance et de Solidarité LE GARROT."
  },
  "/piliers": { title: "Nos prestations | LE GARROT", description: "Découvrez les prestations de la Mutuelle LE GARROT." },
  "/prestations": { title: "Nos prestations | LE GARROT", description: "Découvrez les prestations de la Mutuelle LE GARROT." },
  "/notre-mutuelle": { title: "La Mutuelle LE GARROT", description: "Découvrez les valeurs et l’organisation de la mutuelle." },
  "/fonctionnement": { title: "Fonctionnement de la mutuelle | LE GARROT", description: "Les étapes d’adhésion et le suivi des droits." },
  "/simulateur": { title: "Repères et estimations | LE GARROT", description: "Les montants et repères prévus par la mutuelle." },
  "/adhesion": { title: "Demande d’adhésion | LE GARROT", description: "Préparez votre demande d’adhésion." },
  "/actualites": { title: "Actualités | LE GARROT", description: "Les nouvelles, les actions et les informations de la Mutuelle d’Assistance LE GARROT." }
};

const PRIVATE_PATHS = [
  "/login", "/team/login", "/signup", "/reset", "/me", "/team", "/admin", "/be", "/verify",
  "/connexion", "/bureau/connexion", "/inscription-membre", "/reinitialiser-mot-de-passe",
  "/espace", "/espace-membre", "/gestion", "/bureau", "/verification"
];

function escapeHtml(value) {
  return String(value).replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
}

export default async function handler(req, res) {
  const host = req.headers["x-forwarded-host"] || req.headers.host;
  if (!host) {
    res.status(400).send("Host header is required");
    return;
  }

  const protocol = String(req.headers["x-forwarded-proto"] || "https").split(",")[0].trim();
  const origin = protocol + "://" + host;
  const requestedPath = typeof req.query?.path === "string" ? req.query.path : "/";
  const pathname = requestedPath.startsWith("/") ? requestedPath.split("?")[0] : "/";
  let page = PAGES[pathname] || PAGES["/"];
  let articleImage = "";
  const articleMatch = pathname.match(/^\/actualites\/([^/]+)\/?$/);
  if (articleMatch && process.env.DATABASE_URL) {
    const db = postgres(process.env.DATABASE_URL, { max: 1, idle_timeout: 3, connect_timeout: 8, prepare: false });
    try {
      const rows = await db.unsafe("select titre, chapeau, meta_titre, meta_description, image_couverture from public.actualites where slug = $1 and statut = 'publie' and publie_le is not null and publie_le <= now() limit 1", [decodeURIComponent(articleMatch[1])]);
      const article = rows[0];
      if (article) { page = { title: article.meta_titre || article.titre + " | LE GARROT", description: article.meta_description || article.chapeau || "Découvrez cette actualité de la Mutuelle LE GARROT." }; articleImage = article.image_couverture || ""; }
    } catch (error) { console.error("Unable to load article metadata", error instanceof Error ? error.message : "unknown"); }
    finally { await db.end({ timeout: 3 }); }
  }
  const isPrivate = PRIVATE_PATHS.some((prefix) => pathname === prefix || pathname.startsWith(prefix + "/"));
  const image = articleImage.startsWith("data:image/") ? origin + "/api/article-image?slug=" + encodeURIComponent(articleMatch?.[1] || "") : /^https?:\/\//i.test(articleImage) ? articleImage : origin + "/og-image-share-v4.jpg";
  const canonical = origin + pathname;
  const shareKey = typeof req.query?.share === "string" ? req.query.share : "";
  const shareUrl = shareKey ? canonical + "?share=" + encodeURIComponent(shareKey) : canonical;
  const htmlPath = path.join(process.cwd(), "dist", "index.html");

  try {
    let html = fs.readFileSync(htmlPath, "utf8");
    html = html
      .replaceAll("__SITE_ORIGIN__", origin)
      .replace(/<title>[^<]*<\/title>/, "<title>" + escapeHtml(page.title) + "</title>")
      .replace(/<meta name="description" content="[^"]*" \/>/, '<meta name="description" content="' + escapeHtml(page.description) + '" />')
      .replace(/<meta name="robots" content="[^"]*" \/>/, '<meta name="robots" content="' + (isPrivate ? "noindex, nofollow" : "index, follow, max-image-preview:large") + '" />')
      .replace(/<meta property="og:url" content="[^"]*" \/>/, '<meta property="og:url" content="' + escapeHtml(shareUrl) + '" />')
      .replace(/<meta property="og:title" content="[^"]*" \/>/, '<meta property="og:title" content="' + escapeHtml(page.title) + '" />')
      .replace(/<meta property="og:description" content="[^"]*" \/>/, '<meta property="og:description" content="' + escapeHtml(page.description) + '" />')
      .replace(/<meta property="og:image" content="[^"]*" \/>/, '<meta property="og:image" content="' + escapeHtml(image) + '" />')
      .replace(/<meta property="og:image:secure_url" content="[^"]*" \/>/, '<meta property="og:image:secure_url" content="' + escapeHtml(image) + '" />')
      .replace(/<meta name="twitter:title" content="[^"]*" \/>/, '<meta name="twitter:title" content="' + escapeHtml(page.title) + '" />')
      .replace(/<meta name="twitter:description" content="[^"]*" \/>/, '<meta name="twitter:description" content="' + escapeHtml(page.description) + '" />')
      .replace(/<meta name="twitter:image" content="[^"]*" \/>/, '<meta name="twitter:image" content="' + escapeHtml(image) + '" />');

    if (!isPrivate) {
      html = html.replace("</head>", '<link rel="canonical" href="' + escapeHtml(canonical) + '" />\n  </head>');
    }

    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.setHeader("Cache-Control", "no-store, max-age=0");
    res.setHeader("Vary", "Host");
    res.status(200).send(html);
  } catch (error) {
    console.error("Unable to load built application HTML", error);
    res.status(500).send("Application page is temporarily unavailable.");
  }
}
