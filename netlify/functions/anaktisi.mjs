// Σελίδα διαχείρισης «Δεύτερη ευκαιρία» (manteio.live/anaktisi): ποιοι πήραν δωρεάν απάντηση και δεν πλήρωσαν.
// GET ?k=ΚΩΔΙΚΟΣ: η λίστα. POST { k, action: "send", rid }: στέλνει το email μέσω Brevo και το σημειώνει.
// POST { k, action: "sent", rid }: σημειώνει μόνο ότι στάλθηκε.
import { readingStores, sentStore, unsubStore, isAdmin, pickCandidates, allDocs, PATHS, TITLES, unsubLink, emailHash, composeEmail } from "../lib/anaktisi.mjs";
import { sendBrevo } from "../lib/brevo.mjs";

const json = (s, b) => new Response(JSON.stringify(b), { status: s, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });

export default async (req) => {
  const u = new URL(req.url);
  if (req.method === "POST") {
    let b = {}; try { b = await req.json(); } catch (e) {}
    if (!isAdmin(b.k)) return json(401, { error: "Λάθος κωδικός." });
    if (b.action === "sent" && /^[0-9a-f-]{36}$/.test(String(b.rid || ""))) {
      await sentStore().setJSON(b.rid, { sentAt: new Date().toISOString() });
      return json(200, { ok: true });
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
  const [docs, sentList, unsubList] = await Promise.all([
    Promise.all(readingStores().map(allDocs)).then(a => a.flat()),
    sentStore().list().then(r => new Set(r.blobs.map(b => b.key))),
    unsubStore().list().then(r => new Set(r.blobs.map(b => b.key)))
  ]);
  const days = Math.min(14, Math.max(1, parseInt(u.searchParams.get("d") || "3", 10) || 3));
  const list = pickCandidates(docs, { days, sent: sentList, unsub: unsubList }).map(d => {
    const tool = d.tool || "epistrofi";
    return {
      rid: d.id, tool, title: TITLES[tool], email: d.email, consent: !!d.marketingConsent,
      name1: (d.inputs && d.inputs.name1) || "", name2: (d.inputs && d.inputs.name2) || "", question: (d.inputs && d.inputs.question) || "", createdAt: d.createdAt,
      link: `${u.origin}${PATHS[tool]}?resume=${d.id}`, unsub: unsubLink(u.origin, d.email)
    };
  });
  return json(200, { count: list.length, list });
};

export const config = { path: "/api/anaktisi" };
