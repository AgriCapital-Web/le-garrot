export default function handler(req, res) {
  const host = req.headers["x-forwarded-host"] || req.headers.host;
  const protocol = String(req.headers["x-forwarded-proto"] || "https").split(",")[0].trim();
  res.setHeader("Content-Type", "text/plain; charset=utf-8");
  res.setHeader("Cache-Control", "no-store, max-age=0");
  res.status(200).send("User-agent: *\nAllow: /\nDisallow: /espace\nDisallow: /espace-membre\nDisallow: /me\nDisallow: /gestion\nDisallow: /bureau\nDisallow: /admin\nDisallow: /connexion\nDisallow: /reinitialiser-mot-de-passe\nDisallow: /verify\nDisallow: /verification\n\nSitemap: " + protocol + "://" + host + "/sitemap.xml\n");
}
