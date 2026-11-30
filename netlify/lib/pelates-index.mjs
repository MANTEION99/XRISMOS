// Κατάλογος ημερών για τις σελίδες διαχείρισης (Πελάτες, Δεύτερη ευκαιρία, βραδινό email).
// ΔΕΝ αγγίζει καθόλου τη ροή των πελατών: φτιάχνεται μόνο από τις σελίδες διαχείρισης. Κάθε φορά παίρνει
// τη λίστα των κωδικών (χωρίς να ανοίγει τους χρησμούς), ανοίγει μόνο όσους δεν έχει ξαναδεί για να μάθει
// τη μέρα τους, και μετά διαβάζει ολόκληρους μόνο τους χρησμούς των ημερών που ζητήθηκαν.
import { getStore } from "@netlify/blobs";

const NAMES = ["epistrofi-readings", "oracle-readings", "epistrofi-questions"];
const idxStore = () => getStore({ name: "pelates-index", consistency: "strong" });
const athensDay = (d) => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Athens", year: "numeric", month: "2-digit", day: "2-digit" }).format(d);

async function listKeys(st) {
  const { blobs } = await st.list();
  return blobs.map(b => b.key);
}
async function readMany(st, keys) {
  const out = [];
  for (let i = 0; i < keys.length; i += 50) {
    const part = await Promise.all(keys.slice(i, i + 50).map(k => st.get(k, { type: "json" }).catch(() => null)));
    out.push(...part.map((d, j) => [keys[i + j], d]));
  }
  return out;
}

// Χρησμοί των τελευταίων `days` ημερών (ώρα Ελλάδας), από όλα τα εργαλεία.
export async function recentDocs(days) {
  const cutoff = athensDay(new Date(Date.now() - (days - 1) * 86400000));
  const idx = idxStore();
  const all = await Promise.all(NAMES.map(async (name) => {
    const st = getStore({ name, consistency: "strong" });
    const [keys, saved] = await Promise.all([listKeys(st), idx.get(name, { type: "json" }).catch(() => null)]);
    const map = (saved && typeof saved === "object") ? saved : {};
    const missing = keys.filter(k => !(k in map));
    const fresh = new Map();
    if (missing.length) {
      for (const [k, d] of await readMany(st, missing)) {
        const t = d && Date.parse(d.createdAt || "");
        map[k] = t ? athensDay(new Date(t)) : "0000-00-00";
        if (d) fresh.set(k, d);
      }
      await idx.setJSON(name, map).catch(() => {});
    }
    const want = keys.filter(k => map[k] >= cutoff);
    const need = want.filter(k => !fresh.has(k));
    const docs = want.filter(k => fresh.has(k)).map(k => fresh.get(k));
    for (const [, d] of await readMany(st, need)) if (d) docs.push(d);
    return docs;
  }));
  return all.flat();
}
