import { io } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { NotificationBellClient } from "./NotificationBellClient";

export async function NotificationBell() {
  await io();
  const db = await createClient();
  const { data } = await db.rpc("my_job_notification_count");
  const count = Number(data ?? 0);
  return <NotificationBellClient initialCount={count} />;
}
