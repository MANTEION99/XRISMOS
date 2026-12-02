// Αποστολή email μέσω Brevo. Το κλειδί υπάρχει μόνο στο Netlify (BREVO_API_KEY).
export const SENDER = { name: "Το Μαντείο", email: "mantio@manteio.live" };
export const REPLY_TO = { email: "astroaiuk2025@gmail.com", name: "Το Μαντείο" };

export async function sendBrevo({ to, subject, html, text, unsub, attachment }) {
  const key = (process.env.BREVO_API_KEY || "").trim();
  if (!key) throw new Error("Λείπει το BREVO_API_KEY στο Netlify.");
  const body = { sender: SENDER, replyTo: REPLY_TO, to: [{ email: to }], subject, htmlContent: html, textContent: text };
  if (unsub) body.headers = { "List-Unsubscribe": `<${unsub}>` };
  // Συνημμένα: [{ name, content (base64) }]
  if (attachment && attachment.length) body.attachment = attachment;
  const r = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: { "api-key": key, "Content-Type": "application/json", accept: "application/json" },
    body: JSON.stringify(body)
  });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.message || `Brevo ${r.status}`);
  return d.messageId || "";
}
