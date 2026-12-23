import { createAdminClient } from "@/lib/supabase/admin";
import {
  allowedSenders,
  hasLeadSecret,
  isAllowedSender,
  readHemlaneLead,
  readInbound,
} from "@/lib/leads";

/**
 * Hemlane lead emails arrive here from the inbound email service
 * (docs/plans/lead-alerts.md). A request needs the shared secret in
 * LEAD_INBOUND_SECRET and must come from an allowed sender; anything else is
 * dropped and logged without its contents. The same email twice is saved once, and
 * the database puts emails from the same renter together in one lead.
 */
export async function POST(request: Request) {
  if (!hasLeadSecret(request.headers.get("authorization"), process.env.LEAD_INBOUND_SECRET)) {
    console.warn("[leads] refused a request without the shared secret");
    return Response.json({ error: "Not allowed" }, { status: 401 });
  }
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Send the email as JSON" }, { status: 400 });
  }
  const email = readInbound(body);
  if (!email) {
    console.warn("[leads] dropped an email with no sender or text");
    return Response.json({ error: "No email found" }, { status: 400 });
  }
  if (!isAllowedSender(email.from, allowedSenders())) {
    // Answer 200 so the email service does not keep retrying it.
    console.warn("[leads] dropped an email from a sender that is not allowed");
    return Response.json({ saved: false });
  }
  const renter = readHemlaneLead(
    email.subject,
    email.text,
    (process.env.LEAD_OWN_DOMAINS ?? "").split(","),
  );
  if (!renter) {
    // Daily summaries, payment notices and the like are not leads.
    return Response.json({ saved: false });
  }
  const { data, error } = await createAdminClient().rpc("record_inbound_lead", {
    p_message_id: email.messageId,
    p_subject: email.subject,
    p_renter_name: renter.name,
    p_renter_phone: renter.phone,
    p_renter_email: renter.email,
    p_listing: renter.listing,
    p_message: renter.message,
    p_received_at: email.receivedAt,
  });
  if (error) {
    console.error("[leads] could not save a lead:", error.code);
    return Response.json({ error: "Could not save" }, { status: 500 });
  }
  return Response.json({ saved: true, id: data });
}
