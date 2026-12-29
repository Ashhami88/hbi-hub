"use server";

import { getCurrentUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import {
  getOwnerJobs,
  getOwnerProperties,
  getOwnerResidents,
  getOwnerTenantReports,
} from "@/lib/owner-data";
import { buildOwnerTickets } from "@/lib/owner-tickets";
import {
  CHAT_MODEL,
  DAILY_LIMIT,
  MAX_QUESTION_LENGTH,
  SYSTEM_PROMPT,
  TOOLS,
  runTool,
  type ChatData,
} from "@/lib/owner-chat";

export type ChatLine = { role: "user" | "assistant"; content: string };
export type ChatResult = { ok: true; reply: string } | { ok: false; error: string };

type ApiBlock =
  | { type: "text"; text: string }
  | { type: "tool_use"; id: string; name: string };
type ApiMessage = { role: "user" | "assistant"; content: string | unknown[] };

/** The owner's saved chat, oldest first, for the panel. Runs as the owner, so only their own come back. */
export async function loadChat(): Promise<ChatLine[]> {
  const user = await getCurrentUser();
  if (!user?.roles.includes("owner")) return [];
  const db = await createClient();
  const { data } = await db
    .from("owner_chat_messages")
    .select("role, content")
    .eq("owner_id", user.id)
    .order("created_at", { ascending: false })
    .limit(40);
  return ((data ?? []) as ChatLine[]).reverse();
}

export async function askHbi(question: string): Promise<ChatResult> {
  const user = await getCurrentUser();
  if (!user?.roles.includes("owner")) return { ok: false, error: "Sign in as an owner to ask a question." };
  const text = question.trim().slice(0, MAX_QUESTION_LENGTH);
  if (!text) return { ok: false, error: "Type a question first." };

  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) return { ok: false, error: "Ask HBI isn't turned on yet. The HBI team is finishing the setup." };

  const db = await createClient();
  const since = new Date(Date.now() - 24 * 3600_000).toISOString();
  const { count } = await db
    .from("owner_chat_messages")
    .select("id", { count: "exact", head: true })
    .eq("owner_id", user.id)
    .eq("role", "user")
    .gte("created_at", since);
  if ((count ?? 0) >= DAILY_LIMIT) {
    return { ok: false, error: "You've reached today's question limit. Try again tomorrow, or message the HBI team." };
  }

  // Earlier turns give the answer some context; the new question is saved first so it counts toward the limit.
  const history = await loadChat();
  const saved = await db.from("owner_chat_messages").insert({ owner_id: user.id, role: "user", content: text });
  if (saved.error) return { ok: false, error: "Couldn't save your question. Try again." };

  const [jobs, properties, residents, reports] = await Promise.all([
    getOwnerJobs(),
    getOwnerProperties(),
    getOwnerResidents(),
    getOwnerTenantReports(),
  ]);
  const data: ChatData = { properties, jobs, residents, tickets: buildOwnerTickets(jobs, reports) };

  const messages: ApiMessage[] = [
    ...history.slice(-10).map((m) => ({ role: m.role, content: m.content })),
    { role: "user", content: text },
  ];

  let reply = "";
  try {
    for (let turn = 0; turn < 4; turn++) {
      const res = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: { "content-type": "application/json", "x-api-key": key, "anthropic-version": "2023-06-01" },
        body: JSON.stringify({
          model: CHAT_MODEL,
          max_tokens: 700,
          system: SYSTEM_PROMPT,
          tools: TOOLS,
          messages,
        }),
      });
      if (!res.ok) throw new Error(`AI service ${res.status}`);
      const body = (await res.json()) as { content: ApiBlock[]; stop_reason: string };
      const calls = body.content.filter((b): b is Extract<ApiBlock, { type: "tool_use" }> => b.type === "tool_use");
      if (body.stop_reason === "tool_use" && calls.length > 0) {
        messages.push({ role: "assistant", content: body.content });
        messages.push({
          role: "user",
          content: calls.map((c) => ({ type: "tool_result", tool_use_id: c.id, content: runTool(c.name, data) })),
        });
        continue;
      }
      reply = body.content
        .filter((b): b is Extract<ApiBlock, { type: "text" }> => b.type === "text")
        .map((b) => b.text)
        .join("\n")
        .trim();
      break;
    }
  } catch {
    return { ok: false, error: "Something went wrong reaching the assistant. Try again in a moment." };
  }
  if (!reply) return { ok: false, error: "I couldn't put an answer together. Try asking another way." };

  await db.from("owner_chat_messages").insert({ owner_id: user.id, role: "assistant", content: reply.slice(0, 8000) });
  return { ok: true, reply };
}
