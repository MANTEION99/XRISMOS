// «Να του/της στείλω μήνυμα;»: η καλύτερη μέρα και ώρα για μήνυμα τις επόμενες 14 μέρες, από τον πραγματικό ουρανό.
// Όλα με κώδικα (astronomy-engine), όχι από την τεχνητή νοημοσύνη:
// • μέρες με ανάδρομο Ερμή ή με στάση του Ερμή (±2 μέρες) αποκλείονται (ο Ερμής είναι τα μηνύματα και τα λόγια),
// • η Σελήνη της μέρας (το βράδυ, 19:00 Ελλάδας) σε αρμονική ή δύσκολη όψη με την Αφροδίτη και τον Ερμή του χάρτη της
//   και με τον Ήλιο του άλλου (από τον χάρτη του ή από το ζώδιό του),
// • η ώρα: η πλανητική ώρα της Αφροδίτης (ή του Ερμή για φίλους) ανάμεσα στις 10:00 και τις 21:30, με την ανατολή και τη δύση του ηλίου στην Αθήνα.
import Astronomy from "./vendor/astronomy.cjs";

const DAY = 86400000;
const norm = (x) => ((x % 360) + 360) % 360;
const lonOf = (body, date) => norm(Astronomy.Ecliptic(Astronomy.GeoVector(body, date, true)).elon);
const SIGNS = ["στον Κριό", "στον Ταύρο", "στους Διδύμους", "στον Καρκίνο", "στον Λέοντα", "στην Παρθένο", "στον Ζυγό", "στον Σκορπιό", "στον Τοξότη", "στον Αιγόκερω", "στον Υδροχόο", "στους Ιχθύες"];
const SIGNS_NOM = ["Κριός", "Ταύρος", "Δίδυμοι", "Καρκίνος", "Λέων", "Παρθένος", "Ζυγός", "Σκορπιός", "Τοξότης", "Αιγόκερως", "Υδροχόος", "Ιχθύες"];
const signOf = (lon) => SIGNS[Math.floor(norm(lon) / 30)];
const DAYS_GR = ["Κυριακή", "Δευτέρα", "Τρίτη", "Τετάρτη", "Πέμπτη", "Παρασκευή", "Σάββατο"];
const MONTHS_GEN = ["Ιανουαρίου", "Φεβρουαρίου", "Μαρτίου", "Απριλίου", "Μαΐου", "Ιουνίου", "Ιουλίου", "Αυγούστου", "Σεπτεμβρίου", "Οκτωβρίου", "Νοεμβρίου", "Δεκεμβρίου"];
const ATHENS = new Astronomy.Observer(37.98, 23.73, 70);

// Ώρα Ελλάδας: ΕΕΕΕ-ΜΜ-ΗΗ και ώρα ως λεπτά από τα μεσάνυχτα.
const fmtDay = (d) => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Athens", year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
const hm = (d) => new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Athens", hour: "2-digit", minute: "2-digit", hour12: false }).format(d);
// Η στιγμή που στην Αθήνα είναι η ώρα h:m της μέρας day.
function athensAt(day, h, m = 0) {
  const guess = Date.parse(`${day}T${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:00Z`);
  for (const off of [2, 3]) { const t = guess - off * 3600000; if (hm(new Date(t)) === `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`) return new Date(t); }
  return new Date(guess - 2 * 3600000);
}
export function dayLabel(day) {
  const [, mo, dd] = day.split("-").map(Number);
  return `${DAYS_GR[new Date(Date.UTC(...day.split("-").map((x, i) => i === 1 ? +x - 1 : +x))).getUTCDay()]} ${dd} ${MONTHS_GEN[mo - 1]}`;
}

// Ο Ερμής: ανάδρομος ή κοντά σε στάση.
function mercuryState(date) {
  const a = lonOf("Mercury", new Date(date.getTime() - DAY / 2)), b = lonOf("Mercury", new Date(date.getTime() + DAY / 2));
  let v = b - a; if (v > 180) v -= 360; if (v < -180) v += 360;
  return { retro: v < 0, speed: Math.abs(v) };
}

// Όψη ανάμεσα σε δύο μήκη με ανοχή orb. Επιστρέφει { name, w } (w > 0 αρμονική, < 0 δύσκολη) ή null.
const ASP = [[0, "ένωση", 2], [60, "εξάγωνο", 2], [120, "τρίγωνο", 3], [90, "τετράγωνο", -2], [180, "αντίθεση", -2]];
function aspect(a, b, orb = 6) {
  let d = Math.abs(norm(a) - norm(b)); if (d > 180) d = 360 - d;
  for (const [ang, name, w] of ASP) if (Math.abs(d - ang) <= orb) return { name, w };
  return null;
}
// Αρμονία στοιχείων ανάμεσα σε δύο ζώδια (για το ζώδιο του άλλου όταν δεν ξέρουμε ημερομηνία).
function signHarmony(lonA, signIdx) {
  const a = Math.floor(norm(lonA) / 30);
  const d = Math.abs(a - signIdx) % 12, dd = Math.min(d, 12 - d);
  return dd === 0 ? 2 : dd === 4 ? 2 : dd === 2 ? 1 : dd === 3 ? -2 : dd === 6 ? -1 : 0;
}

// Πλανητικές ώρες της μέρας (Χαλδαϊκή σειρά).
const CHALDEAN = ["Saturn", "Jupiter", "Mars", "Sun", "Venus", "Mercury", "Moon"];
const DAY_RULER = ["Sun", "Moon", "Mars", "Mercury", "Jupiter", "Venus", "Saturn"];
function planetaryHours(day) {
  const noon = athensAt(day, 12);
  const dawn = athensAt(day, 3);
  const rise = Astronomy.SearchRiseSet("Sun", ATHENS, +1, Astronomy.MakeTime(dawn), 1);
  const set = Astronomy.SearchRiseSet("Sun", ATHENS, -1, Astronomy.MakeTime(noon), 1);
  const nextRise = Astronomy.SearchRiseSet("Sun", ATHENS, +1, Astronomy.MakeTime(new Date(set.date.getTime() + 3600000)), 1);
  if (!rise || !set || !nextRise) return [];
  const wd = new Date(Date.UTC(...day.split("-").map((x, i) => i === 1 ? +x - 1 : +x))).getUTCDay();
  let idx = CHALDEAN.indexOf(DAY_RULER[wd]);
  const out = [];
  const seg = (from, to, n) => { const len = (to - from) / n; for (let i = 0; i < n; i++) { out.push({ ruler: CHALDEAN[idx % 7], from: new Date(from + i * len), to: new Date(from + (i + 1) * len) }); idx++; } };
  seg(rise.date.getTime(), set.date.getTime(), 12);
  seg(set.date.getTime(), nextRise.date.getTime(), 12);
  return out;
}
const round5 = (d) => new Date(Math.round(d.getTime() / 300000) * 300000);

// Το παράθυρο ώρας για μια μέρα: η πρώτη ώρα του πλανήτη μέσα στο 10:00 έως 21:30.
function bestHour(day, planet) {
  const lo = athensAt(day, 10).getTime(), hi = athensAt(day, 21, 30).getTime();
  const hours = planetaryHours(day).filter(h => h.ruler === planet && Math.min(h.to.getTime(), hi) - Math.max(h.from.getTime(), lo) >= 25 * 60000);
  // Προτιμάμε την απογευματινή ή βραδινή ώρα (οι άνθρωποι διαβάζουν μηνύματα πιο ήρεμα μετά τη δουλειά).
  hours.sort((a, b) => Math.abs(a.from.getTime() - athensAt(day, 19).getTime()) - Math.abs(b.from.getTime() - athensAt(day, 19).getTime()));
  const h = hours[0];
  if (!h) return null;
  const from = round5(new Date(Math.max(h.from.getTime(), lo))), to = round5(new Date(Math.min(h.to.getTime(), hi)));
  return { from: hm(from), to: hm(to), planet };
}

// p: στοιχεία φόρμας, charts: οι χάρτες (chart1 υποχρεωτικός, chart2 αν δόθηκε ημερομηνία του άλλου).
export function messageWindow(p, charts, now = new Date(), friend = false) {
  const nat = {};
  for (const pl of (charts.chart1 && charts.chart1.planets) || []) if (Number.isFinite(+pl.full_degree)) nat[pl.name] = +pl.full_degree;
  let otherSun = null;
  for (const pl of (charts.chart2 && charts.chart2.planets) || []) if (pl.name === "Sun" && Number.isFinite(+pl.full_degree)) otherSun = +pl.full_degree;
  const otherSign = otherSun == null && p.sign2 ? SIGNS_NOM.indexOf(p.sign2) : -1;
  const planet = friend ? "Mercury" : "Venus";
  const days = [];
  for (let i = 0; i < 14; i++) {
    const day = fmtDay(new Date(now.getTime() + i * DAY));
    const eve = athensAt(day, 19);
    const merc = mercuryState(eve);
    const stationNear = [-2, -1, 0, 1, 2].some(k => mercuryState(new Date(eve.getTime() + k * DAY)).retro !== merc.retro);
    const moon = lonOf("Moon", eve);
    let score = 0; const why = [];
    for (const [k, label] of [["Venus", "την Αφροδίτη σου"], ["Mercury", "τον Ερμή σου"]]) {
      if (nat[k] == null) continue;
      const a = aspect(moon, nat[k]);
      if (a) { score += a.w * (k === "Venus" && !friend ? 1.5 : 1); why.push(`η Σελήνη του ουρανού (${signOf(moon)}) κάνει ${a.name} με ${label} (${signOf(nat[k])})`); }
    }
    if (otherSun != null) {
      const a = aspect(moon, otherSun);
      if (a) { score += a.w; why.push(`η Σελήνη κάνει ${a.name} με τον Ήλιο του/της ${p.name2 || "άλλου"} (${signOf(otherSun)})`); }
    } else if (otherSign >= 0) {
      const h = signHarmony(moon, otherSign);
      if (h) { score += h; why.push(`η Σελήνη ${signOf(moon)} ${h > 0 ? "ταιριάζει" : "δεν ταιριάζει"} με το ζώδιό του/της (${SIGNS_NOM[otherSign]})`); }
    }
    const blocked = merc.retro || stationNear;
    if (blocked) why.push(merc.retro ? "ο Ερμής, ο πλανήτης των μηνυμάτων, είναι ανάδρομος (τα λόγια παρεξηγούνται εύκολα)" : "ο Ερμής, ο πλανήτης των μηνυμάτων, σταματά για να αλλάξει πορεία (μέρα αστάθειας για τα λόγια)");
    days.push({ day, i, score: blocked ? score - 10 : score, blocked, retro: merc.retro, why, moonSign: signOf(moon) });
  }
  const good = days.filter(d => !d.blocked && d.score > 0).sort((a, b) => b.score - a.score || a.i - b.i);
  const pick = good[0] || null;
  const alt = pick ? good.find(d => Math.abs(d.i - pick.i) >= 2) || good.find(d => d !== pick) || null : null;
  const withHour = (d) => d ? { day: d.day, label: dayLabel(d.day), why: d.why, hour: bestHour(d.day, planet) } : null;
  // Τώρα: σήμερα ή αύριο καλή μέρα;
  const soon = days.slice(0, 2).find(d => !d.blocked && d.score > 0);
  const verdict = soon ? "nai" : (pick && pick.i <= 7 ? "perimene" : "oxi_akoma");
  const retroAll = days.every(d => d.blocked);
  return { verdict, retroNow: days[0].retro, retroAll, today: days[0], best: withHour(pick), alt: withHour(alt), planet };
}

// Τι μαθαίνει η δωρεάν απάντηση (χωρίς τη μέρα και την ώρα).
export function windowTeaserFacts(w) {
  const v = { nai: "ΝΑΙ, τώρα (σήμερα ή αύριο) είναι καλή στιγμή για μήνυμα.", perimene: "ΠΕΡΙΜΕΝΕ ΛΙΓΟ: μέσα στις επόμενες μέρες έρχεται καλύτερη στιγμή από σήμερα.", oxi_akoma: "ΟΧΙ ΑΚΟΜΑ: οι επόμενες μέρες δεν βοηθούν τα λόγια, η καλή στιγμή έρχεται αργότερα." }[w.verdict];
  return `ΤΙ ΔΕΙΧΝΕΙ Ο ΟΥΡΑΝΟΣ ΓΙΑ ΤΟ ΜΗΝΥΜΑ ΤΩΡΑ (υπολογισμένο, δεν το αλλάζεις):
${v}
Σήμερα: ${w.today.why.length ? w.today.why.join("· ") : "δεν υπάρχει ιδιαίτερη επαφή της Σελήνης με τον χάρτη"}.
${w.retroNow ? "Ο Ερμής είναι ανάδρομος αυτές τις μέρες." : ""}`.trim();
}

// Τι μαθαίνει η πληρωμένη απάντηση: η μέρα, η ώρα και η εναλλακτική.
export function windowFullFacts(w) {
  const line = (x) => `${x.label}${x.hour ? `, από τις ${x.hour.from} έως τις ${x.hour.to} (ώρα Ελλάδας, η ώρα ${x.hour.planet === "Venus" ? "της Αφροδίτης" : "του Ερμή"})` : ""}. Γιατί: ${x.why.join("· ") || "ήρεμη μέρα για τα λόγια"}.`;
  if (!w.best) return `Η ΚΑΛΥΤΕΡΗ ΣΤΙΓΜΗ ΓΙΑ ΜΗΝΥΜΑ ΤΙΣ ΕΠΟΜΕΝΕΣ 14 ΜΕΡΕΣ (υπολογισμένη):
Καμία μέρα των επόμενων 14 ημερών δεν βοηθά το μήνυμα${w.retroAll ? ", γιατί ο Ερμής, ο πλανήτης των μηνυμάτων, είναι ανάδρομος ή σταματά" : ""}. Γράφεις ότι η καλή στιγμή έρχεται μετά από αυτές τις μέρες και ότι στο μεταξύ το μήνυμα ετοιμάζεται, δεν στέλνεται. Δεν επινοείς μέρα ή ώρα.`;
  return `Η ΚΑΛΥΤΕΡΗ ΣΤΙΓΜΗ ΓΙΑ ΜΗΝΥΜΑ ΤΙΣ ΕΠΟΜΕΝΕΣ 14 ΜΕΡΕΣ (υπολογισμένη, τη γράφεις ακριβώς έτσι):
Πρώτη επιλογή: ${line(w.best)}
${w.alt ? `Εναλλακτική: ${line(w.alt)}` : "Δεν υπάρχει δεύτερη καλή μέρα σε αυτές τις 14 μέρες."}
Δεν γράφεις καμία άλλη μέρα ή ώρα για το μήνυμα.`;
}
