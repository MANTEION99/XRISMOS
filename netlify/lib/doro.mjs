// «Χάρισε έναν χρησμό» (/doro): ο αγοραστής πληρώνει 19,99€ και ο παραλήπτης ανοίγει έναν πλήρη χρησμό χωρίς πληρωμή.
// Κάθε δώρο είναι ένα blob «g:<id>» (id = UUID της αγοράς) και ένα «c:<κωδικός>» που δείχνει στο id.
// Ο κωδικός πηγαίνει μόνο στον παραλήπτη, μέσα στο email του. Δένεται με τον πρώτο χρησμό που ανοίγει
// (αν εκείνος ο χρησμός δεν απαντήθηκε λόγω κανόνα ασφαλείας, ο κωδικός ξαναδένεται σε νέα ερώτηση).
import { getStore } from "@netlify/blobs";
import { randomBytes } from "node:crypto";
import { sendBrevo } from "./brevo.mjs";

export const PRICE_CENTS = 1999;
export const NAME = "Χάρισε έναν χρησμό";
// Οι χρησμοί των 19,99€ που μπορεί να χαρίσει κάποιος.
export const GIFT_TOOLS = {
  epistrofi: { title: "Θα επιστρέψει;", path: "/epistrofi" },
  agapi: { title: "Με σκέφτεται ακόμα;", path: "/agapi" },
  alitheia: { title: "Μου κρύβει κάτι;", path: "/alitheia" },
  symvatotita: { title: "Ταιριάζουμε;", path: "/symvatotita" },
  gamos: { title: "Θα παντρευτούμε;", path: "/gamos" },
  erotas: { title: "Θα γνωρίσω τον έρωτα της ζωής μου το 2027;", path: "/erotas" },
  oikonomika: { title: "Τα οικονομικά και η δουλειά μου", path: "/oikonomika" },
  erotima: { title: "Η δική μου ερώτηση", path: "/erotima" },
  numerology: { title: "Αριθμολογία", path: "/arithmologia" },
  taro: { title: "Ταρώ", path: "/taro" }
};

export const store = () => getStore({ name: "doro", consistency: "strong" });
export const validId = (x) => /^[0-9a-f-]{36}$/.test(String(x || ""));
export const validCode = (x) => /^[A-HJ-NP-Z2-9]{12}$/.test(String(x || ""));
const ALPH = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export function newCode() {
  const b = randomBytes(12);
  let s = "";
  for (let i = 0; i < 12; i++) s += ALPH[b[i] % ALPH.length];
  return s;
}
const email = (x) => String(x || "").trim().toLowerCase().slice(0, 120);
export const validEmail = (x) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email(x));
const clean = (x, n) => String(x || "").replace(/[\u0000-\u001f<>]/g, " ").replace(/\s+/g, " ").trim().slice(0, n);
const cleanMsg = (x) => String(x || "").replace(/[\u0000-\u0009\u000b-\u001f<>]/g, " ").replace(/\n{3,}/g, "\n\n").trim().slice(0, 300);
export const athensDay = (d = new Date()) => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Athens", year: "numeric", month: "2-digit", day: "2-digit" }).format(d);

// Πότε φεύγει: «now» ή μια μέρα (ΕΕΕΕ-ΜΜ-ΗΗ) έως 90 μέρες μπροστά. Τα δώρα για συγκεκριμένη μέρα φεύγουν στις 9 το πρωί ώρα Ελλάδας.
export function parseWhen(w) {
  const s = String(w || "now");
  if (s === "now") return { when: "now" };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
  const today = athensDay();
  const max = athensDay(new Date(Date.now() + 90 * 86400000));
  if (s < today || s > max) return null;
  return { when: s === today ? "now" : s };
}
// Η ώρα αποστολής: 9 το πρωί Ελλάδας της μέρας (09:00 Athens = 07:00 UTC τον χειμώνα, 06:00 το καλοκαίρι).
export function sendAtMs(day) {
  for (const h of [6, 7]) {
    const t = Date.parse(`${day}T0${h}:00:00Z`);
    const hh = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Athens", hour: "2-digit", hour12: false }).format(new Date(t));
    if (hh === "09") return t;
  }
  return Date.parse(`${day}T07:00:00Z`);
}

export async function createGift(b) {
  const tool = b.tool === "any" ? "any" : (GIFT_TOOLS[b.tool] ? b.tool : null);
  const w = parseWhen(b.when);
  const g = {
    id: crypto.randomUUID(), code: newCode(), tool,
    toName: clean(b.toName, 40), toEmail: email(b.toEmail), fromName: clean(b.fromName, 40), anon: !!b.anon,
    message: cleanMsg(b.message), buyerEmail: email(b.buyerEmail), when: w && w.when,
    status: "pending", createdAt: new Date().toISOString(), src: clean(b.src, 80)
  };
  const err = !tool ? "Διάλεξε χρησμό." : !g.toName ? "Γράψε το όνομα του παραλήπτη." : !validEmail(g.toEmail) ? "Γράψε σωστά το email του παραλήπτη."
    : !validEmail(g.buyerEmail) ? "Γράψε σωστά το δικό σου email." : !w ? "Διάλεξε πότε θα σταλεί το δώρο." : (!g.anon && !g.fromName) ? "Γράψε το όνομά σου ή διάλεξε να μείνεις κρυφός/κρυφή." : "";
  if (err) return { error: err };
  if (g.when !== "now") g.sendAt = sendAtMs(g.when);
  const st = store();
  await st.setJSON("g:" + g.id, g);
  await st.setJSON("c:" + g.code, { id: g.id });
  return { gift: g };
}

export const getGift = (id) => validId(id) ? store().get("g:" + id, { type: "json" }) : null;
export async function giftByCode(code) {
  if (!validCode(code)) return null;
  const p = await store().get("c:" + code, { type: "json" });
  return p && p.id ? getGift(p.id) : null;
}
export const saveGift = (g) => store().setJSON("g:" + g.id, g);

// Στοιχεία που βλέπει ο παραλήπτης στη σελίδα του δώρου (χωρίς τα email).
export function publicGift(g) {
  return { ok: true, tool: g.tool, toolTitle: g.tool !== "any" && GIFT_TOOLS[g.tool] ? GIFT_TOOLS[g.tool].title : "", toName: g.toName,
    from: g.anon ? "" : g.fromName, message: g.message, used: !!g.readingId && !g.reusable, usedTool: g.usedTool || "",
    usedPath: g.usedTool && GIFT_TOOLS[g.usedTool] ? GIFT_TOOLS[g.usedTool].path : "", usedReading: g.readingId || "" };
}

// Ο παραλήπτης ανοίγει τον χρησμό: η «πληρωμή» είναι ο κωδικός δώρου. Επιστρέφει ψεύτικη συνεδρία, όπως οι Εκλεκτοί.
export async function claimGift(sessionId, tool, readingId) {
  const code = String(sessionId || "").slice(3);
  if (!validCode(code) || !GIFT_TOOLS[tool] || !validId(readingId)) return null;
  const g = await giftByCode(code);
  if (!g || g.status !== "paid") return null;
  if (g.tool !== "any" && g.tool !== tool) return null;
  if (g.readingId && g.readingId !== readingId) {
    // Ο κωδικός έχει δεθεί με άλλον χρησμό. Ξαναδένεται μόνο αν εκείνος δεν απαντήθηκε λόγω κανόνα ασφαλείας.
    const { oracleStore } = await import("./oracle-store.mjs");
    const { readingsStore } = await import("./epistrofi-common.mjs");
    const old = (await oracleStore().get(g.readingId, { type: "json" }).catch(() => null)) || (await readingsStore().get(g.readingId, { type: "json" }).catch(() => null));
    if (!old || !old.redirect || old.full) return null;
  }
  if (g.readingId !== readingId) {
    g.readingId = readingId; g.usedTool = tool; g.usedAt = new Date().toISOString();
    await saveGift(g);
  }
  return { id: sessionId, gift: true, payment_status: "paid", payment_intent: null,
    metadata: { tool, reading_id: readingId, src: "doro" }, customer_details: { name: g.toName, email: g.toEmail } };
}

// Επιβεβαίωση πληρωμής αγοράς δώρου (Stripe cs_ ή Viva vv_).
export async function verifyPurchase(g, sessionId) {
  const sid = String(sessionId || "");
  if (/^vv_\d{6,20}$/.test(sid)) {
    const { vivaSession } = await import("./viva.mjs");
    return vivaSession(sid, "doro", g.id);
  }
  if (!/^cs_[A-Za-z0-9_]+$/.test(sid)) return null;
  const r = await fetch(`https://api.stripe.com/v1/checkout/sessions/${sid}?expand[]=payment_intent`, { headers: { Authorization: `Bearer ${process.env.STRIPE_SECRET_KEY}` } });
  const s = await r.json().catch(() => ({}));
  if (!s.metadata || s.metadata.tool !== "doro" || s.metadata.reading_id !== g.id) return null;
  const pi = s.payment_intent && typeof s.payment_intent === "object" ? s.payment_intent : null;
  if (s.payment_status !== "paid" && !(pi && pi.status === "succeeded")) return null;
  return s;
}

// Μία φορά ανά δώρο: σημειώνεται πληρωμένο, μετράει η πληρωμή, φεύγουν τα email.
export async function markPaid(g, s, origin) {
  if (g.status === "paid") return g;
  g.status = "paid"; g.paidAt = new Date().toISOString(); g.session = s.id;
  if (!g.buyerEmail && s.customer_details && s.customer_details.email) g.buyerEmail = email(s.customer_details.email);
  await saveGift(g);
  try { const { recordSession } = await import("./metrisi-pliromes.mjs"); await recordSession({ ...s, metadata: { ...(s.metadata || {}), tool: "doro" } }); } catch (e) { console.error("[doro] metrisi", e.message); }
  try { await sendBuyerConfirm(g, origin); } catch (e) { console.error("[doro] buyer", g.id, e.message); }
  if (g.when === "now") await sendToRecipient(g, origin);
  return g;
}

export async function sendToRecipient(g, origin) {
  if (g.sentAt) return true;
  try {
    await sendBrevo({ to: g.toEmail, ...recipientEmail(g, origin) });
    g.sentAt = new Date().toISOString();
    await saveGift(g);
    if (g.when !== "now") { try { await sendBrevo({ to: g.buyerEmail, ...buyerSentEmail(g) }); } catch (e) { console.error("[doro] buyer-sent", e.message); } }
    return true;
  } catch (e) {
    console.error("[doro] recipient", g.id, e.message);
    g.sendError = String(e.message).slice(0, 200); await saveGift(g);
    return false;
  }
}
async function sendBuyerConfirm(g, origin) {
  await sendBrevo({ to: g.buyerEmail, ...buyerConfirmEmail(g, origin) });
}

/* ---------- Τα email ---------- */
const esc = (t) => String(t || "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const dayLabel = (d) => { const [y, m, dd] = d.split("-"); return `${+dd}/${+m}/${y}`; };
function frame(inner) {
  return `<!doctype html><html lang="el"><body style="margin:0;background:#f6f1e7;padding:24px 12px;font-family:Georgia,'Times New Roman',serif;color:#1d1a14">
<div style="max-width:520px;margin:0 auto;background:#fffdf8;border:1px solid #e4d6b4;border-radius:16px;padding:30px 24px;text-align:center">
<div style="letter-spacing:6px;font-size:12px;color:#9a7a2e">ΤΟ ΜΑΝΤΕΙΟ</div>${inner}
<div style="margin-top:26px;font-size:12.5px;color:#8a7a5a;font-family:Arial,sans-serif">Το Μαντείο · manteio.live · για ψυχαγωγικούς σκοπούς</div></div></body></html>`;
}
export function recipientEmail(g, origin) {
  const link = `${origin}/doro?c=${g.code}`;
  const what = g.tool !== "any" && GIFT_TOOLS[g.tool] ? `«${GIFT_TOOLS[g.tool].title}»` : "όποιον χρησμό διαλέξεις εσύ";
  const fromLine = g.anon ? "Κάποιος που σε αγαπά" : esc(g.fromName);
  const msg = g.message ? `<div style="margin:22px auto 0;max-width:420px;padding:18px 16px;border-left:2px solid #c9a55a;background:#faf5ea;text-align:left;font-size:17px;line-height:1.6;font-style:italic;white-space:pre-line">${esc(g.message)}<div style="margin-top:10px;font-style:normal;font-size:15px;color:#9a7a2e">${fromLine}</div></div>` : "";
  const html = frame(`<h1 style="font-weight:normal;font-size:27px;line-height:1.3;margin:18px 0 6px">${esc(g.toName)}, κάποιος που σε αγαπά σου χάρισε έναν χρησμό από Το Μαντείο</h1>
<p style="font-size:16px;line-height:1.6;color:#4a4436;margin:10px 0 0">Το δώρο σου είναι ${what}, γραμμένος πάνω στον δικό σου γενέθλιο χάρτη, με ημερομηνίες από τον πραγματικό ουρανό.</p>${msg}
<a href="${link}" style="display:inline-block;margin-top:26px;padding:14px 28px;border-radius:26px;background:#b08a3e;color:#fff;text-decoration:none;font-family:Arial,sans-serif;font-weight:bold;font-size:16px">Άνοιξε το δώρο σου</a>
<p style="font-size:13.5px;color:#8a7a5a;margin-top:16px;font-family:Arial,sans-serif">Δεν χρειάζεται να πληρώσεις τίποτα. Το δώρο ανοίγει έναν χρησμό, μία φορά.</p>`);
  const text = `${g.toName}, κάποιος που σε αγαπά σου χάρισε έναν χρησμό από Το Μαντείο.\n\n${g.message ? g.message + "\n" + (g.anon ? "Κάποιος που σε αγαπά" : g.fromName) + "\n\n" : ""}Άνοιξε το δώρο σου: ${link}`;
  return { subject: "Κάποιος που σε αγαπά σου χάρισε έναν χρησμό από Το Μαντείο", html, text };
}
function buyerConfirmEmail(g, origin) {
  const what = g.tool !== "any" && GIFT_TOOLS[g.tool] ? `«${GIFT_TOOLS[g.tool].title}»` : "έναν χρησμό της επιλογής του/της";
  const when = g.when === "now" ? "Το email με το δώρο στάλθηκε μόλις τώρα" : `Το email με το δώρο θα φύγει στις ${dayLabel(g.when)}, στις 9 το πρωί`;
  const html = frame(`<h1 style="font-weight:normal;font-size:26px;line-height:1.3;margin:18px 0 6px">Το δώρο σου είναι έτοιμο</h1>
<p style="font-size:16px;line-height:1.6;color:#4a4436">Χάρισες ${what} στον/στην ${esc(g.toName)} (${esc(g.toEmail)}).</p>
<p style="font-size:16px;line-height:1.6;color:#4a4436">${when}. Θα το βρει στο email του/της, με το μήνυμά σου και έναν σύνδεσμο για να ανοίξει τον χρησμό χωρίς πληρωμή.</p>
<p style="font-size:14px;line-height:1.6;color:#8a7a5a;font-family:Arial,sans-serif">Αν δεν το βρει, να κοιτάξει και στα Ανεπιθύμητα ή στις Προωθήσεις. Για οτιδήποτε, απάντησε σε αυτό το email.</p>`);
  return { subject: "Το δώρο σου από Το Μαντείο είναι έτοιμο", html, text: `Χάρισες ${what} στον/στην ${g.toName} (${g.toEmail}). ${when}.` };
}
function buyerSentEmail(g) {
  const html = frame(`<h1 style="font-weight:normal;font-size:26px;line-height:1.3;margin:18px 0 6px">Το δώρο σου στάλθηκε</h1>
<p style="font-size:16px;line-height:1.6;color:#4a4436">Ο/Η ${esc(g.toName)} μόλις πήρε στο email του/της τον χρησμό που του/της χάρισες, μαζί με το μήνυμά σου.</p>`);
  return { subject: "Το δώρο σου στάλθηκε", html, text: `Ο/Η ${g.toName} μόλις πήρε το δώρο σου.` };
}
// Δεύτερη ευκαιρία για αγορά δώρου που δεν ολοκληρώθηκε (μία φορά).
export function buyerReminderEmail(g, origin, unsub) {
  const link = `${origin}/doro?buy=${g.id}`;
  const html = frame(`<h1 style="font-weight:normal;font-size:26px;line-height:1.3;margin:18px 0 6px">Το δώρο σου για τον/την ${esc(g.toName)} περιμένει</h1>
<p style="font-size:16px;line-height:1.6;color:#4a4436">Έγραψες το μήνυμα, αλλά η πληρωμή δεν ολοκληρώθηκε και το δώρο δεν στάλθηκε. Τα στοιχεία σου είναι κρατημένα, χρειάζεται μόνο η πληρωμή.</p>
<a href="${link}" style="display:inline-block;margin-top:18px;padding:14px 28px;border-radius:26px;background:#b08a3e;color:#fff;text-decoration:none;font-family:Arial,sans-serif;font-weight:bold;font-size:16px">Ολοκλήρωσε το δώρο</a>
<p style="font-size:12.5px;color:#8a7a5a;margin-top:18px;font-family:Arial,sans-serif"><a href="${unsub}" style="color:#8a7a5a">Δεν θέλω άλλα τέτοια email</a></p>`);
  return { subject: `Το δώρο σου για τον/την ${g.toName} δεν στάλθηκε ακόμα`, html, text: `Η πληρωμή για το δώρο δεν ολοκληρώθηκε. Ολοκλήρωσέ το εδώ: ${link}`, unsub };
}
