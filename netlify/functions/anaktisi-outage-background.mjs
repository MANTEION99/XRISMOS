// Βλάβη 26 έως 29/11: βγάζει τώρα τη δωρεάν απάντηση ενός χρησμού (όπως θα την έβγαζε το site) και τη στέλνει με email.
// Καλείται μόνο από τη σελίδα Δεύτερη ευκαιρία (με τον κωδικό διαχείρισης). Δεν αγγίζει καμία σελίδα των πελατών.
import { getStore } from "@netlify/blobs";
import { readingStores, sentStore, unsubStore, isAdmin, emailHash, outageKey, OUTAGE_FROM, OUTAGE_TO, composeOutageEmail } from "../lib/anaktisi.mjs";
import { sendBrevo } from "../lib/brevo.mjs";
import { streamClaude, teaserPrompt, computeCharts } from "../lib/epistrofi-common.mjs";
import { teaserPromptFor, computeData } from "../lib/oracle-tools.mjs";

export default async (req) => {
  let b = {}; try { b = await req.json(); } catch (e) { return; }
  if (!isAdmin(b.k) || !/^[0-9a-f-]{36}$/.test(String(b.rid || ""))) return;
  const sent = sentStore(), key = outageKey(b.rid);
  const status = (s) => sent.setJSON(key, { ...s, at: new Date().toISOString() }).catch(() => {});
  const prev = await sent.get(key, { type: "json" }).catch(() => null);
  if (prev && prev.state !== "error") return;
  let st = null, d = null;
  for (const s of readingStores()) { d = await s.get(b.rid, { type: "json" }).catch(() => null); if (d) { st = s; break; } }
  if (!d || !d.email) return status({ state: "error", error: "Δεν βρέθηκε." });
  const t = Date.parse(d.createdAt || "");
  if (d.teaser || d.full || d.paidSession || d.redirect || !t || t < OUTAGE_FROM || t > OUTAGE_TO) return status({ state: "skip", error: "Δεν χρειάζεται." });
  if (await unsubStore().get(emailHash(d.email))) return status({ state: "skip", error: "Έχει κάνει απεγγραφή." });
  await status({ state: "working" });
  try {
    const tool = d.tool || "epistrofi";
    const has = (o) => o && typeof o === "object" && Object.keys(o).length;
    const prompt = tool === "epistrofi"
      ? teaserPrompt(d.inputs, has(d.charts) ? d.charts : await computeCharts(d.inputs))
      : teaserPromptFor(tool, d.inputs, has(d.data) ? d.data : await computeData(tool, d.inputs));
    const teaser = String(await streamClaude(prompt, 1200, () => {}, 60) || "").trim();
    if (!teaser) throw new Error("Δεν βγήκε απάντηση.");
    if (/\[\s*ΑΝΑΚΑΤΕΥΘΥΝΣΗ\s*\]/.test(teaser)) {
      await st.setJSON(b.rid, { ...d, redirect: teaser.replace(/\[\s*ΑΝΑΚΑΤΕΥΘΥΝΣΗ\s*\]/, "").trim() });
      return status({ state: "skip", error: "Ερώτηση για υγεία ή νομικά: δεν στάλθηκε." });
    }
    const fresh = await st.get(b.rid, { type: "json" }).catch(() => d) || d;
    await st.setJSON(b.rid, { ...fresh, teaser, teaserLateAt: new Date().toISOString() });
    const m = composeOutageEmail(d, String(b.origin || "https://manteio.live"), teaser);
    const id = await sendBrevo({ to: d.email, ...m });
    await sent.setJSON(b.rid, { sentAt: new Date().toISOString(), via: "brevo-outage" }).catch(() => {});
    return status({ state: "sent", messageId: id });
  } catch (e) {
    console.error("[outage]", e);
    return status({ state: "error", error: String(e.message || e).slice(0, 200) });
  }
};
