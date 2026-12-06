// Μέτρηση πληρωμών από τον server, χωρίς cookies και χωρίς προσωπικά στοιχεία.
// Μια πληρωμή μετράει μία φορά για πάντα, μόνο όταν την έχει επιβεβαιώσει το Stripe ή η Viva,
// και γράφεται στη μέρα που έγινε (ώρα Ελλάδας). Κρατάμε μόνο ένα σύντομο αποτύπωμα του κωδικού πληρωμής.
// Τα ανοίγματα της πληρωμένης απάντησης μετά το πρώτο μετράνε χωριστά, ως «ksanaeidan».
import { getStore } from "@netlify/blobs";
import { createHash } from "node:crypto";

const dayStore = () => getStore({ name: "metrisi", consistency: "strong" });
const payStore = () => getStore({ name: "metrisi-pliromes", consistency: "strong" });
const hashId = (id) => createHash("sha256").update(String(id)).digest("hex").slice(0, 16);

export function athensDay(d = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Athens", year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
}

// Το όνομα της σελίδας όπως το γράφει η μέτρηση (π.χ. η υπηρεσία tyxeres ζει στη σελίδα tyxeres-meres).
const PAGE_OF = { tyxeres: "tyxeres-meres", naioxi: "nai-oxi", oroskoposplus: "oroskopos-synexeia" };
function splitTool(tool) {
  const t = String(tool || "").toLowerCase().replace(/[^a-z0-9_-]/g, "").slice(0, 40);
  const m = /^(.*)_q([23])$/.exec(t);
  const sm = /^(.*)_(s[123])$/.exec(t);   // η σκάλα των Οικονομικών
  const base = m ? m[1] : sm ? sm[1] : t;
  return { page: PAGE_OF[base] || base || "agnosti", stage: m ? "q" + m[2] : sm ? sm[2] : "q1" };
}

// Αλλαγή στη μέρα της μέτρησης, με προστασία όταν γράφουν δύο ταυτόχρονα.
async function bumpDay(day, fn) {
  const st = dayStore();
  for (let i = 0; i < 4; i++) {
    const cur = await st.getWithMetadata(day, { type: "json" });
    const data = (cur && cur.data) || { v: {}, s: {}, e: {} };
    data.e = data.e || {};
    fn(data);
    const opt = cur && cur.etag ? { onlyIfMatch: cur.etag } : { onlyIfNew: true };
    const res = await st.setJSON(day, data, opt);
    if (!res || res.modified !== false) return true;
  }
  return false;
}
const inc = (o, k, n = 1) => { o[k] = (o[k] || 0) + n; };
const athensTime = (d) => new Intl.DateTimeFormat("el-GR", { timeZone: "Europe/Athens", hour: "2-digit", minute: "2-digit", hour12: false }).format(d);
// Στοιχεία επίσκεψης από το κινητό: σε ποια επίσκεψη και πριν από πόσες μέρες ήρθε πρώτη φορά (-1: πριν ξεκινήσει η μέτρηση).
function visitInfo(o) {
  const x = {};
  if (o && o.r) x.r = o.r;
  if (o && Number.isInteger(o.vn) && o.vn > 0) x.vn = o.vn;
  if (o && Number.isInteger(o.dd)) x.dd = o.dd;
  return x;
}

// Καλείται μόνο όταν η πληρωμή είναι επιβεβαιωμένη και οριστική (χρεωμένη κάρτα ή πληρωμένο IRIS).
// id: ο κωδικός της πληρωμής (cs_... ή vv_...), tool: από τα στοιχεία της πληρωμής, ts: πότε έγινε.
// Από πού ήρθε όποιος πλήρωσε: μόνο το όνομα της πηγής (Instagram, TikTok κ.λπ.), από το src της πληρωμής.
function srcBucket(src) {
  const f = String(src || "").toLowerCase().split("/")[0];
  if (!f || f === "agnosti") return "agnosti";
  if (/tiktok/.test(f)) return "tiktok";
  if (/insta|^ig$/.test(f)) return "instagram";
  if (/messenger/.test(f)) return "messenger";
  if (/face|^fb$/.test(f)) return "facebook";
  if (/google/.test(f)) return "google";
  if (/youtube/.test(f)) return "youtube";
  if (f === "esoteriki") return "esoteriki";
  if (f === "email") return "email";
  return "alli";
}

export async function recordPayment({ id, tool, method, ts, src, amount }) {
  try {
    if (!id) return;
    const h = hashId(id), st = payStore();
    let rec = null;
    for (let i = 0; i < 4; i++) {
      const cur = await st.getWithMetadata(h, { type: "json" });
      const old = (cur && cur.data) || {};
      if (old.paid) return;                                   // έχει ήδη μετρηθεί
      const when = ts && !isNaN(new Date(ts)) ? new Date(ts) : new Date();
      rec = { ...old, paid: 1, day: athensDay(when), t: athensTime(when) };
      const opt = cur && cur.etag ? { onlyIfMatch: cur.etag } : { onlyIfNew: true };
      const res = await st.setJSON(h, rec, opt);
      if (!res || res.modified !== false) break;
      rec = null;
    }
    if (!rec) return;
    const { page, stage } = splitTool(tool);
    const m = method === "iris" ? "iris" : "karta";
    await bumpDay(rec.day, (d) => {
      inc(d.e, "pliromeni:" + page);
      inc(d.e, "tropos-pliromis:" + m);
      inc(d.e, "erotisi:" + stage);
      inc(d.e, "pigi-pliromis:" + srcBucket(src));
      // Αν η απάντηση είχε ήδη ανοίξει πριν οριστικοποιηθεί η χρέωση, ξέρουμε ήδη αν ήταν νέα ή ξαναήρθε.
      if (rec.r === "n" || rec.r === "r") { d.pr = d.pr || {}; inc(d.pr, rec.r); }
      // Μία γραμμή για κάθε αγορά: ώρα, υπηρεσία, ερώτηση, τρόπος, πηγή και (αν ξέρουμε ήδη) την επίσκεψη. Κανένα προσωπικό στοιχείο.
      d.pl = d.pl || {};
      const a = Math.round(Number(amount) || 0);   // ποσό που χρεώθηκε, σε λεπτά (από 5/12)
      d.pl[h] = { t: rec.t, p: page, q: stage, m, s: srcBucket(src), ...(a > 0 ? { a } : {}), ...visitInfo(rec) };
    });
  } catch (e) {
    console.error("[metrisi-pliromes]", e.message);
  }
}

// Καλείται από τη μέτρηση όταν ανοίγει η πληρωμένη απάντηση. Το πρώτο άνοιγμα δεν μετράει ως επιστροφή.
export async function recordView({ id, page, r, vn, dd }) {
  try {
    if (!id) return;
    const h = hashId(id), st = payStore();
    const rr = r === "r" || r === "n" ? r : "";
    for (let i = 0; i < 4; i++) {
      const cur = await st.getWithMetadata(h, { type: "json" });
      const old = (cur && cur.data) || null;
      const opt = cur && cur.etag ? { onlyIfMatch: cur.etag } : { onlyIfNew: true };
      if (old && old.viewed) {
        await bumpDay(athensDay(), (d) => inc(d.e, "ksanaeidan:" + (page || "agnosti")));
        return;
      }
      const rec = { ...(old || {}), viewed: 1, ...(rr ? { r: rr } : {}), ...visitInfo({ vn, dd }) };
      const res = await st.setJSON(h, rec, opt);
      if (res && res.modified === false) continue;
      // Πρώτο άνοιγμα πληρωμής που έχει ήδη μετρηθεί: γράφουμε αν ήταν νέα ή ξαναήρθε, στη μέρα της πληρωμής.
      if (old && old.paid) await bumpDay(old.day, (d) => {
        if (rr) { d.pr = d.pr || {}; inc(d.pr, rr); }
        if (d.pl && d.pl[h]) Object.assign(d.pl[h], visitInfo(rec));
      });
      return;
    }
  } catch (e) {
    console.error("[metrisi-pliromes]", e.message);
  }
}

// Βοηθός για τα σημεία ελέγχου πληρωμής: μετράει τη συνεδρία αν είναι οριστικά πληρωμένη.
// Stripe: μόνο όταν η χρέωση έχει ολοκληρωθεί (όχι όσο το ποσό είναι μόνο δεσμευμένο). Viva: όταν είναι πληρωμένη.
export async function recordSession(s) {
  try {
    if (!s || !s.id) return;
    const tool = (s.metadata && s.metadata.tool) || "";
    const src = (s.metadata && s.metadata.src) || "";
    if (s.viva) return recordPayment({ id: s.id, tool, method: "iris", ts: s.paid_at, src, amount: s.amount_total });
    const pi = s.payment_intent && typeof s.payment_intent === "object" ? s.payment_intent : null;
    const final = pi ? pi.status === "succeeded" : s.payment_status === "paid";
    if (!final) return;
    const created = (pi && pi.created) || s.created;
    return recordPayment({ id: s.id, tool, method: "karta", ts: created ? created * 1000 : Date.now(), src, amount: (pi && (pi.amount_received || pi.amount)) || s.amount_total });
  } catch (e) {
    console.error("[metrisi-pliromes]", e.message);
  }
}
