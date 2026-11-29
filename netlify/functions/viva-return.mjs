// Η Viva στέλνει εδώ την πελάτισσα μετά την πληρωμή (?t=transactionId&s=orderCode).
// Επαληθεύουμε και τη γυρίζουμε στο εργαλείο με session_id=vv_<orderCode>, όπως κάνει και το Stripe.
import { vivaConfirm } from "../lib/viva.mjs";

export default async (req) => {
  const u = new URL(req.url);
  // Ανθεκτικό αν η Viva κολλήσει τις παραμέτρους με δεύτερο «?» (π.χ. ?ok=1?t=...&s=...)
  const raw = decodeURIComponent(u.search || "");
  const pick = (k) => u.searchParams.get(k) || ((raw.match(new RegExp("[?&]" + k + "=([^&?#]*)")) || [])[1] || "");
  const t = pick("t"), s = pick("s").replace(/\D/g, "");
  // Πρώτα δείχνουμε αμέσως σελίδα αναμονής, για να μη βλέπει λευκή οθόνη όσο επιβεβαιώνεται η πληρωμή.
  if (!/[?&]json=1/.test(raw)) return new Response(WAIT_HTML, { status: 200, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } });
  let target = "/";
  try {
    // Με την IRIS η πληρωμή μπορεί να είναι «σε εξέλιξη» για λίγα δευτερόλεπτα: ξαναρωτάμε έως 4 φορές.
    let { rec, ok, status } = await vivaConfirm(t, s);
    for (let i = 0; i < 4 && rec && !ok && !/^[EXR]$/.test(status || ""); i++) {
      await new Promise(r => setTimeout(r, 1500));
      ({ rec, ok, status } = await vivaConfirm(t, s));
    }
    // Αν δεν απορρίφθηκε ρητά (σφάλμα, ακύρωση, επιστροφή), τη στέλνουμε στην απάντηση:
    // το site θα ξαναρωτήσει τη Viva εκεί, αντί να της πει ότι η πληρωμή απέτυχε.
    const pending = !ok && rec && rec.pendingTx && !/^[EXR]$/.test(status || "");
    if (rec && rec.returnUrl) {
      const ru = new URL(rec.returnUrl, u.origin);
      if (ru.host !== u.host) ru.href = u.origin + "/";
      if (ok || pending) ru.searchParams.set("session_id", "vv_" + s); else ru.searchParams.set("pay", "fail");
      target = ru.pathname + ru.search;
    }
  } catch (e) { console.error("[viva-return]", e.message); }
  return new Response(JSON.stringify({ target }), { status: 200, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
};

const WAIT_HTML = `<!doctype html><html lang="el"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Το Μαντείο</title>
<style>body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#0b0a18;color:#F5F1E8;font:16px/1.55 Inter,Arial,sans-serif;padding:20px;box-sizing:border-box}
.b{max-width:420px;background:#14122a;border:1px solid #D9B25C;border-radius:16px;padding:26px 20px;text-align:center}
.s{width:38px;height:38px;margin:0 auto 14px;border:3px solid rgba(217,178,92,.3);border-top-color:#D9B25C;border-radius:50%;animation:r 1s linear infinite}
@keyframes r{to{transform:rotate(360deg)}}b{color:#D9B25C;font-size:18px}p{margin:8px 0 0;color:#cfc8b8}</style></head>
<body><div class="b"><div class="s"></div><b>Η πληρωμή σου επιβεβαιώνεται</b><p id="m">Παίρνει λίγα δευτερόλεπτα. Μην κλείσεις τη σελίδα, η απάντησή σου ανοίγει αμέσως μετά.</p></div>
<script>(function(){var u=location.pathname+location.search+(location.search?"&":"?")+"json=1",n=0;
setTimeout(function(){document.getElementById("m").textContent="Η τράπεζα απαντά λίγο πιο αργά. Μείνε εδώ, σχεδόν τελειώσαμε.";},7000);
function go(){fetch(u,{cache:"no-store"}).then(function(r){return r.json();}).then(function(d){location.replace(d.target||"/");}).catch(function(){if(++n<3)setTimeout(go,2000);else location.replace("/");});}
go();})();</script></body></html>`;

export const config = { path: "/api/viva-return" };
