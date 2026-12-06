// Σελίδα διαχείρισης «Δεύτερη ευκαιρία» (manteio.live/anaktisi): ποιοι πήραν δωρεάν απάντηση και δεν πλήρωσαν.
// GET ?k=ΚΩΔΙΚΟΣ: η λίστα. POST { k, action: "send", rid }: στέλνει το email μέσω Brevo και το σημειώνει.
// POST { k, action: "sent", rid }: σημειώνει μόνο ότι στάλθηκε.
import { readingStores, sentStore, unsubStore, isAdmin, pickCandidates, allDocs, PATHS, TITLES, unsubLink, emailHash, composeEmail, pickOutage, outageKey } from "../lib/anaktisi.mjs";
import { sendBrevo } from "../lib/brevo.mjs";
import { getStore } from "@netlify/blobs";
import { loadAll, toCSV } from "../lib/pelates-export.mjs";
import { recentDocs } from "../lib/pelates-index.mjs";
import { SIGN_GR } from "../lib/natal.mjs";

// Η Συνέχεια του Ωροσκόπου δεν έχει ερώτηση: δείχνουμε στη λίστα σε ποιο ζώδιο είναι ο Ωροσκόπος της.
const ASC_KEYS = ["Aries", "Taurus", "Gemini", "Cancer", "Leo", "Virgo", "Libra", "Scorpio", "Sagittarius", "Capricorn", "Aquarius", "Pisces"];
function ascNote(d) {
  const a = Number(d && d.data && d.data.charts && d.data.charts.chart1 && d.data.charts.chart1.ascendant);
  return Number.isFinite(a) ? "Ωροσκόπος: " + SIGN_GR[ASC_KEYS[Math.floor((((a % 360) + 360) % 360) / 30)]] : "";
}

const json = (s, b) => new Response(JSON.stringify(b), { status: s, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });

export default async (req) => {
  const u = new URL(req.url);
  if (req.method === "POST") {
    let b = {}; try { b = await req.json(); } catch (e) {}
    if (!isAdmin(b.k)) return json(401, { error: "Λάθος κωδικός." });
    if (b.action === "ping") return json(200, { ok: true });
    if (b.action === "sent" && /^[0-9a-f-]{36}$/.test(String(b.rid || ""))) {
      await sentStore().setJSON(b.rid, { sentAt: new Date().toISOString() });
      return json(200, { ok: true });
    }
    if (b.action === "outage-send" && /^[0-9a-f-]{36}$/.test(String(b.rid || ""))) {
      const cur = await sentStore().get(outageKey(b.rid), { type: "json" }).catch(() => null);
      if (cur && cur.state !== "error") return json(200, cur);
      await sentStore().setJSON(outageKey(b.rid), { state: "queued", at: new Date().toISOString() });
      await fetch(`${u.origin}/.netlify/functions/anaktisi-outage-background`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ k: b.k, rid: b.rid, origin: u.origin }) }).catch(() => {});
      return json(202, { state: "queued" });
    }
    if (b.action === "outage-status" && Array.isArray(b.rids)) {
      const out = {};
      for (const rid of b.rids.slice(0, 200)) if (/^[0-9a-f-]{36}$/.test(String(rid))) out[rid] = await sentStore().get(outageKey(rid), { type: "json" }).catch(() => null);
      return json(200, out);
    }
    if (b.action === "export") {
      const csv = toCSV(await loadAll(7));
      return new Response(csv, { status: 200, headers: { "Content-Type": "text/csv; charset=utf-8", "Cache-Control": "no-store" } });
    }
    if (b.action === "search") {
      const q = String(b.q || "").trim().toLowerCase();
      const recent = !q;
      if (!recent && q.length < 3) return json(400, { error: "Γράψε τουλάχιστον 3 γράμματα." });
      const [docs, orders] = await Promise.all([
        recent ? recentDocs(7) : Promise.all([...readingStores(), getStore({ name: "epistrofi-questions", consistency: "strong" })].map(allDocs)).then(a => a.flat()),
        allDocs(getStore({ name: "viva-orders", consistency: "strong" })).catch(() => [])
      ]);
      const hit = (d) => [d.email, d.inputs && d.inputs.name1, d.inputs && d.inputs.name2].some(v => String(v || "").toLowerCase().includes(q));
      const since = Date.now() - 7 * 86400000;
      const found = docs.filter(d => d && d.id && d.email && (recent ? Date.parse(d.createdAt || 0) >= since : hit(d)))
        .sort((a, b) => Date.parse(b.createdAt || 0) - Date.parse(a.createdAt || 0)).slice(0, recent ? 300 : 40);
      const byRid = new Map();
      for (const o of orders) if (o && o.readingId) { if (!byRid.has(o.readingId)) byRid.set(o.readingId, []); byRid.get(o.readingId).push(o); }
      const list = found.map(d => {
        const i = d.inputs || {};
        return {
          rid: d.id, tool: d.tool || "epistrofi", title: TITLES[d.tool || "epistrofi"] || d.tool, kind: d.kind || "main", stage: d.stage || (/_s1$/.test(String(d.variant || "")) ? "s1" : ""),
          createdAt: d.createdAt, email: d.email || "", name1: i.name1 || "", dob1: i.dob1 || "", tob1: i.tob1 || "", pob1: i.pob1 || "",
          name2: i.name2 || "", dob2: i.dob2 || "", tob2: i.tob2 || "", pob2: i.pob2 || "",
          question: d.question || i.question || "", story: i.story || "", situation: d.tool === "oroskoposplus" ? [ascNote(d), i.situation].filter(Boolean).join(" · ") : (i.situation || ""), paid: !!((d.paidSession && !d.redirect) || d.full || d.released),
          teaser: d.teaser || "", full: d.full || d.partial || "", genError: d.genError || "",
          // Ο προσωπικός σύνδεσμος της πληρωμένης απάντησης: ανοίγει την απάντηση και τη φόρμα κριτικής.
          reviewLink: d.full && d.paidSession && (d.kind || "main") === "main" && PATHS[d.tool || "epistrofi"]
            ? `https://manteio.live${PATHS[d.tool || "epistrofi"]}?rid=${encodeURIComponent(d.id)}&session_id=${encodeURIComponent(d.paidSession)}` : "",
          viva: (byRid.get(d.id) || []).map(o => ({ amount: (o.amount || 0) / 100, paid: !!o.paid, status: o.lastStatus || "", createdAt: o.createdAt, paidAt: o.paidAt || "", orderCode: o.orderCode, email: o.email || "" }))
        };
      });
      return json(200, { count: list.length, list });
    }
    if (b.action === "test") {
      const to = String(b.to || "").trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) return json(400, { error: "Γράψε σωστό email." });
      let d = null;
      if (/^[0-9a-f-]{36}$/.test(String(b.rid || ""))) for (const st of readingStores()) { d = await st.get(b.rid, { type: "json" }).catch(() => null); if (d) break; }
      if (!d) d = { id: "00000000-0000-0000-0000-000000000000", tool: "oikonomika", email: to, inputs: { name1: "Μαρία", question: "Πότε θα ξεχρεώσω;" } };
      const m = composeEmail({ ...d, email: to }, u.origin);
      try { await sendBrevo({ to, ...m, subject: "[Δοκιμή] " + m.subject }); return json(200, { ok: true }); }
      catch (e) { console.error(e); return json(502, { error: "Η αποστολή απέτυχε: " + e.message }); }
    }
    if (b.action === "send" && /^[0-9a-f-]{36}$/.test(String(b.rid || ""))) {
      if (await sentStore().get(b.rid)) return json(409, { error: "Έχει ήδη σταλεί." });
      let d = null;
      for (const st of readingStores()) { d = await st.get(b.rid, { type: "json" }).catch(() => null); if (d) break; }
      if (!d || !d.email) return json(404, { error: "Δεν βρέθηκε." });
      if (!d.marketingConsent) return json(403, { error: "Δεν θέλει email από το Μαντείο." });
      if (await unsubStore().get(emailHash(d.email))) return json(403, { error: "Έχει κάνει απεγγραφή." });
      const m = composeEmail(d, u.origin);
      try {
        const id = await sendBrevo({ to: d.email, ...m });
        await sentStore().setJSON(b.rid, { sentAt: new Date().toISOString(), via: "brevo", messageId: id });
        return json(200, { ok: true });
      } catch (e) {
        console.error(e);
        return json(502, { error: "Η αποστολή απέτυχε: " + e.message });
      }
    }
    return json(400, { error: "Λάθος αίτημα." });
  }
  if (!isAdmin(u.searchParams.get("k"))) return json(401, { error: "Λάθος κωδικός." });
  const days = Math.min(14, Math.max(1, parseInt(u.searchParams.get("d") || "3", 10) || 3));
  const [docs, sentList, unsubList] = await Promise.all([
    recentDocs(days + 1),
    sentStore().list().then(r => new Set(r.blobs.map(b => b.key))),
    unsubStore().list().then(r => new Set(r.blobs.map(b => b.key)))
  ]);
  const list = pickCandidates(docs, { days, sent: sentList, unsub: unsubList }).map(d => {
    const tool = d.tool || "epistrofi";
    return {
      rid: d.id, tool, title: TITLES[tool], email: d.email, consent: !!d.marketingConsent,
      name1: (d.inputs && d.inputs.name1) || "", name2: (d.inputs && d.inputs.name2) || "", question: (d.inputs && d.inputs.question) || "", createdAt: d.createdAt,
      link: `${u.origin}${PATHS[tool]}?resume=${d.id}`, unsub: unsubLink(u.origin, d.email)
    };
  });
  // Βλάβη 26 έως 29/11: όσοι δεν πήραν ποτέ τη δωρεάν απάντηση.
  let outage = [];
  if (Date.now() < Date.parse("2027-01-31")) {
    const emails = getStore({ name: "free-teaser-emails", consistency: "strong" });
    const firstFree = async (d) => {
      const tool = d.tool || "epistrofi";
      const v = await emails.get(tool === "epistrofi" ? d.email : `${tool}:${d.email}`).catch(() => null);
      return v === d.id;
    };
    const outDocs = await recentDocs(Math.ceil((Date.now() - Date.parse("2026-11-26T00:00:00Z")) / 86400000) + 1);
    const picked = await pickOutage(outDocs, { firstFree, unsub: unsubList });
    const states = await Promise.all(picked.map(d => sentStore().get(outageKey(d.id), { type: "json" }).catch(() => null)));
    outage = picked.map((d, i) => ({
      rid: d.id, tool: d.tool || "epistrofi", title: TITLES[d.tool || "epistrofi"], email: d.email,
      name1: (d.inputs && d.inputs.name1) || "", name2: (d.inputs && d.inputs.name2) || "", question: (d.inputs && d.inputs.question) || "",
      createdAt: d.createdAt, state: states[i] || null
    }));
  }
  return json(200, { count: list.length, list, outage });
};

export const config = { path: "/api/anaktisi" };
