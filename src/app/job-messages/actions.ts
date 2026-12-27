"use server";

import type { JobMessage } from "@/config/messages";
import { createClient } from "@/lib/supabase/server";

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export type JobMessagesResult = {
  messages?: JobMessage[];
  error?: string;
};

export async function loadJobMessages(jobId: string, channel: "tenant" | "owner" = "tenant"): Promise<JobMessagesResult> {
  if (!uuid.test(jobId)) return { error: "This job could not be opened." };
  const db = await createClient();
  const { data, error } = await db.rpc("job_messages_for", { p_job: jobId, p_channel: channel });
  if (error)
    return {
      error: "Messages could not be loaded. Check that you can access this job.",
    };
  return { messages: (data ?? []) as JobMessage[] };
}

export async function sendJobMessage(
  jobId: string,
  body: string,
  channel: "tenant" | "owner" = "tenant",
): Promise<{ error?: string }> {
  if (!uuid.test(jobId)) return { error: "This job could not be opened." };
  if (typeof body !== "string" || body.trim().length === 0)
    return { error: "Write a message first." };
  if (body.trim().length > 2000)
    return { error: "Keep messages under 2,000 characters." };

  const db = await createClient();
  const { error } = await db.rpc("send_job_message", {
    p_job: jobId,
    p_body: body,
    p_channel: channel,
  });
  if (!error) return {};

  const reason = error.message.toLowerCase();
  if (reason.includes("phone number"))
    return { error: "For privacy, send the message without a phone number." };
  if (reason.includes("entry or lockbox"))
    return { error: "Never send an entry or lockbox code in a message." };
  if (reason.includes("wait a moment"))
    return { error: "Please wait a moment before sending another message." };
  if (error.code === "42501")
    return { error: "You can't message about this job." };
  return { error: "The message couldn't be sent. Please try again." };
}
