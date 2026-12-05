// «Το φλιτζάνι σου»: διάβασμα του καφέ από φωτογραφία.
// Η φωτογραφία ΔΕΝ αποθηκεύεται πουθενά. Ένα πρώτο κάλεσμα στο Claude «βλέπει» το φλιτζάνι και γράφει
// μια λεπτομερή περιγραφή των σχημάτων (τι, πού, πόσο μεγάλο). Αυτή η περιγραφή κρατιέται με τον χρησμό
// και πάνω της γράφονται η δωρεάν και η πληρωμένη απάντηση. Η φωτογραφία πετιέται αμέσως.
import { MODEL, FALLBACK_MODEL } from "./epistrofi-common.mjs";

export const TOPICS = { agapi: "την αγάπη", douleia: "τη δουλειά και τα χρήματα", oikogeneia: "την οικογένεια και το σπίτι", genika: "τη ζωή της γενικά" };

const MAX_B64 = 3_000_000; // περίπου 2,2 MB ανά φωτογραφία, αφού μικρύνει στο κινητό
export function parseImages(list) {
  const out = [];
  for (const x of Array.isArray(list) ? list.slice(0, 2) : []) {
    const m = /^data:(image\/(jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(String(x || ""));
    if (!m || m[3].length > MAX_B64 || m[3].length < 2000) continue;
    out.push({ type: "image", source: { type: "base64", media_type: m[1], data: m[3] } });
  }
  return out;
}

const DESCRIBE = `Είσαι έμπειρη καφεμάντισσα. Σου δίνω φωτογραφία από το εσωτερικό ενός φλιτζανιού ελληνικού καφέ, αφού γύρισε και στέγνωσε (και ίσως μια δεύτερη από το πιατάκι).
Πρώτα κρίνε αν η φωτογραφία είναι πραγματικά το εσωτερικό φλιτζανιού με κατακάθι καφέ και αν φαίνεται αρκετά καθαρά για να διαβαστεί.
Μετά περιέγραψε ΜΟΝΟ ό,τι βλέπεις πραγματικά: τα σχήματα που σχηματίζει το κατακάθι, με την παραδοσιακή ανάγνωση θέσης. Μην επινοείς σχήματα που δεν φαίνονται. Ό,τι είναι θολό, το λες «αχνό».
Θέσεις: «χείλος» (πάνω μέρος, τα κοντινά), «τοιχώματα» (η μέση, οι επόμενες εβδομάδες), «πάτος» (τα βαθιά και τα πιο μακρινά), «κοντά στο χερούλι» (το σπίτι και ο εαυτός της). Αν φαίνεται το χερούλι, πες αν το σχήμα είναι δεξιά ή αριστερά του.
Απάντησε ΜΟΝΟ με JSON, χωρίς τίποτα άλλο, σε αυτή τη μορφή:
{"ok": true ή false, "reason": "αν ok=false, μία φιλική πρόταση στα ελληνικά τι να διορθώσει στη φωτογραφία, αλλιώς κενό",
 "overall": "μία πρόταση: πόσο κατακάθι, ανοιχτό ή σκοτεινό φλιτζάνι, καθαροί ή μπερδεμένοι δρόμοι",
 "shapes": [{"spot": "πού ακριβώς να κοιτάξει για να το βρει, με το χερούλι ως σημείο αναφοράς (π.χ. «στο χείλος, ακριβώς απέναντι από το χερούλι», «στο τοίχωμα αριστερά του χερουλιού, στη μέση του ύψους», «στον πάτο, λίγο προς το χερούλι») και πώς μοιάζει (σκούρο, λεπτό, γεμάτο, με λευκό γύρω του)", "shape": "τι σχήμα, π.χ. πουλί, δρόμος, καρδιά, ψάρι, δαχτυλίδι, φίδι, σπίτι, βουνό, μάτι, πρόσωπο, γράμμα Μ", "where": "χείλος | τοιχώματα | πάτος | κοντά στο χερούλι | πιατάκι", "side": "δεξιά | αριστερά | απέναντι από το χερούλι | ", "size": "μικρό | μεσαίο | μεγάλο", "clear": "καθαρό | αχνό"}]}
Δώσε από 4 έως 10 σχήματα αν το φλιτζάνι διαβάζεται. Γράψε όσο πιο συγκεκριμένα γίνεται, ώστε κοιτάζοντας το φλιτζάνι της να βρει κάθε σχήμα. Όλα τα κείμενα στα ελληνικά.`;

export async function callOnce(model, content) {
  const r = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-api-key": process.env.ANTHROPIC_API_KEY, "anthropic-version": "2023-06-01" },
    body: JSON.stringify({ model, max_tokens: 1200, ...(model === MODEL ? { thinking: { type: "disabled" } } : {}), messages: [{ role: "user", content }] })
  });
  if (!r.ok) throw new Error(`Anthropic ${r.status}: ${(await r.text()).slice(0, 200)}`);
  const d = await r.json();
  return (d.content || []).filter(c => c.type === "text").map(c => c.text).join("");
}

// Επιστρέφει { ok, reason, overall, shapes } ή ρίχνει σφάλμα.
export async function describeCup(images) {
  const content = [...images, { type: "text", text: DESCRIBE }];
  let txt = "";
  try { txt = await callOnce(MODEL, content); } catch (e) { console.error("[flytzani] main", e.message); txt = await callOnce(FALLBACK_MODEL, content); }
  const m = txt.match(/\{[\s\S]*\}/);
  if (!m) throw new Error("no json");
  const d = JSON.parse(m[0]);
  const clean = (v, n) => String(v || "").replace(/[\u0000-\u001f<>]/g, " ").trim().slice(0, n);
  const shapes = (Array.isArray(d.shapes) ? d.shapes : []).slice(0, 12).map(s => ({
    shape: clean(s.shape, 60), spot: clean(s.spot, 220), where: clean(s.where, 30), side: clean(s.side, 30), size: clean(s.size, 15), clear: clean(s.clear, 15)
  })).filter(s => s.shape);
  return { ok: !!d.ok && shapes.length > 0, reason: clean(d.reason, 200), overall: clean(d.overall, 240), shapes };
}

export function cupBlock(p, cup) {
  const lines = cup.shapes.map(s => `• ${s.shape} (${[s.size, s.clear].filter(Boolean).join(", ")}), ${s.where}${s.side ? ", " + s.side + " του χερουλιού" : ""}${s.spot ? " · για να το βρει: " + s.spot : ""}`);
  return `ΤΟ ΦΛΙΤΖΑΝΙ ΤΟΥ/ΤΗΣ ${p.name1.toUpperCase()} (περιγραφή από τη φωτογραφία, τα ΜΟΝΑ σχήματα που υπάρχουν):
Γενικά: ${cup.overall || "χωρίς σχόλιο"}.
${lines.join("\n")}
Ρωτά για ${TOPICS[p.topic] || TOPICS.genika}.`;
}
