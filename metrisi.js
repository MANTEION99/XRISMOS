/* Μετρητής χωρίς cookies: στέλνει μόνο σελίδα, πηγή και γεγονός. Στη συσκευή κρατά μόνο την ημερομηνία της πρώτης επίσκεψης και πόσες επισκέψεις έχουν γίνει, χωρίς κανένα αναγνωριστικό. */
(function () {
  if (navigator.webdriver) return;
  // «Τώρα στο site»: ένας τυχαίος αριθμός που ζει μόνο όσο είναι ανοιχτή η καρτέλα (sessionStorage, όχι cookie),
  // και τι κάνει τώρα: k κοιτά, pay στο παράθυρο πληρωμής, read διαβάζει πληρωμένη απάντηση. Πάει μέσα στα ίδια αιτήματα.
  var liveId = "";
  try { liveId = sessionStorage.getItem("manteio_l") || ""; if (!liveId) { liveId = Math.random().toString(36).slice(2, 12); sessionStorage.setItem("manteio_l", liveId); } } catch (e) {}
  var liveW = /[?&]session_id=/.test(location.search) ? "read" : "k";
  function send(o) {
    try {
      if (liveId) { o.l = liveId; o.w = liveW; }
      var b = JSON.stringify(o);
      if (navigator.sendBeacon) navigator.sendBeacon("/api/metrisi", new Blob([b], { type: "application/json" }));
      else fetch("/api/metrisi", { method: "POST", headers: { "Content-Type": "application/json" }, body: b, keepalive: true });
    } catch (e) {}
  }
  function source() {
    var q = new URLSearchParams(location.search), u = (q.get("utm_source") || "").toLowerCase();
    if (u) return /tiktok/.test(u) ? "tiktok" : /insta/.test(u) ? "instagram" : /face|fb/.test(u) ? "facebook" : "alli";
    if (q.get("src")) return "esoteriki";
    var r = document.referrer || "";
    if (!r) return "agnosti";
    try { var h = new URL(r).hostname; } catch (e) { return "alli"; }
    if (h.indexOf("manteio.live") > -1 || h === location.hostname) return "esoteriki";
    if (/tiktok/.test(h)) return "tiktok";
    if (/instagram/.test(h)) return "instagram";
    if (/messenger/.test(h)) return "messenger";
    if (/facebook|fb\./.test(h)) return "facebook";
    if (/google\./.test(h)) return "google";
    if (/youtube/.test(h)) return "youtube";
    return "alli";
  }
  // Νέος ή ξαναήρθε: κοιτάμε μόνο αν η συσκευή έχει ήδη απαντήσει στο 18+ (manteio_18). Τίποτα καινούργιο δεν αποθηκεύεται.
  // Κρατιέται για όλη την ίδια επίσκεψη (μέχρι να κλείσει η καρτέλα), ώστε όποιος μπήκε πρώτη φορά και πλήρωσε να μετρηθεί σωστά ως νέος.
  var ret = 0;
  try {
    var ss = sessionStorage.getItem("manteio_r");
    if (ss === "0" || ss === "1") ret = +ss;
    else { ret = localStorage.getItem("manteio_18") === "1" ? 1 : 0; sessionStorage.setItem("manteio_r", String(ret)); }
  } catch (e) {}
  var page = location.pathname.replace(/\.html$/, "").replace(/-tool-agora$/, "") || "/";
  // Άνθρωποι: η πρώτη σελίδα κάθε επίσκεψης (μέχρι να κλείσει η καρτέλα) μετράει ένα άτομο, με την πηγή από την οποία ήρθε.
  // Η σημαία ζει μόνο όσο είναι ανοιχτή η καρτέλα (sessionStorage) και δεν περιέχει κανένα στοιχείο.
  var first = 0;
  try { if (!sessionStorage.getItem("manteio_p")) { sessionStorage.setItem("manteio_p", "1"); first = 1; } } catch (e) {}
  // Η εφαρμογή από την οποία ανοίχτηκε η σελίδα, όταν ο σύνδεσμος δεν λέει πηγή (ο browser του Instagram, του TikTok, του Facebook).
  function appSource() {
    var a = navigator.userAgent || "";
    if (/Instagram/i.test(a)) return "instagram";
    if (/musical_ly|Bytedance|TikTok/i.test(a)) return "tiktok";
    if (/FBAN|FBAV|FB_IAB/i.test(a)) return "facebook";
    return "";
  }
  // Πόσες επισκέψεις και πότε ήρθε πρώτη φορά: μόνο ένας αριθμός και μια ημερομηνία στη συσκευή, χωρίς αναγνωριστικό.
  var vn = 0, dd = "";
  try {
    var today = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Athens", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
    var fd = localStorage.getItem("manteio_fd") || "";
    vn = parseInt(localStorage.getItem("manteio_vn") || "0", 10) || 0;
    // Όσοι είχαν έρθει πριν ξεκινήσει αυτή η μέτρηση: δεν ξέρουμε πότε, ξέρουμε μόνο ότι έχουν ξαναέρθει.
    if (!fd) { fd = ret ? "palia" : today; localStorage.setItem("manteio_fd", fd); if (ret && !vn) vn = 1; }
    if (first || !vn) { vn = vn + 1; localStorage.setItem("manteio_vn", String(vn)); }
    dd = fd === "palia" ? -1 : Math.max(0, Math.round((Date.parse(today) - Date.parse(fd)) / 86400000));
  } catch (e) {}
  var src0 = source();
  if (src0 === "agnosti" || src0 === "alli" || (first && src0 === "esoteriki")) src0 = appSource() || src0;
  // Η πηγή της επίσκεψης ακολουθεί την επισκέπτρια ως την πληρωμή, μόνο όσο είναι ανοιχτή η καρτέλα (sessionStorage),
  // μαζί με το σημείο από το οποίο μπήκε στην ερώτηση (π.χ. oroskopos-top). Μόνο ονόματα πηγών, κανένα προσωπικό στοιχείο.
  try {
    if (first || !sessionStorage.getItem("manteio_o")) sessionStorage.setItem("manteio_o", src0);
    var e0 = (new URLSearchParams(location.search).get("src") || "").replace(/[^\w.-]/g, "").slice(0, 40);
    if (e0) sessionStorage.setItem("manteio_e", e0);
  } catch (e) {}
  window.manteioOrigin = function () {
    try {
      var o = sessionStorage.getItem("manteio_o") || appSource() || "agnosti";
      var en = sessionStorage.getItem("manteio_e") || "";
      return o + (en ? "/" + en : "");
    } catch (e) { return appSource(); }
  };
  send({ t: "v", p: page, s: src0, r: ret, h: first, vn: first ? vn : 0, dd: first ? dd : "" });
  var tool = page.replace(/^\//, "") || "arxiki";
  var once = {};
  function ev(name) {
    if (/^pliromi-koumpi:/.test(name) && liveW === "k") liveW = "pay";
    if (once[name]) return; once[name] = 1; send({ t: "e", e: name, r: ret });
  }
  window.manteioEvent = ev;
  var of = window.fetch;
  if (of) window.fetch = function (u) {
    try {
      var s = typeof u === "string" ? u : (u && u.url) || "";
      if (/\/api\/oroskopos/.test(s)) ev("oroskopos");
      else if (/teaser/.test(s)) ev("dorean:" + tool);
      // Η προετοιμασία της πληρωμής (warm=1) γίνεται μόνη της όταν φαίνεται το κουμπί: δεν είναι πάτημα.
      else if (/create-checkout|synomilia-buy/.test(s) && !/warm=1/.test(s) && !(window.__mPayCounted && Date.now() - window.__mPayCounted < 600000)) ev("pliromi-koumpi:" + tool);
      else if (/-full|epistrofi-agora/.test(s)) {
        // Άνοιξε την πληρωμένη απάντηση. Η ίδια η πληρωμή μετριέται στον server, όταν την επιβεβαιώσει το Stripe ή η Viva.
        // Εδώ στέλνουμε μόνο ότι άνοιξε, για τη γραμμή «Ξαναείδαν την απάντηση που πλήρωσαν».
        var sid = new URLSearchParams(location.search).get("session_id") || "";
        var p = of.apply(this, arguments);
        p.then(function (r) {
          if (!r.ok || !sid || once["p:" + sid]) return;
          once["p:" + sid] = 1;
          send({ t: "p", p: tool, u: sid, r: ret, vn: vn, dd: dd });
        }).catch(function () {});
        return p;
      }
    } catch (e) {}
    return of.apply(this, arguments);
  };
})();
