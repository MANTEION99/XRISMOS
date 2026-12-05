// Αρχείο πελατών (για Excel) και ημερήσια σύνοψη: όλοι οι χρησμοί με στοιχεία, ερώτηση, πληρωμή και αν βγήκε απάντηση.
import { getStore } from "@netlify/blobs";
import { allDocs, TITLES } from "./anaktisi.mjs";
import { recentDocs } from "./pelates-index.mjs";

const STAGE = { q2: "2η ερώτηση", q3: "3η ερώτηση" };
const athens = (iso) => {
  const d = new Date(iso || 0);
  if (isNaN(d)) return ["", ""];
  const f = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Athens", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false }).formatToParts(d);
  const g = (t) => (f.find(p => p.type === t) || {}).value || "";
  return [`${g("year")}-${g("month")}-${g("day")}`, `${g("hour")}:${g("minute")}`];
};

export async function loadAll(days = 7) {
  const [docs, orders] = await Promise.all([
    recentDocs(days),
    allDocs(getStore({ name: "viva-orders", consistency: "strong" })).catch(() => [])
  ]);
  const byRid = new Map();
  for (const o of orders) if (o && o.readingId) { if (!byRid.has(o.readingId)) byRid.set(o.readingId, []); byRid.get(o.readingId).push(o); }
  return docs.filter(d => d && d.id && d.email).map(d => {
    const i = d.inputs || {}, tool = d.tool || "epistrofi";
    const viva = byRid.get(d.id) || [];
    const vivaPaid = viva.filter(o => o.paid);
    const paid = !!((d.paidSession && !d.redirect) || d.full || d.released || vivaPaid.length);
    const [day, time] = athens(d.createdAt);
    return {
      day, time, createdAt: d.createdAt || "", tool: TITLES[tool] || tool,
      kind: d.kind === "question" ? (STAGE[d.stage] || "ερώτηση") : "πρώτος χρησμός",
      name1: i.name1 || "", dob1: i.dob1 || "", tob1: i.tob1 || "", pob1: i.pob1 || "",
      name2: i.name2 || "", dob2: i.dob2 || "", tob2: i.tob2 || "", pob2: i.pob2 || "",
      question: d.question || i.question || "", story: i.story || "",
      paid, amount: vivaPaid.reduce((s, o) => s + (o.amount || 0) / 100, 0),
      method: vivaPaid.length ? "IRIS/Viva" : (paid && /^gf_/.test(String(d.paidSession || "")) ? "δώρο" : (paid && d.paidSession ? "κάρτα" : "")),
      freeAnswer: d.teaser ? "ναι" : "όχι",
      paidAnswer: paid ? (d.full ? "ναι" : "ΟΧΙ") : "",
      email: d.email || "",
      teaserText: d.teaser || "",
      fullText: d.full || ""
    };
  }).concat(await giftRows(days)).sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
}

// Οι αγορές δώρου («Χάρισε έναν χρησμό»): μία γραμμή για τον αγοραστή. Ο παραλήπτης φαίνεται με τον δικό του χρησμό.
async function giftRows(days) {
  try {
    const { store, GIFT_TOOLS } = await import("./doro.mjs");
    const st = store(), from = Date.now() - days * 86400000;
    const { blobs } = await st.list({ prefix: "g:" });
    const rows = [];
    for (const b of blobs) {
      const g = await st.get(b.key, { type: "json" });
      if (!g || g.status !== "paid" || (Date.parse(g.paidAt || g.createdAt) || 0) < from) continue;
      const [day, time] = athens(g.paidAt || g.createdAt);
      const what = g.tool === "any" ? "επιλογή του παραλήπτη" : ((GIFT_TOOLS[g.tool] || {}).title || g.tool);
      rows.push({ day, time, createdAt: g.paidAt || g.createdAt, tool: "Δώρο: " + what, kind: "αγορά δώρου",
        name1: g.anon ? "(κρυφός αγοραστής)" : g.fromName, dob1: "", tob1: "", pob1: "", name2: g.toName, dob2: "", tob2: "", pob2: "",
        question: "Για: " + g.toName + " (" + g.toEmail + ") · αποστολή: " + (g.when === "now" ? "αμέσως" : g.when) + (g.sentAt ? " · στάλθηκε" : " · δεν στάλθηκε ακόμα") + (g.readingId ? " · ο παραλήπτης το άνοιξε" : ""),
        story: g.message || "", paid: true, amount: /^vv_/.test(g.session || "") ? 19.99 : 0, method: /^vv_/.test(g.session || "") ? "IRIS/Viva" : "κάρτα",
        freeAnswer: "", paidAnswer: "", email: g.buyerEmail || "", teaserText: "", fullText: "" });
    }
    return rows;
  } catch (e) { return []; }
}

const COLS = [["day", "Ημερομηνία"], ["time", "Ώρα"], ["tool", "Εργαλείο"], ["kind", "Είδος"], ["name1", "Όνομα"], ["dob1", "Γέννηση"], ["tob1", "Ώρα γέννησης"], ["pob1", "Τόπος γέννησης"],
  ["name2", "Άλλο πρόσωπο"], ["dob2", "Γέννηση άλλου"], ["tob2", "Ώρα άλλου"], ["pob2", "Τόπος άλλου"], ["question", "Ερώτηση"], ["story", "Τι έγραψε"],
  ["paid", "Πλήρωσε"], ["method", "Τρόπος"], ["amount", "Ποσό IRIS (€)"], ["freeAnswer", "Βγήκε δωρεάν απάντηση"], ["paidAnswer", "Βγήκε πληρωμένη απάντηση"], ["email", "Email"],
  ["teaserText", "Δωρεάν απάντηση"], ["fullText", "Πληρωμένη απάντηση"]];
const LONG = new Set(["teaserText", "fullText"]);

export function toCSV(rows) {
  const cell = (v, long) => {
    if (typeof v === "boolean") v = v ? "ναι" : "όχι";
    if (typeof v === "number") v = v ? String(v).replace(".", ",") : "";
    v = String(v ?? "");
    if (long) {
      // Το Excel χωρά έως 32.767 χαρακτήρες σε ένα κελί· οι πολύ μεγάλες απαντήσεις (π.χ. γενέθλιος χάρτης) κόβονται.
      v = v.replace(/\r\n/g, "\n");
      if (v.length > 32000) v = v.slice(0, 32000) + " [...συνεχίζει στη σελίδα Πελάτες]";
      return v ? `"${v.replace(/"/g, '""')}"` : "";
    }
    v = v.replace(/\r?\n/g, " ");
    return /[;"]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v;
  };
  return "﻿" + [COLS.map(c => c[1]).join(";"), ...rows.map(r => COLS.map(c => cell(r[c[0]], LONG.has(c[0]))).join(";"))].join("\r\n");
}

export async function paymentsOfDay(day) {
  try {
    const d = await getStore({ name: "metrisi", consistency: "strong" }).get(day, { type: "json" });
    const e = (d && d.e) || {};
    return Object.entries(e).filter(([k]) => k.startsWith("pliromeni:")).reduce((s, [, v]) => s + (Number(v) || 0), 0);
  } catch (e) { return null; }
}
