// Σελίδα διαχείρισης «Δεύτερη ευκαιρία» (manteio.live/anaktisi): ποιοι πήραν δωρεάν απάντηση και δεν πλήρωσαν.
// GET ?k=ΚΩΔΙΚΟΣ: η λίστα. POST { k, action: "sent", rid }: σημειώνει ότι στάλθηκε, για να μη σταλεί δεύτερο email.
import { readingStores, sentStore, unsubStore, isAdmin, pickCandidates, allDocs, PATHS, TITLES, unsubLink } from "../lib/anaktisi.mjs";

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
      name1: (d.inputs && d.inputs.name1) || "", name2: (d.inputs && d.inputs.name2) || "", createdAt: d.createdAt,
      link: `${u.origin}${PATHS[tool]}?resume=${d.id}`, unsub: unsubLink(u.origin, d.email)
    };
  });
  return json(200, { count: list.length, list });
};

export const config = { path: "/api/anaktisi" };
