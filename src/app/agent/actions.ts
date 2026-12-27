"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

/** Pick up and drop showing blocks. The database checks the license, spots and the 24-hour rule. */
const friendly = (m: string) =>
  m.replace(/^.*?: /, "").replace(/\.$/, "") + ".";

export async function pickBlock(id: string): Promise<{ error?: string }> {
  const db = await createClient();
  const { error } = await db.rpc("pick_block", { p_block: id });
  if (error) return { error: friendly(error.message) };
  revalidatePath("/agent", "layout");
  return {};
}

export async function dropBlock(id: string): Promise<{ error?: string }> {
  const db = await createClient();
  const { error } = await db.rpc("drop_block", { p_block: id });
  if (error) return { error: friendly(error.message) };
  revalidatePath("/agent", "layout");
  return {};
}
