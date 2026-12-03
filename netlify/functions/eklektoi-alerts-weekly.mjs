// Τρέχει μόνο του κάθε Δευτέρα πρωί (περίπου 08:00 ώρα Ελλάδας), βρίσκει τις νέες ειδοποιήσεις των Εκλεκτών
// και τις στέλνει (με EKLEKTOI_AUTO_SEND=1) ή στέλνει μόνο σύνοψη στον Σάββα.
import { runAll, sendPending } from "../lib/eklektoi-alerts.mjs";

export default async () => {
  const r = await runAll();
  console.log("[eklektoi-alerts]", JSON.stringify(r));
  // Μετά τον έλεγχο φεύγουν οι νέες ειδοποιήσεις (ή μόνο η σύνοψη, όσο ο διακόπτης είναι κλειστός).
  try { console.log("[eklektoi-alerts] αποστολή", JSON.stringify(await sendPending())); }
  catch (e) { console.error("[eklektoi-alerts] αποστολή", e.message); }
  return new Response("ok");
};

export const config = { schedule: "0 6 * * 1" };
