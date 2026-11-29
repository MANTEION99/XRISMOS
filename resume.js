/* Προσωπικός σύνδεσμος από το email «Ο χρησμός σου σε περιμένει» (?resume=ΚΩΔΙΚΟΣ):
   φέρνει τη δωρεάν απάντηση και τα στοιχεία, τα βάζει εκεί που τα περιμένει η σελίδα και την ξαναφορτώνει. */
(function () {
  var r = new URLSearchParams(location.search).get("resume") || "";
  if (!/^[0-9a-f-]{36}$/.test(r)) return;
  function show() {
    var w = document.createElement("div");
    w.style.cssText = "position:fixed;inset:0;z-index:99998;background:#0b0a18;display:flex;align-items:center;justify-content:center;padding:20px;color:#F5F1E8;font:16px/1.55 Inter,Arial,sans-serif;text-align:center";
    w.innerHTML = "<div><div style='width:36px;height:36px;margin:0 auto 12px;border:3px solid rgba(217,178,92,.3);border-top-color:#D9B25C;border-radius:50%;animation:rsp 1s linear infinite'></div><b style='color:#D9B25C;font-size:18px'>Ανοίγει ο χρησμός σου</b><br>Παίρνει λίγα δευτερόλεπτα.</div><style>@keyframes rsp{to{transform:rotate(360deg)}}</style>";
    document.body.appendChild(w);
  }
  if (document.body) show(); else document.addEventListener("DOMContentLoaded", show);
  try { sessionStorage.setItem("manteio_o", "email"); } catch (e) {}
  var done = function () { location.replace(location.pathname); };
  fetch("/api/resume?rid=" + r, { cache: "no-store" }).then(function (x) { return x.json(); }).then(function (d) {
    if (d && d.tool && d.text) {
      var K = function (k) { return "manteio_" + d.tool + "_" + k; };
      try {
        localStorage.setItem(K("teaser"), JSON.stringify({ rid: r, text: d.text, info: "", data: d.data || null, ts: Date.now() }));
        if (d.fields) localStorage.setItem(K("fields"), JSON.stringify(d.fields));
        if (d.tool === "epistrofi") localStorage.setItem("manteio_epistrofi_rid", r);
        if (d.email) localStorage.setItem(d.tool === "epistrofi" ? "manteio_epistrofi_email" : "manteio_email", d.email);
      } catch (e) {}
    }
  }).catch(function () {}).then(done, done);
})();
