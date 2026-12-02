// Ο Γενέθλιος Χάρτης ως βιβλίο PDF. Καθαρός κώδικας: δεν καλεί AI, παίρνει το κείμενο που ήδη γράφτηκε.
import PDFDocument from "./vendor/pdfkit.mjs";

const W = 595.28, H = 841.89;
const NAVY = "#0d1628", GOLD = "#c9a24a", GOLD_L = "#e6cd86", INK = "#232733", PAPER = "#f7f1e3", MUTED = "#7a6a4a";
const SIGNS = {
  krios: "Κριό", tavros: "Ταύρο", didymoi: "Διδύμους", karkinos: "Καρκίνο", leon: "Λέοντα", parthenos: "Παρθένο",
  zygos: "Ζυγό", skorpios: "Σκορπιό", toxotis: "Τοξότη", aigokeros: "Αιγόκερω", ydroxoos: "Υδροχόο", ixthyes: "Ιχθύες"
};
const SIGN_NOM = {
  krios: "Κριός", tavros: "Ταύρος", didymoi: "Δίδυμοι", karkinos: "Καρκίνος", leon: "Λέων", parthenos: "Παρθένος",
  zygos: "Ζυγός", skorpios: "Σκορπιός", toxotis: "Τοξότης", aigokeros: "Αιγόκερως", ydroxoos: "Υδροχόος", ixthyes: "Ιχθύες"
};
const ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII", "XIII", "XIV", "XV", "XVI"];
// Κεφαλαία χωρίς τόνους, όπως γράφονται σωστά στα ελληνικά.
const upper = (s) => s.normalize("NFD").replace(/[́̈]/g, "").toUpperCase().normalize("NFC");

function star(doc, x, y, r, color) {
  doc.save().fillColor(color);
  doc.moveTo(x, y - r).quadraticCurveTo(x, y, x + r, y).quadraticCurveTo(x, y, x, y + r)
    .quadraticCurveTo(x, y, x - r, y).quadraticCurveTo(x, y, x, y - r).fill();
  doc.restore();
}
function ornament(doc, y, width = 150) {
  const cx = W / 2;
  doc.save().strokeColor(GOLD).lineWidth(0.6);
  doc.moveTo(cx - width / 2, y).lineTo(cx - 10, y).stroke();
  doc.moveTo(cx + 10, y).lineTo(cx + width / 2, y).stroke();
  doc.restore();
  star(doc, cx, y, 5, GOLD);
  doc.save().fillColor(GOLD).circle(cx - width / 2, y, 1.2).fill().circle(cx + width / 2, y, 1.2).fill().restore();
}
function paperPage(doc) {
  doc.save().rect(0, 0, W, H).fill(PAPER).restore();
  doc.save().strokeColor(GOLD).lineWidth(0.8).rect(26, 26, W - 52, H - 52).stroke()
    .lineWidth(0.3).rect(31, 31, W - 62, H - 62).stroke().restore();
  [[31, 31], [W - 31, 31], [31, H - 31], [W - 31, H - 31]].forEach(([x, y]) => star(doc, x, y, 4, GOLD));
}
function navyPage(doc) { doc.save().rect(0, 0, W, H).fill(NAVY).restore(); }


/* ---------- Ο τροχός και οι πλανήτες ---------- */
const EN2K = { Aries: "krios", Taurus: "tavros", Gemini: "didymoi", Cancer: "karkinos", Leo: "leon", Virgo: "parthenos",
  Libra: "zygos", Scorpio: "skorpios", Sagittarius: "toxotis", Capricorn: "aigokeros", Aquarius: "ydroxoos", Pisces: "ixthyes" };
const ORDER = ["krios", "tavros", "didymoi", "karkinos", "leon", "parthenos", "zygos", "skorpios", "toxotis", "aigokeros", "ydroxoos", "ixthyes"];
const PL = { Sun: ["Ήλιος", "☉"], Moon: ["Σελήνη", "☽"], Mercury: ["Ερμής", "☿"], Venus: ["Αφροδίτη", "♀"], Mars: ["Άρης", "♂"],
  Jupiter: ["Δίας", "♃"], Saturn: ["Κρόνος", "♄"], Uranus: ["Ουρανός", "♅"], Neptune: ["Ποσειδώνας", "♆"], Pluto: ["Πλούτωνας", "♇"], Node: ["Βόρειος Δεσμός", "☊"] };
const ELEM = { krios: 0, leon: 0, toxotis: 0, tavros: 1, parthenos: 1, aigokeros: 1, didymoi: 2, zygos: 2, ydroxoos: 2, karkinos: 3, skorpios: 3, ixthyes: 3 };
const ELEM_NAME = ["Φωτιά", "Γη", "Αέρας", "Νερό"];
const norm = (x) => ((x % 360) + 360) % 360;
const dms = (d) => { const x = norm(d) % 30; let g = Math.floor(x), m = Math.round((x - g) * 60); if (m === 60) { g++; m = 0; } return `${g}° ${String(m).padStart(2, "0")}′`; };

function glyph(doc, name, x, y, size, color) {
  if (name === "Sun") { // ο Ήλιος σχεδιάζεται: κύκλος με κουκκίδα
    doc.save().strokeColor(color).lineWidth(size * 0.07).circle(x, y, size * 0.36).stroke().fillColor(color).circle(x, y, size * 0.08).fill().restore();
    return;
  }
  doc.font("sym").fontSize(size).fillColor(color);
  const w = doc.widthOfString(PL[name][1]);
  doc.text(PL[name][1], x - w / 2, y - size * 0.62, { lineBreak: false });
}

function wheelPage(doc, chart, hasTime, A, child) {
  const cx = W / 2, cy = 430, R1 = 232, R2 = 192, R3 = 150, R4 = 118;
  const asc = hasTime ? +chart.ascendant : 0;
  const pt = (lon, r) => { const a = (norm(lon - asc)) * Math.PI / 180; return [cx - r * Math.cos(a), cy + r * Math.sin(a)]; };
  doc.save().rect(0, 0, W, H).fill(NAVY).restore();
  doc.save().strokeColor(GOLD).lineWidth(0.8).rect(26, 26, W - 52, H - 52).stroke().lineWidth(0.3).rect(31, 31, W - 62, H - 62).stroke().restore();
  doc.font("light").fontSize(9).fillColor(GOLD).text(upper(child ? "Ο ουρανός τη στιγμή που γεννήθηκε" : "Ο ουρανός τη στιγμή που γεννήθηκες"), 0, 92, { width: W, align: "center", characterSpacing: 3 });
  ornament(doc, 118);
  // κύκλοι
  doc.save().strokeColor(GOLD).lineWidth(1.1).circle(cx, cy, R1).stroke().lineWidth(0.6).circle(cx, cy, R1 - 4).stroke()
    .lineWidth(0.8).circle(cx, cy, R2).stroke().lineWidth(0.5).circle(cx, cy, R3).stroke().circle(cx, cy, R4).stroke().restore();
  // ζώδια: χωρίσματα, μοίρες ανά 5, εμβλήματα
  for (let i = 0; i < 12; i++) {
    const [x1, y1] = pt(i * 30, R2), [x2, y2] = pt(i * 30, R1 - 4);
    doc.save().strokeColor(GOLD).lineWidth(0.6).moveTo(x1, y1).lineTo(x2, y2).stroke().restore();
    for (let d = 5; d < 30; d += 5) { const [a1, b1] = pt(i * 30 + d, R2), [a2, b2] = pt(i * 30 + d, R2 + (d % 10 ? 3 : 5)); doc.save().strokeColor(GOLD).lineWidth(0.4).moveTo(a1, b1).lineTo(a2, b2).stroke().restore(); }
    const [ex, ey] = pt(i * 30 + 15, (R1 + R2) / 2 - 1); const es = 30;
    doc.image(A(`img/${ORDER[i]}.png`), ex - es / 2, ey - es / 2, { width: es });
  }
  // οίκοι
  if (hasTime && Array.isArray(chart.houses)) {
    chart.houses.forEach((h, i) => {
      const axis = i % 3 === 0;
      const [x1, y1] = pt(h.degree, axis ? R4 - 2 : R4), [x2, y2] = pt(h.degree, R2);
      doc.save().strokeColor(axis ? GOLD_L : GOLD).lineWidth(axis ? 1.1 : 0.4).opacity(axis ? 1 : 0.8).moveTo(x1, y1).lineTo(x2, y2).stroke().restore();
      const next = chart.houses[(i + 1) % 12].degree, mid = h.degree + norm(next - h.degree) / 2;
      const [nx, ny] = pt(mid, (R3 + R4) / 2);
      doc.font("light").fontSize(7.5).fillColor(GOLD).text(String(i + 1), nx - 10, ny - 4, { width: 20, align: "center", lineBreak: false });
    });
    [["Ωρ", chart.ascendant], ["Μεσ", chart.midheaven]].forEach(([l, d]) => {
      const [lx, ly] = pt(d, R1 + 14); doc.font("disp").fontSize(8).fillColor(GOLD_L).text(l, lx - 15, ly - 5, { width: 30, align: "center", lineBreak: false });
    });
  }
  // πλανήτες, με απόσταση ώστε να μην πέφτουν ο ένας πάνω στον άλλον
  const pls = chart.planets.filter(p => PL[p.name]).map(p => ({ ...p, show: +p.full_degree })).sort((a, b) => a.show - b.show);
  for (let k = 0; k < 4; k++) for (let i = 0; i < pls.length; i++) {
    const a = pls[i], b = pls[(i + 1) % pls.length]; const gap = norm(b.show - a.show);
    if (gap < 8.5 && pls.length > 1) { const push = (8.5 - gap) / 2; a.show -= push; b.show += push; }
  }
  // όψεις
  const pos = {}; pls.forEach(p => { pos[p.name] = +p.full_degree; });
  (chart.aspects || []).filter(a => a.type !== "Conjunction" && pos[a.aspecting_planet] != null && pos[a.aspected_planet] != null && a.aspecting_planet !== "Node" && a.aspected_planet !== "Node")
    .forEach(a => {
      const hard = a.type === "Square" || a.type === "Opposition";
      const [x1, y1] = pt(pos[a.aspecting_planet], R4), [x2, y2] = pt(pos[a.aspected_planet], R4);
      doc.save().strokeColor(hard ? "#b88a6a" : GOLD_L).lineWidth(0.55).opacity(0.75);
      if (hard) doc.dash(2.5, { space: 2 });
      doc.moveTo(x1, y1).lineTo(x2, y2).stroke().undash().restore();
    });
  pls.forEach(p => {
    const [tx1, ty1] = pt(p.full_degree, R2), [tx2, ty2] = pt(p.full_degree, R2 - 6);
    doc.save().strokeColor(GOLD_L).lineWidth(0.8).moveTo(tx1, ty1).lineTo(tx2, ty2).stroke().restore();
    const [dx, dy] = pt(p.full_degree, R4); doc.save().fillColor(GOLD_L).circle(dx, dy, 1.3).fill().restore();
    const [gx, gy] = pt(p.show, (R2 + R3) / 2 + 2);
    glyph(doc, p.name, gx, gy, 15, GOLD_L);
  });
  // υπόμνημα
  doc.font("lightit").fontSize(8.5).fillColor(GOLD).text(
    hasTime ? "Οι συνεχείς γραμμές δείχνουν τις αρμονικές όψεις, οι διακεκομμένες τις όψεις που ζητούν προσπάθεια."
            : "Χωρίς ώρα γέννησης ο χάρτης δείχνει τους πλανήτες στα ζώδιά τους, χωρίς οίκους.",
    110, 712, { width: W - 220, align: "center", lineGap: 2 });
}

function planetsPage(doc, chart, hasTime, child) {
  const M = 88;
  doc.font("light").fontSize(9).fillColor(MUTED).text(upper(child ? K("Οι πλανήτες {G}") : "Οι πλανήτες σου"), 0, 100, { width: W, align: "center", characterSpacing: 3 });
  ornament(doc, 126);
  const cols = hasTime ? [M - 14, M + 16, M + 196, M + 300, M + 380] : [M + 6, M + 36, M + 216, M + 330, 0];
  let y = 158;
  doc.font("light").fontSize(7.5).fillColor(MUTED);
  [["", 0], ["ΠΛΑΝΗΤΗΣ", 1], ["ΖΩΔΙΟ", 2], ["ΜΟΙΡΑ", 3]].concat(hasTime ? [["ΟΙΚΟΣ", 4]] : []).forEach(([t, i]) => doc.text(t, cols[i], y, { characterSpacing: 1.5, lineBreak: false }));
  y += 18;
  doc.save().strokeColor(GOLD).lineWidth(0.5).moveTo(M, y - 4).lineTo(W - M, y - 4).stroke().restore();
  const rows = chart.planets.filter(p => PL[p.name]);
  if (hasTime) rows.push({ name: "AC", full_degree: chart.ascendant, sign: chart.houses[0].sign, house: 1 }, { name: "MC", full_degree: chart.midheaven, sign: chart.houses[9].sign, house: 10 });
  rows.forEach(p => {
    const k = EN2K[p.sign];
    if (PL[p.name]) glyph(doc, p.name, cols[0] + 8, y + 5.5, 13, GOLD);
    const nm = PL[p.name] ? PL[p.name][0] : (p.name === "AC" ? "Ωροσκόπος" : "Μεσουράνημα");
    doc.font("disp").fontSize(11.5).fillColor(INK).text(nm, cols[1], y, { lineBreak: false });
    const nmw = doc.font("disp").fontSize(11.5).widthOfString(nm);
    if (String(p.is_retro) === "true" && p.name !== "Node") doc.font("lightit").fontSize(8).fillColor(MUTED).text("ανάδρομος", cols[1] + nmw + 5, y + 3.5, { lineBreak: false });
    doc.font("body").fontSize(11.5).fillColor(INK).text(SIGN_NOM[k] || "", cols[2], y, { lineBreak: false });
    doc.font("body").fontSize(11.5).fillColor(INK).text(dms(p.full_degree), cols[3], y, { lineBreak: false });
    if (hasTime) doc.font("body").fontSize(11.5).fillColor(INK).text(`${p.house}ος`, cols[4], y, { lineBreak: false });
    y += 25;
  });
  doc.save().strokeColor(GOLD).lineWidth(0.5).moveTo(M, y).lineTo(W - M, y).stroke().restore();
  doc.font("it").fontSize(9).fillColor(MUTED).text(child
    ? K("Το ζώδιο δείχνει πώς εκφράζεται κάθε πλανήτης. Ο οίκος δείχνει σε ποιον τομέα της ζωής {G}. Η μοίρα είναι η ακριβής θέση του μέσα στο ζώδιο.")
    : "Το ζώδιο δείχνει πώς εκφράζεται κάθε πλανήτης. Ο οίκος δείχνει σε ποιον τομέα της ζωής σου. Η μοίρα είναι η ακριβής θέση του μέσα στο ζώδιο.",
    M, y + 8, { width: W - 2 * M, align: "center", lineGap: 2 });
  // τα τέσσερα στοιχεία
  y = doc.y + 30;
  doc.font("light").fontSize(9).fillColor(MUTED).text(upper("Τα τέσσερα στοιχεία"), 0, y, { width: W, align: "center", characterSpacing: 3 });
  ornament(doc, y + 26, 90);
  const cnt = [0, 0, 0, 0];
  chart.planets.filter(p => ["Sun", "Moon", "Mercury", "Venus", "Mars", "Jupiter", "Saturn"].includes(p.name)).forEach(p => cnt[ELEM[EN2K[p.sign]]] += 1);
  if (hasTime) cnt[ELEM[EN2K[chart.houses[0].sign]]] += 1;
  const max = hasTime ? 8 : 7, bw = 230;
  y += 48;
  cnt.forEach((c, i) => {
    doc.font("disp").fontSize(11.5).fillColor(INK).text(ELEM_NAME[i], M + 20, y, { width: 90, lineBreak: false });
    doc.save().roundedRect(M + 120, y + 4, bw, 6, 3).fill("#e6dcc4").restore();
    if (c) doc.save().roundedRect(M + 120, y + 4, Math.max(6, bw * c / max), 6, 3).fill(GOLD).restore();
    doc.font("light").fontSize(10).fillColor(MUTED).text(String(c), M + 120 + bw + 14, y + 1, { lineBreak: false });
    y += 28;
  });
  doc.font("it").fontSize(10).fillColor(INK).text(elementsLine(cnt, child), M + 10, y + 8, { width: W - 2 * M - 20, align: "center", lineGap: 3 });
}

// Αντωνυμίες για το παιδί: «του» ή «της», «το», «τον» ή «τη».
let PRON = { g: "του", a: "το" };
const K = (t) => String(t).replace(/\{G\}/g, PRON.g).replace(/\{A\}/g, PRON.a);

/* ---------- Πώς να διαβάσεις τον χάρτη: φτιάχνεται από τα στοιχεία κάθε χάρτη ---------- */
const MEAN = {
  adult: { Sun: "Η ουσία σου, αυτό που είσαι στον πυρήνα σου.", Moon: "Τα συναισθήματά σου και τι χρειάζεσαι για να νιώθεις ασφάλεια.",
    Mercury: "Πώς σκέφτεσαι, πώς μαθαίνεις και πώς μιλάς.", Venus: "Πώς αγαπάς και τι σου φέρνει χαρά.", Mars: "Η ενέργειά σου και ο τρόπος που διεκδικείς.",
    Jupiter: "Πού σε βρίσκει η τύχη και πού μεγαλώνεις.", Saturn: "Τα μαθήματα και οι ευθύνες σου.", Uranus: "Πού ζητάς ελευθερία και αλλαγή.",
    Neptune: "Τα όνειρα και η έμπνευσή σου.", Pluto: "Πού μεταμορφώνεσαι σε βάθος.", Node: "Ο δρόμος που καλείται να πάρει η ψυχή σου." },
  child: { Sun: "Η ουσία {G}, αυτό που είναι στον πυρήνα {G}.", Moon: "Τα συναισθήματά {G} και τι χρειάζεται για να νιώθει ασφάλεια.",
    Mercury: "Πώς σκέφτεται, πώς μαθαίνει και πώς μιλά.", Venus: "Τι αγαπά και τι {G} φέρνει χαρά.", Mars: "Η ενέργειά {G} και ο τρόπος που διεκδικεί.",
    Jupiter: "Πού {A} βρίσκει η τύχη και πού μεγαλώνει.", Saturn: "Τα μαθήματα που θα {G} δώσουν δύναμη.", Uranus: "Πού ζητά ελευθερία και αλλαγή.",
    Neptune: "Τα όνειρα και η φαντασία {G}.", Pluto: "Πού έχει βαθιά δύναμη.", Node: "Ο δρόμος που καλείται να πάρει η ψυχή {G}." }
};
const HOUSE = {
  adult: ["", "ο εαυτός σου και ο τρόπος που εμφανίζεσαι", "τα χρήματα και η αξία σου", "η επικοινωνία, τα αδέλφια και το κοντινό σου περιβάλλον",
    "το σπίτι, η οικογένεια και οι ρίζες σου", "ο έρωτας, η δημιουργία και η χαρά", "η καθημερινότητα και η δουλειά της κάθε μέρας",
    "οι σχέσεις και ο σύντροφος", "το βάθος, τα κοινά χρήματα και οι μεταμορφώσεις", "τα ταξίδια, η γνώση και η πίστη",
    "η καριέρα και η θέση σου στον κόσμο", "οι φίλοι, οι ομάδες και τα όνειρα για το μέλλον", "ο εσωτερικός σου κόσμος και ό,τι μένει κρυφό"],
  child: ["", "ο εαυτός {G} και ο τρόπος που εμφανίζεται", "ό,τι θεωρεί δικό {G} και η αξία {G}", "η επικοινωνία, τα αδέλφια και το σχολείο",
    "το σπίτι, η οικογένεια και οι ρίζες {G}", "το παιχνίδι, η δημιουργία και η χαρά", "η καθημερινότητα και οι συνήθειές {G}",
    "οι φίλοι και οι άνθρωποι που θα σταθούν δίπλα {G}", "το βάθος και οι μεγάλες αλλαγές", "τα ταξίδια, η γνώση και η περιέργεια",
    "ο δρόμος {G} στον κόσμο", "οι παρέες και τα όνειρα για το μέλλον", "ο εσωτερικός {G} κόσμος και ό,τι κρατά για τον εαυτό {G}"]
};
const inSign = (k) => (k === "didymoi" || k === "ixthyes" ? "στους " : "στον ") + SIGNS[k];

function guidePage(doc, chart, hasTime, child) {
  const v = child ? "child" : "adult", M = 82, TW = W - 2 * M;
  doc.font("light").fontSize(9).fillColor(MUTED).text(upper(child ? K("Πώς να διαβάσετε τον χάρτη {G}") : "Πώς να διαβάσεις τον χάρτη σου"), 0, 84, { width: W, align: "center", characterSpacing: 3 });
  ornament(doc, 110);
  const intro = child ? [
    "Ο τροχός είναι ο ουρανός όπως ήταν τη στιγμή που γεννήθηκε, σαν να τον κοιτάτε από τη Γη. Ο εξωτερικός κύκλος είναι τα 12 ζώδια, και μέσα του βρίσκονται οι πλανήτες {G}, ο καθένας στη μοίρα του.",
    hasTime ? "Η οριζόντια γραμμή αριστερά είναι ο Ωροσκόπος {G}, το σημείο του ουρανού που ανέτειλε τη στιγμή της γέννησής {G}. Από εκεί ξεκινούν οι 12 οίκοι, οι τομείς της ζωής, με τη σειρά που δείχνουν οι μικροί αριθμοί. Η γραμμή που ανεβαίνει προς τα πάνω είναι το Μεσουράνημα, ο δρόμος {G} στον κόσμο."
            : "Επειδή δεν δόθηκε ώρα γέννησης, ο χάρτης δείχνει τους πλανήτες στα ζώδιά τους, χωρίς οίκους και χωρίς Ωροσκόπο.",
    "Οι γραμμές στο κέντρο είναι οι όψεις, οι κουβέντες ανάμεσα στους πλανήτες. Οι συνεχείς δείχνουν πλανήτες που συνεργάζονται, οι διακεκομμένες πλανήτες που {A} σπρώχνουν να μεγαλώσει."
  ].map(K) : [
    "Ο τροχός είναι ο ουρανός όπως ήταν τη στιγμή που γεννήθηκες, σαν να τον κοιτάς από τη Γη. Ο εξωτερικός κύκλος είναι τα 12 ζώδια, και μέσα του βρίσκονται οι πλανήτες σου, ο καθένας στη μοίρα του.",
    hasTime ? "Η οριζόντια γραμμή αριστερά είναι ο Ωροσκόπος σου, το σημείο του ουρανού που ανέτειλε τη στιγμή της γέννησής σου. Από εκεί ξεκινούν οι 12 οίκοι, οι τομείς της ζωής, με τη σειρά που δείχνουν οι μικροί αριθμοί. Η γραμμή που ανεβαίνει προς τα πάνω είναι το Μεσουράνημα, ο δρόμος σου στον κόσμο."
            : "Επειδή δεν δόθηκε ώρα γέννησης, ο χάρτης δείχνει τους πλανήτες στα ζώδιά τους, χωρίς οίκους και χωρίς Ωροσκόπο.",
    "Οι γραμμές στο κέντρο είναι οι όψεις, οι κουβέντες ανάμεσα στους πλανήτες. Οι συνεχείς δείχνουν πλανήτες που συνεργάζονται, οι διακεκομμένες πλανήτες που σε σπρώχνουν να μεγαλώσεις."
  ];
  let y = 132;
  intro.forEach(p => { doc.font("body").fontSize(10.8).fillColor(INK).text(p, M, y, { width: TW, lineGap: 3.5 }); y = doc.y + 8; });
  y += 10;
  doc.font("light").fontSize(8.5).fillColor(MUTED).text(upper(child ? K("Ο χάρτης {G} με λίγα λόγια") : "Ο δικός σου χάρτης με λίγα λόγια"), 0, y, { width: W, align: "center", characterSpacing: 2.6 });
  y += 24;
  chart.planets.filter(p => PL[p.name]).forEach(p => {
    const k = EN2K[p.sign];
    glyph(doc, p.name, M + 7, y + 6, 13, GOLD);
    const head = `${PL[p.name][0]} ${inSign(k)}` + (hasTime && p.house ? ` · ${p.house}ος οίκος` : "");
    doc.font("disp").fontSize(10.8).fillColor(INK).text(head, M + 26, y, { width: TW - 26, lineBreak: false });
    const tail = K(MEAN[v][p.name] + (hasTime && p.house ? ` Στον ${p.house}ο οίκο: ${HOUSE[v][p.house]}.` : ""));
    doc.font("it").fontSize(8.8).fillColor(MUTED).text(tail, M + 26, y + 15, { width: TW - 26, lineGap: 1 });
    y = doc.y + 7;
  });
}

function elementsLine(cnt, child) {
  const max = Math.max(...cnt), tops = cnt.map((c, i) => c === max ? i : -1).filter(i => i >= 0);
  const DOM = ["Κυριαρχεί η φωτιά: ενθουσιασμός, θάρρος και ανάγκη για δράση.", "Κυριαρχεί η γη: σταθερότητα, υπομονή και πρακτικό μυαλό.",
    "Κυριαρχεί ο αέρας: σκέψη, λόγος και ανάγκη για επαφή με τους άλλους.", "Κυριαρχεί το νερό: βαθιά συναισθήματα, διαίσθηση και τρυφερότητα."];
  const MISS = child
    ? ["Η φωτιά λείπει: η τόλμη θα χτιστεί με μικρά, ενθαρρυντικά βήματα.", "Η γη λείπει: μια σταθερή καθημερινή ρουτίνα θα {A} βοηθήσει να πατά γερά.",
       "Ο αέρας λείπει: θα {A} βοηθήσει να {G} ζητάτε να βάζει σε λέξεις ό,τι νιώθει.", "Το νερό λείπει: αξίζει να {G} δείχνετε ότι τα συναισθήματα επιτρέπονται."].map(K)
    : ["Η φωτιά λείπει: η τόλμη είναι κάτι που χτίζεται με μικρά βήματα.", "Η γη λείπει: μια σταθερή καθημερινή ρουτίνα σε βοηθά να πατάς γερά.",
       "Ο αέρας λείπει: σε βοηθά να βάζεις σε λέξεις ό,τι νιώθεις.", "Το νερό λείπει: αξίζει να δίνεις χώρο στα συναισθήματα, όχι μόνο στη λογική."];
  const out = [];
  if (tops.length === 1 && max >= 3) out.push(DOM[tops[0]]);
  else out.push(child ? K("Τα στοιχεία είναι μοιρασμένα, κι αυτό {G} δίνει ευελιξία: προσαρμόζεται με άνεση σε πολλά περιβάλλοντα.")
                      : "Τα στοιχεία είναι μοιρασμένα, κι αυτό σου δίνει ευελιξία: κινείσαι με άνεση σε πολλά περιβάλλοντα.");
  cnt.forEach((c, i) => { if (!c) out.push(MISS[i]); });
  return out.join(" ");
}

export function buildNatalPdf({ name, birth, chart, hasTime = true, moonUnsure = false, chapters, child = false, sex = "", files }) {
  PRON = sex === "koritsi" ? { g: "της", a: "τη" } : sex === "agori" ? { g: "του", a: "τον" } : { g: "του", a: "το" };
  const A = (f) => files[f];
  const doc = new PDFDocument({ size: "A4", margin: 0, bufferPages: true, autoFirstPage: false, font: files["fonts/Didot.ttf"],
    info: { Title: child ? "Ο χάρτης του παιδιού" : "Ο Γενέθλιος Χάρτης", Author: "Το Μαντείο" } });
  doc.registerFont("body", A("fonts/Didot.ttf"));
  doc.registerFont("disp", A("fonts/Disp.ttf"));
  doc.registerFont("light", A("fonts/DispLight.ttf"));
  doc.registerFont("lightit", A("fonts/DispLightItalic.ttf"));
  doc.registerFont("it", A("fonts/SerifItalic.ttf"));
  doc.registerFont("sym", A("fonts/Sym.ttf"));
  const signOfPl = (n) => { const p = chart.planets.find(x => x.name === n); return p ? EN2K[p.sign] : null; };
  const sun = signOfPl("Sun"), moon = moonUnsure ? null : signOfPl("Moon"), asc = hasTime ? EN2K[chart.houses[0].sign] : null;

  let mode = "paper";
  doc.on("pageAdded", () => { if (mode === "paper") paperPage(doc); });
  const title = child ? "Ο χάρτης του παιδιού" : "Ο Γενέθλιος Χάρτης";
  const em = (k) => A(`img/${k}.png`);

  /* 1. Εξώφυλλο */
  mode = "navy"; doc.addPage(); doc.save().rect(0, 0, W, H).fill(child ? "#3f5063" : "#0a121c").restore();
  const cw = W, chh = W * 1200 / 896, cy = (H - chh) / 2;
  doc.image(A(child ? "img/cover-paidi.jpg" : "img/cover.jpg"), 0, cy, { width: cw, height: chh });
  doc.font("light").fontSize(9.5).fillColor(GOLD_L).text(upper(title), 0, 142, { width: W, align: "center", characterSpacing: 3.2 });
  doc.font("disp").fontSize(42).fillColor(GOLD_L).text(name, 0, 160, { width: W, align: "center" });
  const trio = [[sun, "Ήλιος"], [moon, "Σελήνη"], [asc, "Ωροσκόπος"]].filter(([k]) => k);
  const ew = 44, gap = 86, startX = W / 2 - ((trio.length - 1) * gap) / 2;
  trio.forEach(([k, label], i) => {
    const x = startX + i * gap;
    doc.image(em(k), x - ew / 2, 676, { width: ew });
    doc.font("light").fontSize(6.5).fillColor(GOLD).text(upper(label), x - 45, 726, { width: 90, align: "center", characterSpacing: 1.6 });
    doc.font("disp").fontSize(9).fillColor(GOLD_L).text(SIGN_NOM[k], x - 45, 735, { width: 90, align: "center" });
  });
  doc.font("lightit").fontSize(9.5).fillColor(GOLD_L).text(birth, 0, 760, { width: W, align: "center" });

  /* 2. Η σφραγίδα του ουρανού */
  mode = "paper"; doc.addPage();
  doc.font("light").fontSize(9).fillColor(MUTED).text(upper(child ? K("Η σφραγίδα του ουρανού {G}") : "Η σφραγίδα του ουρανού σου"), 0, 120, { width: W, align: "center", characterSpacing: 3 });
  ornament(doc, 148);
  doc.font("it").fontSize(11.5).fillColor(INK).text(
    child ? K("Τη στιγμή που ήρθε στον κόσμο, ο ουρανός άφησε πάνω {G} τρία σημάδια. Είναι η σφραγίδα {G}, και τη φέρει για πάντα.")
          : "Τη στιγμή που ήρθες στον κόσμο, ο ουρανός άφησε πάνω σου τρία σημάδια. Είναι η σφραγίδα σου, και τη φέρεις για πάντα.",
    110, 175, { width: W - 220, align: "center", lineGap: 4 });
  const big = 128, bgap = 165, bx0 = W / 2 - ((trio.length - 1) * bgap) / 2;
  const cap = { Ήλιος: child ? K("Ο Ήλιος {G}") : "Ο Ήλιος σου", Σελήνη: child ? K("Η Σελήνη {G}") : "Η Σελήνη σου", Ωροσκόπος: child ? K("Ο Ωροσκόπος {G}") : "Ο Ωροσκόπος σου" };
  trio.forEach(([k, label], i) => {
    const x = bx0 + i * bgap;
    doc.image(em(k), x - big / 2, 290, { width: big });
    doc.font("light").fontSize(8).fillColor(MUTED).text(upper(cap[label]), x - 75, 438, { width: 150, align: "center", characterSpacing: 1.4 });
    doc.font("disp").fontSize(17).fillColor(INK).text(inSign(k), x - 75, 452, { width: 150, align: "center" });
  });
  ornament(doc, 540, 90);
  doc.font("disp").fontSize(15).fillColor(INK).text(name, 0, 575, { width: W, align: "center" });
  doc.font("lightit").fontSize(10.5).fillColor(MUTED).text(birth, 0, 597, { width: W, align: "center" });

  /* Ο τροχός και οι πλανήτες */
  mode = "navy"; doc.addPage(); wheelPage(doc, chart, hasTime, A, child);
  mode = "paper"; doc.addPage(); guidePage(doc, chart, hasTime, child);
  doc.addPage(); planetsPage(doc, chart, hasTime, child);

  /* 3. Περιεχόμενα (οι σελίδες συμπληρώνονται στο τέλος) */
  doc.addPage(); const tocPage = doc.bufferedPageRange().count - 1;

  /* 4. Τα κεφάλαια */
  const M = 78, TW = W - 2 * M, BOTTOM = H - 92;
  const starts = [];
  chapters.forEach(([t, paras], i) => {
    doc.addPage(); starts.push(doc.bufferedPageRange().count - 1);
    doc.font("light").fontSize(40).fillColor(GOLD).text(ROMAN[i], 0, 118, { width: W, align: "center" });
    ornament(doc, 178, 120);
    doc.font("disp").fontSize(20).fillColor(INK).text(t, M + 10, 198, { width: TW - 20, align: "center", lineGap: 2 });
    let y = doc.y + 34;
    paras.forEach((p, j) => {
      doc.font("body").fontSize(12).fillColor(INK);
      const h = doc.heightOfString(p, { width: TW, lineGap: 5.5, align: "left" });
      if (y + Math.min(h, 60) > BOTTOM) { doc.addPage(); y = 96; }
      doc.text(p, M, y, { width: TW, lineGap: 5.5, align: "left", indent: j ? 18 : 0, height: BOTTOM - y + 2000 });
      y = doc.y + 9;
      if (doc.y > BOTTOM) y = doc.y + 9;
    });
  });

  /* 5. Τελευταία σελίδα */
  mode = "navy"; doc.addPage(); navyPage(doc);
  doc.save().strokeColor(GOLD).lineWidth(0.8).rect(26, 26, W - 52, H - 52).stroke().lineWidth(0.3).rect(31, 31, W - 62, H - 62).stroke().restore();
  doc.image(A("img/seal.png"), W / 2 - 110, 190, { width: 220 });
  doc.font("lightit").fontSize(15).fillColor(GOLD_L).text("Με αγάπη,", 0, 450, { width: W, align: "center" });
  doc.font("disp").fontSize(24).fillColor(GOLD_L).text("Το Μαντείο", 0, 472, { width: W, align: "center" });
  ornament(doc, 528, 90);
  doc.font("light").fontSize(8.5).fillColor(GOLD).text(
    "Το Μαντείο προσφέρει περιεχόμενο ψυχαγωγικού και πνευματικού χαρακτήρα. Δεν υποκαθιστά ιατρική, νομική, οικονομική ή ψυχολογική συμβουλή, και οι αναλύσεις δεν αποτελούν εγγύηση μελλοντικών γεγονότων. Οι αποφάσεις μένουν πάντα δικές σου.",
    120, 680, { width: W - 240, align: "center", lineGap: 3 });
  doc.font("light").fontSize(9).fillColor(GOLD_L).text("manteio.live", 0, 745, { width: W, align: "center", characterSpacing: 2 });

  /* Περιεχόμενα, κεφαλίδες και αριθμοί σελίδων */
  const total = doc.bufferedPageRange().count;
  doc.switchToPage(tocPage);
  doc.font("light").fontSize(9).fillColor(MUTED).text(upper("Περιεχόμενα"), 0, 110, { width: W, align: "center", characterSpacing: 3 });
  ornament(doc, 138);
  let ty = 170;
  chapters.forEach(([t], i) => {
    doc.font("light").fontSize(11).fillColor(GOLD).text(ROMAN[i], 96, ty, { width: 40, align: "right" });
    doc.font("disp").fontSize(12).fillColor(INK).text(t, 150, ty - 1, { width: 300 });
    const pg = String(starts[i] + 1);
    doc.font("light").fontSize(11).fillColor(MUTED).text(pg, W - 136, ty, { width: 40, align: "right" });
    ty += 38;
  });
  const run = upper(`${title} · ${name}`);
  for (let p = 2; p < total - 1; p++) {
    doc.switchToPage(p);
    if (p > tocPage && !starts.includes(p)) doc.font("light").fontSize(7).fillColor(MUTED).text(run, 0, 52, { width: W, align: "center", characterSpacing: 2.2, lineBreak: false });
    doc.font("light").fontSize(9).fillColor(GOLD).text(String(p + 1), 0, H - 62, { width: W, align: "center", lineBreak: false });
  }
  doc.end();
  return doc;
}


/* ---------- Από την αποθηκευμένη ανάγνωση στο PDF ---------- */
export const PDF_FILES = ["fonts/Didot.ttf", "fonts/Disp.ttf", "fonts/DispLight.ttf", "fonts/DispLightItalic.ttf", "fonts/SerifItalic.ttf", "fonts/Sym.ttf",
  "img/cover.jpg", "img/cover-paidi.jpg", "img/seal.png", ...ORDER.map(k => `img/${k}.png`)];
let cache = null;
// Τα αρχεία (γραμματοσειρές, εικόνες) σερβίρονται από το ίδιο το site και κρατιούνται στη μνήμη όσο ζει η λειτουργία.
async function loadFiles(origin) {
  if (cache) return cache;
  const out = {};
  await Promise.all(PDF_FILES.map(async (f) => {
    const r = await fetch(`${origin}/pdf/${f}`);
    if (!r.ok) throw new Error(`pdf αρχείο ${f}: ${r.status}`);
    out[f] = Buffer.from(await r.arrayBuffer());
  }));
  return (cache = out);
}

const MONTHS = ["Ιανουαρίου", "Φεβρουαρίου", "Μαρτίου", "Απριλίου", "Μαΐου", "Ιουνίου", "Ιουλίου", "Αυγούστου", "Σεπτεμβρίου", "Οκτωβρίου", "Νοεμβρίου", "Δεκεμβρίου"];
const capName = (s) => String(s || "").trim().split(/\s+/).map(w => w ? w[0].toLocaleUpperCase("el") + w.slice(1).toLocaleLowerCase("el") : w).join(" ");

export function natalPdfInput(d) {
  const p = d.inputs || {};
  const hasTime = /^\d{2}:\d{2}$/.test(String(p.tob1 || ""));
  const [y, m, dd] = String(p.dob1 || "").split("-").map(Number);
  const birth = [y ? `${dd} ${MONTHS[m - 1]} ${y}` : "", hasTime ? p.tob1 : "", String(p.pob1 || "").trim()].filter(Boolean).join(" · ");
  const chapters = [];
  String(d.full || "").split("\n").forEach(line => {
    const t = line.replace(/\*\*|^#+\s*/g, "").trim();
    if (!t) return;
    if (/^\[ΚΕΦΑΛΑΙΟ\]/.test(t)) chapters.push([t.replace(/^\[ΚΕΦΑΛΑΙΟ\]\s*/, ""), []]);
    else if (chapters.length) chapters[chapters.length - 1][1].push(t);
  });
  return { name: capName(p.name1) || "", birth, hasTime, moonUnsure: !!(d.data && d.data.moonUnsure),
    chart: d.data && d.data.charts && d.data.charts.chart1, chapters, child: d.tool === "paidi" || !!p.child, sex: p.sex || "" };
}

export async function renderNatalPdf(d, origin) {
  const input = natalPdfInput(d);
  if (!input.chart || !Array.isArray(input.chart.planets) || !input.chapters.length) throw new Error("λείπουν στοιχεία για το PDF");
  const files = await loadFiles(origin);
  const doc = buildNatalPdf({ ...input, files });
  const parts = [];
  return await new Promise((res, rej) => {
    doc.on("data", (c) => parts.push(c));
    doc.on("end", () => res(Buffer.concat(parts)));
    doc.on("error", rej);
  });
}

export function natalPdfFileName(d) {
  const n = capName(String((d.inputs && d.inputs.name1) || "").trim().split(/\s+/)[0]).replace(/[^\p{L}\p{N}]/gu, "");
  return `${d.tool === "paidi" ? "Ο χάρτης του παιδιού" : "Ο Γενέθλιος Χάρτης"}${n ? " - " + n : ""}.pdf`;
}

// Περίληψη για το email: τα τρία σημάδια του ουρανού και η αρχή του τελευταίου κεφαλαίου (ο χρησμός του Μαντείου).
// Χωρίς AI: βγαίνει από τον χάρτη και από το κείμενο που ήδη γράφτηκε.
export function natalSummary(d) {
  const x = natalPdfInput(d);
  const c = x.chart;
  const sx = (d.inputs && d.inputs.sex) || "";
  const g = !x.child ? "σου" : sx === "koritsi" ? "της" : "του";
  const pl = (n) => c && c.planets && c.planets.find(p => p.name === n);
  const sky = [];
  const sun = pl("Sun"), moon = x.moonUnsure ? null : pl("Moon");
  if (sun) sky.push(`Ο Ήλιος ${g} ${inSign(EN2K[sun.sign])}`);
  if (moon) sky.push(`Η Σελήνη ${g} ${inSign(EN2K[moon.sign])}`);
  if (x.hasTime && c && c.houses && c.houses[0]) sky.push(`Ο Ωροσκόπος ${g} ${inSign(EN2K[c.houses[0].sign])}`);
  const last = x.chapters[x.chapters.length - 1];
  const oracle = [];
  let words = 0;
  for (const p of (last ? last[1] : [])) { if (words > 90) break; oracle.push(p); words += p.split(/\s+/).length; }
  return { sky, oracleTitle: last ? last[0] : "", oracle };
}
