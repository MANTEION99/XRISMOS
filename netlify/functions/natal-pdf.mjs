// Το βιβλίο PDF του Γενέθλιου Χάρτη (ενήλικα ή παιδιού), για το κουμπί «Κατέβασε το βιβλίο σου» στη σελίδα.
// Δίνεται μόνο σε όποιον έχει τον ίδιο σύνδεσμο πληρωμής που ανοίγει τον χάρτη (rid + session_id).
// Δεν καλεί AI: παίρνει το κείμενο που ήδη γράφτηκε και το «δένει» σε βιβλίο.

import { oracleStore } from "../lib/oracle-store.mjs";
import { renderNatalPdf, natalPdfFileName } from "../lib/natal-pdf.mjs";

const NATAL = new Set(["xartis", "paidi"]);
const plain = (status, msg) => new Response(msg, { status, headers: { "Content-Type": "text/plain; charset=utf-8" } });

export default async (req) => {
  const url = new URL(req.url);
  const rid = String(url.searchParams.get("rid") || "");
  const sid = String(url.searchParams.get("sid") || "");
  if (!/^[0-9a-f-]{36}$/.test(rid) || !sid) return plain(400, "Λάθος σύνδεσμος.");

  const d = await oracleStore().get(rid, { type: "json" });
  if (!d || !NATAL.has(d.tool) || d.paidSession !== sid) return plain(404, "Δεν βρέθηκε ο χάρτης.");
  if (!d.full) return plain(409, "Ο χάρτης γράφεται ακόμα. Δοκίμασε σε λίγο.");

  try {
    const buf = await renderNatalPdf(d, url.origin);
    const name = natalPdfFileName(d);
    return new Response(buf, {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="manteio-xartis.pdf"; filename*=UTF-8''${encodeURIComponent(name)}`,
        "Cache-Control": "private, no-store"
      }
    });
  } catch (e) {
    console.error("[natal-pdf]", rid, e.message);
    return plain(500, "Το βιβλίο δεν φτιάχτηκε αυτή τη στιγμή. Δοκίμασε ξανά σε λίγο.");
  }
};

export const config = { path: "/api/natal-pdf" };
