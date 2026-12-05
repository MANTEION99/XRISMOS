// /api/doro: αγορά και άνοιγμα δώρου.
// POST {action:"create", ...}: κρατά τα στοιχεία του δώρου πριν από την πληρωμή, επιστρέφει id για το create-checkout.
// POST {action:"confirm", id, session_id}: μετά την πληρωμή, επιβεβαιώνει και στέλνει τα email (μία φορά).
// GET ?c=ΚΩΔΙΚΟΣ: ό,τι βλέπει ο παραλήπτης. GET ?buy=ID: για να ολοκληρωθεί αγορά που έμεινε στη μέση.
import { createGift, getGift, giftByCode, publicGift, verifyPurchase, markPaid, GIFT_TOOLS, validId } from "../lib/doro.mjs";

const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });

export default async (req) => {
  const u = new URL(req.url);
  const origin = u.origin;
  if (req.method === "GET") {
    const c = u.searchParams.get("c");
    if (c) {
      const g = await giftByCode(String(c).toUpperCase());
      if (!g || g.status !== "paid") return json(404, { error: "Δεν βρέθηκε αυτό το δώρο. Έλεγξε ότι άνοιξες ολόκληρο τον σύνδεσμο από το email." });
      return json(200, { ...publicGift(g), tools: GIFT_TOOLS });
    }
    const id = u.searchParams.get("buy");
    if (id && validId(id)) {
      const g = await getGift(id);
      if (!g) return json(404, { error: "Δεν βρέθηκε το δώρο." });
      return json(200, { id: g.id, status: g.status, toName: g.toName, tool: g.tool, when: g.when });
    }
    return json(400, { error: "Λάθος αίτημα." });
  }
  if (req.method !== "POST") return json(405, { error: "Method Not Allowed" });
  let b = {};
  try { b = await req.json(); } catch (e) { return json(400, { error: "Λάθος αίτημα." }); }
  if (b.action === "create") {
    const r = await createGift(b);
    if (r.error) return json(400, { error: r.error });
    return json(200, { id: r.gift.id });
  }
  if (b.action === "confirm") {
    const g = await getGift(b.id);
    if (!g) return json(404, { error: "Δεν βρέθηκε το δώρο." });
    if (g.status !== "paid") {
      const s = await verifyPurchase(g, b.session_id);
      if (!s) return json(402, { error: "Δεν βρέθηκε ολοκληρωμένη πληρωμή για αυτό το δώρο." });
      await markPaid(g, s, origin);
    }
    return json(200, { ok: true, toName: g.toName, when: g.when, sent: !!g.sentAt });
  }
  return json(400, { error: "Λάθος αίτημα." });
};

export const config = { path: "/api/doro" };
