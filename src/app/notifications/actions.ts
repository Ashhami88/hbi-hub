"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export async function getUnreadNotificationCount(): Promise<number> {
  const db = await createClient();
  const { data, error } = await db.rpc("my_job_notification_count");
  return error ? 0 : Number(data ?? 0);
}

export async function markAllNotificationsRead() {
  const db = await createClient();
  await db.rpc("mark_my_job_notifications_read");
  revalidatePath("/notifications");
}
