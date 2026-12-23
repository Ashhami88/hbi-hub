"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

/**
 * Sending announcements, notices and forms (spec 3.6). The database checks
 * the sender is Admin or Leasing. Email isn't connected yet, so updates show
 * in residents' apps only.
 */
export type UpdateKind = "announcement" | "notice" | "form";
export type Audience = "everyone" | "property" | "unit";
export type Target = {
  kind: UpdateKind;
  audience: Audience;
  propertyId: string;
  unitId: string;
  title: string;
  body: string;
};
export type SendResult = {
  error?: string;
  recipients?: number;
  sent?: boolean;
};

const friendly = (m: string) =>
  m.replace(/^.*?: /, "").replace(/\.$/, "") ||
  "Something went wrong. Please try again.";

function check(t: Target): string | null {
  if (!t.title.trim()) return "Type a title.";
  if (!t.body.trim()) return "Type the message.";
  if (t.audience === "property" && !t.propertyId) return "Pick the building.";
  if (t.audience === "unit" && !t.unitId) return "Pick the unit.";
  return null;
}

/** Step 1: how many residents would get it (shown before sending, since sent updates can't be changed). */
export async function countRecipients(t: Target): Promise<SendResult> {
  const bad = check(t);
  if (bad) return { error: bad };
  const db = await createClient();
  const { data, error } = await db.rpc("update_recipient_count", {
    p_audience: t.audience,
    p_property: t.audience === "property" ? t.propertyId : null,
    p_unit: t.audience === "unit" ? t.unitId : null,
  });
  if (error) return { error: friendly(error.message) };
  return { recipients: data as number };
}

/** Step 2: send it. */
export async function sendUpdate(t: Target): Promise<SendResult> {
  const bad = check(t);
  if (bad) return { error: bad };
  const db = await createClient();
  const { error } = await db.rpc("send_update", {
    p_kind: t.kind,
    p_audience: t.audience,
    p_property: t.audience === "property" ? t.propertyId : null,
    p_unit: t.audience === "unit" ? t.unitId : null,
    p_title: t.title.slice(0, 120),
    p_body: t.body.slice(0, 8000),
  });
  if (error) return { error: friendly(error.message) };
  revalidatePath("/team/updates");
  revalidatePath("/tenant", "layout");
  return { sent: true };
}
