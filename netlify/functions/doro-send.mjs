// Τρέχει μόνο του κάθε ώρα (στο :05). Για τα δώρα:
// 1. Αγορές που πληρώθηκαν αλλά ο αγοραστής δεν γύρισε στο site: τις επιβεβαιώνει από το Stripe.
// 2. Στέλνει στους παραλήπτες τα δώρα που είναι για σήμερα (από τις 9 το πρωί ώρα Ελλάδας).
// 3. Δεύτερη ευκαιρία: μία υπενθύμιση σε όποιον έγραψε δώρο και δεν ολοκλήρωσε την πληρωμή (μετά από 3 ώρες, έως 3 μέρες).
import { store, saveGift, markPaid, sendToRecipient, buyerReminderEmail } from "../lib/doro.mjs";
import { sendBrevo } from "../lib/brevo.mjs";
import { unsubStore, emailHash, unsubLink } from "../lib/anaktisi.mjs";

export const config = { schedule: "5 * * * *" };
const ORIGIN = "https://manteio.live";
const H = 3600000;

async function stripePaid(g) {
  const q = encodeURIComponent(`metadata['reading_id']:'${g.id}' AND status:'succeeded'`);
  const r = await fetch(`https://api.stripe.com/v1/payment_intents/search?query=${q}`, { headers: { Authorization: `Bearer ${process.env.STRIPE_SECRET_KEY}` } });
  const d = await r.json().catch(() => ({}));
  const pi = (d.data || []).find(p => p.metadata && p.metadata.tool === "doro");
  return pi ? { id: pi.id, payment_status: "paid", payment_intent: pi, created: pi.created, metadata: pi.metadata, customer_details: {} } : null;
}

export default async () => {
  const st = store();
  const { blobs } = await st.list({ prefix: "g:" });
  const now = Date.now();
  let confirmed = 0, sent = 0, reminded = 0;
  for (const bl of blobs) {
    const g = await st.get(bl.key, { type: "json" });
    if (!g) continue;
    const age = now - (Date.parse(g.createdAt) || now);
    try {
      if (g.status === "pending" && age > 0.25 * H && age < 72 * H) {
        const s = await stripePaid(g);
        if (s) { await markPaid(g, s, ORIGIN); confirmed++; continue; }
        if (age > 3 * H && !g.remindedAt && g.buyerEmail && !(await unsubStore().get(emailHash(g.buyerEmail)))) {
          const m = buyerReminderEmail(g, ORIGIN, unsubLink(ORIGIN, g.buyerEmail));
          await sendBrevo({ to: g.buyerEmail, ...m });
          g.remindedAt = new Date().toISOString(); await saveGift(g); reminded++;
        }
        continue;
      }
      if (g.status === "paid" && !g.sentAt && (g.when === "now" || (g.sendAt || 0) <= now) && (g.sendTries || 0) < 6) {
        g.sendTries = (g.sendTries || 0) + 1; await saveGift(g);
        if (await sendToRecipient(g, ORIGIN)) sent++;
      }
    } catch (e) { console.error("[doro-send]", g.id, e.message); }
  }
  console.log(`[doro-send] confirmed=${confirmed} sent=${sent} reminded=${reminded}`);
};
