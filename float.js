/* Μικρό κουμπί κάτω στην οθόνη για τον Ονειροκρίτη. Μόνο στην αρχική και στον Ωροσκόπο.
   Βγαίνει αφού κατέβει τη μισή σελίδα, όχι όσο είναι ανοιχτό το μήνυμα για τα cookies, και κλείνει για 7 μέρες με το Χ. */
(function () {
  var KEY = "manteio_float_x", WEEK = 7 * 86400000;
  try { if (Date.now() - (+localStorage.getItem(KEY) || 0) < WEEK) return; } catch (e) {}
  var src = location.pathname.indexOf("oroskopos") >= 0 ? "oroskopos" : "arxiki";
  var css = document.createElement("style");
  css.textContent =
    "#mfl{position:fixed;left:12px;right:78px;bottom:calc(16px + env(safe-area-inset-bottom));z-index:8999;max-width:360px;display:none;align-items:center;gap:8px;" +
    "background:linear-gradient(135deg,#FF5E4D,#FF9A3C);border-radius:26px;padding:6px 6px 6px 16px;box-shadow:0 6px 18px rgba(0,0,0,.25);font:600 14px/1.25 Inter,Arial,sans-serif}" +
    "#mfl a{flex:1;color:#fff;text-decoration:none;padding:6px 0}#mfl a b{display:block;font-size:12.5px;font-weight:500;opacity:.95}" +
    "#mfl button{flex:0 0 32px;width:32px;height:32px;border-radius:50%;border:none;background:rgba(255,255,255,.25);color:#fff;font:600 18px/1 Arial,sans-serif;cursor:pointer;padding:0}";
  document.head.appendChild(css);
  var d = document.createElement("div"); d.id = "mfl";
  d.innerHTML = "<a href='/oneiro?src=float-" + src + "'>Τι σημαίνει το όνειρό σου;<b>Ρώτα τον Ονειροκρίτη, 19,99€</b></a><button type='button' aria-label='Κλείσιμο'>×</button>";
  document.body.appendChild(d);
  // Στην αρχική υπάρχει ήδη το κουμπί των Εκλεκτών κάτω αριστερά: το δικό μας μπαίνει από πάνω του.
  if (document.getElementById("ekFloat")) d.style.bottom = "calc(62px + env(safe-area-inset-bottom))";
  d.querySelector("a").addEventListener("click", function () { if (window.manteioEvent) window.manteioEvent("float:oneiro"); });
  d.querySelector("button").addEventListener("click", function () {
    try { localStorage.setItem(KEY, String(Date.now())); } catch (e) {}
    d.remove(); window.removeEventListener("scroll", check);
  });
  function check() {
    var half = (document.documentElement.scrollHeight - innerHeight) / 2;
    var show = scrollY > half && !document.getElementById("mcb");
    d.style.display = show ? "flex" : "none";
  }
  window.addEventListener("scroll", check, { passive: true });
})();
