"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export type ProfileState = { error?: string; done?: string };

export async function saveProProfile(
  _previous: ProfileState,
  formData: FormData,
): Promise<ProfileState> {
  const name = String(formData.get("full_name") ?? "");
  const business = String(formData.get("business_name") ?? "");
  const area = String(formData.get("area") ?? "");
  const bio = String(formData.get("bio") ?? "");
  const trades = String(formData.get("trades") ?? "")
    .split(",")
    .map((trade) => trade.trim())
    .filter(Boolean);

  if (name.trim().length < 2 || name.trim().length > 80)
    return { error: "Enter a name between 2 and 80 characters." };
  if (business.trim().length > 100)
    return { error: "Business name must be 100 characters or less." };
  if (area.trim().length > 120)
    return { error: "Service area must be 120 characters or less." };
  if (bio.trim().length > 500)
    return { error: "Introduction must be 500 characters or less." };
  if (trades.length > 10 || trades.some((trade) => trade.length > 60))
    return { error: "Add up to 10 trades, each 60 characters or less." };

  const db = await createClient();
  const { error } = await db.rpc("save_my_pro_profile", {
    p_full_name: name,
    p_business_name: business,
    p_area: area,
    p_bio: bio,
    p_trades: trades,
  });
  if (error)
    return {
      error: error.code === "42501"
        ? "Only a signed-in pro can update this profile."
        : error.message.includes("characters") || error.message.includes("trades")
          ? error.message
          : "Your profile couldn’t be saved. Please try again.",
    };

  revalidatePath("/pro/profile");
  revalidatePath("/owner/network", "layout");
  return { done: "Profile saved." };
}
