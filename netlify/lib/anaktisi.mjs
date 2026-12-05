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

export const PATHS = { epistrofi: "/epistrofi", erotima: "/erotima", agapi: "/agapi", alitheia: "/alitheia", symvatotita: "/symvatotita", gamos: "/gamos",
  oikonomika: "/oikonomika", numerology: "/arithmologia", taro: "/taro", xartis: "/xartis", paidi: "/paidi", tyxeres: "/tyxeres-meres", xanakerdise: "/xanakerdise", erotas: "/erotas", minima: "/minima", oneiro: "/oneiro", flytzani: "/flytzani", motivo: "/motivo", naioxi: "/nai-oxi", palami: "/palami", oroskoposplus: "/oroskopos-synexeia" };
export const TITLES = { epistrofi: "Θα επιστρέψει;", erotima: "Η δική μου ερώτηση", agapi: "Με σκέφτεται ακόμα;", alitheia: "Μου κρύβει κάτι;",
  symvatotita: "Ταιριάζουμε;", gamos: "Θα παντρευτούμε;", oikonomika: "Τα οικονομικά και η δουλειά μου", numerology: "Αριθμολογία", taro: "Ταρώ", xartis: "Ο Γενέθλιος Χάρτης σου", paidi: "Ο χάρτης του παιδιού", tyxeres: "Οι τυχερές μέρες της εβδομάδας", xanakerdise: "Πώς ξανακερδίζεις κάποιον που πλήγωσες", erotas: "Θα γνωρίσω τον έρωτα της ζωής μου το 2027;", minima: "Να του/της στείλω μήνυμα;", oneiro: "Τι σημαίνει το όνειρό μου;", flytzani: "Το φλιτζάνι σου", motivo: "Γιατί μου ξανασυμβαίνει το ίδιο;", naioxi: "Ναι ή όχι;", palami: "Η παλάμη σου", oroskoposplus: "Η συνέχεια του Ωροσκόπου σου" };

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
// Το αυτόματο email (anaktisi-auto) περνά minAgeMs = 30 λεπτά· η σελίδα διαχείρισης κρατά τις 2 ώρες.
export function pickCandidates(docs, { now = Date.now(), days = 3, sent = new Set(), unsub = new Set(), minAgeMs = 2 * 3600000 } = {}) {
  const paidKeys = new Set();
  for (const d of docs) if (d && d.email && isPaid(d)) paidKeys.add(toolOf(d) + ":" + d.email);
  const best = new Map();
  for (const d of docs) {
    if (!d || !d.id || !d.email || /pliromes2021/i.test(d.email)) continue;
    if (d.kind && d.kind !== "main") continue;
    // Όσοι ήρθαν με δώρο (src «doro») δεν πρέπει να πληρώσουν: δεν τους στέλνουμε δεύτερη ευκαιρία.
    if (/^doro/.test(String(d.src || ""))) continue;
    const tool = toolOf(d);
    if (!PATHS[tool] || isPaid(d)) continue;
    // Τυχερές μέρες: δεν έχουν κείμενο δωρεάν απάντησης· έχουν νόημα μόνο όσο δεν έχει τελειώσει η εβδομάδα τους.
    if (tool === "tyxeres") { const end = d.data && d.data.week && d.data.week.end; if (!end || end < athensToday(now)) continue; }
    else if (!d.teaser) continue;
    const t = Date.parse(d.createdAt || "");
    if (!t || now - t > days * 86400000 || now - t < minAgeMs) continue;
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
  gamos: "Είσαι ένα βήμα πριν μάθεις αν η σχέση σου έχει μέλλον και πόσο πιθανός είναι ο γάμος σας.",
  oikonomika: "Είσαι ένα βήμα πριν μάθεις πότε έρχεται η αλλαγή στα οικονομικά και στη δουλειά σου.",
  numerology: "Είσαι ένα βήμα πριν μάθεις τι κρύβουν οι αριθμοί της ζωής σου.",
  xartis: "Είσαι ένα βήμα πριν δεις ολόκληρο τον γενέθλιο χάρτη σου.",
  paidi: "Είσαι ένα βήμα πριν δεις ολόκληρο τον χάρτη του παιδιού.",
  tyxeres: "Είσαι ένα βήμα πριν μάθεις ποιες είναι οι τυχερές σου μέρες αυτή την εβδομάδα.",
  xanakerdise: "Είσαι ένα βήμα πριν μάθεις πόσο ανοιχτή είναι η πόρτα και πώς να ξαναβρείς τον άνθρωπο που έχασες.",
  erotas: "Είσαι ένα βήμα πριν μάθεις πότε ανοίγει η καρδιά σου μέσα στο 2027 και πώς θα είναι ο άνθρωπος που έρχεται.",
  minima: "Είσαι ένα βήμα πριν μάθεις την καλύτερη μέρα και ώρα για το μήνυμά σου και τι να γράψεις.",
  oneiro: "Είσαι ένα βήμα πριν μάθεις τι σημαίνουν όλα τα σύμβολα του ονείρου σου και τι σου λένε για τη ζωή σου τώρα.",
  flytzani: "Είσαι ένα βήμα πριν δεις όλα τα σχήματα του φλιτζανιού σου και τι έρχεται.",
  motivo: "Είσαι ένα βήμα πριν μάθεις γιατί ξαναζείς το ίδιο και πώς το σπας.",
  naioxi: "Είσαι ένα βήμα πριν μάθεις αν η απάντηση είναι ναι ή όχι.",
  palami: "Είσαι ένα βήμα πριν δεις όλες τις γραμμές του χεριού σου και τι λένε.",
  oroskoposplus: "Είσαι ένα βήμα πριν δεις ποιος άνθρωπος είναι γραμμένος για σένα και πότε ανοίγει η καρδιά σου το 2027."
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
  const kept = "Το Μαντείο κράτησε τον χρησμό σου ακριβώς όπως τον άφησες. Αρκεί ένα πάτημα για να τον ξεκλειδώσεις.";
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

// ── Βλάβη 26 έως 29/11/2026: χρησμοί που δεν πήραν ποτέ τη δωρεάν απάντηση (είχαν τελειώσει τα credits).
export const OUTAGE_FROM = Date.parse("2026-11-26T12:00:00Z");
export const OUTAGE_TO = Date.parse("2026-11-29T19:00:00Z");
export const outageKey = (id) => "out:" + id;
const ADMIN_EMAILS = /pliromes2021|astroaiuk2025/i;

// Υποψήφιοι: πρώτος χρησμός μέσα στη βλάβη, χωρίς δωρεάν απάντηση, όχι ανακατεύθυνση, όχι Τυχερές μέρες,
// ήταν το πρώτο δωρεάν άνοιγμα του ατόμου (το free-teaser-emails δείχνει σε αυτόν τον χρησμό), δεν πλήρωσε,
// δεν έχει πάρει απάντηση αργότερα στο ίδιο εργαλείο, δεν έχει κάνει απεγγραφή, δεν του έχει σταλεί ήδη.
export async function pickOutage(docs, { firstFree, sent = new Set(), unsub = new Set() }) {
  const answered = new Set();
  for (const d of docs) if (d && d.email && (d.teaser || d.full || d.paidSession)) answered.add((d.tool || "epistrofi") + ":" + d.email);
  const out = [];
  for (const d of docs) {
    if (!d || !d.id || !d.email || ADMIN_EMAILS.test(d.email)) continue;
    if (d.kind && d.kind !== "main") continue;
    const tool = d.tool || "epistrofi";
    if (tool === "tyxeres" || !PATHS[tool] || d.teaser || d.redirect || d.full || d.paidSession || d.released) continue;
    const t = Date.parse(d.createdAt || "");
    if (!t || t < OUTAGE_FROM || t > OUTAGE_TO) continue;
    if (answered.has(tool + ":" + d.email) || sent.has(outageKey(d.id)) || unsub.has(emailHash(d.email))) continue;
    if (!(await firstFree(d))) continue;
    out.push(d);
  }
  const best = new Map();
  for (const d of out) { const k = (d.tool || "epistrofi") + ":" + d.email; const c = best.get(k); if (!c || Date.parse(c.createdAt) < Date.parse(d.createdAt)) best.set(k, d); }
  return [...best.values()].sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt));
}

export function composeOutageEmail(d, origin, teaser) {
  const tool = d.tool || "epistrofi";
  const name = capName(d.inputs && d.inputs.name1);
  const link = `${origin}${PATHS[tool]}?resume=${d.id}`;
  const unsub = unsubLink(origin, d.email);
  const eklektoi = `${origin}/eklektoi`;
  const when = new Date(d.createdAt);
  const day = new Intl.DateTimeFormat("el-GR", { timeZone: "Europe/Athens", weekday: "long", day: "numeric", month: "long" }).format(when);
  const time = new Intl.DateTimeFormat("el-GR", { timeZone: "Europe/Athens", hour: "2-digit", minute: "2-digit", hour12: false }).format(when);
  const greet = name ? `Γεια σου ${name},` : "Γεια σου,";
  const art = /^Σάββατο/i.test(day) ? "Το" : "Την";
  const intro = `${art} ${day}, στις ${time}, ζήτησες από το Μαντείο τον χρησμό σου στο «${TITLES[tool]}», αλλά λόγω ενός τεχνικού προβλήματος δεν εμφανίστηκε. Το Μαντείο σου ζητά ειλικρινά συγγνώμη. Ο χρησμός σου είναι πλέον έτοιμος:`;
  const giftHead = "Με τον χρησμό σου, 1 μήνας στους Εκλεκτούς του ΜΑΝΤΕΙΟΥ";
  const gift = "Εκεί το Μαντείο παρακολουθεί τον αστρολογικό χάρτη σου και σου γράφει πριν από κάθε σημαντική στιγμή της ζωής σου, σαν να έχεις τον δικό σου προσωπικό αστρολόγο.";
  const subject = "Ο χρησμός σου είναι έτοιμος";
  // Ο χαιρετισμός είναι ήδη στην αρχή του email: κόβεται η πρώτη πρόταση της απάντησης αν είναι κι αυτή χαιρετισμός.
  const body = String(teaser || "").trim().replace(/^Γεια σου[^.!;]*[.!;]\s*/, "");
  const paras = body.split(/\n\s*\n|\n/).filter(Boolean);
  const text = [greet, "", intro, "", ...paras, "", "Δες τη συνέχεια του χρησμού σου εδώ:", link, "", "+", "ΔΩΡΕΑΝ", giftHead, "", gift, "",
    "Δες τι περιλαμβάνουν οι Εκλεκτοί του Μαντείου:", eklektoi, "", "Με αγάπη,", "Το Μαντείο", "",
    "Αν δεν θέλεις να λαμβάνεις άλλα email από το Μαντείο, πάτησε εδώ:", unsub].join("\n");
  const p = (s, st = "") => `<p style="margin:0 0 16px;${st}">${s}</p>`;
  const btn = (href, label) => `<p style="margin:0 0 22px;text-align:center"><a href="${escH(href)}" style="display:inline-block;background:#D9B25C;color:#14122a;text-decoration:none;font-weight:bold;padding:13px 22px;border-radius:10px">${label}</a></p>`;
  const html = `<!DOCTYPE html><html lang="el"><body style="margin:0;background:#0B0A16"><div style="max-width:560px;margin:0 auto;padding:28px 20px;font-family:Georgia,'Times New Roman',serif;font-size:16px;line-height:1.6;color:#F5F1E8;background:#0B0A16">
<p style="margin:0 0 22px;text-align:center;color:#D9B25C;letter-spacing:3px;font-size:13px">ΤΟ ΜΑΝΤΕΙΟ</p>
${p(escH(greet))}${p(escH(intro))}
<div style="border-left:2px solid #D9B25C;padding:4px 0 4px 16px;margin:0 0 22px;font-style:italic">${paras.map(x => p(escH(x))).join("")}</div>
${btn(link, "Δες τη συνέχεια του χρησμού σου")}
<p style="margin:6px 0 0;text-align:center;color:#D9B25C;font-size:26px;line-height:1;font-weight:bold">+</p>
<p style="margin:2px 0 4px;text-align:center;color:#D9B25C;letter-spacing:3px;font-weight:bold">ΔΩΡΕΑΝ</p>
<p style="margin:0 0 16px;text-align:center;font-weight:bold">${escH(giftHead)}</p>
${p(escH(gift))}${btn(eklektoi, "Δες τι περιλαμβάνουν οι Εκλεκτοί")}
${p("Με αγάπη,<br>Το Μαντείο")}
<p style="margin:28px 0 0;font-size:12px;color:#9C96AE;text-align:center">Αν δεν θέλεις να λαμβάνεις άλλα email από το Μαντείο, <a href="${escH(unsub)}" style="color:#9C96AE">πάτησε εδώ</a>.</p>
</div></body></html>`;
  return { subject, text, html, unsub };
}
