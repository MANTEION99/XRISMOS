// Η βάση του ποσοστού, υπολογισμένη από τους ίδιους τους χάρτες και όχι «με το μάτι» από το AI.
// Το AI παίρνει τη βάση και ένα στενό εύρος γύρω της και διαλέγει μέσα σε αυτό ανάλογα με την ιστορία.
// Μετά τη γραφή, ο αριθμός ελέγχεται ξανά και αν βγει έξω από το εύρος μπαίνει στο πλησιέστερο όριο.
// Ίδιο ζευγάρι, ίδια μέρα: ίδια βάση. Δεν κάνει καμία εξωτερική κλήση.

import Astronomy from "./vendor/astronomy.cjs";
import makeSky from "./sky.cjs";
const { moonChangesSign } = makeSky(Astronomy);

const SPREAD = 10;
const norm = (x) => ((x % 360) + 360) % 360;
const sep = (a, b) => Math.abs(norm(a - b + 180) - 180);

// Όψη ανάμεσα σε δύο σημεία: είδος και δύναμη (1 στην ακρίβεια, 0 στο όριο του orb).
const ASPECTS = [["conj", 0, 7], ["opp", 180, 7], ["trine", 120, 6], ["square", 90, 6], ["sextile", 60, 4]];
function aspect(a, b) {
  const d = sep(a, b);
  for (const [type, ang, orb] of ASPECTS) {
    const o = Math.abs(d - ang);
    if (o <= orb) return { type, s: 1 - o / orb };
  }
  return null;
}
const SOFT = { conj: 0.8, trine: 1, sextile: 0.7, square: -0.7, opp: -0.5 };
// Αφροδίτη με Άρη: και η ένταση είναι έλξη.
const PULL = { conj: 1, trine: 0.8, sextile: 0.6, square: 0.35, opp: 0.45 };
// Κρόνος: δέσιμο και διάρκεια στις αρμονικές, εμπόδιο στις δύσκολες.
const BOND = { conj: 0.4, trine: 0.6, sextile: 0.5, square: -0.8, opp: -0.6 };

const NAMES = ["Sun", "Moon", "Mercury", "Venus", "Mars", "Jupiter", "Saturn", "Neptune", "Pluto", "Node"];
function points(chart, dropMoon) {
  const out = {};
  for (const pl of (chart && chart.planets) || []) {
    const n = pl.name === "True Node" || pl.name === "Mean Node" ? "Node" : pl.name;
    if (NAMES.includes(n) && typeof pl.full_degree === "number") out[n] = pl.full_degree;
  }
  if (dropMoon) delete out.Moon;
  return out;
}

// Άθροισμα όψεων ανάμεσα σε ζεύγη σημείων με βάρη. Κάθε ζεύγος: [σημείο Α, σημείο Β, βάρος, πίνακας].
function sumPairs(A, B, pairs) {
  let s = 0;
  for (const [a, b, w, table] of pairs) {
    if (A[a] === undefined || B[b] === undefined) continue;
    const x = aspect(A[a], B[b]);
    if (x && table[x.type] !== undefined) s += w * x.s * table[x.type];
  }
  return s;
}
const both = (a, b, w, t) => [[a, b, w, t], [b, a, w, t]];

const LOVE = [
  ...both("Venus", "Mars", 1, PULL), ["Venus", "Venus", 0.6, SOFT], ["Moon", "Moon", 0.8, SOFT],
  ...both("Sun", "Moon", 1, SOFT), ...both("Venus", "Moon", 0.8, SOFT), ...both("Sun", "Venus", 0.7, SOFT),
  ...both("Saturn", "Venus", 0.6, BOND), ...both("Saturn", "Moon", 0.6, BOND)
];
const NODE = ["Sun", "Moon", "Venus"].flatMap(p => both("Node", p, 0.6, { conj: 1, opp: 0.6 }));

function synastry(toolId, A, B) {
  if (toolId === "epistrofi") return sumPairs(A, B, [...LOVE, ...NODE.map(([a, b, , t]) => [a, b, 1, t])]);
  if (toolId === "agapi") return sumPairs(A, B, [...LOVE, ...NODE]) + 0.5 * sumPairs(B, A, [["Venus", "Sun", 1, SOFT], ["Venus", "Venus", 1, SOFT], ["Moon", "Venus", 1, SOFT]]);
  if (toolId === "symvatotita") return sumPairs(A, B, [...LOVE, ["Sun", "Sun", 0.5, SOFT], ["Mercury", "Mercury", 0.6, SOFT], ...NODE]);
  if (toolId === "gamos") return sumPairs(A, B, [...LOVE, ...both("Saturn", "Sun", 0.8, BOND), ...both("Jupiter", "Venus", 0.6, SOFT), ...both("Jupiter", "Sun", 0.5, SOFT), ...NODE]);
  return sumPairs(A, B, LOVE);
}

// Μόνο ο χάρτης του ανθρώπου που ρωτά (όταν δεν δόθηκε ημερομηνία του άλλου ή για τα οικονομικά).
function natalPromise(toolId, A) {
  if (toolId === "oikonomika") return sumPairs(A, A, [["Jupiter", "Sun", 1, SOFT], ["Jupiter", "Venus", 1, SOFT], ["Saturn", "Venus", 0.6, BOND], ["Saturn", "Sun", 0.5, BOND]]);
  return sumPairs(A, A, [["Venus", "Mars", 0.8, PULL], ["Venus", "Jupiter", 1, SOFT], ["Moon", "Venus", 0.7, SOFT], ["Venus", "Saturn", 0.7, BOND], ["Moon", "Saturn", 0.5, BOND], ["Venus", "Node", 0.6, { conj: 1, opp: 0.6 }]]);
}

// Τι φέρνει ο ουρανός τους επόμενους 4 μήνες στα σημεία που μετρούν για την ερώτηση.
const elon = (body, date) => norm(Astronomy.Ecliptic(Astronomy.GeoVector(body, date, true)).elon);
function transits(toolId, A, B, now) {
  const targets = toolId === "oikonomika" ? ["Sun", "Venus", "Jupiter"] : ["Venus", "Moon", "Sun"];
  const nat = [];
  for (const t of targets) if (A[t] !== undefined) nat.push(A[t]);
  if (B && toolId !== "oikonomika" && B.Venus !== undefined) nat.push(B.Venus);
  const W = { Jupiter: { conj: 1, trine: 1, sextile: 0.6 }, Venus: { conj: 0.25, trine: 0.2, sextile: 0.15 }, Saturn: { conj: -0.5, square: -0.6, opp: -0.5 } };
  let s = 0;
  const seen = new Set();
  for (let day = 0; day <= 120; day += 3) {
    const date = new Date(now.getTime() + day * 86400000);
    for (const body of Object.keys(W)) {
      const L = elon(body, date);
      nat.forEach((n, i) => {
        const d = sep(L, n);
        for (const [type, ang] of [["conj", 0], ["opp", 180], ["trine", 120], ["square", 90], ["sextile", 60]]) {
          if (Math.abs(d - ang) <= 2 && W[body][type] !== undefined) {
            const key = `${body}${i}${type}`;
            if (!seen.has(key)) { seen.add(key); s += W[body][type]; }
          }
        }
      });
    }
  }
  return s;
}

// «Μου κρύβει κάτι;»: πιθανότητα απόκρυψης από τον τρόπο που μιλά και σωπαίνει ο άλλος.
function concealment(A, B, now) {
  const P = B || A;
  let s = 0;
  const hard = (x) => x && (x.type === "square" || x.type === "opp" || x.type === "conj") ? x.s : 0;
  if (P.Mercury !== undefined) {
    if (P.Neptune !== undefined) s += 1.2 * hard(aspect(P.Mercury, P.Neptune));
    if (P.Pluto !== undefined) s += 0.9 * hard(aspect(P.Mercury, P.Pluto));
  }
  if (P.Venus !== undefined && P.Neptune !== undefined) s += 0.8 * hard(aspect(P.Venus, P.Neptune));
  if (B) {
    s += 0.7 * sumPairs(A, B, both("Mercury", "Mercury", 1, { square: 1, opp: 0.8, trine: -0.6, sextile: -0.4, conj: -0.3 }).slice(0, 1));
    s -= 0.5 * sumPairs(A, B, [...both("Sun", "Moon", 1, SOFT), ["Moon", "Moon", 1, SOFT]]);
  }
  // Ποσειδώνας του ουρανού πάνω στον Ερμή του άλλου: θολά μηνύματα τώρα.
  if (P.Mercury !== undefined) {
    const x = aspect(elon("Neptune", now), P.Mercury);
    if (x && x.s > 0.4) s += 0.5;
  }
  return s;
}

const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));

// Βαθμονόμηση: διάμεσος και μισό εύρος (10ο έως 90ό εκατοστημόριο) κάθε μέτρησης, από 600 τυχαία
// ζευγάρια γεννημένα 1950 έως 2000. Έτσι το 50 είναι το «συνηθισμένο» ζευγάρι και οι αριθμοί απλώνονται τίμια.
const CAL = {
  syn: [0.45, 0.87], natLove: [0.09, 0.42], natOik: [0, 0.43],
  tr2: [1.6, 1.05], tr1: [1.15, 0.87], trOik: [1.15, 0.75],
  conc2: [0.16, 0.55], conc1: [0, 0.42]
};
const z = (x, [m, h]) => (x - m) / h;

// Επιστρέφει { base, lo, hi } ή null όταν δεν υπάρχουν χάρτες.
export function skyScore(toolId, p, charts, now = new Date()) {
  if (!charts || !charts.chart1) return null;
  const hasT = (t) => /^\d{2}:\d{2}$/.test(String(t || ""));
  const A = points(charts.chart1, !hasT(p.tob1) && moonChangesSign(p.dob1, charts.tz1));
  const B = charts.chart2 ? points(charts.chart2, !hasT(p.tob2) && moonChangesSign(p.dob2, charts.tz2)) : null;
  let v;
  if (toolId === "alitheia") {
    v = 45 + 32 * Math.tanh(z(concealment(A, B, now), B ? CAL.conc2 : CAL.conc1));
  } else if (toolId === "symvatotita") {
    v = 50 + 32 * Math.tanh(z(synastry(toolId, A, B || A), CAL.syn));
  } else if (toolId === "oikonomika") {
    v = 50 + 32 * Math.tanh(0.5 * z(natalPromise(toolId, A), CAL.natOik) + 0.5 * z(transits(toolId, A, null, now), CAL.trOik));
  } else if (B) {
    v = 50 + 32 * Math.tanh(0.65 * z(synastry(toolId, A, B), CAL.syn) + 0.35 * z(transits(toolId, A, B, now), CAL.tr2));
  } else {
    v = 50 + 32 * Math.tanh(0.45 * z(natalPromise(toolId, A), CAL.natLove) + 0.55 * z(transits(toolId, A, null, now), CAL.tr1));
  }
  const b = Math.round(clamp(v, 20, 88));
  return { base: b, lo: clamp(b - SPREAD, 15, 95), hi: clamp(b + SPREAD, 15, 95) };
}

// Η οδηγία που μπαίνει στο prompt, δίπλα στον κανόνα του ποσοστού.
export function scoreRule(s) {
  if (!s) return "";
  return `\nΟ ΑΡΙΘΜΟΣ ΤΟΥ ΠΟΣΟΣΤΟΥ: Η βάση που βγαίνει από τον υπολογισμό των όψεων των χαρτών και του ουρανού των επόμενων μηνών είναι ${s.base}. Γράφεις αριθμό από ${s.lo} έως ${s.hi}, ποτέ έξω από αυτό το εύρος: πιο ψηλά από τη βάση αν η ιστορία που έγραψε δείχνει ζωντανή επαφή, πιο χαμηλά αν δείχνει απόσταση ή πόνο, ίσο με τη βάση αν δεν έγραψε ιστορία. Το κείμενο συμφωνεί με τον αριθμό.`;
}

// Μετά τη γραφή: αν ο αριθμός βγήκε έξω από το εύρος, μπαίνει στο πλησιέστερο όριο.
export function fixPct(text, s) {
  if (!s || !text) return text;
  return String(text).replace(/^(\s*\[\s*ΠΟΣΟΣΤΟ\s*:\s*)(\d+)(\s*\])/, (m, a, n, c) => a + clamp(+n, s.lo, s.hi) + c);
}

// Μόνο για έλεγχο και βαθμονόμηση (δεν το χρησιμοποιεί το site).
export const _parts = { points, synastry, natalPromise, transits, concealment };
