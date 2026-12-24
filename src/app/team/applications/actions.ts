"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export type DecideState = { error?: string };

/** Approve or decline an application. The database checks the person is an HBI Admin. */
export async function decideApplication(
  id: string,
  approve: boolean,
): Promise<DecideState> {
  const db = await createClient();
  const { error } = await db.rpc("decide_application", {
    p_id: id,
    p_approve: approve,
  });
  if (error) {
    return {
      error: /Only HBI Admins/i.test(error.message)
        ? "Only HBI Admins can decide applications."
        : /already decided/i.test(error.message)
          ? "This one was already decided. Refresh the page."
          : "That didn't work. Try again.",
    };
  }
  revalidatePath("/team/applications");
  return {};
}
