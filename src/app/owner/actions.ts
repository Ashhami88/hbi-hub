"use server";

import { photoExt } from "@/lib/photo-check";
import type { JobStatus } from "@/config/repairs";
import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { parseDollars } from "@/lib/financials";
import { issues, problemReasons, routes, tiers } from "@/config/repairs";

/**
 * Owner actions. Each one calls a database job action as the signed-in owner;
 * the database checks the job is theirs and at the right step, and writes
 * the fake ledger and the audit log. Screens never write tables directly.
 */
export type ActionState = {
  error?: string;
  done?: string;
  /** A job for the same place and problem is still open (founder, 2026-12-18: warn, let them confirm). */
  duplicate?: {
    jobId: string;
    jobNo: number;
    status: JobStatus;
    place: string;
    issue: string;
  };
};

const friendly = (message: string) =>
  message.replace(/^.*?: /, "").replace(/\.$/, "") ||
  "Something went wrong. Please try again.";

function refreshOwner() {
  revalidatePath("/owner", "layout");
}

export async function requestRepair(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const unitValue = String(formData.get("place") ?? "");
  const [propertyId, unitId] = unitValue.split(":");
  const issue = String(formData.get("issue") ?? "");
  const tier = String(formData.get("tier") ?? "");
  const route = String(formData.get("route") ?? "");
  const price = Number(formData.get("price") ?? 0);

  if (!propertyId) return { error: "Pick the property." };
  if (!issues.some((i) => i.id === issue))
    return { error: "Pick what needs fixing." };
  if (!tiers.some((t) => t.id === tier)) return { error: "Pick how fast." };
  if (!routes.some((r) => r.id === route))
    return { error: "Pick who does it." };

  const db = await createClient();
  if (formData.get("anyway") !== "1") {
    const { data: same } = await db.rpc("open_duplicate_job", {
      p_property: propertyId,
      p_unit: unitId || null,
      p_issue: issue,
    });
    const open = (
      same as { job_id: string; job_no: number; status: JobStatus }[] | null
    )?.[0];
    if (open)
      return {
        duplicate: {
          jobId: open.job_id,
          jobNo: open.job_no,
          status: open.status,
          place: unitValue,
          issue,
        },
      };
  }
  const { data, error } = await db.rpc("request_repair", {
    p_property: propertyId,
    p_unit: unitId || null,
    p_issue: issue,
    p_tier: tier,
    p_route: route,
    p_named_price_cents: route === "name_price" ? price : null,
    p_owner_note: String(formData.get("note") ?? "").slice(0, 500),
    p_pro: String(formData.get("pro") ?? "") || null,
  });
  if (error) return { error: friendly(error.message) };
  refreshOwner();
  redirect(`/owner/request/${(data as { id: string }).id}?sent=1`);
}

export async function pickQuote(
  jobId: string,
  quoteId: string,
): Promise<ActionState> {
  const db = await createClient();
  const { error } = await db.rpc("pick_quote", {
    p_job: jobId,
    p_quote: quoteId,
  });
  if (error) return { error: friendly(error.message) };
  refreshOwner();
  return { done: "Quote picked." };
}

/** No quotes (or none that fit): send it as an open call or at a named price instead. */
export async function switchQuoteJob(
  jobId: string,
  route: "open_call" | "name_price",
  priceCents?: number,
): Promise<ActionState> {
  const db = await createClient();
  const { error } = await db.rpc("switch_quote_job", {
    p_job: jobId,
    p_route: route,
    p_named_price_cents: route === "name_price" ? (priceCents ?? null) : null,
  });
  if (error) return { error: friendly(error.message) };
  refreshOwner();
  return { done: "Switched." };
}

export async function payJob(jobId: string): Promise<ActionState> {
  const db = await createClient();
  const { error } = await db.rpc("pay_job", { p_job: jobId });
  if (error) return { error: friendly(error.message) };
  refreshOwner();
  return { done: "Paid. A pro can start now." };
}

export async function approveJob(jobId: string): Promise<ActionState> {
  const db = await createClient();
  const { error } = await db.rpc("approve_job", { p_job: jobId });
  if (error) return { error: friendly(error.message) };
  refreshOwner();
  return { done: "Approved. The pro gets paid." };
}

export async function cancelJob(jobId: string): Promise<ActionState> {
  const db = await createClient();
  const { error } = await db.rpc("cancel_job", {
    p_job: jobId,
    p_reason: "Owner cancelled in the app",
  });
  if (error) return { error: friendly(error.message) };
  refreshOwner();
  return { done: "Cancelled." };
}

export async function reportProblem(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const jobId = String(formData.get("jobId") ?? "");
  const reason = String(formData.get("reason") ?? "");
  const photo = formData.get("photo");
  if (!problemReasons.includes(reason as (typeof problemReasons)[number]))
    return { error: "Pick a reason." };
  if (!(photo instanceof File) || photo.size === 0)
    return { error: "Add a photo of the problem." };
  const ext = await photoExt(photo);
  if (!ext)
    return { error: "The photo must be a JPG, PNG, WebP or HEIC picture." };
  if (photo.size > 10 * 1024 * 1024)
    return { error: "That photo is over 10 MB. Try a smaller one." };

  const db = await createClient();
  const path = `jobs/${jobId}/problem/${randomUUID()}.${ext}`;
  const upload = await db.storage
    .from("job-photos")
    .upload(path, photo, { contentType: photo.type });
  if (upload.error)
    return {
      error:
        "The photo didn't upload. The review may have closed; refresh and try again.",
    };

  const { error } = await db.rpc("report_problem", {
    p_job: jobId,
    p_reason: reason,
    p_note: String(formData.get("note") ?? "").slice(0, 500),
    p_photo_path: path,
  });
  if (error) return { error: friendly(error.message) };
  refreshOwner();
  return {
    done: "Sent. Payment is on hold while the pro fixes it. HBI makes the final call.",
  };
}

export async function setAutoApproveLimit(cents: number): Promise<ActionState> {
  const db = await createClient();
  const { error } = await db.rpc("set_auto_approve_limit", { p_cents: cents });
  if (error) return { error: friendly(error.message) };
  refreshOwner();
  return { done: "Saved." };
}

/** Turn "auto-approve finished work after 48 hours" on or off. Locked onto each job when it is sent. */
export async function setAutoApproveReviews(on: boolean): Promise<ActionState> {
  const db = await createClient();
  const { error } = await db.rpc("set_auto_approve_reviews", { p_on: on });
  if (error) return { error: friendly(error.message) };
  refreshOwner();
  return { done: "Saved." };
}

/** Rate the pro after approved work (stars, would hire again, optional note). Reviews can't be changed later. */
export async function rateProAction(
  jobId: string,
  stars: number,
  hireAgain: boolean,
  note: string,
): Promise<ActionState> {
  const db = await createClient();
  const { error } = await db.rpc("review_pro", {
    p_job: jobId,
    p_stars: stars,
    p_hire_again: hireAgain,
    p_note: note.slice(0, 500),
  });
  if (error) return { error: friendly(error.message) };
  refreshOwner();
  return { done: "Thanks. Your rating helps other owners pick pros." };
}

/** Save the owner's own numbers for a property (value, mortgage, yearly costs). Only that property's owner can. */
export async function savePropertyFinancials(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const propertyId = String(formData.get("propertyId") ?? "");
  const read = (name: string) => parseDollars(String(formData.get(name) ?? ""));
  const purchase = read("purchase");
  const mortgage = read("mortgage");
  const value = read("value");
  const other = read("other");
  if ([purchase, mortgage, value, other].includes("bad"))
    return { error: "Use plain dollar amounts, like 325000." };
  const date = (name: string) => {
    const v = String(formData.get(name) ?? "").trim();
    return /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null;
  };
  const valueAsOf = date("valueAsOf");
  if (value !== null && !valueAsOf) return { error: "Add the date your value is from." };
  const db = await createClient();
  const { error } = await db.rpc("set_property_financials", {
    p_property: propertyId,
    p_purchase_price_cents: purchase as number | null,
    p_purchase_date: date("purchaseDate"),
    p_mortgage_balance_cents: mortgage as number | null,
    p_est_value_cents: value as number | null,
    p_est_value_as_of: valueAsOf,
    p_est_value_source: String(formData.get("source") ?? "").slice(0, 120),
    p_other_costs_yearly_cents: other as number | null,
  });
  if (error) return { error: friendly(error.message) };
  refreshOwner();
  return { done: "Saved." };
}

/** Ask the pro or HBI one question about finished work. One per job; the review deadline moves after they reply. */
export async function askQuestion(jobId: string, body: string): Promise<ActionState> {
  const text = body.trim();
  if (!text) return { error: "Write your question first." };
  if (text.length > 2000) return { error: "Keep it under 2,000 characters." };
  const db = await createClient();
  const { error } = await db.rpc("ask_clarification", { p_job: jobId, p_body: text });
  if (error) return { error: friendly(error.message) };
  refreshOwner();
  return { done: "Sent. You'll get a notice when they answer, and your review time moves out." };
}

/** Mark every notice read, then refresh the Requests screens. */
export async function markOwnerNoticesRead(): Promise<void> {
  const db = await createClient();
  await db.rpc("mark_my_job_notifications_read");
  refreshOwner();
}
