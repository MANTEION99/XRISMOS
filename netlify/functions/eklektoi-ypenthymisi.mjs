// Τρέχει μόνο του κάθε πρωί (περίπου 09:17 ώρα Ελλάδας).
// Σε όσους έχουν τον δωρεάν μήνα στους Εκλεκτούς και τους μένουν περίπου 3 μέρες,
// στέλνει ένα email (μία φορά) με κουμπί για να συνεχίσουν με 12,90€ τον μήνα.
// Η πρώτη χρέωση γίνεται μόνο όταν τελειώσει το δώρο. Αν δεν κάνουν τίποτα, ο μήνας σταματά χωρίς χρέωση.
import { store, saveMember } from "../lib/eklektoi.mjs";
import { sendBrevo } from "../lib/brevo.mjs";

export const config = { schedule: "17 7 * * *" };

const ORIGIN = "https://manteio.live";
const PER_RUN = 100;
const escH = (s) => String(s || "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const capName = (s) => { s = String(s || "").trim(); return s ? s.charAt(0).toUpperCase() + s.slice(1) : ""; };

export function composeReminder(m) {
  const name = capName((m.birth && m.birth.name) || m.name);
  const until = new Date(m.giftEnd).toLocaleDateString("el-GR", { timeZone: "Europe/Athens", day: "numeric", month: "long" });
  const link = `${ORIGIN}/eklektoi?m=${m.token}&synexeia=1`;
  const subject = "Ο δωρεάν μήνας σου στους Εκλεκτούς τελειώνει σε 3 μέρες";
  const greet = name ? `Γεια σου ${name},` : "Γεια σου,";
  const p1 = `Ο δωρεάν μήνας σου στους Εκλεκτούς του Μαντείου τελειώνει στις ${until}.`;
  const p2 = "Αν θέλεις το Μαντείο να συνεχίσει να προσέχει τον χάρτη σου, με την ερώτηση του μήνα, τις τυχερές σου μέρες κάθε εβδομάδα και ένα μήνυμα πριν από κάθε σημαντική στιγμή σου, πάτα το κουμπί.";
  const p3 = "Η πρώτη χρέωση, 12,90€, γίνεται μόνο όταν τελειώσει το δώρο σου. Ακυρώνεις όποτε θέλεις, με ένα πάτημα.";
  const p4 = "Αν δεν κάνεις τίποτα, ο μήνας απλώς σταματά, χωρίς καμία χρέωση.";
  const text = [greet, "", p1, "", p2, "", p3, "", "Συνέχισε στους Εκλεκτούς: " + link, "", p4, "", "Με αγάπη,", "Το Μαντείο"].join("\n");
  const p = (s, st = "") => `<p style="margin:0 0 16px;${st}">${s}</p>`;
  const html = `<!DOCTYPE html><html lang="el"><body style="margin:0;background:#f6f9fb"><div style="max-width:600px;margin:0 auto;padding:28px 20px;background:#ffffff;font-family:Georgia,'Times New Roman',serif;font-size:17px;line-height:1.6;color:#1c2230">
<p style="margin:0 0 6px;text-align:center;color:#1f5f6b;letter-spacing:3px;font-size:13px">ΤΟ ΜΑΝΤΕΙΟ</p>
<p style="margin:0 0 24px;text-align:center;color:#1c2230;font-size:24px">Οι Εκλεκτοί του Μαντείου</p>
${p(escH(greet))}${p(escH(p1))}${p(escH(p2))}
<p style="margin:26px 0;text-align:center"><a href="${link}" style="display:inline-block;background:#14181d;color:#ffffff;text-decoration:none;font-family:Arial,sans-serif;font-weight:bold;font-size:16px;padding:14px 26px;border-radius:12px">Συνέχισε στους Εκλεκτούς</a></p>
${p(escH(p3), "font-size:15px;color:#5f6b7a")}${p(escH(p4), "font-size:15px;color:#5f6b7a")}
${p("Με αγάπη,<br>Το Μαντείο")}
</div></body></html>`;
  return { subject, text, html };
}

export default async () => {
  const st = store();
  const { blobs } = await st.list({ prefix: "m:" });
  const now = Date.now();
  let sent = 0, failed = 0;
  for (const b of blobs) {
    if (sent >= PER_RUN) break;
    const m = await st.get(b.key, { type: "json" }).catch(() => null);
    if (!m || !m.gift || m.sub || m.remindedAt || !m.email) continue;
    if (/pliromes2021|astroaiuk2025/i.test(m.email)) continue;
    const left = (m.giftEnd || 0) - now;
    if (left <= 0 || left > 3.5 * 86400000) continue;
    try {
      await sendBrevo({ to: m.email, ...composeReminder(m) });
      m.remindedAt = new Date().toISOString();
      await saveMember(m);
      sent++;
    } catch (e) {
      failed++;
      console.error("[eklektoi-ypenthymisi]", m.token, e.message);
    }
  }
  console.log(`[eklektoi-ypenthymisi] στάλθηκαν ${sent}, απέτυχαν ${failed}`);
  return new Response("ok");
};
