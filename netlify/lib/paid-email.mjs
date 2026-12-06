// «Η Σφραγισμένη Πρόβλεψη» στο email: μόλις γραφτεί η πληρωμένη απάντηση, φεύγει ολόκληρη στο email της πελάτισσας.
// Είναι η ίδια η υπηρεσία που αγόρασε (όχι διαφήμιση), οπότε στέλνεται σε όλους όσοι πλήρωσαν.
// Δεν σταματά ποτέ τη ροή: αν κάτι αποτύχει, απλώς γράφεται στο log.
import { sendBrevo } from "./brevo.mjs";
import { TITLES, PATHS } from "./anaktisi.mjs";
import { NEXT_Q_START } from "./points.mjs";

const ORIGIN = "https://manteio.live";
const escH = (s) => String(s || "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const capName = (s) => { s = String(s || "").trim(); return s ? s.charAt(0).toUpperCase() + s.slice(1) : ""; };

export function composePaidEmail(d) {
  const tool = d.tool || "epistrofi";
  const name = capName(d.inputs && d.inputs.name1);
  const q = String(d.question || (d.inputs && d.inputs.question) || "").trim();
  const title = TITLES[tool] || "Ο χρησμός σου";
  const stage = d.stage === "q2" ? " · 2η ερώτηση" : d.stage === "q3" ? " · 3η ερώτηση" : d.stage === "s2" ? " · τι δείχνει ο χάρτης και πότε" : d.stage === "s3" ? " · ημερομηνίες και καθοδήγηση" : /_s1$/.test(String(d.variant || "")) ? " · η σύντομη απάντηση" : "";
  const subject = "Η Σφραγισμένη Πρόβλεψή σου";
  const greet = name ? `Γεια σου ${name},` : "Γεια σου,";
  const intro = "Αυτή είναι η Σφραγισμένη Πρόβλεψή σου, όπως τη γράψαμε για σένα. Κράτησέ τη, για να τη διαβάζεις όποτε θέλεις.";
  const clean = String(d.full || "").replace(/^\s*\[\s*ΠΟΣΟΣΤΟ\s*:\s*\d+\s*\]\s*/, "").replace(/\[\s*ΣΥΜΒΟΥΛΗ\s*\]\s*:?\s*/g, "\n\nΗ συμβουλή του Μαντείου\n\n").replace(/\[\s*ΑΝΑΚΑΤΕΥΘΥΝΣΗ\s*\]/g, "");
  const paras = clean.trim().split(/\n\s*\n|\n/).map(s => s.trim()).filter(Boolean);
  // Η πρόσκληση για 2η ερώτηση μένει μόνο στη σελίδα, όπου υπάρχει το κουμπί.
  if (paras.length && paras[paras.length - 1].startsWith(NEXT_Q_START)) paras.pop();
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
${paras.map(x => { const m = x.match(/^(Τι να κάνεις|Τι να αποφύγεις|Τι να προσέξεις|Η πιο δυνατή στιγμή σου|Το πρώτο σου μήνυμα):\s*/); return m ? p(`<b style="color:#1f5f6b">${escH(m[1])}:</b> ${escH(x.slice(m[0].length))}`) : p(escH(x)); }).join("")}
</div>
${p(escH(help), "font-size:14px;color:#5f6b7a")}
${p(escH(disc), "font-size:14px;color:#1c2230;font-weight:bold")}
${p("Με αγάπη,<br>Το Μαντείο")}
</div></body></html>`;
  return { subject, text, html };
}

// Στέλνει μία φορά ανά χρησμό. Επιστρέφει true αν στάλθηκε τώρα.
// 2/12/2026: οι πληρωμένες προβλέψεις ΔΕΝ στέλνονται πια σε email (για να ξαναμπούν, PAID_EMAIL_ON = true).
// Στέλνεται μόνο ο Γενέθλιος Χάρτης (ενήλικα και παιδιού), το βιβλίο των 14 κεφαλαίων.
const PAID_EMAIL_ON = false;

export async function emailPaidAnswer(readings, readingId) {
  try {
    const d = await readings.get(readingId, { type: "json" });
    if (!d || !d.full || !d.email || d.fullEmailedAt || /pliromes2021/i.test(d.email)) return false;
    if (!PAID_EMAIL_ON && !NATAL.has(d.tool)) return false;
    let msg, pdf = false;
    if (NATAL.has(d.tool)) {
      // Ο χάρτης φεύγει ως βιβλίο PDF. Αν το PDF αποτύχει, φεύγει το κείμενο μέσα στο email, για να μη μείνει ο πελάτης χωρίς τίποτα.
      try {
        const lib = await import("./natal-pdf.mjs"); // φορτώνεται μόνο για τον χάρτη
        const { renderNatalPdf, natalPdfFileName, natalSummary } = lib;
        const buf = await renderNatalPdf(d, ORIGIN);
        msg = { ...composeNatalPdfEmail(d, readingId, natalSummary(d)), attachment: [{ name: natalPdfFileName(d), content: buf.toString("base64") }] };
        pdf = true;
      } catch (e) {
        console.error("[paid-email] pdf", readingId, e.message);
        msg = composeNatalEmail(d, readingId);
      }
    } else msg = composePaidEmail(d);
    const id = await sendBrevo({ to: d.email, ...msg });
    const cur = await readings.get(readingId, { type: "json" });
    await readings.setJSON(readingId, { ...cur, fullEmailedAt: new Date().toISOString(), fullEmailId: id, fullEmailPdf: pdf });
    console.log("[paid-email] στάλθηκε", readingId, pdf ? "με PDF" : "");
    return true;
  } catch (e) {
    console.error("[paid-email]", readingId, e.message);
    return false;
  }
}

/* ---------- Ο Γενέθλιος Χάρτης στο email ---------- */
const NATAL = new Set(["xartis", "paidi"]);
const CHAPTER_RE = /^\s*\[ΚΕΦΑΛΑΙΟ\]\s*/;

export function composeNatalEmail(d, readingId) {
  const tool = d.tool;
  const child = tool === "paidi";
  const name = capName(d.inputs && d.inputs.name1);
  const title = TITLES[tool] || "Ο Γενέθλιος Χάρτης σου";
  const subject = child ? "Ο χάρτης του παιδιού σου" : "Ο Γενέθλιος Χάρτης σου";
  const greet = name ? `Γεια σου ${name},` : "Γεια σου,";
  const intro = child
    ? "Αυτός είναι ο χάρτης του παιδιού σου, όπως τον γράψαμε για εσάς. Κράτησέ τον, για να τον διαβάζεις όποτε θέλεις."
    : "Αυτός είναι ο Γενέθλιος Χάρτης σου, όπως τον γράψαμε για σένα. Κράτησέ τον, για να τον διαβάζεις όποτε θέλεις.";
  const page = d.paidSession && PATHS[tool]
    ? `${ORIGIN}${PATHS[tool]}?rid=${encodeURIComponent(readingId)}&session_id=${encodeURIComponent(d.paidSession)}`
    : "";
  const pageLine = "Αν το email σου δεν δείχνει ολόκληρο το κείμενο, μπορείς να τον διαβάσεις και στη σελίδα του Μαντείου:";
  const help = "Αν κάτι δεν το καταλάβεις, γράψε στο Instagram του Μαντείου (to_manteio) ή απάντησε σε αυτό το email.";
  const disc = "Το Μαντείο προσφέρει περιεχόμενο ψυχαγωγικού και πνευματικού χαρακτήρα. Δεν υποκαθιστά ιατρική, νομική, οικονομική ή ψυχολογική συμβουλή, και οι αναλύσεις δεν αποτελούν εγγύηση μελλοντικών γεγονότων.";
  // Κάθε γραμμή που αρχίζει με [ΚΕΦΑΛΑΙΟ] γίνεται τίτλος κεφαλαίου.
  const blocks = String(d.full || "").split(/\n\s*\n|\n/).map(x => x.trim()).filter(Boolean)
    .map(x => CHAPTER_RE.test(x) ? { h: x.replace(CHAPTER_RE, "").trim() } : { p: x });
  const text = [greet, "", intro, "", ...(page ? [pageLine, page, ""] : []), title, "",
    ...blocks.flatMap(b => b.h ? ["", b.h, ""] : [b.p, ""]), help, "", disc, "", "Με αγάπη,", "Το Μαντείο"].join("\n");
  // Λιτό HTML: το κείμενο είναι μεγάλο και το Gmail κόβει τα email πάνω από περίπου 100 KB.
  const body = blocks.map(b => b.h ? `<h2>${escH(b.h)}</h2>` : `<p>${escH(b.p)}</p>`).join("\n");
  const link = page ? `<p class="s">${escH(pageLine)}<br><a href="${escH(page)}">Άνοιξε τον χάρτη στη σελίδα</a></p>` : "";
  const html = `<!DOCTYPE html><html lang="el"><head><meta charset="utf-8"><style>
body{margin:0;background:#f6f9fb}.w{max-width:600px;margin:0 auto;padding:28px 20px;background:#fff;font-family:Georgia,serif;font-size:16px;line-height:1.65;color:#1c2230}
p{margin:0 0 14px}h2{margin:28px 0 12px;font-size:19px;color:#1f5f6b}.s{font-size:14px;color:#5f6b7a}.c{text-align:center}a{color:#1f5f6b}
</style></head><body><div class="w">
<p class="c" style="letter-spacing:3px;font-size:13px;color:#1f5f6b">ΤΟ ΜΑΝΤΕΙΟ</p>
<p class="c" style="font-size:24px;margin-bottom:24px">${escH(subject)}</p>
<p>${escH(greet)}</p><p>${escH(intro)}</p>${link}
${body}
<p class="s" style="margin-top:24px">${escH(help)}</p>
<p class="s" style="font-weight:bold;color:#1c2230">${escH(disc)}</p>
<p>Με αγάπη,<br>Το Μαντείο</p>
</div></body></html>`;
  return { subject, text, html };
}

/* ---------- Το email που συνοδεύει το PDF του χάρτη ---------- */

export function composeNatalPdfEmail(d, readingId, sum = { sky: [], oracle: [] }) {
  const child = d.tool === "paidi";
  const name = capName(String((d.inputs && d.inputs.name1) || "").trim().split(/\s+/)[0]);
  const page = d.paidSession && PATHS[d.tool]
    ? `${ORIGIN}${PATHS[d.tool]}?rid=${encodeURIComponent(readingId)}&session_id=${encodeURIComponent(d.paidSession)}` : "";
  const subject = child ? "Ο χάρτης του παιδιού σας είναι έτοιμος" : "Ο Γενέθλιος Χάρτης σου είναι έτοιμος";
  const greet = child ? "Γεια σας," : (name ? `Γεια σου ${name},` : "Γεια σου,");
  const lines = child ? [
    "ο χάρτης του παιδιού σας είναι έτοιμος. Τον βρίσκετε συνημμένο σε αυτό το email: ένα βιβλίο γραμμένο μόνο για το παιδί σας, πάνω στον ουρανό της στιγμής που ήρθε στον κόσμο.",
    "Κρατήστε τον. Είναι ένα δώρο που θα μπορεί να ανοίγει και το ίδιο όταν μεγαλώσει."
  ] : [
    "ο Γενέθλιος Χάρτης σου είναι έτοιμος. Τον βρίσκεις συνημμένο σε αυτό το email: ένα βιβλίο γραμμένο μόνο για σένα, πάνω στον ουρανό της στιγμής που γεννήθηκες.",
    "Κράτησέ τον. Είναι δικός σου για πάντα, για να τον ανοίγεις όποτε θέλεις."
  ];
  const btn = child ? "Δείτε τον χάρτη και στη σελίδα" : "Δες τον χάρτη σου και στη σελίδα";
  const help = child ? "Αν κάτι δεν το καταλάβετε, γράψτε στο Instagram του Μαντείου (to_manteio) ή απαντήστε σε αυτό το email."
                     : "Αν κάτι δεν το καταλάβεις, γράψε στο Instagram του Μαντείου (to_manteio) ή απάντησε σε αυτό το email.";
  const disc = "Το Μαντείο προσφέρει περιεχόμενο ψυχαγωγικού και πνευματικού χαρακτήρα. Δεν υποκαθιστά ιατρική, νομική, οικονομική ή ψυχολογική συμβουλή, και οι αναλύσεις δεν αποτελούν εγγύηση μελλοντικών γεγονότων.";
  const cover = `${ORIGIN}/pdf/img/${child ? "cover-paidi" : "cover"}.jpg`;
  const skyHead = child ? "Ο ουρανός του παιδιού σας με μια ματιά:" : "Ο ουρανός σου με μια ματιά:";
  const orHead = child ? "Ο χρησμός του Μαντείου για το παιδί σας, με λίγα λόγια:" : "Ο χρησμός του Μαντείου για σένα, με λίγα λόγια:";
  const more = child ? "Ολόκληρη την ανάλυση, κεφάλαιο κεφάλαιο, τη βρίσκετε στο βιβλίο." : "Ολόκληρη την ανάλυση, κεφάλαιο κεφάλαιο, τη βρίσκεις στο βιβλίο.";
  const text = [greet, "", ...lines.flatMap(l => [l, ""]),
    ...(sum.sky.length ? [skyHead, ...sum.sky, ""] : []),
    ...(sum.oracle.length ? [orHead, ...sum.oracle.flatMap(p => [p, ""]), more, ""] : []),
    ...(page ? [btn + ":", page, ""] : []), help, "", disc, "", "Με αγάπη,", "Το Μαντείο"].join("\n");
  const skyHtml = sum.sky.length ? `<div style="margin:26px 0;padding:18px 20px;border:1px solid #c9a24a;text-align:center;">
<p style="margin:0 0 10px;letter-spacing:3px;font-size:11px;color:#c9a24a;">${escH(skyHead.replace(":", "").toUpperCase().normalize("NFD").replace(/[\u0301\u0308]/g, "").normalize("NFC"))}</p>
${sum.sky.map(l => `<p style="margin:0 0 4px;font-size:17px;line-height:1.55;color:#e6cd86;">${escH(l)}</p>`).join("")}</div>` : "";
  const orHtml = sum.oracle.length ? `<p style="margin:26px 0 12px;font-size:15px;line-height:1.5;color:#c9a24a;font-style:italic;">${escH(orHead)}</p>
${sum.oracle.map(p => `<p style="margin:0 0 14px;font-size:17px;line-height:1.65;">${escH(p)}</p>`).join("")}
<p style="margin:0 0 14px;font-size:15px;line-height:1.6;color:#b9ab8a;">${escH(more)}</p>` : "";
  const html = `<!DOCTYPE html><html lang="el"><head><meta charset="utf-8"></head>
<body style="margin:0;background:#0d1628;">
<div style="max-width:560px;margin:0 auto;padding:34px 22px;background:#0d1628;font-family:Georgia,serif;color:#efe3c4;">
<p style="margin:0 0 22px;text-align:center;letter-spacing:4px;font-size:12px;color:#c9a24a;">ΤΟ ΜΑΝΤΕΙΟ</p>
<p style="margin:0 0 26px;text-align:center;"><img src="${cover}" width="240" alt="" style="width:240px;max-width:70%;height:auto;border:1px solid #c9a24a;"></p>
<p style="margin:0 0 14px;font-size:17px;line-height:1.65;">${escH(greet)}</p>
${lines.map(l => `<p style="margin:0 0 14px;font-size:17px;line-height:1.65;">${escH(l)}</p>`).join("\n")}
${skyHtml}
${orHtml}
${page ? `<p style="margin:26px 0;text-align:center;"><a href="${escH(page)}" style="display:inline-block;padding:13px 26px;border:1px solid #c9a24a;color:#e6cd86;text-decoration:none;font-size:15px;letter-spacing:1px;">${escH(btn)}</a></p>` : ""}
<p style="margin:0 0 14px;font-size:14px;line-height:1.6;color:#b9ab8a;">${escH(help)}</p>
<p style="margin:0 0 18px;font-size:12.5px;line-height:1.6;color:#b9ab8a;font-weight:bold;">${escH(disc)}</p>
<p style="margin:0;font-size:17px;line-height:1.6;color:#e6cd86;">Με αγάπη,<br>Το Μαντείο</p>
</div></body></html>`;
  return { subject, text, html };
}
