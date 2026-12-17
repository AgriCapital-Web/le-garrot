import postgres from "postgres";
const routes = ["/", "/about", "/services", "/how", "/faq", "/sim", "/contact", "/join", "/actualites"];
function xml(value) { return String(value).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&apos;"); }
export default async function handler(req, res) {
  const origin = "https://legarrot.agricapital.ci";
  const urls = routes.map((route) => "<url><loc>" + xml(origin + route) + "</loc><changefreq>" + (route === "/" || route === "/actualites" ? "daily" : "monthly") + "</changefreq><priority>" + (route === "/" ? "1.0" : route === "/join" ? "0.9" : "0.7") + "</priority></url>");
  if (process.env.DATABASE_URL) {
    const db = postgres(process.env.DATABASE_URL, { max: 1, idle_timeout: 3, connect_timeout: 8, prepare: false });
    try {
      const articles = await db.unsafe("select slug, updated_at from public.actualites where statut = 'publie' and publie_le is not null and publie_le <= now() order by publie_le desc limit 5000");
      for (const article of articles) { const lastmod = article.updated_at ? "<lastmod>" + new Date(article.updated_at).toISOString() + "</lastmod>" : ""; urls.push("<url><loc>" + xml(origin + "/actualites/" + encodeURIComponent(article.slug)) + "</loc>" + lastmod + "<changefreq>monthly</changefreq><priority>0.6</priority></url>"); }
    } catch (error) { console.error("Unable to load sitemap articles", error instanceof Error ? error.message : "unknown"); }
    finally { await db.end({ timeout: 3 }); }
  }
  res.setHeader("Content-Type", "application/xml; charset=utf-8"); res.setHeader("Cache-Control", "public, max-age=300, s-maxage=1800, stale-while-revalidate=3600");
  return res.status(200).send('<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' + urls.join("") + "</urlset>");
}
