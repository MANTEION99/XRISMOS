/* Στο τέλος της πληρωμένης απάντησης: μόνο η πρόσκληση για την επόμενη ερώτηση, από το Μαντείο.
   Οι ήρωες δεν μιλούν πια μέσα στην απάντηση: απαντά πάντα το Μαντείο. */
(function () {
  const G = 'color:#D9B25C';
  // Η πρόσκληση για 2η και 3η ερώτηση βγήκε: δεν προσφέρονται πια.
  const INVITE = {};
  window.manteioHeroIntro = function () {};
  window.manteioHeroClose = function (tool, stage, noQuestions) {
    const inv = !noQuestions && INVITE[stage || 'q1'];
    if (!inv) return null;
    const box = document.createElement('div');
    box.className = 'hero-close';
    box.style.cssText = 'margin:4px auto 20px;padding:16px;border:1px solid rgba(217,178,92,.55);border-radius:14px;background:rgba(217,178,92,.06);text-align:center;max-width:420px;';
    const i = document.createElement('p');
    i.style.cssText = "font-family:'Inter',sans-serif;font-size:14.5px;line-height:1.6;color:var(--paper,#F4EEDF);margin:0;";
    i.innerHTML = inv;
    box.appendChild(i);
    return box;
  };
})();
