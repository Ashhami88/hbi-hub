import { createHash, timingSafeEqual } from "node:crypto";

/**
 * Reading new-lead emails from Hemlane (docs/plans/lead-alerts.md).
 * Two kinds matter: "New inquiry for <property>" (name, phone, email, maybe a
 * comment) and "Rental Message from <property>" (name and message only). Daily
 * summaries, payment notices and other Hemlane emails are ignored.
 */

export type InboundEmail = {
  messageId: string;
  from: string;
  subject: string;
  text: string;
  receivedAt: string | null;
};

export type RenterDetails = {
  name: string | null;
  phone: string | null;
  email: string | null;
  listing: string | null;
};

const str = (v: unknown) => (typeof v === "string" ? v : "");

/**
 * Accepts CloudMailin's shape (headers, plain, html), Postmark's (From, Subject,
 * TextBody, MessageID) or a plain one (from, subject, text, messageId).
 */
export function readInbound(body: unknown): InboundEmail | null {
  if (!body || typeof body !== "object") return null;
  const b = body as Record<string, unknown>;
  // CloudMailin puts these in `headers`, named in lower case. A repeated header is a list.
  const h =
    b.headers && typeof b.headers === "object" && !Array.isArray(b.headers)
      ? (b.headers as Record<string, unknown>)
      : {};
  const head = (name: string) => str(Array.isArray(h[name]) ? h[name][0] : h[name]);
  const fromFull = b.FromFull as Record<string, unknown> | undefined;
  const from = str(fromFull?.Email) || str(b.From) || str(b.from) || head("from");
  const subject = str(b.Subject) || str(b.subject) || head("subject");
  // Hemlane writes its emails in HTML, so that version is read first.
  const text =
    htmlToText(str(b.HtmlBody) || str(b.html)) ||
    str(b.TextBody) || str(b.text) || str(b.plain) || str(b.StrippedTextReply);
  const date = str(b.Date) || str(b.date) || head("date");
  let messageId = str(b.MessageID) || str(b.messageId) || headerValue(b.Headers, "Message-ID") || head("message_id");
  if (!from || (!subject && !text)) return null;
  // No id from the service: make one from the email itself so repeats still match.
  if (!messageId)
    messageId =
      "hash:" +
      createHash("sha256").update(`${from}\n${date}\n${subject}\n${text}`).digest("hex");
  const parsed = date ? new Date(date) : null;
  return {
    messageId: messageId.slice(0, 500),
    from,
    subject: subject.slice(0, 500),
    text: text.slice(0, 5000),
    receivedAt: parsed && !Number.isNaN(parsed.getTime()) ? parsed.toISOString() : null,
  };
}

function headerValue(headers: unknown, name: string) {
  if (!Array.isArray(headers)) return "";
  const h = headers.find(
    (x) => x && typeof x === "object" && str((x as Record<string, unknown>).Name).toLowerCase() === name.toLowerCase(),
  ) as Record<string, unknown> | undefined;
  return str(h?.Value);
}

const namedEntities: Record<string, string> = {
  amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ",
};

/** Plain text from an email's HTML: one line per block, no styles, real characters instead of codes. */
export function htmlToText(html: string) {
  return html
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<(style|script|head)\b[\s\S]*?<\/\1>/gi, " ")
    .replace(/\s+/g, " ")
    .replace(/<(br|\/?(p|div|tr|td|table|label|blockquote|h\d|li))\b[^>]*>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&(?:#(\d{1,7})|#x([\da-f]{1,6})|([a-z]+));/gi, (all, dec, hex, named) => {
      if (named) return namedEntities[named.toLowerCase()] ?? all;
      const code = dec ? Number(dec) : parseInt(hex, 16);
      return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : " ";
    })
    .split("\n")
    .map((l) => l.replace(/\s+/g, " ").trim())
    .filter(Boolean)
    .join("\n");
}

/** The email address inside "Name <a@b.com>", lower case. */
export function addressOf(from: string) {
  const m = from.match(/<([^>]+)>/);
  return (m ? m[1] : from).trim().toLowerCase();
}

/**
 * True when the sender is on the allowed list. Entries are full addresses
 * or domains ("hemlane.com" also allows "mail.hemlane.com").
 */
export function isAllowedSender(from: string, allowed: string[]) {
  const address = addressOf(from);
  const domain = address.split("@")[1] ?? "";
  if (!domain) return false;
  return allowed
    .map((a) => a.trim().toLowerCase())
    .filter(Boolean)
    .some((a) =>
      a.includes("@") ? a === address : domain === a || domain.endsWith(`.${a}`),
    );
}

export function allowedSenders() {
  return (process.env.LEAD_ALLOWED_SENDERS ?? "hemlane.com").split(",");
}

/** Constant-time check of the shared secret, sent as "Bearer <secret>" or as the password of Basic sign-in. */
export function hasLeadSecret(authorization: string | null, secret: string | undefined) {
  if (!secret || secret.length < 24 || !authorization) return false;
  let given = "";
  const [kind, value = ""] = authorization.trim().split(/\s+/, 2);
  if (kind.toLowerCase() === "bearer") given = value;
  else if (kind.toLowerCase() === "basic") {
    const decoded = Buffer.from(value, "base64").toString("utf8");
    given = decoded.slice(decoded.indexOf(":") + 1);
  }
  const a = createHash("sha256").update(given).digest();
  const b = createHash("sha256").update(secret).digest();
  return given.length > 0 && timingSafeEqual(a, b);
}

const line = (text: string, labels: string[]) => {
  for (const label of labels) {
    const m = text.match(new RegExp(`^\\s*${label}\\s*[:\\-]\\s*(.+)$`, "im"));
    if (m) return m[1].trim();
  }
  return null;
};

/** Best guess at the renter's details. Never picks up Hemlane's or HBI's own addresses. */
export function guessRenter(subject: string, text: string, ownDomains: string[] = []): RenterDetails {
  const skip = ["hemlane.com", ...ownDomains].map((d) => d.toLowerCase());
  const name = line(text, ["name", "full name", "prospect", "from", "renter", "applicant"]);
  const phoneLine = line(text, ["phone", "phone number", "mobile", "cell"]);
  const phone =
    (phoneLine ?? text).match(/(\+?1[\s.-]?)?\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}/)?.[0]?.trim() ??
    null;
  const emails = (line(text, ["email", "e-mail"]) ?? text).match(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g) ?? [];
  const email =
    emails.map((e) => e.toLowerCase()).find((e) => !skip.some((d) => e.endsWith(`@${d}`) || e.endsWith(`.${d}`))) ??
    null;
  const listing =
    line(text, ["property", "listing", "address", "unit"]) ??
    subject.match(/(?:for|about|re:?)\s+(.+)$/i)?.[1]?.trim() ??
    null;
  // A "name" holding an email address is a forwarded "From:" line, not the renter.
  const cleanName = name && !name.includes("@") ? name.slice(0, 200).trim() || null : null;
  return {
    name: cleanName,
    phone: phone?.slice(0, 40) ?? null,
    email: email?.slice(0, 320) ?? null,
    listing: listing ? listing.slice(0, 300) : null,
  };
}

export type HemlaneLead = RenterDetails & { message: string };

const quoteMarks = /^["'\u201c\u201d\s]+|["'\u201c\u201d\s]+$/g;
const fieldLabel = /^(name|phone|email|comments|property|source)\s*:?$/i;
const endOfMessage = /^(view and respond|respond to\b|available rental:|view public listing)/i;

/** Reads one of Hemlane's two lead emails. Null means it is some other Hemlane email, to be ignored. */
export function readHemlaneLead(
  subject: string,
  text: string,
  ownDomains: string[] = [],
): HemlaneLead | null {
  const s = subject.trim().match(/^(?:(?:fwd?|re):\s*)*(new inquiry for|rental message from)\s+(.+)$/i);
  if (!s) return null;
  const listing = s[2].trim().slice(0, 300);
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);

  if (/^rental/i.test(s[1])) {
    const at = lines.findIndex((l) => /\ssent a message about\s/i.test(l));
    if (at < 0) return { name: null, phone: null, email: null, listing, message: text };
    const body = lines.slice(at + 1);
    const end = body.findLastIndex((l) => /^view and respond/i.test(l));
    return {
      name: lines[at].split(/\ssent a message about\s/i)[0].trim().slice(0, 200) || null,
      phone: null,
      email: null,
      listing,
      message: (end < 0 ? body : body.slice(0, end)).join("\n").replace(quoteMarks, ""),
    };
  }

  // Each label sits on its own line with the value on the lines below it.
  const commentsAt = lines.findIndex((l) => /^comments\s*:?$/i.test(l));
  const details = commentsAt < 0 ? lines : lines.slice(0, commentsAt);
  const field = (label: string) => {
    const at = details.findIndex((l) => l.toLowerCase().replace(/\s*:$/, "") === label);
    const value = at < 0 ? undefined : details[at + 1];
    return value && !fieldLabel.test(value) && !endOfMessage.test(value) ? value : null;
  };
  const name = field("name");
  const phone = field("phone");
  const email = field("email");
  if (!name && !phone && !email) {
    // Hemlane changed the layout: guess, and keep the whole email so nothing is lost.
    return { ...guessRenter(subject, text, ownDomains), listing, message: text };
  }
  const comment = commentsAt < 0 ? [] : lines.slice(commentsAt + 1);
  const end = comment.findLastIndex((l) => /^respond to\b/i.test(l));
  return {
    name: name?.slice(0, 200) ?? null,
    phone: phone?.slice(0, 40) ?? null,
    email: email?.toLowerCase().slice(0, 320) ?? null,
    listing,
    message: (end < 0 ? comment : comment.slice(0, end)).join("\n").replace(quoteMarks, ""),
  };
}
