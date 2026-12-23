"use server";

import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";

export type SetupState = { error?: string; saved?: string[] };

const fields = [
  {
    key: "NEXT_PUBLIC_SUPABASE_URL",
    label: "Project URL",
    check: (v: string) => /^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/.test(v),
    hint: "The Project URL should look like https://abcdefgh.supabase.co",
  },
  {
    key: "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
    label: "Publishable key",
    check: (v: string) => v.startsWith("sb_publishable_"),
    hint: "The publishable key should start with sb_publishable_",
  },
  {
    key: "SUPABASE_SECRET_KEY",
    label: "Secret key",
    check: (v: string) => v.startsWith("sb_secret_"),
    hint: "The secret key should start with sb_secret_",
  },
] as const;

/**
 * Development only: writes pasted Supabase values into .env.local on this
 * computer. Values are never sent anywhere else and never shown back.
 */
export async function saveKeys(
  _prev: SetupState,
  formData: FormData,
): Promise<SetupState> {
  if (process.env.NODE_ENV !== "development")
    return { error: "Setup is only available on your own computer." };

  const updates: Record<string, string> = {};
  for (const f of fields) {
    const raw = String(formData.get(f.key) ?? "").trim();
    if (!raw) continue;
    const value =
      f.key === "NEXT_PUBLIC_SUPABASE_URL" ? raw.replace(/\/$/, "") : raw;
    if (!f.check(value))
      return { error: `${f.hint}. Nothing was saved, please try again.` };
    updates[f.key] = value;
  }
  if (Object.keys(updates).length === 0)
    return { error: "Paste at least one value first." };

  const file = path.join(process.cwd(), ".env.local");
  let text = "";
  try {
    text = await readFile(file, "utf8");
  } catch {
    text = "";
  }
  const lines = text.split("\n");
  for (const [key, value] of Object.entries(updates)) {
    const i = lines.findIndex((l) => l.startsWith(`${key}=`));
    if (i >= 0) lines[i] = `${key}=${value}`;
    else lines.push(`${key}=${value}`);
  }
  await writeFile(file, lines.join("\n").replace(/\n*$/, "\n"), {
    mode: 0o600,
  });

  return { saved: fields.filter((f) => f.key in updates).map((f) => f.label) };
}
