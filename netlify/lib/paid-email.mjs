// «Η Σφραγισμένη Πρόβλεψη» στο email: μόλις γραφτεί η πληρωμένη απάντηση, φεύγει ολόκληρη στο email της πελάτισσας.
// Είναι η ίδια η υπηρεσία που αγόρασε (όχι διαφήμιση), οπότε στέλνεται σε όλους όσοι πλήρωσαν.
// Δεν σταματά ποτέ τη ροή: αν κάτι αποτύχει, απλώς γράφεται στο log.
import { sendBrevo } from "./brevo.mjs";
import { TITLES, PATHS } from "./anaktisi.mjs";

const ORIGIN = "https://manteio.live";
const escH = (s) => String(s || "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const capName = (s) => { s = String(s || "").trim(); return s ? s.charAt(0).toUpperCase() + s.slice(1) : ""; };

export function composePaidEmail(d) {
  const tool = d.tool || "epistrofi";
  const name = capName(d.inputs && d.inputs.name1);
  const q = String(d.question || (d.inputs && d.inputs.question) || "").trim();
  const title = TITLES[tool] || "Ο χρησμός σου";
  const stage = d.stage === "q2" ? " · 2η ερώτηση" : d.stage === "q3" ? " · 3η ερώτηση" : "";
  const subject = "Η Σφραγισμένη Πρόβλεψή σου";
  const greet = name ? `Γεια σου ${name},` : "Γεια σου,";
  const intro = "Αυτή είναι η Σφραγισμένη Πρόβλεψή σου, όπως τη γράψαμε για σένα. Κράτησέ τη, για να τη διαβάζεις όποτε θέλεις.";
  const clean = String(d.full || "").replace(/^\s*\[\s*ΠΟΣΟΣΤΟ\s*:\s*\d+\s*\]\s*/, "").replace(/\[\s*ΣΥΜΒΟΥΛΗ\s*\]\s*:?\s*/g, "\n\nΗ συμβουλή του Μαντείου\n\n").replace(/\[\s*ΑΝΑΚΑΤΕΥΘΥΝΣΗ\s*\]/g, "");
  const paras = clean.trim().split(/\n\s*\n|\n/).map(s => s.trim()).filter(Boolean);
  const link = PATHS[tool] ? ORIGIN + PATHS[tool] : ORIGIN;
  const help = "Αν κάτι στην απάντησή σου δεν το καταλάβεις, γράψε στο Instagram του Μαντείου (to_manteio) ή απάντησε σε αυτό το email.";
  const disc = "Το Μαντείο προσφέρει περιεχόμενο ψυχαγωγικού και πνευματικού χαρακτήρα. Δεν υποκαθιστά ιατρική, νομική, οικονομική ή ψυχολογική συμβουλή, και οι αναλύσεις δεν αποτελούν εγγύηση μελλοντικών γεγονότων.";
  const text = [greet, "", intro, "", `${title}${stage}`, q ? `«${q}»` : "", "", ...paras.flatMap(p => [p, ""]), help, "", disc, "", "Με αγάπη,", "Το Μαντείο", "", link].join("\n");
  const p = (s, st = "") => `<p style="margin:0 0 16px;${st}">${s}</p>`;
  const html = `<!DOCTYPE html><html lang="el"><body style="margin:0;background:#f6f9fb"><div style="max-width:600px;margin:0 auto;padding:28px 20px;background:#ffffff;font-family:Georgia,'Times New Roman',serif;font-size:16px;line-height:1.65;color:#1c2230">
<p style="margin:0 0 6px;text-align:center;color:#1f5f6b;letter-spacing:3px;font-size:13px">ΤΟ ΜΑΝΤΕΙΟ</p>
<p style="margin:0 0 24px;text-align:center;color:#1c2230;font-size:24px">Η Σφραγισμένη Πρόβλεψή σου</p>
${p(escH(greet))}${p(escH(intro))}
<div style="border-top:1px solid #e4eaef;border-bottom:1px solid #e4eaef;padding:18px 0 4px;margin:0 0 22px">
<p style="margin:0 0 6px;color:#1f5f6b;font-weight:bold">${escH(title + stage)}</p>
${q ? p(escH(`«${q}»`), "font-style:italic;color:#5f6b7a") : ""}
${paras.map(x => p(escH(x))).join("")}
</div>
${p(escH(help), "font-size:14px;color:#5f6b7a")}
${p(escH(disc), "font-size:14px;color:#1c2230;font-weight:bold")}
${p("Με αγάπη,<br>Το Μαντείο")}
</div></body></html>`;
  return { subject, text, html };
}

// Στέλνει μία φορά ανά χρησμό. Επιστρέφει true αν στάλθηκε τώρα.
// Σταματημένο στις 2/12/2026: η πληρωμένη απάντηση ΔΕΝ στέλνεται πια σε email. Για να ξαναμπεί, PAID_EMAIL_ON = true.
const PAID_EMAIL_ON = false;

export async function emailPaidAnswer(readings, readingId) {
  if (!PAID_EMAIL_ON) return false;
  try {
    const d = await readings.get(readingId, { type: "json" });
    if (!d || !d.full || !d.email || d.fullEmailedAt || /pliromes2021/i.test(d.email)) return false;
    const id = await sendBrevo({ to: d.email, ...composePaidEmail(d) });
    const cur = await readings.get(readingId, { type: "json" });
    await readings.setJSON(readingId, { ...cur, fullEmailedAt: new Date().toISOString(), fullEmailId: id });
    console.log("[paid-email] στάλθηκε", readingId);
    return true;
  } catch (e) {
    console.error("[paid-email]", readingId, e.message);
    return false;
  }
}
