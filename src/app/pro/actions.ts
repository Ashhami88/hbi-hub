"use server";

import { photoExt } from "@/lib/photo-check";
import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { brand } from "@/config/brand";
import { createClient } from "@/lib/supabase/server";

/**
 * Pro actions. Each calls a database job action as the signed-in pro; the
 * database checks the job is theirs and at the right step, and writes the
 * audit log. Screens never write tables directly.
 */
export type ActionState = { error?: string; done?: string };

const friendly = (message: string) =>
  message.replace(/^.*?: /, "").replace(/\.$/, "") ||
  "Something went wrong. Please try again.";

function refreshPro() {
  revalidatePath("/pro", "layout");
}

export async function acceptOffer(jobId: string): Promise<ActionState> {
  const db = await createClient();
  const { error } = await db.rpc("accept_offer", { p_job: jobId });
  if (error) return { error: friendly(error.message) };
  refreshPro();
  redirect(`/pro/job/${jobId}`);
}

/** Send or change a quote on a "Take bids" job (whole dollars, $25 to $5,000). */
export async function sendQuote(
  jobId: string,
  amountCents: number,
): Promise<ActionState> {
  const db = await createClient();
  const { error } = await db.rpc("send_quote", {
    p_job: jobId,
    p_amount_cents: amountCents,
  });
  if (error) return { error: friendly(error.message) };
  revalidatePath("/pro/board");
  return { done: "Quote sent. The owner sees it now." };
}

export async function declineOffer(jobId: string): Promise<ActionState> {
  const db = await createClient();
  const { error } = await db.rpc("decline_offer", { p_job: jobId });
  if (error) return { error: friendly(error.message) };
  return { done: "passed" };
}

export async function checkIn(jobId: string): Promise<ActionState> {
  const db = await createClient();
  const { error } = await db.rpc("check_in", { p_job: jobId });
  if (error) return { error: friendly(error.message) };
  refreshPro();
  return { done: "Checked in." };
}

export async function addPhoto(formData: FormData): Promise<ActionState> {
  const jobId = String(formData.get("jobId") ?? "");
  const kind = String(formData.get("kind") ?? "");
  const photo = formData.get("photo");
  if (kind !== "before" && kind !== "after")
    return { error: "Pick before or after." };
  if (!(photo instanceof File) || photo.size === 0)
    return { error: "Take or pick a photo." };
  const ext = await photoExt(photo);
  if (!ext)
    return { error: "The photo must be a JPG, PNG, WebP or HEIC picture." };
  if (photo.size > 10 * 1024 * 1024)
    return { error: "That photo is over 10 MB. Try a smaller one." };

  const db = await createClient();
  const path = `jobs/${jobId}/${kind}/${randomUUID()}.${ext}`;
  const upload = await db.storage
    .from("job-photos")
    .upload(path, photo, { contentType: photo.type });
  if (upload.error)
    return {
      error: "The photo didn't upload. Check in first, then try again.",
    };
  const { error } = await db.rpc("add_job_photo", {
    p_job: jobId,
    p_kind: kind,
    p_path: path,
  });
  if (error) return { error: friendly(error.message) };
  refreshPro();
  return { done: "Added." };
}

export async function closeJob(jobId: string): Promise<ActionState> {
  const db = await createClient();
  const { error } = await db.rpc("close_job", { p_job: jobId });
  if (error) return { error: friendly(error.message) };
  refreshPro();
  return { done: "Closed." };
}

/** On my way (live map, docs/plans/live-map.md). The database checks the job is theirs and accepted. */
export async function startTrip(jobId: string): Promise<ActionState> {
  if (!brand.tripSharingEnabled) return { error: "Trip sharing is paused." };
  const db = await createClient();
  const { error } = await db.rpc("start_trip", { p_job: jobId });
  if (error) return { error: friendly(error.message) };
  revalidatePath(`/pro/job/${jobId}`);
  return { done: "On my way." };
}

/** The phone's latest spot. Only the job's tenant and HBI Admin/Operations can see it; deleted at check-in. */
export async function sendTripSpot(
  jobId: string,
  lat: number,
  lng: number,
  accuracyM: number | null,
): Promise<ActionState> {
  if (!brand.tripSharingEnabled) return { error: "Trip sharing is paused." };
  if (![lat, lng].every(Number.isFinite))
    return { error: "That is not a map spot" };
  const db = await createClient();
  const { error } = await db.rpc("send_trip_spot", {
    p_job: jobId,
    p_lat: lat,
    p_lng: lng,
    p_accuracy_m: accuracyM === null ? null : Math.round(accuracyM),
  });
  if (error) return { error: friendly(error.message) };
  return { done: "sent" };
}
