// Η σκάλα των Οικονομικών: ετοιμάζει το επόμενο σκαλί πάνω στον ίδιο χρησμό.
// 4,99€ (σύντομη απάντηση) → +5€ (τι δείχνει ο χάρτης και ο μήνας) → +10€ (ημερομηνίες και καθοδήγηση).
// Ό,τι έχει ήδη πληρώσει μετράει: κάθε σκαλί πληρώνει μόνο τη διαφορά ως την επόμενη τιμή.
//
// Είσοδος: { parent_id }   Έξοδος: { reading_id, stage }

import { json } from "../lib/epistrofi-common.mjs";
import { oracleStore } from "../lib/oracle-store.mjs";
import { STEP_TOOLS } from "../lib/oracle-tools.mjs";

export default async (req) => {
  if (req.method !== "POST") return json(405, { error: "Method Not Allowed" });
  let b;
  try { b = await req.json(); } catch { return json(400, { error: "Λάθος αίτημα." }); }
  const parentId = String(b.parent_id || "");
  if (!/^[0-9a-f-]{36}$/.test(parentId)) return json(400, { error: "Λάθος αίτημα." });
  const readings = oracleStore();
  const parent = await readings.get(parentId, { type: "json" });
  if (!parent || !parent.full || !parent.paidSession || !STEP_TOOLS.includes(parent.tool)) return json(404, { error: "Ο χρησμός δεν βρέθηκε." });

  const stage = parent.kind === "step" ? (parent.stage === "s2" ? "s3" : null)
    : (/_s1$/.test(String(parent.variant || "")) ? "s2" : null);
  if (!stage) return json(409, { error: "Ο χρησμός σου είναι ήδη ολόκληρος." });

  const id = crypto.randomUUID();
  const root = parent.kind === "step" ? null : parent;
  await readings.setJSON(id, {
    id, tool: parent.tool, kind: "step", stage, parentId, rootId: parent.rootId || parent.id,
    inputs: parent.inputs, data: parent.data, email: parent.email,
    question: parent.question || (parent.inputs && parent.inputs.question) || "",
    rootTeaser: root ? (root.teaser || "") : (parent.rootTeaser || ""),
    previous: [...(parent.previous || []), parent.full], teaser: "", createdAt: new Date().toISOString()
  });
  return json(200, { reading_id: id, stage });
};

export const config = {
  path: "/api/oracle-step",
  method: "POST",
  rateLimit: { windowLimit: 10, windowSize: 60, aggregateBy: ["ip", "domain"] }
};
