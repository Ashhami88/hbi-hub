"use server";

import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getEarningsBreakdown, getMyJobs, getMyProblems, getOpenOffers } from "@/lib/pro-data";
import { buildProTickets } from "@/lib/pro-tickets";
import {
  PRO_CHAT_MODEL,
  PRO_DAILY_LIMIT,
  PRO_MAX_QUESTION_LENGTH,
  PRO_SYSTEM_PROMPT,
  PRO_TOOLS,
  buildProProposal,
  runProTool,
  type ProChatData,
  type ProProposal,
} from "@/lib/pro-chat";

export type ChatLine = { role: "user" | "assistant"; content: string };
export type ProChatResult =
  | { ok: true; reply: string; proposal?: ProProposal }
  | { ok: false; error: string };

type ApiBlock =
  | { type: "text"; text: string }
  | { type: "tool_use"; id: string; name: string; input: Record<string, unknown> };
type ApiMessage = { role: "user" | "assistant"; content: string | unknown[] };

/** The pro's saved chat, oldest first. Runs as the pro, so only their own come back. */
export async function loadProChat(): Promise<ChatLine[]> {
  const user = await getCurrentUser();
  if (!user?.roles.includes("pro")) return [];
  const db = await createClient();
  const { data } = await db
    .from("pro_chat_messages")
    .select("role, content")
    .eq("pro_id", user.id)
    .order("created_at", { ascending: false })
    .limit(40);
  return ((data ?? []) as ChatLine[]).reverse();
}

export async function askHbiPro(question: string): Promise<ProChatResult> {
  const user = await getCurrentUser();
  if (!user?.roles.includes("pro")) return { ok: false, error: "Sign in as a pro to ask a question." };
  const text = question.trim().slice(0, PRO_MAX_QUESTION_LENGTH);
  if (!text) return { ok: false, error: "Type a question first." };

  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) return { ok: false, error: "Ask HBI isn't turned on yet. The HBI team is finishing the setup." };

  const db = await createClient();
  const since = new Date(Date.now() - 24 * 3600_000).toISOString();
  const { count } = await db
    .from("pro_chat_messages")
    .select("id", { count: "exact", head: true })
    .eq("pro_id", user.id)
    .eq("role", "user")
    .gte("created_at", since);
  if ((count ?? 0) >= PRO_DAILY_LIMIT) {
    return { ok: false, error: "You've reached today's question limit. Try again tomorrow, or message the HBI team." };
  }

  const history = await loadProChat();
  const saved = await db.from("pro_chat_messages").insert({ pro_id: user.id, role: "user", content: text });
  if (saved.error) return { ok: false, error: "Couldn't save your question. Try again." };

  const [offers, jobs, problems, earnings] = await Promise.all([
    getOpenOffers(),
    getMyJobs(user.id),
    getMyProblems(),
    getEarningsBreakdown(user.id),
  ]);
  const data: ProChatData = { offers, jobs, tickets: buildProTickets(jobs, problems), earnings };

  const messages: ApiMessage[] = [
    ...history.slice(-10).map((m) => ({ role: m.role, content: m.content })),
    { role: "user", content: text },
  ];

  let reply = "";
  let proposal: ProProposal | undefined;
  try {
    for (let turn = 0; turn < 4; turn++) {
      const res = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: { "content-type": "application/json", "x-api-key": key, "anthropic-version": "2023-06-01" },
        body: JSON.stringify({ model: PRO_CHAT_MODEL, max_tokens: 700, system: PRO_SYSTEM_PROMPT, tools: PRO_TOOLS, messages }),
      });
      if (!res.ok) throw new Error(`AI service ${res.status}`);
      const body = (await res.json()) as { content: ApiBlock[]; stop_reason: string };
      const calls = body.content.filter((b): b is Extract<ApiBlock, { type: "tool_use" }> => b.type === "tool_use");
      if (body.stop_reason === "tool_use" && calls.length > 0) {
        messages.push({ role: "assistant", content: body.content });
        messages.push({
          role: "user",
          content: calls.map((c) => {
            if (c.name.startsWith("propose_")) {
              const out = buildProProposal(c.name, c.input ?? {}, data);
              if (!out.ok) return { type: "tool_result", tool_use_id: c.id, content: out.error, is_error: true };
              proposal = out.proposal;
              return {
                type: "tool_result",
                tool_use_id: c.id,
                content: "Shown to the pro with a Confirm button. It is NOT done yet. Tell them to tap Confirm.",
              };
            }
            return { type: "tool_result", tool_use_id: c.id, content: runProTool(c.name, data) };
          }),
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

  await db.from("pro_chat_messages").insert({ pro_id: user.id, role: "assistant", content: reply.slice(0, 8000) });
  return { ok: true, reply, proposal };
}

const plain = (m: string) => m.replace(/^.*?: /, "").replace(/\.$/, "") || "Something went wrong. Please try again.";

/** The pro tapped Confirm. Runs the same database action as the Accept button, as the pro, so the database still checks everything. */
export async function confirmProProposal(p: ProProposal): Promise<{ ok: boolean; message: string; href?: string }> {
  const user = await getCurrentUser();
  if (!user?.roles.includes("pro")) return { ok: false, message: "Sign in as a pro first." };
  if (p.kind !== "accept" || !p.jobId) return { ok: false, message: "That isn't valid." };
  const db = await createClient();
  const { error } = await db.rpc("accept_offer", { p_job: p.jobId });
  if (error) return { ok: false, message: plain(error.message) };
  const message = "Done. The job is yours. Open it for the address and details.";
  revalidatePath("/pro", "layout");
  await db.from("pro_chat_messages").insert({ pro_id: user.id, role: "assistant", content: `✓ ${message}` });
  return { ok: true, message, href: `/pro/job/${p.jobId}` };
}
