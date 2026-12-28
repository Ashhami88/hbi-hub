"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export type AccessState = { error?: string };

/** Turn one department on (Member or Lead) or off for one person. The database checks Full Access and logs it. */
export async function setDepartment(
  userId: string,
  department: string,
  on: boolean,
  level: "member" | "lead" = "member",
  unit: string | null = null,
): Promise<AccessState> {
  const db = await createClient();
  const { error } = on
    ? await db.rpc("set_department_member", {
        p_user: userId,
        p_department: department,
        p_level: level,
        p_unit: unit,
      })
    : await db.rpc("revoke_department_member", {
        p_user: userId,
        p_department: department,
      });
  if (error) {
    return {
      error: /Only Full Access/i.test(error.message)
        ? "Only Full Access can change department access."
        : "That didn't work. Try again.",
    };
  }
  revalidatePath("/team/access");
  return {};
}
