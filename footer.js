/* Μικρό μενού στο κάτω μέρος κάθε σελίδας: Όροι, Απόρρητο, Επικοινωνία */
(function () {
  function add() {
    if (document.getElementById("mft")) return;
    var f = document.createElement("div"); f.id = "mft";
    f.style.cssText = "text-align:center;font:600 13.5px/1.65 Inter,Arial,sans-serif;color:#6f6a86;padding:22px 12px 26px";
    var a = "color:#6f6a86;text-decoration:none;margin:0 8px";
    f.innerHTML = '<div style="font:700 16px/1.6 Georgia,serif;color:#1c2230;max-width:560px;margin:0 auto 12px">Κάθε πρόβλεψη του Μαντείου είναι 100% βασισμένη στην αστρολογία. Υπολογίζεται πάνω στον πραγματικό ουρανό, στο λεπτό της ώρας και στον τόπο που γεννήθηκες: οι ακριβείς θέσεις των πλανητών, ο Ωροσκόπος και οι δώδεκα οίκοι, οι όψεις ανάμεσα στους πλανήτες και οι διελεύσεις, δηλαδή πού βρίσκεται ο ουρανός σήμερα και τους επόμενους μήνες. Στο Ταρώ, κάθε κάρτα διαβάζεται με τους κλασικούς συμβολισμούς της τράπουλας.</div>' + '<div style="font:700 16px/1.6 Georgia,serif;color:#1c2230;max-width:560px;margin:0 auto 16px">Το Μαντείο προσφέρει περιεχόμενο ψυχαγωγικού και πνευματικού χαρακτήρα. Δεν υποκαθιστά ιατρική, νομική, οικονομική ή ψυχολογική συμβουλή, και οι αναλύσεις δεν αποτελούν εγγύηση μελλοντικών γεγονότων.</div>' + '<div style="font:italic 700 14px/1.55 Cardo,Georgia,serif;max-width:420px;margin:0 auto 10px">Το Μαντείο φωτίζει τον δρόμο σου, οι αποφάσεις μένουν πάντα δικές σου. Αφιέρωσε ένα λεπτό στους όρους μας, για να ξέρεις πώς σε προσέχουμε.</div>' + '<a style="' + a + '" href="/oroi">Όροι Χρήσης</a>·<a style="' + a + '" href="/aporrito">Πολιτική Απορρήτου</a>·<a style="' + a + '" href="/epikoinonia">Επικοινωνία</a>' +
      '<div style="margin-top:4px">Ασφαλείς πληρωμές μέσω viva.com και Stripe · Μόνο για ενήλικες 18+</div>' +
      '<div style="margin-top:4px">Τηλέφωνο, μόνο για όσους έχουν κάνει πληρωμή: <a style="color:#6f6a86;text-decoration:none" href="tel:+306906633964">6906633964</a></div>';
    f.style.width = "100%"; f.style.boxSizing = "border-box"; f.style.flex = "0 0 100%";
    var bs = getComputedStyle(document.body);
    // Σε σελίδες όπου το body είναι flex σε σειρά, το μενού πάει σε δική του γραμμή αντί να μπει δίπλα στην κάρτα
    if (bs.display.indexOf("flex") > -1 && bs.flexDirection.indexOf("row") === 0) document.body.style.flexWrap = "wrap";
    document.body.appendChild(f);
  }
  // Η ίδια πρόταση και μέσα στην πρόβλεψη, κάτω από την απάντηση (δωρεάν και πληρωμένη).
  function disc() {
    var r = document.getElementById("result");
    if (!r || document.getElementById("mdisc")) return;
    var d = document.createElement("div"); d.id = "mdisc";
    d.style.cssText = "max-width:560px;margin:22px auto 8px;padding:14px 16px;border:1px solid rgba(28,34,48,.18);border-radius:12px;background:rgba(255,255,255,.6);text-align:center;font:700 15px/1.6 Georgia,serif;color:#1c2230";
    d.textContent = "Το Μαντείο προσφέρει περιεχόμενο ψυχαγωγικού και πνευματικού χαρακτήρα. Δεν υποκαθιστά ιατρική, νομική, οικονομική ή ψυχολογική συμβουλή, και οι αναλύσεις δεν αποτελούν εγγύηση μελλοντικών γεγονότων.";
    r.appendChild(d);
  }
  // Κάτω από το κουμπί της δωρεάν απάντησης, στις σελίδες των προβλέψεων (όχι στο Ταρώ και την Αριθμολογία).
  function astroLine() {
    if (/taro|numerolog|arithmolog/.test(location.pathname) || document.getElementById("mastro")) return;
    var sn = document.querySelector(".cover .secure-note");
    if (!sn) return;
    var d = document.createElement("div"); d.id = "mastro";
    d.style.cssText = "order:3;max-width:340px;margin:8px auto 0;font:600 12.5px/1.5 Inter,Arial,sans-serif;color:#3c4655;text-align:center";
    d.textContent = "100% βασισμένο στην αστρολογία: πλανήτες, οίκοι, όψεις και διελεύσεις, υπολογισμένα πάνω στον πραγματικό ουρανό.";
    sn.parentNode.insertBefore(d, sn.nextSibling);
  }
  // Σταθερή σελίδα όσο γράφεται η απάντηση (CLS): ο χώρος της κρατά ύψος μιας οθόνης από την αρχή,
  // ώστε ό,τι είναι από κάτω να μη σπρώχνεται μπροστά στα μάτια της, και χωρίς κέρσορα που πηδάει γραμμή.
  function steady() {
    if (!document.getElementById("result") || document.getElementById("mcls")) return;
    var st = document.createElement("style"); st.id = "mcls";
    st.textContent = "#result .reading.typing,#loading.show{min-height:calc(100vh - 40px);min-height:calc(100svh - 40px)}.typing::after{content:none!important}";
    document.head.appendChild(st);
  }
  function start() {
    add(); disc(); astroLine(); steady();
    var r = document.getElementById("result");
    if (r && window.MutationObserver) new MutationObserver(function () { if (!document.getElementById("mdisc")) disc(); else if (r.lastElementChild && r.lastElementChild.id !== "mdisc") r.appendChild(document.getElementById("mdisc")); }).observe(r, { childList: true });
  }
  if (document.body) start(); else document.addEventListener("DOMContentLoaded", start);
})();
