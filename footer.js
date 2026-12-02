/* Μικρό μενού στο κάτω μέρος κάθε σελίδας: Όροι, Απόρρητο, Επικοινωνία */
(function () {
  function add() {
    if (document.getElementById("mft")) return;
    var f = document.createElement("div"); f.id = "mft";
    f.style.cssText = "text-align:center;font:600 13.5px/1.65 Inter,Arial,sans-serif;color:#6f6a86;padding:22px 12px 26px";
    var a = "color:#6f6a86;text-decoration:none;margin:0 8px";
    f.innerHTML = '<div style="font:italic 700 14px/1.55 Cardo,Georgia,serif;max-width:420px;margin:0 auto 10px">Το Μαντείο φωτίζει τον δρόμο σου, οι αποφάσεις μένουν πάντα δικές σου. Αφιέρωσε ένα λεπτό στους όρους μας, για να ξέρεις πώς σε προσέχουμε.</div>' + '<a style="' + a + '" href="/oroi">Όροι Χρήσης</a>·<a style="' + a + '" href="/aporrito">Πολιτική Απορρήτου</a>·<a style="' + a + '" href="/epikoinonia">Επικοινωνία</a>' +
      '<div style="margin-top:4px">Ασφαλείς πληρωμές μέσω viva.com και Stripe · Μόνο για ενήλικες 18+</div>' +
      '<div style="margin-top:4px">Τηλέφωνο, μόνο για όσους έχουν κάνει πληρωμή: <a style="color:#6f6a86;text-decoration:none" href="tel:+306906633964">6906633964</a></div>';
    f.style.width = "100%"; f.style.boxSizing = "border-box"; f.style.flex = "0 0 100%";
    var bs = getComputedStyle(document.body);
    // Σε σελίδες όπου το body είναι flex σε σειρά, το μενού πάει σε δική του γραμμή αντί να μπει δίπλα στην κάρτα
    if (bs.display.indexOf("flex") > -1 && bs.flexDirection.indexOf("row") === 0) document.body.style.flexWrap = "wrap";
    document.body.appendChild(f);
  }
  if (document.body) add(); else document.addEventListener("DOMContentLoaded", add);
})();
