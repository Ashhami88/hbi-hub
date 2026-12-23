"use server";

import { createClient } from "@/lib/supabase/server";

/**
 * Control center actions. Each calls a database job action as the signed-in
 * team member; the database checks they are Admin or Operations, writes the
 * fake ledger and the audit log (who, what, when, amount, why).
 * The screen keeps showing the result on the card; the lists refresh on the
 * next visit.
 */
export type ActionState = { error?: string; done?: string };

const friendly = (message: string) =>
  message.replace(/^.*?: /, "").replace(/\.$/, "") ||
  "Something went wrong. Please try again.";

async function call(
  fn: string,
  args: Record<string, unknown>,
  done: string,
): Promise<ActionState> {
  const db = await createClient();
  const { error } = await db.rpc(fn, args);
  return error ? { error: friendly(error.message) } : { done };
}

export async function payPro(jobId: string, reason: string) {
  return call(
    "settle_dispute",
    { p_job: jobId, p_decision: "pay_pro", p_reason: reason },
    "Payment released to the pro (test money).",
  );
}

export async function refundOwner(jobId: string, reason: string) {
  return call(
    "settle_dispute",
    { p_job: jobId, p_decision: "refund_owner", p_reason: reason },
    "Owner refunded (test money).",
  );
}

export async function holdPayment(jobId: string, reason: string) {
  return call(
    "hold_payment",
    { p_job: jobId, p_reason: reason },
    "Payment on hold. It's now in Disputes.",
  );
}

export async function remindOwner(jobId: string) {
  return call(
    "remind_owner",
    { p_job: jobId },
    "Reminder recorded. The email goes out once email is connected.",
  );
}

export async function cancelJobForOwner(jobId: string, reason: string) {
  return call(
    "cancel_job",
    { p_job: jobId, p_reason: reason },
    "Job cancelled.",
  );
}

/** Make a tenant's report a repair job for the owner (Open call, SAMPLE price). */
export async function sendReportToOwner(
  reportId: string,
  tier: string,
  note: string,
): Promise<ActionState> {
  if (!["urgent", "standard", "premium"].includes(tier))
    return { error: "Pick how fast." };
  const db = await createClient();
  const { data, error } = await db.rpc("send_report_to_owner", {
    p_report: reportId,
    p_tier: tier,
    p_owner_note: note.slice(0, 500),
  });
  if (error) return { error: friendly(error.message) };
  const job = data as { status: string };
  return {
    done:
      job.status === "open"
        ? "Sent. It was under the owner's auto-approve limit, so it's paid (test money) and offered to pros."
        : "Sent to the owner. It waits on their OK and payment.",
  };
}

/** Close a tenant's report with a note the tenant sees. */
export async function closeTenantReport(
  reportId: string,
  note: string,
): Promise<ActionState> {
  return call(
    "close_tenant_report",
    { p_report: reportId, p_note: note },
    "Closed. The tenant sees your note.",
  );
}
