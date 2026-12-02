// Email καλωσορίσματος για κάθε νέο μέλος των Εκλεκτών (δώρο με την αγορά).
const ORIGIN = "https://manteio.live";
const escH = (s) => String(s || "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const capName = (s) => { s = String(s || "").trim(); return s ? s.charAt(0).toUpperCase() + s.slice(1) : ""; };

export function composeWelcome(m) {
  const name = capName((m.birth && m.birth.name) || m.name);
  const until = new Date(m.giftEnd).toLocaleDateString("el-GR", { timeZone: "Europe/Athens", day: "numeric", month: "long" });
  const link = `${ORIGIN}/eklektoi?m=${m.token}`;
  const subject = "Καλώς ήρθες στους Εκλεκτούς του Μαντείου";
  const greet = name ? `Γεια σου ${name},` : "Γεια σου,";
  const p1 = `Μαζί με τον χρησμό σου, το Μαντείο σού χάρισε έναν μήνα στους Εκλεκτούς του. Ο μήνας σου είναι ήδη ενεργός και κρατά ως τις ${until}.`;
  const items = [
    "Μία ερώτηση στο Μαντείο μέσα στον μήνα, χωρίς χρέωση.",
    "Τις τυχερές σου μέρες κάθε εβδομάδα.",
    "Ένα μήνυμα από το Μαντείο πριν από κάθε σημαντική στιγμή του χάρτη σου.",
  ];
  const p2 = "Όλα σε περιμένουν στη δική σου σελίδα. Κράτα αυτό το email: από το κουμπί μπαίνεις στη σελίδα σου από όποιο κινητό θέλεις, όποτε θέλεις.";
  const p3 = "Ο μήνας είναι δώρο. Δεν χρειάζεται κάρτα και δεν θα χρεωθείς τίποτα όταν τελειώσει.";
  const text = [greet, "", p1, "", "Τι έχεις μέσα στον μήνα:", ...items.map(i => "• " + i), "", p2, "", "Η σελίδα σου: " + link, "", p3, "", "Με αγάπη,", "Το Μαντείο"].join("\n");
  const p = (s, st = "") => `<p style="margin:0 0 16px;${st}">${s}</p>`;
  const html = `<!DOCTYPE html><html lang="el"><body style="margin:0;background:#f6f9fb"><div style="max-width:600px;margin:0 auto;padding:28px 20px;background:#ffffff;font-family:Georgia,'Times New Roman',serif;font-size:17px;line-height:1.6;color:#1c2230">
<p style="margin:0 0 6px;text-align:center;color:#1f5f6b;letter-spacing:3px;font-size:13px">ΤΟ ΜΑΝΤΕΙΟ</p>
<p style="margin:0 0 24px;text-align:center;color:#1c2230;font-size:24px">Καλώς ήρθες στους Εκλεκτούς</p>
${p(escH(greet))}${p(escH(p1))}
<p style="margin:0 0 8px;color:#1f5f6b">Τι έχεις μέσα στον μήνα:</p>
<ul style="margin:0 0 18px;padding-left:22px">${items.map(i => `<li style="margin:0 0 6px">${escH(i)}</li>`).join("")}</ul>
${p(escH(p2))}
<p style="margin:26px 0;text-align:center"><a href="${link}" style="display:inline-block;background:#14181d;color:#ffffff;text-decoration:none;font-family:Arial,sans-serif;font-weight:bold;font-size:16px;padding:14px 26px;border-radius:12px">Μπες στη σελίδα σου</a></p>
${p(escH(p3), "font-size:15px;color:#5f6b7a")}
${p("Με αγάπη,<br>Το Μαντείο")}
</div></body></html>`;
  return { subject, text, html };
}
