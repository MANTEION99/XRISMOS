// Δώρο με την αγορά: 1 μήνας στους Εκλεκτούς. Κοινή λογική για το κουμπί «Ενεργοποίησε»
// και για την αυτόματη ενεργοποίηση (eklektoi-dora). Κάθε πληρωμή μετράει μία φορά.
import { store, getMember, saveMember, GIFT_DAYS } from "./eklektoi.mjs";
import { emailHash } from "./anaktisi.mjs";
import { isAdult } from "./epistrofi-common.mjs";
import { sendBrevo } from "./brevo.mjs";
import { composeWelcome } from "./eklektoi-welcome.mjs";

const clip = (v, n) => String(v || "").trim().slice(0, n);

export async function sendWelcome(m) {
  if (!m || m.welcomedAt || !m.email || m.sub) return false;
  try {
    await sendBrevo({ to: m.email, ...composeWelcome(m) });
    m.welcomedAt = new Date().toISOString();
    await saveMember(m);
    return true;
  } catch (e) {
    console.error("[eklektoi-welcome]", m.token, e.message);
    return false;
  }
}

export async function grantGift({ sid, rid, tool, r, email }) {
  const st = store();
  const prev = await st.get("gsid:" + sid, { type: "json" });
  if (prev && prev.token) return { token: prev.token, already: true };
  // Ξανά αγορά από το ίδιο email: ο μήνας δώρο μεγαλώνει κατά 30 μέρες, πάνω σε όσο έχει μείνει.
  const used = await st.get("gift:" + emailHash(email), { type: "json" });
  if (used && used.token) {
    const old = await getMember(used.token);
    if (old && old.gift && !old.sub) {
      old.giftEnd = Math.max(Date.now(), old.giftEnd || 0) + GIFT_DAYS * 86400000;
      await saveMember(old);
      await st.setJSON("gsid:" + sid, { token: used.token });
      return { token: used.token, extended: true, until: old.giftEnd };
    }
    if (old) { await st.setJSON("gsid:" + sid, { token: used.token }); return { token: used.token, member: true }; }
  }
  const inp = (r && r.inputs) || {};
  const birth = tool !== "paidi" && /^\d{4}-\d{2}-\d{2}$/.test(inp.dob1 || "") && isAdult(inp.dob1)
    ? { name: clip(inp.name1, 60), dob: inp.dob1, tob: /^\d{2}:\d{2}$/.test(inp.tob1 || "") ? inp.tob1 : "", pob: clip(inp.pob1, 60) } : null;
  const token = crypto.randomUUID().replace(/-/g, "");
  const m = {
    token, gift: true, giftEnd: Date.now() + GIFT_DAYS * 86400000, email, name: clip(inp.name1, 60), birth,
    createdAt: new Date().toISOString(), credits: {}, firstTool: tool, firstReading: rid
  };
  await saveMember(m);
  await st.setJSON("gsid:" + sid, { token });
  await st.setJSON("gift:" + emailHash(email), { token, at: new Date().toISOString() });
  await sendWelcome(m);
  return { token, until: m.giftEnd, created: true };
}
