import postgres from "postgres";

const routes = ["/", "/about", "/services", "/how", "/faq", "/sim", "/contact", "/join", "/actualites"];

function xml(value) {
  return String(value).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&apos;");
}

function requestOrigin(req) {
  const host = String(req.headers["x-forwarded-host"] || req.headers.host || "").split(",")[0].trim();
  const protocol = String(req.headers["x-forwarded-proto"] || "https").split(",")[0].trim().toLowerCase();
  if (!host || host.includes("/") || host.includes("\\") || /[@?#\\s]/.test(host)) return null;
  if (protocol !== "https" && !(protocol === "http" && ["localhost", "127.0.0.1"].includes(host.split(":")[0]))) return null;
  try {
    const parsed = new URL(protocol + "://" + host);
    return parsed.host.toLowerCase() === host.toLowerCase() ? parsed.origin : null;
  } catch { return null; }
}

export default async function handler(req, res) {
  const origin = requestOrigin(req);
  if (!origin) return res.status(400).send("Invalid request host.");
  const type = req.query?.type;
  if (type === "robots") {
    res.setHeader("Content-Type", "text/plain; charset=utf-8");
    res.setHeader("Cache-Control", "no-store, max-age=0");
    return res.status(200).send(
      "User-agent: *\\nAllow: /\\n" +
      "Disallow: /me\\nDisallow: /team\\nDisallow: /admin\\nDisallow: /be\\n" +
      "Disallow: /login\\nDisallow: /team/login\\nDisallow: /signup\\nDisallow: /reset\\n" +
      "Disallow: /verify\\nDisallow: /api/\\n" +
      "Sitemap: " + origin + "/sitemap.xml\\n"
    );
  }
  if (type !== "sitemap") return res.status(404).send("Not found.");
  const urls = routes.map((route) => "<url><loc>" + xml(origin + route) + "</loc><changefreq>" + (route === "/" || route === "/actualites" ? "daily" : "monthly") + "</changefreq><priority>" + (route === "/" ? "1.0" : route === "/join" ? "0.9" : "0.7") + "</priority></url>");
  if (process.env.DATABASE_URL) {
    const db = postgres(process.env.DATABASE_URL, { max: 1, idle_timeout: 3, connect_timeout: 8, prepare: false });
    try {
      const articles = await db.unsafe("select slug, updated_at from public.actualites where statut = 'publie' and publie_le is not null and publie_le <= now() order by publie_le desc limit 5000");
      for (const article of articles) {
        const lastmod = article.updated_at ? "<lastmod>" + new Date(article.updated_at).toISOString() + "</lastmod>" : "";
        urls.push("<url><loc>" + xml(origin + "/actualites/" + encodeURIComponent(article.slug)) + "</loc>" + lastmod + "<changefreq>monthly</changefreq><priority>0.6</priority></url>");
      }
    } catch (error) {
      console.error("Unable to load sitemap articles", error instanceof Error ? error.message : "unknown");
    } finally {
      await db.end({ timeout: 3 });
    }
  }
  res.setHeader("Content-Type", "application/xml; charset=utf-8");
  res.setHeader("Cache-Control", "public, max-age=300, s-maxage=1800, stale-while-revalidate=3600");
  return res.status(200).send('<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' + urls.join("") + "</urlset>");
}
