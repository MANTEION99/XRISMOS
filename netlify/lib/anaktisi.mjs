// Δεύτερη ευκαιρία: όσοι πήραν δωρεάν απάντηση και δεν πλήρωσαν. Κοινά για τη σελίδα διαχείρισης,
// τον προσωπικό σύνδεσμο επιστροφής (resume) και την απεγγραφή από τα email.
import { getStore } from "@netlify/blobs";
import { createHash, createHmac } from "node:crypto";
import { KEY_HASH } from "./eklektoi-alerts.mjs";

export const readingStores = () => [
  getStore({ name: "epistrofi-readings", consistency: "strong" }),
  getStore({ name: "oracle-readings", consistency: "strong" })
];
export const sentStore = () => getStore({ name: "anaktisi", consistency: "strong" });
export const unsubStore = () => getStore({ name: "apeggrafi", consistency: "strong" });

export const PATHS = { epistrofi: "/epistrofi", erotima: "/erotima", agapi: "/agapi", alitheia: "/alitheia", symvatotita: "/symvatotita",
  oikonomika: "/oikonomika", numerology: "/arithmologia", taro: "/taro", xartis: "/xartis", paidi: "/paidi", tyxeres: "/tyxeres-meres" };
export const TITLES = { epistrofi: "Θα επιστρέψει;", erotima: "Η δική μου ερώτηση", agapi: "Με σκέφτεται ακόμα;", alitheia: "Μου κρύβει κάτι;",
  symvatotita: "Ταιριάζουμε;", oikonomika: "Τα οικονομικά και η δουλειά μου", numerology: "Αριθμολογία", taro: "Ταρώ", xartis: "Ο Γενέθλιος Χάρτης σου", paidi: "Ο χάρτης του παιδιού", tyxeres: "Οι τυχερές μέρες της εβδομάδας" };

export function isAdmin(k) {
  k = String(k || "");
  if (!k) return false;
  const envKey = (process.env.METRISI_KEY || "").trim();
  return (envKey && k.trim() === envKey) || createHash("sha256").update(k).digest("hex") === KEY_HASH;
}
const secret = () => (process.env.METRISI_KEY || "").trim() || KEY_HASH;
export const emailHash = (e) => createHash("sha256").update(String(e || "").trim().toLowerCase()).digest("hex").slice(0, 24);
export const unsubToken = (e) => createHmac("sha256", secret()).update(String(e || "").trim().toLowerCase()).digest("hex").slice(0, 20);
export function unsubLink(origin, email) {
  const e = Buffer.from(String(email).trim().toLowerCase()).toString("base64url");
  return `${origin}/apeggrafi?e=${e}&t=${unsubToken(email)}`;
}

export const athensToday = (now = Date.now()) => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Athens", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(now));
const isPaid = (d) => !!(d.paidSession || d.full || d.released);
const toolOf = (d) => d.tool || "epistrofi";

// Η λίστα: δωρεάν απάντηση τις τελευταίες `days` μέρες (και πριν από τουλάχιστον 2 ώρες), καμία πληρωμή
// στο ίδιο εργαλείο με το ίδιο email, δεν έχει σταλεί ήδη, δεν έχει κάνει απεγγραφή. Ένα ανά email και εργαλείο.
export function pickCandidates(docs, { now = Date.now(), days = 3, sent = new Set(), unsub = new Set() } = {}) {
  const paidKeys = new Set();
  for (const d of docs) if (d && d.email && isPaid(d)) paidKeys.add(toolOf(d) + ":" + d.email);
  const best = new Map();
  for (const d of docs) {
    if (!d || !d.id || !d.email || /pliromes2021/i.test(d.email)) continue;
    if (d.kind && d.kind !== "main") continue;
    const tool = toolOf(d);
    if (!PATHS[tool] || isPaid(d)) continue;
    // Τυχερές μέρες: δεν έχουν κείμενο δωρεάν απάντησης· έχουν νόημα μόνο όσο δεν έχει τελειώσει η εβδομάδα τους.
    if (tool === "tyxeres") { const end = d.data && d.data.week && d.data.week.end; if (!end || end < athensToday(now)) continue; }
    else if (!d.teaser) continue;
    const t = Date.parse(d.createdAt || "");
    if (!t || now - t > days * 86400000 || now - t < 2 * 3600000) continue;
    const key = tool + ":" + d.email;
    if (paidKeys.has(key) || sent.has(d.id) || unsub.has(emailHash(d.email))) continue;
    const cur = best.get(key);
    if (!cur || Date.parse(cur.createdAt) < t) best.set(key, d);
  }
  return [...best.values()].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
}

export async function allDocs(store) {
  const { blobs } = await store.list();
  const out = [];
  for (let i = 0; i < blobs.length; i += 50) {
    const part = await Promise.all(blobs.slice(i, i + 50).map(b => store.get(b.key, { type: "json" }).catch(() => null)));
    out.push(...part);
  }
  return out.filter(Boolean);
}
