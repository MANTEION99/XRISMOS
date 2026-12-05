// Τρέχει μόνο του κάθε 30 λεπτά. Όποια αγόρασε χρησμό από τις 30/11 (που ξεκίνησε το δώρο)
// και δεν πάτησε «Ενεργοποίησε», παίρνει αυτόματα τον μήνα της στους Εκλεκτούς και το email καλωσορίσματος.
// Κάθε πληρωμή μετράει μία φορά. Όσα μέλη μπήκαν από το κουμπί και δεν πήραν email, το παίρνουν τώρα.
import { readingStores, allDocs } from "../lib/anaktisi.mjs";
import { store, GIFT_TOOLS } from "../lib/eklektoi.mjs";
import { grantGift, sendWelcome } from "../lib/eklektoi-gift.mjs";

export const config = { schedule: "7,37 * * * *" };

const START = Date.parse("2026-11-29T22:51:00Z"); // 30/11 00:51 ώρα Ελλάδας
const ADMIN = /pliromes2021|astroaiuk2025/i;
const PER_RUN = 60;

export default async () => {
  let granted = 0, extended = 0, welcomed = 0, failed = 0;
  for (const rs of readingStores()) {
    const docs = await allDocs(rs);
    for (const d of docs) {
      if (granted + extended >= PER_RUN) break;
      const sid = String(d.paidSession || "");
      if (!/^(cs|vv|gf)_[A-Za-z0-9_]+$/.test(sid) || /^cs_test_/.test(sid)) continue;
      const email = String(d.email || "").trim().toLowerCase();
      if (!email || ADMIN.test(email)) continue;
      const tool = d.tool || "epistrofi";
      if (!GIFT_TOOLS.includes(tool)) continue;
      if ((Date.parse(d.createdAt || "") || 0) < START) continue;
      try {
        const g = await grantGift({ sid, rid: d.id, tool, r: d, email });
        if (g.created) granted++;
        else if (g.extended) extended++;
      } catch (e) {
        failed++;
        console.error("[eklektoi-dora]", d.id, e.message);
      }
    }
  }
  // Μέλη δώρου από το κουμπί, χωρίς email καλωσορίσματος ακόμα.
  const st = store();
  const { blobs } = await st.list({ prefix: "m:" });
  for (const b of blobs) {
    const m = await st.get(b.key, { type: "json" }).catch(() => null);
    if (!m || !m.gift || m.sub || m.welcomedAt || !m.email || ADMIN.test(m.email)) continue;
    if ((Date.parse(m.createdAt || "") || 0) < START) continue;
    if (await sendWelcome(m)) welcomed++;
  }
  console.log(`[eklektoi-dora] νέα μέλη ${granted}, +1 μήνας ${extended}, email καλωσορίσματος σε υπάρχοντα ${welcomed}, απέτυχαν ${failed}`);
  return new Response("ok");
};
