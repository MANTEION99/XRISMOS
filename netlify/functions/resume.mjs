// Ο προσωπικός σύνδεσμος του email «Ο χρησμός σου σε περιμένει»: επιστρέφει τη δωρεάν απάντηση και τα στοιχεία,
// ώστε η σελίδα του εργαλείου να ανοίξει από οποιαδήποτε συσκευή όπως την άφησε. Ο κωδικός είναι μακρύς και μοναδικός.
import { readingStores, athensToday } from "../lib/anaktisi.mjs";
import { teaserOf, priceNow } from "../lib/tyxeres.mjs";
import { publicData } from "../lib/oracle-tools.mjs";

const json = (s, b) => new Response(JSON.stringify(b), { status: s, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
const FIELDS = ["name1", "dob1", "tob1", "pob1", "name2", "dob2", "tob2", "pob2", "question"];

export default async (req) => {
  const rid = new URL(req.url).searchParams.get("rid") || "";
  if (!/^[0-9a-f-]{36}$/.test(rid)) return json(400, { error: "bad" });
  let d = null;
  for (const st of readingStores()) { d = await st.get(rid, { type: "json" }).catch(() => null); if (d) break; }
  if (!d) return json(404, { error: "not found" });
  const tool = d.tool || "epistrofi";
  // Τυχερές μέρες: η ίδια εικόνα με το δωρεάν άνοιγμα (μία μέρα ανοιχτή, οι άλλες κλειδωμένες), όσο διαρκεί η εβδομάδα.
  if (tool === "tyxeres") {
    if (!d.data || !d.data.week || d.data.week.end < athensToday()) return json(200, { tool, expired: true });
    return json(200, { tool, tyxeres: { reading_id: rid, name: (d.inputs && d.inputs.name1) || "", placeFound: !!d.data.placeFound || !(d.inputs && d.inputs.pob1), ...teaserOf(d.data), price: priceNow() } });
  }
  const fields = {};
  for (const k of FIELDS) if (d.inputs && d.inputs[k] != null) fields[k] = d.inputs[k];
  let data = null;
  if (tool !== "epistrofi") { try { data = publicData(tool, d.data); } catch (e) { data = null; } }
  return json(200, { tool, text: d.teaser || "", data, fields, email: d.email || "" });
};

export const config = { path: "/api/resume" };
