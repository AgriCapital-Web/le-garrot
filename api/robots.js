export default function handler(req, res) {
  const host = req.headers["x-forwarded-host"] || req.headers.host;
  const protocol = String(req.headers["x-forwarded-proto"] || "https").split(",")[0].trim();
  res.setHeader("Content-Type", "text/plain; charset=utf-8");
  res.setHeader("Cache-Control", "no-store, max-age=0");
  res.status(200).send(
    "User-agent: *\nAllow: /\n" +
    "Disallow: /me\nDisallow: /team\nDisallow: /admin\nDisallow: /be\n" +
    "Disallow: /login\nDisallow: /team/login\nDisallow: /signup\nDisallow: /reset\n" +
    "Disallow: /verify\n" +
    "Sitemap: " + protocol + "://" + host + "/sitemap.xml\n"
  );
}
