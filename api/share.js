import fs from "node:fs";
import path from "node:path";

export default function handler(req, res) {
  const host = req.headers["x-forwarded-host"] || req.headers.host;
  if (!host) {
    res.status(400).send("Host header is required");
    return;
  }
  const protocol = String(req.headers["x-forwarded-proto"] || "https").split(",")[0].trim();
  const origin = protocol + "://" + host;
  const htmlPath = path.join(process.cwd(), "dist", "index.html");

  try {
    const html = fs.readFileSync(htmlPath, "utf8").replaceAll("__SITE_ORIGIN__", origin);
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.setHeader("Cache-Control", "no-store, max-age=0");
    res.setHeader("Vary", "Host");
    res.status(200).send(html);
  } catch (error) {
    console.error("Unable to load built application HTML", error);
    res.status(500).send("Application page is temporarily unavailable.");
  }
}
