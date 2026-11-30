// Κάθε βράδυ στις 23:55 ώρα Ελλάδας (χειμώνα· το καλοκαίρι 00:55): email στο Μαντείο με το αρχείο των χρησμών της ημέρας.
import { loadAll, toCSV, paymentsOfDay } from "../lib/pelates-export.mjs";
import { SENDER } from "../lib/brevo.mjs";

const TO = "astroaiuk2025@gmail.com";
const athensDay = (d) => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Athens", year: "numeric", month: "2-digit", day: "2-digit" }).format(d);

export default async () => {
  const day = athensDay(new Date(Date.now() - 3600000));
  const rows = (await loadAll(2)).filter(r => r.day === day);
  const main = rows.filter(r => r.kind === "πρώτος χρησμός").length;
  const paid = rows.filter(r => r.paid).length;
  const noAnswer = rows.filter(r => r.paid && r.paidAnswer === "ΟΧΙ");
  const noFree = rows.filter(r => r.kind === "πρώτος χρησμός" && r.freeAnswer === "όχι" && !r.paid).length;
  const pays = await paymentsOfDay(day);
  const [y, m, d] = day.split("-");
  const subject = `Οι χρησμοί της ${d}/${m}/${y}`;
  const red = noAnswer.length
    ? `<p style="color:#b00020;font-weight:bold">Πλήρωσαν και ΔΕΝ πήραν απάντηση: ${noAnswer.length}<br>${noAnswer.map(r => `${r.name1} (${r.email}), ${r.tool}, ${r.time}`).join("<br>")}</p>`
    : `<p style="color:#2e7d32">Όλοι όσοι πλήρωσαν πήραν απάντηση.</p>`;
  const html = `<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.6">
<p><b>${subject}</b></p>
<p>Χρησμοί που ζητήθηκαν: ${rows.length} (πρώτοι χρησμοί: ${main})<br>
Χρησμοί με πληρωμή: ${paid}${pays != null ? `<br>Πληρωμές στη Μέτρηση: ${pays}` : ""}${noFree ? `<br>Χωρίς δωρεάν απάντηση: ${noFree}` : ""}</p>
${red}
<p>Το αρχείο με όλα τα στοιχεία είναι συνημμένο. Ανοίγει στο Excel.</p></div>`;
  const key = (process.env.BREVO_API_KEY || "").trim();
  if (!key) { console.error("[pelates-daily] λείπει το BREVO_API_KEY"); return; }
  const r = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: { "api-key": key, "Content-Type": "application/json", accept: "application/json" },
    body: JSON.stringify({
      sender: SENDER, to: [{ email: TO }], subject, htmlContent: html,
      attachment: [{ name: `xrismoi-${day}.csv`, content: Buffer.from(toCSV(rows), "utf8").toString("base64") }]
    })
  });
  if (!r.ok) console.error("[pelates-daily]", r.status, await r.text().catch(() => ""));
};

export const config = { schedule: "55 21 * * *" };
