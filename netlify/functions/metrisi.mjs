// Δικός μας μετρητής επισκέψεων, χωρίς cookies και χωρίς προσωπικά δεδομένα.
// POST /api/metrisi  { t: "v"|"e", p: σελίδα, s: πηγή, e: γεγονός }  -> αυξάνει τους μετρητές της μέρας
// GET  /api/metrisi?k=ΚΛΕΙΔΙ&days=30                                 -> σύνολα ανά μέρα (μόνο με το κλειδί: METRISI_KEY στο Netlify)
import { getStore } from "@netlify/blobs";
import { createHash } from "node:crypto";
import { recordView } from "../lib/metrisi-pliromes.mjs";

const KEY_HASH = "a3bfa830fa037de76ee54ebe1d5320fac7d8f48d65e4629a030bee9588ad1e42";
const store = () => getStore({ name: "metrisi", consistency: "strong" });
const json = (status, data) => new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" } });
const clean = (x, n) => String(x || "").toLowerCase().replace(/[^a-z0-9\/:_\-.]/g, "").slice(0, n);
const SOURCES = new Set(["tiktok", "instagram", "facebook", "google", "messenger", "youtube", "esoteriki", "agnosti", "alli"]);

// «Τώρα στο site»: ένα μικρό blob με όσους έστειλαν κάτι τα τελευταία 5 λεπτά.
// Μόνο ένας τυχαίος αριθμός καρτέλας, η σελίδα, η πηγή, τι κάνει και η ώρα. Οι παλιοί σβήνονται σε κάθε εγγραφή.
const LIVE_MS = 5 * 60 * 1000;
const LIVE_W = new Set(["k", "pay", "read"]);
async function touchLive(b, page, src) {
  const id = String(b.l || "").replace(/[^a-z0-9]/g, "").slice(0, 12);
  if (!id) return;
  const w = LIVE_W.has(b.w) ? b.w : "k";
  const st = store();
  for (let i = 0; i < 3; i++) {
    const cur = await st.getWithMetadata("live", { type: "json" });
    const now = Date.now();
    const all = (cur && cur.data) || {};
    const data = {};
    for (const [k, x] of Object.entries(all)) if (x && now - x.t < LIVE_MS) data[k] = x;
    const prev = data[id];
    data[id] = { p: page || (prev && prev.p) || "/", s: (prev && prev.s && src === "esoteriki") ? prev.s : src, w, t: now };
    const opt = cur && cur.etag ? { onlyIfMatch: cur.etag } : { onlyIfNew: true };
    const res = await st.setJSON("live", data, opt);
    if (!res || res.modified !== false) return;
  }
}

// Διαδρομές της μέρας: για κάθε καρτέλα (ο ίδιος τυχαίος αριθμός του «Τώρα στο site»), η πηγή και τα βήματα με την ώρα τους.
// Κανένα προσωπικό στοιχείο. Κάθε μέρα είναι ένα blob «j-ΗΜΕΡΑ» και σβήνεται μετά από 30 μέρες.
const J_MAX_STEPS = 40, J_MAX_IDS = 3000;
async function recordJourney(b, code, src) {
  const id = String(b.l || "").replace(/[^a-z0-9]/g, "").slice(0, 12);
  if (!id || !code) return;
  const day = athensDay(), key = "j-" + day, st = store();
  for (let i = 0; i < 3; i++) {
    const cur = await st.getWithMetadata(key, { type: "json" });
    const data = (cur && cur.data) || {};
    let x = data[id];
    if (!x) {
      if (Object.keys(data).length >= J_MAX_IDS) return;
      x = data[id] = { s: src, st: [] };
    } else if ((!x.s || x.s === "esoteriki") && src && src !== "esoteriki") x.s = src;
    // Νέα ή ξαναήρθε: σε ποια επίσκεψη από αυτό το κινητό (vn) και πριν από πόσες μέρες ήρθε πρώτη φορά (dd, -1 = παλαιότερα)
    if (x.vn == null && (b.h === 1 || b.h === "1")) {
      const vn = parseInt(b.vn, 10); if (vn > 0) x.vn = Math.min(999, vn);
      if (b.dd !== "" && b.dd != null && Number.isInteger(+b.dd)) x.dd = Math.min(999, Math.max(-1, +b.dd));
    }
    const last = x.st[x.st.length - 1];
    if (last && last[1] === code) return;
    if (x.st.length >= J_MAX_STEPS) return;
    x.st.push([Date.now(), code]);
    const opt = cur && cur.etag ? { onlyIfMatch: cur.etag } : { onlyIfNew: true };
    const res = await st.setJSON(key, data, opt);
    if (!res || res.modified !== false) {
      if (!cur) { try { await st.delete("j-" + athensDay(new Date(Date.now() - 31 * 86400000))); } catch {} }
      return;
    }
  }
}

function athensDay(d = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Athens", year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
}

export default async (req) => {
  if (req.method === "POST") {
    let b; try { b = await req.json(); } catch { return json(400, { ok: false }); }
    const ua = req.headers.get("user-agent") || "";
    if (/bot|crawl|spider|preview|headless|facebookexternalhit/i.test(ua)) return json(200, { ok: true });
    // Άνοιγμα πληρωμένης απάντησης: το πρώτο δεν μετράει, τα επόμενα πάνε στο «Ξαναείδαν την απάντηση που πλήρωσαν».
    // Οι ίδιες οι πληρωμές μετριούνται πλέον μόνο από τον server, όταν τις επιβεβαιώσει το Stripe ή η Viva.
    const liveP = clean(b.p, 40) || "";
    const liveDone = touchLive(b, liveP, SOURCES.has(b.s) ? b.s : "esoteriki").catch(() => {});
    const jCode = b.t === "p" ? "r:" + liveP : b.t === "e" ? (!clean(b.e, 40) || /^(pliromeni|tropos-pliromis|erotisi|pigi-pliromis):/.test(clean(b.e, 40)) ? "" : "e:" + clean(b.e, 40)) : "v:" + (liveP || "/");
    const jDone = recordJourney(b, jCode, SOURCES.has(b.s) ? b.s : "").catch(() => {});
    if (b.t === "p") {
      await liveDone; await jDone;
      const sid = String(b.u || "");
      if (/^(cs|vv)_[A-Za-z0-9_]{4,200}$/.test(sid)) await recordView({ id: sid, page: clean(b.p, 40), r: b.r === 1 || b.r === "1" ? "r" : (b.r === 0 || b.r === "0" ? "n" : ""),
        vn: Math.min(999, Math.max(0, parseInt(b.vn, 10) || 0)) || undefined, dd: Number.isInteger(+b.dd) && b.dd !== "" && b.dd != null ? Math.min(999, Math.max(-1, +b.dd)) : undefined });
      return json(200, { ok: true });
    }
    const t = b.t === "e" ? "e" : "v";
    const p = clean(b.p, 40) || "/";
    const s = SOURCES.has(b.s) ? b.s : "alli";
    let e = clean(b.e, 40);
    // Παλιές εκδόσεις της σελίδας (από την προσωρινή μνήμη του κινητού) στέλνουν ακόμα πληρωμές: δεν τις μετράμε εδώ.
    if (/^(pliromeni|tropos-pliromis|erotisi|pigi-pliromis):/.test(e)) return json(200, { ok: true });
    const r = b.r === 1 || b.r === "1" ? "r" : (b.r === 0 || b.r === "0" ? "n" : "");
    // Για τις πληρωμές κρατάμε μόνο ένα σύντομο αποτύπωμα της πληρωμής, για να μη μετριέται δύο φορές
    const u = b.u ? createHash("sha256").update(String(b.u)).digest("hex").slice(0, 16) : "";
    const day = athensDay();
    const st = store();
    for (let i = 0; i < 3; i++) {
      const cur = await st.getWithMetadata(day, { type: "json" });
      const data = (cur && cur.data) || { v: {}, s: {}, e: {} };
      if (t === "v") {
        data.v[p] = (data.v[p] || 0) + 1; data.s[s] = (data.s[s] || 0) + 1;
        // Νέοι (n) ή ξαναήρθαν (r), συνολικά και ανά πηγή
        if (r) { data.vr = data.vr || {}; data.vr[r] = (data.vr[r] || 0) + 1; data.sr = data.sr || {}; const k2 = s + ":" + r; data.sr[k2] = (data.sr[k2] || 0) + 1; }
        // Άνθρωποι: μόνο η πρώτη σελίδα κάθε επίσκεψης, με την πηγή της και αν είναι νέος ή ξαναήρθε
        if (b.h === 1 || b.h === "1") {
          data.h = (data.h || 0) + 1;
          data.hs = data.hs || {}; data.hs[s] = (data.hs[s] || 0) + 1;
          if (r) { data.hr = data.hr || {}; data.hr[r] = (data.hr[r] || 0) + 1; }
          // Σε ποια επίσκεψη του ίδιου ανθρώπου (από το κινητό του): 1, 2, 3 ή 4 και πάνω
          const vn = parseInt(b.vn, 10);
          if (vn > 0) { data.hv = data.hv || {}; const kv = vn >= 4 ? "4" : String(vn); data.hv[kv] = (data.hv[kv] || 0) + 1; }
        }
      }
      else if (e) {
        if (u) { data.u = data.u || {}; if (data.u[u]) break; data.u[u] = 1; }
        data.e[e] = (data.e[e] || 0) + 1;
        if (r && e.startsWith("pliromeni:")) { data.pr = data.pr || {}; data.pr[r] = (data.pr[r] || 0) + 1; }
        // Πάτησαν πληρωμή: νέοι (n) ή ξαναήρθαν (r), συνολικά και ανά εργαλείο
        if (r && e.startsWith("pliromi-koumpi:")) { data.kr = data.kr || {}; data.kr[r] = (data.kr[r] || 0) + 1; const kt = e.slice(15) + ":" + r; data.ktr = data.ktr || {}; data.ktr[kt] = (data.ktr[kt] || 0) + 1; }
      }
      const opt = cur && cur.etag ? { onlyIfMatch: cur.etag } : { onlyIfNew: true };
      const res = await st.setJSON(day, data, opt);
      if (!res || res.modified !== false) break;
    }
    await liveDone; await jDone;
    return json(200, { ok: true });
  }
  if (req.method === "GET") {
    const u = new URL(req.url);
    const k = u.searchParams.get("k") || "";
    // Κωδικός από το Netlify (μεταβλητή METRISI_KEY). Ο παλιός κωδικός δουλεύει ακόμα.
    const envKey = (process.env.METRISI_KEY || "").trim();
    const okEnv = envKey && k.trim() === envKey;
    if (!okEnv && createHash("sha256").update(k).digest("hex") !== KEY_HASH) return json(403, { error: "Λάθος κωδικός" });
    // «Τώρα στο site»: μόνο τα σύνολα, όχι οι αριθμοί των καρτελών.
    if (u.searchParams.get("live") === "1") {
      const all = (await store().get("live", { type: "json" })) || {};
      const now = Date.now(), pages = {}, src = {}, w = {};
      let n = 0;
      for (const x of Object.values(all)) {
        if (!x || now - x.t >= LIVE_MS) continue;
        n++; pages[x.p] = (pages[x.p] || 0) + 1; src[x.s] = (src[x.s] || 0) + 1; w[x.w] = (w[x.w] || 0) + 1;
      }
      // Διαδρομές σήμερα, με το τι κάνει τώρα όποιος είναι ακόμα στο site. Χωρίς τους αριθμούς των καρτελών.
      const jd = (await store().get("j-" + athensDay(), { type: "json" })) || {};
      const j = Object.entries(jd).map(([id, x]) => {
        const l = all[id];
        return { s: x.s || "", st: x.st || [], vn: x.vn, dd: x.dd, now: l && now - l.t < LIVE_MS ? l.w : "" };
      });
      return json(200, { n, pages, src, w, at: now, j });
    }
    const days = Math.min(90, Math.max(1, parseInt(u.searchParams.get("days") || "30", 10)));
    const st = store(); const out = [];
    for (let i = 0; i < days; i++) {
      const d = athensDay(new Date(Date.now() - i * 86400000));
      const data = await st.get(d, { type: "json" });
      const x = data || { v: {}, s: {}, e: {} }; delete x.u;
      out.push({ day: d, ...x });
    }
    return json(200, { days: out });
  }
  return json(405, { error: "Method Not Allowed" });
};

export const config = { path: "/api/metrisi" };
