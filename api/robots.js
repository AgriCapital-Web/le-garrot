export default function handler(req, res) {
  const host = String(req.headers["x-forwarded-host"] || req.headers.host || "").split(",")[0].trim();
  const protocol = String(req.headers["x-forwarded-proto"] || "https").split(",")[0].trim().toLowerCase();
  if (!host || host.includes("/") || host.includes("\\") || /[@?#\s]/.test(host) || (protocol !== "https" && !(protocol === "http" && ["localhost", "127.0.0.1"].includes(host.split(":")[0])))) {
    return res.status(400).send("Invalid request host.");
  }
  let origin;
  try {
    const parsed = new URL(protocol + "://" + host);
    if (parsed.host.toLowerCase() !== host.toLowerCase()) return res.status(400).send("Invalid request host.");
    origin = parsed.origin;
  } catch {
    return res.status(400).send("Invalid request host.");
  }
  res.setHeader("Content-Type", "text/plain; charset=utf-8");
  res.setHeader("Cache-Control", "no-store, max-age=0");
  return res.status(200).send(
    "User-agent: *\nAllow: /\n" +
    "Disallow: /me\nDisallow: /team\nDisallow: /admin\nDisallow: /be\n" +
    "Disallow: /login\nDisallow: /team/login\nDisallow: /signup\nDisallow: /reset\n" +
    "Disallow: /verify\nDisallow: /api/\n" +
    "Sitemap: " + origin + "/sitemap.xml\n"
  );
}
