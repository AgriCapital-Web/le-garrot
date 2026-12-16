import postgres from "postgres";
export const config = { maxDuration: 10 };
export default async function handler(req, res) {
  const slug = typeof req.query?.slug === "string" ? req.query.slug : "";
  if (!slug || !process.env.DATABASE_URL) return res.status(404).end();
  const db = postgres(process.env.DATABASE_URL, { max: 1, idle_timeout: 3, connect_timeout: 8, prepare: false });
  try {
    const rows = await db.unsafe("select image_couverture from public.actualites where slug = $1 and statut = 'publie' and publie_le is not null and publie_le <= now() limit 1", [slug]);
    const match = String(rows[0]?.image_couverture || "").match(/^data:(image\/(?:png|jpeg|webp|gif));base64,([A-Za-z0-9+/=]+)$/);
    if (!match) return res.status(404).end();
    const bytes = Buffer.from(match[2], "base64");
    res.setHeader("Content-Type", match[1]); res.setHeader("Content-Length", String(bytes.length));
    res.setHeader("Cache-Control", "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800");
    return res.status(200).send(bytes);
  } catch (error) { console.error("Unable to render article image", error instanceof Error ? error.message : "unknown"); return res.status(500).end(); }
  finally { await db.end({ timeout: 3 }); }
}
