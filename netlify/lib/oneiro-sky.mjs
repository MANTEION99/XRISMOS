// «Τι σημαίνει το όνειρό μου;»: η Σελήνη της νύχτας του ονείρου, με κώδικα (astronomy-engine).
// Η νύχτα είναι αυτή που τελειώνει το πρωί της ημερομηνίας που δίνει: κοιτάμε τη Σελήνη στις 03:00 ώρα Ελλάδας.
import Astronomy from "./vendor/astronomy.cjs";

const norm = (x) => ((x % 360) + 360) % 360;
const lonOf = (body, date) => norm(Astronomy.Ecliptic(Astronomy.GeoVector(body, date, true)).elon);
const SIGNS_IN = ["στον Κριό", "στον Ταύρο", "στους Διδύμους", "στον Καρκίνο", "στον Λέοντα", "στην Παρθένο", "στον Ζυγό", "στον Σκορπιό", "στον Τοξότη", "στον Αιγόκερω", "στον Υδροχόο", "στους Ιχθύες"];
const signIn = (lon) => SIGNS_IN[Math.floor(norm(lon) / 30)];
const PL = { Sun: "τον Ήλιο", Moon: "τη Σελήνη", Mercury: "τον Ερμή", Venus: "την Αφροδίτη", Mars: "τον Άρη", Jupiter: "τον Δία", Saturn: "τον Κρόνο" };
const ASP = [[0, "ένωση"], [60, "εξάγωνο"], [90, "τετράγωνο"], [120, "τρίγωνο"], [180, "αντίθεση"]];
const HOUSE = ["1ο οίκο (ο εαυτός)", "2ο οίκο (τα χρήματα και η ασφάλεια)", "3ο οίκο (τα λόγια και τα αδέρφια)", "4ο οίκο (το σπίτι και η οικογένεια)", "5ο οίκο (η αγάπη και τα παιδιά)", "6ο οίκο (η καθημερινότητα και το σώμα)",
  "7ο οίκο (ο σύντροφος και οι σχέσεις)", "8ο οίκο (τα βαθιά δεσίματα και οι αλλαγές)", "9ο οίκο (τα ταξίδια και η πίστη)", "10ο οίκο (ο δρόμος και η δουλειά)", "11ο οίκο (οι φίλοι και τα όνειρα)", "12ο οίκο (το υποσυνείδητο και τα κρυμμένα)"];

function phaseName(d) {
  if (d < 12 || d >= 348) return "Νέα Σελήνη (τα όνειρα φέρνουν σπόρους για κάτι καινούργιο)";
  if (d < 85) return "αύξουσα Σελήνη (κάτι μεγαλώνει)";
  if (d < 95) return "Πρώτο Τέταρτο (ώρα απόφασης)";
  if (d < 168) return "αύξουσα Σελήνη, σχεδόν γεμάτη (κάτι ωριμάζει)";
  if (d < 192) return "Πανσέληνος (ό,τι ήταν κρυμμένο βγαίνει στο φως)";
  if (d < 265) return "φθίνουσα Σελήνη (κάτι αφήνεται πίσω)";
  if (d < 275) return "Τελευταίο Τέταρτο (ώρα να κλείσει κάτι)";
  return "φθίνουσα Σελήνη, λίγο πριν τη Νέα (τέλος ενός κύκλου)";
}

function nightOf(day) {
  // 03:00 Ελλάδας = 01:00 UTC τον χειμώνα, 00:00 UTC το καλοκαίρι.
  for (const h of [1, 0]) {
    const t = new Date(Date.parse(`${day}T0${h}:00:00Z`));
    const hh = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Athens", hour: "2-digit", hour12: false }).format(t);
    if (hh === "03") return t;
  }
  return new Date(Date.parse(`${day}T01:00:00Z`));
}

function houseOf(lon, cusps) {
  for (let i = 0; i < 12; i++) {
    const a = cusps[i], b = cusps[(i + 1) % 12];
    const span = norm(b - a), off = norm(lon - a);
    if (off < span) return i;
  }
  return -1;
}

export function dreamMoon(day, chart, hasTime) {
  const t = nightOf(day);
  const moon = lonOf("Moon", t), sun = lonOf("Sun", t);
  const phase = phaseName(norm(moon - sun));
  const touches = [];
  for (const pl of (chart && chart.planets) || []) {
    if (!PL[pl.name] || !Number.isFinite(+pl.full_degree)) continue;
    let d = Math.abs(moon - norm(+pl.full_degree)); if (d > 180) d = 360 - d;
    for (const [ang, name] of ASP) if (Math.abs(d - ang) <= 6) touches.push(`${name} με ${PL[pl.name]} του χάρτη (${signIn(+pl.full_degree)})`);
  }
  let house = "";
  if (hasTime && chart && Array.isArray(chart.houses) && chart.houses.length === 12) {
    const cusps = chart.houses.map(h => +h.degree);
    const i = houseOf(moon, cusps);
    if (i >= 0) house = HOUSE[i];
  }
  return { day, sign: signIn(moon), phase, touches, house };
}

export function dreamMoonBlock(m) {
  const [y, mo, d] = m.day.split("-").map(Number);
  return `Η ΣΕΛΗΝΗ ΤΗΣ ΝΥΧΤΑΣ ΤΟΥ ΟΝΕΙΡΟΥ (υπολογισμένη, νύχτα προς ${d}/${mo}/${y}):
Η Σελήνη ήταν ${m.sign}. Η φάση της: ${m.phase}.
${m.touches.length ? "Ακουμπούσε τα σημεία του χάρτη: " + m.touches.join("· ") + "." : "Δεν έκανε ακριβή επαφή με τους προσωπικούς πλανήτες του χάρτη."}
${m.house ? `Περνούσε από τον ${m.house} του χάρτη.` : "Δεν υπάρχει ώρα γέννησης: δεν μιλάς για οίκους."}`;
}
