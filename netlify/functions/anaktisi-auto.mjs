// Αυτόματη «Δεύτερη ευκαιρία»: κάθε 10 λεπτά, σε όσους πήραν δωρεάν απάντηση πριν από 30 λεπτά ή περισσότερο
// (έως 24 ώρες) και δεν πλήρωσαν, στέλνει μέσω Brevo το ίδιο email με τη σελίδα manteio.live/anaktisi.
// Μόνο σε όσους δέχτηκαν email, όχι σε όσους έκαναν απεγγραφή, ένα ανά email και εργαλείο, ποτέ δεύτερη φορά.
// Το σημειώνει στο ίδιο σημείο με τη σελίδα διαχείρισης, οπότε εκεί δεν ξαναεμφανίζεται.
// Τρέχει στο παρασκήνιο: δεν αγγίζει καμία σελίδα που ανοίγουν οι πελάτες.
import { sentStore, unsubStore, pickCandidates, composeEmail, athensToday } from "../lib/anaktisi.mjs";
import { sendBrevo } from "../lib/brevo.mjs";
import { recentDocs } from "../lib/pelates-index.mjs";

const ORIGIN = "https://manteio.live";
const MIN_AGE = 30 * 60000;      // 30 λεπτά μετά τη δωρεάν απάντηση
const DAILY_CAP = 400;           // όριο ημέρας (το πακέτο Brevo έχει 15.000 τον μήνα, ~500 τη μέρα για όλα)
const MONTH_CAP = 12000;         // όριο μήνα: μένουν ~3.000 για πληρωμένες απαντήσεις, δώρα, Εκλεκτούς
const PER_RUN = 40;              // όριο ανά τρέξιμο, για να τελειώνει γρήγορα
const ADMIN = /pliromes2021|astroaiuk2025/i;

// Από αυτή τη στιγμή η φόρμα έχει κουτάκι συγκατάθεσης για το newsletter (άδειο από προεπιλογή).
// Η υπενθύμιση για τον δικό τους χρησμό δεν είναι newsletter: πηγαίνει σε όλους (εκτός όσων διαγράφηκαν).
// Για τους παλιότερους χρησμούς μένει ο παλιός κανόνας, για να σεβαστούμε όσους είχαν πει «όχι».
const NEW_FORM = Date.parse("2026-12-02T16:00:00Z");

export default async () => {
  const st = sentStore();
  const capKey = "auto-count:" + athensToday();
  let count = Number(await st.get(capKey).catch(() => 0)) || 0;
  if (count >= DAILY_CAP) return;
  const monthKey = "auto-month:" + athensToday().slice(0, 7);
  let month = Number(await st.get(monthKey).catch(() => 0)) || 0;
  if (month >= MONTH_CAP) return;

  const [docs, sentList, unsubList] = await Promise.all([
    recentDocs(2),
    st.list().then(r => new Set(r.blobs.map(b => b.key))),
    unsubStore().list().then(r => new Set(r.blobs.map(b => b.key)))
  ]);
  const list = pickCandidates(docs, { days: 1, sent: sentList, unsub: unsubList, minAgeMs: MIN_AGE })
    .filter(d => (d.marketingConsent || Date.parse(d.createdAt || 0) >= NEW_FORM) && !ADMIN.test(d.email))
    .slice(0, Math.min(PER_RUN, DAILY_CAP - count, MONTH_CAP - month));

  let ok = 0, fail = 0;
  for (const d of list) {
    if (await st.get(d.id).catch(() => null)) continue; // στάλθηκε στο μεταξύ
    if (sentList.has("autoerr:" + d.id)) continue;       // λάθος διεύθυνση: δεν ξαναδοκιμάζει
    try {
      const id = await sendBrevo({ to: d.email, ...composeEmail(d, ORIGIN) });
      await st.setJSON(d.id, { sentAt: new Date().toISOString(), via: "auto", messageId: id });
      ok++; count++; month++;
      await st.set(capKey, String(count));
      await st.set(monthKey, String(month));
    } catch (e) {
      fail++;
      console.error("[anaktisi-auto]", d.id, e.message);
      if (/limit|quota|429|402/i.test(e.message)) break; // τέλος ορίου Brevo για σήμερα
      await st.setJSON("autoerr:" + d.id, { at: new Date().toISOString(), error: e.message }).catch(() => {});
    }
  }
  if (ok || fail) console.log(`[anaktisi-auto] στάλθηκαν ${ok}, απέτυχαν ${fail}, σήμερα ${count}`);
};

export const config = { schedule: "*/10 * * * *" };
