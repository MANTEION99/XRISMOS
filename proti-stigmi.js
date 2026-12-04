/* Μέσα στη Σφραγισμένη Πρόβλεψη, πριν από την πληρωμή:
   1. Κρυμμένο ποσοστό «...%?» (π.χ. πιθανότητα επιστροφής). Ο αριθμός φανερώνεται μόνο στην πληρωμένη απάντηση.
   2. Η πρώτη σημαντική στιγμή του χάρτη της: φαίνεται μόνο ο μήνας, η μέρα κρύβεται με τελείες.
      Η ημερομηνία υπολογίζεται από τον πραγματικό ουρανό και η πληρωμένη απάντηση γράφει την ίδια. */
(function () {
  var P = location.pathname.replace(/\.html$/, "").replace(/-tool-agora$/, "").replace(/^\//, "");
  var PCT = {
    epistrofi: "ΠΙΘΑΝΟΤΗΤΑ ΝΑ ΕΠΙΣΤΡΕΨΕΙ",
    agapi: "ΠΙΘΑΝΟΤΗΤΑ ΝΑ ΣΕ ΣΚΕΦΤΕΤΑΙ ΑΚΟΜΑ",
    alitheia: "ΠΙΘΑΝΟΤΗΤΑ ΝΑ ΣΟΥ ΚΡΥΒΕΙ ΚΑΤΙ",
    symvatotita: "ΠΟΣΟΣΤΟ ΣΥΜΒΑΤΟΤΗΤΑΣ"
  };
  var TOOLS = ["epistrofi", "agapi", "alitheia", "symvatotita", "gamos", "erotima", "erotas"];
  if (TOOLS.indexOf(P) < 0) return;
  var MONTHS = ["Ιανουαρίου", "Φεβρουαρίου", "Μαρτίου", "Απριλίου", "Μαΐου", "Ιουνίου", "Ιουλίου", "Αυγούστου", "Σεπτεμβρίου", "Οκτωβρίου", "Νοεμβρίου", "Δεκεμβρίου"];
  var MONTHS_ACC = ["Ιανουάριο", "Φεβρουάριο", "Μάρτιο", "Απρίλιο", "Μάιο", "Ιούνιο", "Ιούλιο", "Αύγουστο", "Σεπτέμβριο", "Οκτώβριο", "Νοέμβριο", "Δεκέμβριο"];
  var KEY = "manteio_first_" + P;
  var first = null;
  try { first = sessionStorage.getItem(KEY) || null; } catch (e) {}

  var css = document.createElement("style");
  css.textContent =
    ".psBox{text-align:center;margin:0 0 16px}" +
    ".psBlur{display:inline-block;filter:blur(9px);-webkit-user-select:none;user-select:none}" +
    ".psPct{font-family:'Cormorant Garamond',Georgia,serif;font-size:56px;font-weight:600;color:var(--gold,#1f5f6b);line-height:1}" +
    ".psQ{margin-left:4px}" +
    ".psLbl{font-size:12px;letter-spacing:1px;margin-top:8px;color:var(--gold,#1f5f6b)}" +
    ".psSub{font-size:12.5px;color:var(--ink-mute,#5f6b7a);margin-top:4px}" +
    ".psDate{font-size:15.5px;line-height:1.55;color:var(--ink-main,#1c2230);margin:0 0 16px;padding:12px 14px;border:1px solid var(--hair,#e4eaef);border-radius:14px;text-align:center;background:#fff}" +
    ".psDate .psBlur{filter:blur(4px);font-weight:700;padding:0 2px}" +
    ".psDate b{font-weight:700}";
  document.head.appendChild(css);

  function render() {
    var ov = document.querySelector("#seal .seal-overlay");
    if (!ov) return;
    var wax = ov.querySelector(".wax");
    if (PCT[P] && !ov.querySelector(".pct-lock") && !ov.querySelector(".psPctBox")) {
      var b = document.createElement("div");
      b.className = "psBox psPctBox";
      b.innerHTML = '<div class="psPct">...%<span class="psQ">?</span></div><div class="psLbl">' + PCT[P] + '</div><div class="psSub">Ανοίγει μαζί με τη Σφραγισμένη Πρόβλεψή σου</div>';
      ov.insertBefore(b, wax || ov.firstChild);
    }
    var old = ov.querySelector(".psDate");
    if (!first) { if (old) old.remove(); return; }
    var d = new Date(first);
    if (isNaN(d)) return;
    var today = new Date(); today.setHours(12, 0, 0, 0);
    var days = Math.round((Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) - Date.UTC(today.getFullYear(), today.getMonth(), today.getDate())) / 86400000);
    if (days < 1) { if (old) old.remove(); return; }
    var box = old || document.createElement("div");
    box.className = "psDate";
    // Μόνο ο μήνας φαίνεται. Χωρίς «σε Χ μέρες», γιατί μαζί με τον μήνα θα φανέρωνε την ημερομηνία.
    // Ο μήνας είναι ο πραγματικός μήνας της πρώτης σημαντικής ημερομηνίας από τον ουρανό, η μέρα μένει για την πληρωμένη.
    var M = MONTHS_ACC[d.getUTCMonth()];
    box.innerHTML = (days <= 14 ? "Ο χάρτης σου έχει μια σημαντική ημερομηνία πολύ κοντά, μέσα στον <b>" + M + "</b>, και ακολουθούν κι άλλες."
      : "Ο χάρτης σου έχει ήδη μια σημαντική ημερομηνία μέσα στον <b>" + M + "</b>, και ακολουθούν κι άλλες.") +
      " Η Σφραγισμένη Πρόβλεψη σού λέει ποιες είναι και τι να κάνεις τότε.";
    if (!old) ov.insertBefore(box, ov.querySelector(".psPctBox") || ov.querySelector(".pct-lock") || wax || ov.firstChild);
  }

  // Η ημερομηνία έρχεται μαζί με τη δωρεάν απάντηση.
  var of = window.fetch;
  if (of) window.fetch = function (input, init) {
    var url = typeof input === "string" ? input : (input && input.url) || "";
    var p = of.apply(this, arguments);
    if (/\/api\/(epistrofi|oracle)-teaser/.test(url)) {
      p.then(function (res) {
        var t = res && res.headers && res.headers.get("X-First-Moment");
        first = t || null;
        try { if (t) sessionStorage.setItem(KEY, t); else sessionStorage.removeItem(KEY); } catch (e) {}
        render();
      }).catch(function () {});
    }
    return p;
  };

  function watch() {
    var seal = document.getElementById("seal");
    if (!seal) return;
    render();
    new MutationObserver(render).observe(seal, { attributes: true, attributeFilter: ["class"] });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", watch); else watch();
})();
