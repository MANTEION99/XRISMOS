// «Η παλάμη σου»: χειρομαντεία από φωτογραφία.
// Όπως και στο φλιτζάνι, η φωτογραφία ΔΕΝ αποθηκεύεται πουθενά. Ένα πρώτο κάλεσμα «βλέπει» την παλάμη
// και γράφει μια περιγραφή των γραμμών και των βουνών. Κρατιέται μόνο αυτή η περιγραφή.
import { MODEL, FALLBACK_MODEL } from "./epistrofi-common.mjs";
import { callOnce } from "./flytzani.mjs";

export const HANDS = { dexi: "δεξί", aristero: "αριστερό" };

const DESCRIBE = `Είσαι έμπειρη χειρομάντισσα. Σου δίνω φωτογραφία από την παλάμη ενός ανθρώπου (και ίσως μια δεύτερη από το άλλο χέρι). Η πρώτη είναι το χέρι που γράφει.
Πρώτα κρίνε αν η φωτογραφία δείχνει πραγματικά μια ανοιχτή παλάμη και αν οι γραμμές φαίνονται αρκετά καθαρά για να διαβαστούν.
Μετά περιέγραψε ΜΟΝΟ ό,τι βλέπεις πραγματικά. Μην επινοείς γραμμές ή σημάδια που δεν φαίνονται. Ό,τι δεν φαίνεται καθαρά, το λες «αχνό» ή «δεν φαίνεται».
Απάντησε ΜΟΝΟ με JSON, χωρίς τίποτα άλλο, σε αυτή τη μορφή:
{"ok": true ή false, "reason": "αν ok=false, μία φιλική πρόταση στα ελληνικά τι να διορθώσει στη φωτογραφία, αλλιώς κενό",
 "hand": "μία πρόταση για το σχήμα του χεριού και των δαχτύλων (π.χ. τετράγωνη παλάμη με μακριά δάχτυλα)",
 "lines": [{"line": "γραμμή της ζωής | γραμμή της καρδιάς | γραμμή του μυαλού | γραμμή της μοίρας | γραμμή του ήλιου | άλλη", "look": "πώς είναι: μήκος, βάθος, καμπύλη, πού ξεκινά και πού τελειώνει, διακλαδώσεις, διακοπές, νησίδες", "clear": "καθαρή | αχνή | δεν φαίνεται"}],
 "mounts": "μία πρόταση για τα πιο έντονα βουνά της παλάμης (π.χ. της Αφροδίτης κάτω από τον αντίχειρα, του Δία κάτω από τον δείκτη)",
 "other": "μία πρόταση για το άλλο χέρι αν δόθηκε, ή κενό"}
Όλα τα κείμενα στα ελληνικά.`;

// Επιστρέφει { ok, reason, hand, lines, mounts, other } ή ρίχνει σφάλμα.
export async function describePalm(images) {
  const content = [...images, { type: "text", text: DESCRIBE }];
  let txt = "";
  try { txt = await callOnce(MODEL, content); } catch (e) { console.error("[palami] main", e.message); txt = await callOnce(FALLBACK_MODEL, content); }
  const m = txt.match(/\{[\s\S]*\}/);
  if (!m) throw new Error("no json");
  const d = JSON.parse(m[0]);
  const clean = (v, n) => String(v || "").replace(/[\u0000-\u001f<>]/g, " ").trim().slice(0, n);
  const lines = (Array.isArray(d.lines) ? d.lines : []).slice(0, 8).map(l => ({
    line: clean(l.line, 40), look: clean(l.look, 300), clear: clean(l.clear, 20)
  })).filter(l => l.line && l.look);
  return { ok: !!d.ok && lines.length > 0, reason: clean(d.reason, 200), hand: clean(d.hand, 200), lines, mounts: clean(d.mounts, 240), other: clean(d.other, 240) };
}

export function palmBlock(p, palm, topics) {
  return `Η ΠΑΛΑΜΗ ΤΟΥ/ΤΗΣ ${p.name1.toUpperCase()}, ${HANDS[p.hand] || "δεξί"} χέρι, αυτό που γράφει (περιγραφή από τη φωτογραφία, οι ΜΟΝΕΣ γραμμές που υπάρχουν):
Το χέρι: ${palm.hand || "χωρίς σχόλιο"}.
${palm.lines.map(l => `• ${l.line} (${l.clear || "καθαρή"}): ${l.look}`).join("\n")}
Τα βουνά: ${palm.mounts || "χωρίς σχόλιο"}.${palm.other ? `\nΤο άλλο χέρι: ${palm.other}` : ""}
Ρωτά για ${topics[p.topic] || topics.genika}.`;
}
