"use server";

import { photoExt } from "@/lib/photo-check";
import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { issueLabel, issues } from "@/config/repairs";
import { getTenantTrip } from "@/lib/trips";
import { getTenantJobs } from "@/lib/tenant-data";

/**
 * Tenant actions. Each calls a database action as the signed-in tenant; the
 * database checks they live there and writes the audit log.
 */
export type TenantState = {
  error?: string;
  done?: string;
  ticket?: number;
  issue?: string;
  photoFailed?: boolean;
};

const friendly = (message: string) =>
  message.replace(/^.*?: /, "").replace(/\.$/, "") ||
  "Something went wrong. Please try again.";

function refreshTenant() {
  revalidatePath("/tenant", "layout");
}

/** A tenant's current accepted-job location and road ETA, if available. */
export async function refreshTenantTrip(jobId: string) {
  const trip = await getTenantTrip(jobId);
  if (trip) return { trip, finished: false };
  const jobs = await getTenantJobs();
  const current = jobs.find((job) => job.job_id === jobId);
  return { trip: null, finished: !current || current.status !== "accepted" };
}

/** "Send to HBI" (spec 3.4): the report goes to the HBI team first. */
export async function reportProblem(
  _prev: TenantState,
  formData: FormData,
): Promise<TenantState> {
  const issue = String(formData.get("issue") ?? "");
  const details = String(formData.get("details") ?? "")
    .trim()
    .slice(0, 1000);
  const again = String(formData.get("again") ?? "") || null;
  const photo = formData.get("photo");
  if (!issues.some((i) => i.id === issue))
    return { error: "Pick what's wrong." };
  const hasPhoto = photo instanceof File && photo.size > 0;
  const ext = hasPhoto ? await photoExt(photo) : null;
  if (hasPhoto) {
    if (!ext)
      return { error: "The photo must be a JPG, PNG, WebP or HEIC picture." };
    if (photo.size > 10 * 1024 * 1024)
      return { error: "That photo is over 10 MB. Try a smaller one." };
  }

  const db = await createClient();
  const { data, error } = await db.rpc("report_tenant_problem", {
    p_issue: issue,
    p_details: details,
    p_came_back_job: again,
  });
  if (error) return { error: friendly(error.message) };
  const report = data as { id: string; ticket_no: number };

  let photoFailed = false;
  if (hasPhoto) {
    const path = `reports/${report.id}/${randomUUID()}.${ext}`;
    const up = await db.storage
      .from("report-photos")
      .upload(path, photo, { contentType: photo.type });
    const saved = up.error
      ? up
      : await db.rpc("add_tenant_report_photo", {
          p_report: report.id,
          p_path: path,
        });
    photoFailed = !!saved.error;
  }

  refreshTenant();
  return {
    done: "sent",
    ticket: report.ticket_no,
    issue: issueLabel(issue),
    photoFailed,
  };
}

/** "How are we doing?" */
export async function giveFeedback(
  _prev: TenantState,
  formData: FormData,
): Promise<TenantState> {
  const rating = Number(formData.get("rating") ?? 0);
  if (!(rating >= 1 && rating <= 5)) return { error: "Pick 1 to 5." };
  const db = await createClient();
  const { error } = await db.rpc("give_feedback", {
    p_rating: rating,
    p_comment: String(formData.get("comment") ?? "").slice(0, 2000),
  });
  if (error) return { error: friendly(error.message) };
  return { done: "Thank you. HBI got your feedback." };
}

/** Typed-name e-signature (spec 3.4). The database checks the box and the exact name. */
export async function signForm(
  _prev: TenantState,
  formData: FormData,
): Promise<TenantState> {
  const updateId = String(formData.get("updateId") ?? "");
  const agreed = formData.get("agreed") === "on";
  const name = String(formData.get("name") ?? "");
  if (!agreed) return { error: "Check the box to agree first." };
  if (!name.trim()) return { error: "Type your full name." };
  const db = await createClient();
  const { error } = await db.rpc("sign_form", {
    p_update: updateId,
    p_typed_name: name,
    p_agreed: agreed,
  });
  if (error) {
    // The database message ends with the name; keep the whole sentence, not just the part after the colon.
    if (/full name/i.test(error.message))
      return {
        error:
          "That doesn't match. Type your full name exactly as it shows under the box.",
      };
    return { error: friendly(error.message) };
  }
  refreshTenant();
  return { done: "signed" };
}

/** "Got it" on a notice. */
export async function acknowledgeNotice(
  updateId: string,
): Promise<TenantState> {
  const db = await createClient();
  const { error } = await db.rpc("acknowledge_notice", { p_update: updateId });
  if (error) return { error: friendly(error.message) };
  refreshTenant();
  return { done: "You confirmed you saw this" };
}

/** Records that the tenant opened these updates (the team's Sent list shows "seen by"). No refresh needed. */
export async function markSeen(updateIds: string[]): Promise<void> {
  const db = await createClient();
  await Promise.all(
    updateIds
      .slice(0, 50)
      .map((id) => db.rpc("mark_update_seen", { p_update: id })),
  );
}

/** Optional email copies of official notices (also a startup checklist step). */
export async function setNoticesEmail(on: boolean): Promise<TenantState> {
  const db = await createClient();
  const { error } = await db.rpc("tenant_checklist_step", {
    p_step: on ? "notices_email_on" : "notices_email_off",
  });
  if (error) return { error: friendly(error.message) };
  refreshTenant();
  return { done: on ? "On" : "Off" };
}

/** One startup checklist step: details, notices_email_on, notices_email_off, emergency. */
export async function checklistStep(
  step: "details" | "notices_email_on" | "notices_email_off" | "emergency",
): Promise<TenantState> {
  const db = await createClient();
  const { error } = await db.rpc("tenant_checklist_step", { p_step: step });
  if (error) return { error: friendly(error.message) };
  refreshTenant();
  return { done: "saved" };
}
