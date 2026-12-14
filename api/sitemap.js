const routes = [
  "/", "/notre-mutuelle", "/piliers", "/fonctionnement",
  "/faq", "/simulateur", "/contact", "/adhesion"
];

export default function handler(req, res) {
  const host = req.headers["x-forwarded-host"] || req.headers.host;
  const protocol = String(req.headers["x-forwarded-proto"] || "https").split(",")[0].trim();
  const origin = protocol + "://" + host;
  const urls = routes.map((route) => "<url><loc>" + origin + route + "</loc></url>").join("");
  res.setHeader("Content-Type", "application/xml; charset=utf-8");
  res.setHeader("Cache-Control", "no-store, max-age=0");
  res.status(200).send('<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' + urls + "</urlset>");
}
