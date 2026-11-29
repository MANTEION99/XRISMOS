// Απεγγραφή από τα email του Μαντείου (manteio.live/apeggrafi?e=...&t=...). Κρατά μόνο ένα αποτύπωμα του email.
import { unsubStore, unsubToken, emailHash } from "../lib/anaktisi.mjs";

const page = (msg) => new Response(`<!doctype html><html lang="el"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Το Μαντείο</title>
<style>body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#0b0a18;color:#F5F1E8;font:16px/1.6 Inter,Arial,sans-serif;padding:20px;box-sizing:border-box}
.b{max-width:420px;background:#14122a;border:1px solid #D9B25C;border-radius:16px;padding:26px 20px;text-align:center}b{color:#D9B25C;font-size:19px}a{color:#D9B25C}</style></head>
<body><div class="b"><b>Το Μαντείο</b><p>${msg}</p><p><a href="/">manteio.live</a></p></div></body></html>`, { status: 200, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } });

export default async (req) => {
  const u = new URL(req.url);
  let email = "";
  try { email = Buffer.from(u.searchParams.get("e") || "", "base64url").toString("utf8").trim().toLowerCase(); } catch (e) {}
  if (!email || u.searchParams.get("t") !== unsubToken(email)) return page("Ο σύνδεσμος δεν είναι σωστός. Αν θέλεις να μη λαμβάνεις email, απάντησε στο email που σου στείλαμε.");
  await unsubStore().setJSON(emailHash(email), { at: new Date().toISOString() });
  return page("Έγινε. Δεν θα λάβεις άλλο email από το Μαντείο.");
};

export const config = { path: "/apeggrafi" };
