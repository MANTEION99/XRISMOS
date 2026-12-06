// Ειδοποίηση στον Σάββα για πληρωμές που ξεκίνησαν και δεν ολοκληρώθηκαν (IRIS μέσω Viva, κάρτα, Apple Pay και
// Google Pay μέσω Stripe). Τρέχει κάθε 30 λεπτά, κοιτάζει παραγγελίες από 30 λεπτά έως 6 ώρες πριν, και στέλνει
// ΕΝΑ email ανά πελάτισσα και εργαλείο. Αν πληρώσει μετά, ή αν έχει ήδη πληρώσει αλλιώς, δεν στέλνει τίποτα.
// Στην πελάτισσα δεν στέλνεται τίποτα.
import { getStore } from "@netlify/blobs";
import { readingStores, TITLES } from "../lib/anaktisi.mjs";
import { sendBrevo } from "../lib/brevo.mjs";

const TO = "astroaiuk2025@gmail.com";
const MIN_AGE = 30 * 60000, MAX_AGE = 6 * 3600000;
const alerted = () => getStore({ name: "pay-alerts", consistency: "strong" });
const esc = (s) => String(s || "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const athens = (t) => new Date(t).toLocaleString("el-GR", { timeZone: "Europe/Athens", day: "numeric", month: "numeric", hour: "2-digit", minute: "2-digit" });
const euro = (c) => (Number(c || 0) / 100).toFixed(2).replace(".", ",") + "€";
const baseTool = (t) => String(t || "").replace(/_q[23]$|_s[123]$/, "");
const STEP_NAME = { s1: "σύντομη απάντηση 4,99€", s2: "συνέχεια +5€", s3: "συνέχεια +10€" };
const toolName = (t) => {
  const b = baseTool(t), m = /_q([23])$/.exec(String(t || "")), st = /_(s[123])$/.exec(String(t || ""));
  return (TITLES[b] || b || "άγνωστο") + (m ? `, ${m[1]}η ερώτηση` : "") + (st ? `, ${STEP_NAME[st[1]]}` : "");
};

async function readingOf(id) {
  if (!/^[0-9a-f-]{36}$/i.test(String(id || ""))) return null;
  for (const st of readingStores()) {
    const d = await st.get(id, { type: "json" }).catch(() => null);
    if (d) return d;
  }
  return null;
}

// Όλες οι προσπάθειες πληρωμής του διαστήματος, από Viva και Stripe.
async function attempts(now) {
  const out = [];
  const vs = getStore({ name: "viva-orders", consistency: "strong" });
  const { blobs } = await vs.list().catch(() => ({ blobs: [] }));
  // Οι κωδικοί της Viva μεγαλώνουν με τον χρόνο: κοιτάμε μόνο τις πιο πρόσφατες παραγγελίες.
  const recent = blobs.map((b) => b.key).sort((x, y) => (y.length - x.length) || (y < x ? -1 : y > x ? 1 : 0)).slice(0, 200);
  for (const key of recent) {
    const o = await vs.get(key, { type: "json" }).catch(() => null);
    if (!o || !o.createdAt) continue;
    const t = Date.parse(o.createdAt);
    if (now - t > MAX_AGE + 3600000) continue;
    out.push({ via: "IRIS", t, paid: !!o.paid, tool: o.tool, reading: o.readingId || "", amount: o.amount, email: o.email || "", ref: "vv_" + o.orderCode, status: o.lastStatus || "" });
  }
  const key = process.env.STRIPE_SECRET_KEY;
  if (key) {
    const since = Math.floor((now - MAX_AGE - 3600000) / 1000);
    let url = `https://api.stripe.com/v1/checkout/sessions?limit=100&created[gte]=${since}`;
    for (let page = 0; page < 5 && url; page++) {
      const r = await fetch(url, { headers: { Authorization: `Bearer ${key}` } });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) { console.error("[pay-alerts] stripe", d && d.error && d.error.message); break; }
      for (const s of d.data || []) {
        const m = s.metadata || {};
        if (m.kind === "eklektoi") continue;   // οι συνδρομές Εκλεκτών έχουν δική τους ροή
        out.push({ via: "κάρτα / Apple Pay / Google Pay", t: s.created * 1000, paid: s.status === "complete", tool: m.tool, reading: m.reading_id || "", amount: s.amount_total, email: (s.customer_details && s.customer_details.email) || "", ref: s.id, status: s.status });
      }
      url = d.has_more && d.data.length ? `https://api.stripe.com/v1/checkout/sessions?limit=100&created[gte]=${since}&starting_after=${d.data[d.data.length - 1].id}` : "";
    }
  }
  return out;
}

export default async () => {
  const now = Date.now();
  let all;
  try { all = await attempts(now); } catch (e) { console.error("[pay-alerts]", e); return; }

  // Ομαδοποίηση ανά πελάτισσα και εργαλείο (ίδιος χρησμός), ώστε πολλές προσπάθειες να βγάζουν ένα email.
  const groups = new Map();
  for (const a of all) {
    const k = a.reading ? `${a.reading}:${baseTool(a.tool)}` : a.ref;
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(a);
  }

  const items = [];
  for (const [k, list] of groups) {
    if (list.some((a) => a.paid)) continue;                       // πλήρωσε με κάποιον τρόπο
    const last = Math.max(...list.map((a) => a.t));
    if (now - last < MIN_AGE || now - last > MAX_AGE) continue;    // πολύ νωρίς ή πολύ παλιό
    if (await alerted().get(k)) continue;                          // έχει ήδη σταλεί
    const r = list[0].reading ? await readingOf(list[0].reading) : null;
    if (r && (r.paidSession || r.full || r.released)) continue;    // ο χρησμός πληρώθηκε τελικά
    const i = (r && r.inputs) || {};
    items.push({
      k, tool: toolName(list[0].tool), amount: list[0].amount, tries: list.length,
      ways: [...new Set(list.map((a) => a.via))].join(", "), first: Math.min(...list.map((a) => a.t)), last,
      name: i.name1 || "", email: (r && r.email) || list.find((a) => a.email)?.email || ""
    });
  }
  if (!items.length) return;

  const rows = items.map((x) => `<p style="margin:0 0 14px;padding:10px 12px;border:1px solid #ddd;border-radius:8px">
<b>${esc(x.tool)}</b> · ${euro(x.amount)}<br>
${x.name ? `Όνομα: ${esc(x.name)}<br>` : ""}Email: ${x.email ? esc(x.email) : "δεν το έδωσε"}<br>
Τρόπος: ${esc(x.ways)} · ${x.tries > 1 ? `${x.tries} προσπάθειες` : "1 προσπάθεια"}<br>
Ώρα: ${athens(x.first)}${x.tries > 1 ? ` έως ${athens(x.last)}` : ""}</p>`).join("");
  const text = items.map((x) => `${x.tool} · ${euro(x.amount)}\nΌνομα: ${x.name || "-"}\nEmail: ${x.email || "δεν το έδωσε"}\nΤρόπος: ${x.ways} · ${x.tries} προσπάθειες\nΏρα: ${athens(x.first)}`).join("\n\n");
  try {
    await sendBrevo({
      to: TO,
      subject: items.length === 1 ? `Πληρωμή που δεν ολοκληρώθηκε: ${items[0].tool}` : `${items.length} πληρωμές που δεν ολοκληρώθηκαν`,
      html: `<div style="font:15px/1.5 Arial,sans-serif;color:#1a1a1a"><p>Ξεκίνησαν πληρωμή και δεν την ολοκλήρωσαν (πάνω από 30 λεπτά πριν):</p>${rows}<p style="color:#777;font-size:13px">Όλα τα στοιχεία είναι και στη manteio.live/pelates.</p></div>`,
      text
    });
    for (const x of items) await alerted().setJSON(x.k, { at: now });
  } catch (e) {
    console.error("[pay-alerts] send", e.message);
  }
};

export const config = { schedule: "*/30 * * * *" };
