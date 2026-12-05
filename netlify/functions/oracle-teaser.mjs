// Ο ΔΩΡΕΑΝ πρώτος χρησμός για τα εργαλεία του κοινού μηχανισμού (Αγάπη, Αλήθεια, Συμβατότητα,
// Οικονομικά, Αριθμολογία, Ταρώ). Υπολογίζει τα δεδομένα, γράφει το άνοιγμα με streaming και
// αποθηκεύει τα πάντα, ώστε μετά την πληρωμή η συνέχεια να γραφτεί πάνω σε αυτό.
// Ένα δωρεάν άνοιγμα ανά email και ανά εργαλείο.

import { json, normalizeEmail, isValidEmail, streamClaude, streamResponse, isAdult, ADULTS_ONLY } from "../lib/epistrofi-common.mjs";
import { TOOLS, isTool, computeData, publicData, teaserPromptFor, firstFor, XANAK, MINIMA, ONEIRO, MOTIVO, OROSKOPOS_FOCUS, oroskoposOpening, ascKeyOf, minimaBlockedPrompt, dataBlock, freeEndFor } from "../lib/oracle-tools.mjs";

import { oracleStore, emailsStore } from "../lib/oracle-store.mjs";
import { describeCup, parseImages, TOPICS as CUP_TOPICS } from "../lib/flytzani.mjs";
import { describePalm, HANDS } from "../lib/palami.mjs";

const clip = (v, n) => String(v || "").trim().slice(0, n);
const nameCase = (v) => clip(v, 60).replace(/(^|\s)(\S)/g, (m, sp, c) => sp + c.toLocaleUpperCase("el"));
const dateOk = (d) => /^\d{4}-\d{2}-\d{2}$/.test(d);

export default async (req) => {
  if (req.method !== "POST") return json(405, { error: "Method Not Allowed" });

  let b;
  try { b = await req.json(); } catch { return json(400, { error: "Λάθος αίτημα." }); }
  const tool = String(b.tool || "");
  if (!isTool(tool)) return json(400, { error: "Άγνωστο εργαλείο." });
  const t = TOOLS[tool];

  const p = {
    name1: nameCase(b.name1), dob1: clip(b.dob1, 10), tob1: clip(b.tob1, 5), pob1: clip(b.pob1, 60),
    name2: nameCase(b.name2), dob2: clip(b.dob2, 10), tob2: clip(b.tob2, 5), pob2: clip(b.pob2, 60),
    question: clip(b.question, 400),
    story: clip(b.story, 600)
  };
  // Ο χάρτης του παιδιού: φύλο και σχέση με όποιον τον παραγγέλνει.
  if (t.child) {
    p.child = true;
    p.sex = ["agori", "koritsi"].includes(b.sex) ? b.sex : "";
    p.rel = ["paidi", "eggoni", "allo"].includes(b.rel) ? b.rel : "allo";
  }
  // «Πώς ξανακερδίζεις κάποιον»: οι επιλογές της φόρμας, μόνο από τις γνωστές τιμές.
  const xanak = tool === "xanakerdise";
  if (xanak) {
    const pick = (v, obj) => Object.prototype.hasOwnProperty.call(obj, v) ? v : "";
    p.who = pick(b.who, XANAK.who); p.what = pick(b.what, XANAK.what); p.since = pick(b.since, XANAK.since); p.talk = pick(b.talk, XANAK.talk);
    p.whatOther = p.what === "allo" ? clip(b.whatOther, 60) : "";
    p.sign2 = XANAK.signs.includes(b.sign2) ? b.sign2 : "";
    if (!p.who) return json(400, { error: "Διάλεξε ποιον θέλεις να ξανακερδίσεις." });
    if (!p.what) return json(400, { error: "Διάλεξε τι έγινε." });
    // Μια γραμμή για τη σελίδα /pelates, για να φαίνεται η κατάσταση με μια ματιά.
    p.situation = [XANAK.who[p.who], p.what === "allo" ? `άλλο: ${p.whatOther}` : XANAK.what[p.what], XANAK.since[p.since], XANAK.talk[p.talk], p.sign2 ? `ζώδιο ${p.sign2}` : ""].filter(Boolean).join(" · ");
  }
  // «Να του/της στείλω μήνυμα;»: οι επιλογές της φόρμας, μόνο από τις γνωστές τιμές.
  const minima = tool === "minima";
  if (minima) {
    const pick = (v, obj) => Object.prototype.hasOwnProperty.call(obj, v) ? v : "";
    p.who = pick(b.who, MINIMA.who); p.what = pick(b.what, MINIMA.what); p.since = pick(b.since, MINIMA.since);
    p.last = pick(b.last, MINIMA.last); p.block = pick(b.block, MINIMA.block) || "oxi";
    p.whatOther = p.what === "allo" ? clip(b.whatOther, 60) : "";
    p.sign2 = XANAK.signs.includes(b.sign2) ? b.sign2 : "";
    if (!p.who) return json(400, { error: "Διάλεξε ποιος είναι." });
    if (!p.what) return json(400, { error: "Διάλεξε τι έγινε." });
    p.situation = [MINIMA.who[p.who], p.what === "allo" ? `άλλο: ${p.whatOther}` : MINIMA.what[p.what], MINIMA.since[p.since], `τελευταία: ${MINIMA.last[p.last] || ";"}`, MINIMA.block[p.block], p.sign2 ? `ζώδιο ${p.sign2}` : ""].filter(Boolean).join(" · ");
  }
  // Ονειροκρίτης: το όνειρο, η νύχτα που το είδε, πώς ένιωσε, και η συναίνεση ότι διάβασε την ειδοποίηση.
  if (tool === "oneiro") {
    const pick = (v, obj) => Object.prototype.hasOwnProperty.call(obj, v) ? v : "";
    p.dream = String(b.dream || "").replace(/[\u0000-\u001f]/g, " ").replace(/\s+/g, " ").trim().slice(0, 600);
    p.feel = pick(b.feel, ONEIRO.feel); p.repeat = pick(b.repeat, ONEIRO.repeat);
    p.before = String(b.before || "").split(",").map(x => x.trim()).filter(x => Object.prototype.hasOwnProperty.call(ONEIRO.before, x)).slice(0, 7);
    const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Athens", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
    const yearAgo = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Athens", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(Date.now() - 366 * 86400000));
    p.dreamDate = dateOk(b.dreamDate) && b.dreamDate <= today && b.dreamDate >= yearAgo ? b.dreamDate : today;
    if (p.dream.length < 15) return json(400, { error: "Γράψε το όνειρό σου, με λίγες λέξεις τουλάχιστον." });
    if (b.notice !== true) return json(400, { error: "Τσέκαρε ότι διάβασες την ειδοποίηση για τα σύμβολα των ονείρων." });
    p.situation = `όνειρο ${p.dreamDate} · ${ONEIRO.feel[p.feel] || ""} · ${ONEIRO.repeat[p.repeat] || ""}`;
  }
  if (tool === "oroskoposplus" && !/^\d{2}:\d{2}$/.test(p.tob1)) return json(400, { error: "Ο Ωροσκόπος χρειάζεται την ώρα γέννησης." });
  if (tool === "oroskoposplus") {
    p.focus = Object.prototype.hasOwnProperty.call(OROSKOPOS_FOCUS, b.focus) ? b.focus : "agapi";
    p.situation = OROSKOPOS_FOCUS[p.focus];
  }
  // «Το μοτίβο σου»: σε τι και τι ξανασυμβαίνει, μόνο από τις γνωστές τιμές.
  if (tool === "motivo") {
    p.area = Object.prototype.hasOwnProperty.call(MOTIVO.area, b.area) ? b.area : "";
    const opts = MOTIVO.what[p.area] || {};
    p.what = Object.prototype.hasOwnProperty.call(opts, b.what) ? b.what : "";
    p.whatOther = p.what === "allo" ? clip(b.whatOther, 80) : "";
    if (!p.area) return json(400, { error: "Διάλεξε σε τι σου ξανασυμβαίνει." });
    if (!p.what) return json(400, { error: "Διάλεξε τι ακριβώς ξανασυμβαίνει." });
    p.situation = `μοτίβο ${MOTIVO.area[p.area]} · ${p.what === "allo" ? `άλλο: ${p.whatOther}` : opts[p.what]}`;
  }
  // Το φλιτζάνι: θέμα και φωτογραφίες (δεν αποθηκεύονται).
  const cupImages = tool === "flytzani" || tool === "palami" ? parseImages(b.images) : [];
  // Η παλάμη: θέμα, ποιο χέρι γράφει και φωτογραφίες (δεν αποθηκεύονται).
  if (tool === "palami") {
    p.topic = Object.prototype.hasOwnProperty.call(CUP_TOPICS, b.topic) ? b.topic : "genika";
    p.hand = Object.prototype.hasOwnProperty.call(HANDS, b.hand) ? b.hand : "dexi";
    p.otherHand = cupImages.length > 1;
    if (!cupImages.length) return json(400, { error: "Ανέβασε μια φωτογραφία από την παλάμη σου." });
    p.situation = `παλάμη · ${HANDS[p.hand]} · ${CUP_TOPICS[p.topic]}`;
  }
  if (tool === "flytzani") {
    p.topic = Object.prototype.hasOwnProperty.call(CUP_TOPICS, b.topic) ? b.topic : "genika";
    if (!cupImages.length) return json(400, { error: "Ανέβασε μια φωτογραφία από το εσωτερικό του φλιτζανιού σου." });
    p.situation = `φλιτζάνι · ${CUP_TOPICS[p.topic]}`;
  }
  const email = normalizeEmail(b.email);
  const marketingConsent = b.consent === true;

  // Έλεγχος στοιχείων ανά εργαλείο.
  if (!p.name1) return json(400, { error: t.child ? "Γράψε το όνομα του παιδιού." : "Γράψε το όνομά σου." });
  if (t.kind !== "taro" && t.kind !== "flytzani" && t.kind !== "palami" && !dateOk(p.dob1)) return json(400, { error: t.child ? "Γράψε την ημερομηνία γέννησης του παιδιού." : "Γράψε την ημερομηνία γέννησής σου." });
  if (t.child && p.dob1 > new Date().toISOString().slice(0, 10)) return json(400, { error: "Η ημερομηνία γέννησης δεν μπορεί να είναι στο μέλλον." });
  if (t.kind === "astro2" && !p.name2 && !t.optionalName2) return json(400, { error: "Γράψε και το όνομα του άλλου προσώπου." });
  if (t.needDob2 && !dateOk(p.dob2)) return json(400, { error: "Χρειάζεται και η ημερομηνία γέννησης του άλλου προσώπου." });
  if (p.dob2 && !dateOk(p.dob2)) p.dob2 = "";
  if (t.needQuestion && p.question.length < 3) return json(400, { error: "Γράψε την ερώτησή σου." });
  if (!isValidEmail(email)) return json(400, { error: "Γράψε ένα σωστό email." });
  // Μόνο ενήλικες: όποιος ρωτά, και το άλλο πρόσωπο στα εργαλεία της αγάπης. Δεν κρατιέται τίποτα.
  // Στον χάρτη του παιδιού η ημερομηνία είναι του παιδιού· ενήλικας είναι όποιος τον παραγγέλνει (παράθυρο 18+).
  if (!t.child && p.dob1 && !isAdult(p.dob1)) return json(403, { error: ADULTS_ONLY });
  // Ανήλικο άλλο πρόσωπο: μόνο στο «ξανακερδίζεις» και μόνο όταν είναι το παιδί της.
  if (t.kind === "astro2" && p.dob2 && !isAdult(p.dob2) && !(xanak && p.who === "paidi")) {
    return json(403, { error: xanak ? "Αν το άλλο πρόσωπο είναι ανήλικο, διάλεξε «Το παιδί μου»." : "Οι χρησμοί αγάπης αφορούν μόνο ενήλικες." });
  }

  const readings = oracleStore();
  const emails = emailsStore();
  const readingId = crypto.randomUUID();
  const base = {
    id: readingId, tool, kind: "main", stage: "q1", inputs: p, email, marketingConsent,
    src: String(b.src || "").replace(/[^\w\/.-]/g, "").slice(0, 80),
    createdAt: new Date().toISOString()
  };

  const emailKey = `${tool}:${email}`;
  const alreadyUsed = await emails.get(emailKey);
  let data;
  try {
    if (tool === "flytzani") {
      // Η φωτογραφία διαβάζεται μία φορά και πετιέται. Κρατάμε μόνο την περιγραφή των σχημάτων.
      const cup = await describeCup(cupImages);
      if (!cup.ok) return json(422, { error: cup.reason || "Η φωτογραφία δεν φαίνεται καθαρά. Τράβηξε μια άλλη, από πάνω, με καλό φως, να φαίνεται όλο το εσωτερικό του φλιτζανιού.", retake: true });
      data = { cup };
    } else if (tool === "palami") {
      // Όπως στο φλιτζάνι: η φωτογραφία διαβάζεται μία φορά και πετιέται.
      const palm = await describePalm(cupImages);
      if (!palm.ok) return json(422, { error: palm.reason || "Οι γραμμές δεν φαίνονται καθαρά. Τράβηξε μια άλλη φωτογραφία, με την παλάμη ανοιχτή, από κοντά και με καλό φως.", retake: true });
      data = { palm };
    } else data = await computeData(tool, p);
  } catch (e) {
    console.error(e);
    return json(502, { error: "Τα άστρα δεν απάντησαν αυτή τη φορά. Δοκίμασε ξανά σε λίγο." });
  }
  const pub = publicData(tool, data);
  const pubHeader = Buffer.from(JSON.stringify(pub)).toString("base64");

  // «Η συνέχεια του Ωροσκόπου σου»: δεν υπάρχει δωρεάν απάντηση. Η αρχή είναι η έτοιμη πρόταση για την αγάπη
  // από τον Ωροσκόπο της (ίδια με τη σφραγίδα), και η κράτηση δεν «καίει» κανένα δωρεάν.
  if (tool === "oroskoposplus") {
    const love = oroskoposOpening(p.focus, ascKeyOf(data));
    if (!love) return json(400, { error: "Ο Ωροσκόπος χρειάζεται την ώρα γέννησης." });
    await readings.setJSON(readingId, { ...base, data, teaser: love });
    return streamResponse(async (write) => { write(love); }, { "X-Reading-Id": readingId, "X-Oracle-Data": pubHeader });
  }

  if (alreadyUsed) {
    // Έχει ήδη πάρει δωρεάν άνοιγμα σε αυτό το εργαλείο: ετοιμάζεται μόνο ο πληρωμένος χρησμός.
    await readings.setJSON(readingId, { ...base, data, teaser: "" });
    return json(409, { reading_id: readingId, error: "free_used", data: pub });
  }

  await emails.set(emailKey, readingId);
  const first = firstFor(tool, p, data);
  if (first) base.first = first;
  await readings.setJSON(readingId, { ...base, data, teaser: "" });

  // Ο άλλος την έχει μπλοκάρει: δωρεάν ήπια απάντηση, χωρίς μήνυμα και χωρίς πληρωμή (σεβασμός στο όριο).
  if (minima && p.block === "nai") {
    return streamResponse(async (write) => {
      write("[ΑΝΑΚΑΤΕΥΘΥΝΣΗ] ");
      const gentle = await streamClaude(minimaBlockedPrompt(p, dataBlock(tool, p, data)), 700, write, 60);
      await emails.delete(emailKey);
      await readings.setJSON(readingId, { ...base, data, teaser: "", redirect: gentle.trim(), blocked: true });
    }, { "X-Reading-Id": readingId, "X-Oracle-Data": pubHeader });
  }

  return streamResponse(async (write) => {
    const teaser = await streamClaude(teaserPromptFor(tool, p, data), 1200, write, 60);
    if (/\[\s*ΑΝΑΚΑΤΕΥΘΥΝΣΗ\s*\]/.test(teaser)) {
      // Ερώτηση που δεν απαντιέται: δεν «καίει» το δωρεάν άνοιγμα, μπορεί να ρωτήσει κάτι άλλο.
      await emails.delete(emailKey);
      await readings.setJSON(readingId, { ...base, data, teaser: "", redirect: teaser.replace(/\[\s*ΑΝΑΚΑΤΕΥΘΥΝΣΗ\s*\]/, "").trim() });
      return;
    }
    await readings.setJSON(readingId, { ...base, data, teaser });
    write(freeEndFor(tool));
  }, { "X-Reading-Id": readingId, "X-Oracle-Data": pubHeader, ...(first ? { "X-First-Moment": first.t } : {}) });
};

export const config = {
  path: "/api/oracle-teaser",
  method: "POST",
  rateLimit: { windowLimit: 4, windowSize: 60, aggregateBy: ["ip", "domain"] }
};
