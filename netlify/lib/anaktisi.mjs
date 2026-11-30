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

// Η πρώτη γραμμή του email, ανά εργαλείο. Στα εργαλεία με ερώτηση μπαίνει η ίδια η ερώτηση.
const HOOKS = {
  epistrofi: "Είσαι ένα βήμα πριν μάθεις αν ο άνθρωπος που αγαπάς θα γυρίσει κοντά σου.",
  agapi: "Είσαι ένα βήμα πριν μάθεις αν ο άνθρωπος που αγαπάς σε σκέφτεται ακόμα.",
  alitheia: "Είσαι ένα βήμα πριν μάθεις αν σου κρύβει κάτι ο άνθρωπος που έχεις δίπλα σου.",
  symvatotita: "Είσαι ένα βήμα πριν μάθεις αν εσύ και ο άνθρωπος που σε ενδιαφέρει ταιριάζετε στ' αλήθεια.",
  oikonomika: "Είσαι ένα βήμα πριν μάθεις πότε έρχεται η αλλαγή στα οικονομικά και στη δουλειά σου.",
  numerology: "Είσαι ένα βήμα πριν μάθεις τι κρύβουν οι αριθμοί της ζωής σου.",
  xartis: "Είσαι ένα βήμα πριν δεις ολόκληρο τον γενέθλιο χάρτη σου.",
  paidi: "Είσαι ένα βήμα πριν δεις ολόκληρο τον χάρτη του παιδιού.",
  tyxeres: "Είσαι ένα βήμα πριν μάθεις ποιες είναι οι τυχερές σου μέρες αυτή την εβδομάδα."
};
const QUESTION_TOOLS = new Set(["erotima", "taro", "oikonomika"]);
const capName = (s) => { s = String(s || "").trim(); return s ? s.charAt(0).toUpperCase() + s.slice(1) : ""; };
const escH = (s) => String(s || "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

export function composeEmail(d, origin) {
  const tool = d.tool || "epistrofi";
  const name = capName(d.inputs && d.inputs.name1);
  const q = String((d.inputs && d.inputs.question) || "").trim();
  const link = `${origin}${PATHS[tool]}?resume=${d.id}`;
  const unsub = unsubLink(origin, d.email);
  const eklektoi = `${origin}/eklektoi`;
  const greet = name ? `Γεια σου ${name},` : "Γεια σου,";
  const hookLines = (QUESTION_TOOLS.has(tool) && q)
    ? ["Ρώτησες το Μαντείο:", `«${q}»`, "Είσαι ένα βήμα πριν μάθεις την απάντηση."]
    : [HOOKS[tool] || `Ο χρησμός σου «${TITLES[tool]}» έμεινε στη μέση.`];
  const kept = "Ο χρησμός σου έμεινε στη μέση. Το Μαντείο τον κράτησε για σένα, όπως τον άφησες.";
  const giftHead = "Με τον χρησμό σου, 1 μήνας στους Εκλεκτούς του ΜΑΝΤΕΙΟΥ";
  const gift = "Εκεί το Μαντείο παρακολουθεί τον αστρολογικό χάρτη σου και σου γράφει πριν από κάθε σημαντική στιγμή της ζωής σου, σαν να έχεις τον δικό σου προσωπικό αστρολόγο.";
  const subject = "Ο χρησμός σου σε περιμένει";
  const text = [greet, "", ...hookLines, "", kept, "", "Δες ολόκληρο τον χρησμό σου εδώ:", link, "", "+", "ΔΩΡΕΑΝ", giftHead, "", gift, "",
    "Δες τι περιλαμβάνουν οι Εκλεκτοί του Μαντείου:", eklektoi, "", "Με αγάπη,", "Το Μαντείο", "",
    "Αν δεν θέλεις να λαμβάνεις άλλα email από το Μαντείο, πάτησε εδώ:", unsub].join("\n");
  const p = (s, st = "") => `<p style="margin:0 0 16px;${st}">${s}</p>`;
  const hookHtml = hookLines.map((l, i) => p(escH(l), (QUESTION_TOOLS.has(tool) && q && i === 1) ? "font-style:italic;color:#D9B25C;font-size:18px;" : "")).join("");
  const btn = (href, label) => `<p style="margin:0 0 22px;text-align:center"><a href="${escH(href)}" style="display:inline-block;background:#D9B25C;color:#14122a;text-decoration:none;font-weight:bold;padding:13px 22px;border-radius:10px">${label}</a></p>`;
  const html = `<!DOCTYPE html><html lang="el"><body style="margin:0;background:#0B0A16"><div style="max-width:560px;margin:0 auto;padding:28px 20px;font-family:Georgia,'Times New Roman',serif;font-size:16px;line-height:1.6;color:#F5F1E8;background:#0B0A16">
<p style="margin:0 0 22px;text-align:center;color:#D9B25C;letter-spacing:3px;font-size:13px">ΤΟ ΜΑΝΤΕΙΟ</p>
${p(escH(greet))}${hookHtml}${p(escH(kept))}${btn(link, "Δες ολόκληρο τον χρησμό σου")}
<p style="margin:6px 0 0;text-align:center;color:#D9B25C;font-size:26px;line-height:1;font-weight:bold">+</p>
<p style="margin:2px 0 4px;text-align:center;color:#D9B25C;letter-spacing:3px;font-weight:bold">ΔΩΡΕΑΝ</p>
<p style="margin:0 0 16px;text-align:center;font-weight:bold">${escH(giftHead)}</p>
${p(escH(gift))}${btn(eklektoi, "Δες τι περιλαμβάνουν οι Εκλεκτοί")}
${p("Με αγάπη,<br>Το Μαντείο")}
<p style="margin:28px 0 0;font-size:12px;color:#9C96AE;text-align:center">Αν δεν θέλεις να λαμβάνεις άλλα email από το Μαντείο, <a href="${escH(unsub)}" style="color:#9C96AE">πάτησε εδώ</a>.</p>
</div></body></html>`;
  return { subject, text, html, unsub };
}
