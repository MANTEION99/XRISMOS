/* Δώρο με την αγορά: 1 μήνας στους Εκλεκτούς του ΜΑΝΤΕΙΟΥ.
   Πριν από την πληρωμή: μια γραμμή πάνω από το κουμπί πληρωμής. Μετά την πληρωμή: κουμπί ενεργοποίησης. */
(function () {
  var P = location.pathname.replace(/\.html$/, "").replace(/-tool-agora$/, "");
  var T = { "/epistrofi": "epistrofi", "/agapi": "agapi", "/alitheia": "alitheia", "/symvatotita": "symvatotita", "/xanakerdise": "xanakerdise", "/erotas": "erotas", "/minima": "minima", "/oneiro": "oneiro", "/flytzani": "flytzani", "/motivo": "motivo", "/nai-oxi": "naioxi", "/palami": "palami", "/gamos": "gamos", "/oikonomika": "oikonomika",
    "/erotima": "erotima", "/arithmologia": "numerology", "/numerology": "numerology", "/taro": "taro", "/xartis": "xartis",
    "/paidi": "paidi", "/eggoni": "paidi", "/tyxeres-meres": "tyxeres" };
  var tool = T[P];
  if (!tool) return;
  function member() { try { return /^[0-9a-f]{32}$/.test(localStorage.getItem("manteio_member") || ""); } catch (e) { return false; } }
  var css = document.createElement("style");
  css.textContent = ".gfPromo{max-width:360px;margin:6px auto 14px;padding:12px 14px;border:1px solid rgba(217,178,92,.55);border-radius:14px;background:rgba(217,178,92,.07);text-align:center;font-family:Inter,Arial,sans-serif}" +
    ".gfPromo b{display:block;color:#D9B25C;font-size:15px;line-height:1.45}.gfPromo span{display:block;color:#E9E3D3;font-size:13.5px;line-height:1.5;margin-top:5px}" +
    ".gfBox{max-width:420px;margin:22px auto 8px;padding:18px 16px;border:1px solid #D9B25C;border-radius:16px;background:linear-gradient(180deg,rgba(217,178,92,.12),rgba(217,178,92,.04));text-align:center;font-family:Inter,Arial,sans-serif}" +
    ".gfBox h3{margin:0 0 6px;color:#D9B25C;font:600 21px/1.3 'Cormorant Garamond',Georgia,serif}.gfBox p{margin:0 0 12px;color:#E9E3D3;font-size:14px;line-height:1.55}" +
    ".gfBox button{background:#D9B25C;color:#14122a;border:0;border-radius:12px;padding:13px 18px;font:700 15px Inter,Arial,sans-serif;cursor:pointer;width:100%;max-width:320px}" +
    ".gfBox .gfErr{color:#f0a0ac;font-size:13.5px;margin-top:10px;display:none}";
  document.head.appendChild(css);

  function promo() {
    if (member()) return;
    var btn = document.getElementById("unlockBtn");
    if (!btn || document.querySelector(".gfPromo")) return;
    var d = document.createElement("div");
    d.className = "gfPromo";
    d.innerHTML = "<b>✦ Δώρο με τον χρησμό σου: 1 μήνας στους Εκλεκτούς του ΜΑΝΤΕΙΟΥ</b>" +
      "<span>Το Μαντείο παρακολουθεί τον χάρτη σου και σου γράφει πριν από κάθε σημαντική στιγμή, σαν να έχεις τον δικό σου αστρολόγο.</span>";
    btn.parentNode.insertBefore(d, btn);
  }

  function after() {
    var q = new URLSearchParams(location.search);
    var sid = q.get("session_id") || "", rid = q.get("rid") || "", stage = q.get("stage") || "q1";
    if (!/^(cs|vv)_/.test(sid) || !/^[0-9a-f-]{36}$/.test(rid) || stage !== "q1") return;
    var anchor = document.getElementById("fullWrap") || document.getElementById("days");
    if (!anchor || document.querySelector(".gfBox")) return;
    var box = document.createElement("div");
    box.className = "gfBox";
    box.innerHTML = "<h3>Το δώρο σου</h3><p>Ένας μήνας στους Εκλεκτούς του ΜΑΝΤΕΙΟΥ, χωρίς χρέωση: μία ερώτηση τον μήνα, οι τυχερές σου μέρες κάθε εβδομάδα και ο δικός σου χάρτης. Δεν χρειάζεται κάρτα και σταματά μόνο του.</p>" +
      "<button type='button'>Ενεργοποίησε τον δωρεάν μήνα σου</button><div class='gfErr'></div>";
    anchor.parentNode.insertBefore(box, anchor.nextSibling);
    // «Κράτα με κοντά»: συγκατάθεση για τα μηνύματα του Μαντείου, μόνο αν τη δώσει ο ίδιος.
    var kk = document.createElement("div");
    kk.className = "gfBox gfKeep";
    kk.innerHTML = "<p>Θέλεις το Μαντείο να σου γράφει πριν από τις σημαντικές μέρες του χάρτη σου; Σταματάς όποτε θέλεις, με ένα πάτημα στο email.</p><button type='button'>Κράτα με κοντά, να μου γράφεις για τον χάρτη μου</button><div class='gfErr'></div>";
    box.parentNode.insertBefore(kk, box.nextSibling);
    var kb = kk.querySelector("button"), ke = kk.querySelector(".gfErr");
    kb.onclick = function () {
      kb.disabled = true;
      fetch("/api/eklektoi", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "consent", sid: sid, rid: rid, tool: tool }) })
        .then(function (r) { if (!r.ok) throw 0; kk.innerHTML = "<p>Ευχαριστούμε. Το Μαντείο θα σου γράφει πριν από τις σημαντικές μέρες του χάρτη σου.</p>"; try { if (window.manteioEvent) manteioEvent("kratame-konta:" + tool); } catch (e) {} })
        .catch(function () { kb.disabled = false; ke.textContent = "Κάτι πήγε στραβά. Δοκίμασε ξανά σε λίγο."; ke.style.display = "block"; });
    };
    var b = box.querySelector("button"), err = box.querySelector(".gfErr");
    b.onclick = function () {
      b.disabled = true; b.textContent = "Ενεργοποιείται...";
      fetch("/api/eklektoi", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "gift", sid: sid, rid: rid, tool: tool }) })
        .then(function (r) { return r.json().then(function (d) { return { ok: r.ok, d: d }; }); })
        .then(function (x) {
          if (x.ok && x.d.token) {
            try { localStorage.setItem("manteio_member", x.d.token); } catch (e) {}
            try { if (window.manteioEvent) manteioEvent("dwro-eklektoi:" + tool); } catch (e) {}
            if (x.d.extended || x.d.member) {
              var until = x.d.until ? new Date(x.d.until).toLocaleDateString("el-GR") : "";
              box.innerHTML = "<h3>Το δώρο σου</h3><p>" + (x.d.extended ? "Ο μήνας σου στους Εκλεκτούς του ΜΑΝΤΕΙΟΥ μεγάλωσε ως τις " + until + "." : "Είσαι ήδη στους Εκλεκτούς του ΜΑΝΤΕΙΟΥ.") + "</p><button type='button'>Πήγαινε στη σελίδα σου</button>";
              box.querySelector("button").onclick = function () { location.href = "/eklektoi"; };
              return;
            }
            location.href = "/eklektoi";
            return;
          }
          b.disabled = false; b.textContent = "Ενεργοποίησε τον δωρεάν μήνα σου";
          err.textContent = (x.d && x.d.error) || "Κάτι πήγε στραβά. Δοκίμασε ξανά σε λίγο."; err.style.display = "block";
        })
        .catch(function () { b.disabled = false; b.textContent = "Ενεργοποίησε τον δωρεάν μήνα σου"; err.textContent = "Κάτι πήγε στραβά. Δοκίμασε ξανά σε λίγο."; err.style.display = "block"; });
    };
  }

  // Πριν την πληρωμή δεν δείχνουμε πια το δώρο της συνδρομής (μένει μόνο το κουτί μετά την πληρωμή).
  function run() { after(); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", run); else run();
  // Οι σελίδες χτίζουν μέρος του περιεχομένου αργότερα (π.χ. η εβδομάδα στις τυχερές μέρες): ξαναδοκιμάζουμε λίγες φορές.
  var n = 0, iv = setInterval(function () { run(); if (++n > 20) clearInterval(iv); }, 1500);
})();
