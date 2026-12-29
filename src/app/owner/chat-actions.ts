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
  buildProposal,
  runTool,
  type ChatData,
  type Proposal,
} from "@/lib/owner-chat";
import { revalidatePath } from "next/cache";

export type ChatLine = { role: "user" | "assistant"; content: string };
export type ChatResult =
  | { ok: true; reply: string; proposal?: Proposal }
  | { ok: false; error: string };

type ApiBlock =
  | { type: "text"; text: string }
  | { type: "tool_use"; id: string; name: string; input: Record<string, unknown> };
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
  let proposal: Proposal | undefined;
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
          content: calls.map((c) => {
            if (c.name.startsWith("propose_")) {
              const out = buildProposal(c.name, c.input ?? {}, data);
              if (!out.ok) return { type: "tool_result", tool_use_id: c.id, content: out.error, is_error: true };
              proposal = out.proposal;
              return {
                type: "tool_result",
                tool_use_id: c.id,
                content: "Shown to the owner with a Confirm button. It is NOT done yet. Tell them to tap Confirm.",
              };
            }
            return { type: "tool_result", tool_use_id: c.id, content: runTool(c.name, data) };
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

  await db.from("owner_chat_messages").insert({ owner_id: user.id, role: "assistant", content: reply.slice(0, 8000) });
  return { ok: true, reply, proposal };
}

const plain = (m: string) => m.replace(/^.*?: /, "").replace(/\.$/, "") || "Something went wrong. Please try again.";

/** The owner tapped Confirm. Runs the same database action the normal screens use, as the owner, so the database still checks everything. */
export async function confirmProposal(p: Proposal): Promise<{ ok: boolean; message: string; href?: string }> {
  const user = await getCurrentUser();
  if (!user?.roles.includes("owner")) return { ok: false, message: "Sign in as an owner first." };
  const db = await createClient();
  let message = "";
  let href: string | undefined;

  if (p.kind === "repair") {
    if (!p.propertyId || !["urgent", "standard"].includes(p.tier)) return { ok: false, message: "That request isn't valid." };
    const { data: same } = await db.rpc("open_duplicate_job", { p_property: p.propertyId, p_unit: p.unitId, p_issue: p.issue });
    const open = (same as { job_id: string; job_no: number }[] | null)?.[0];
    if (open) {
      return { ok: false, message: `There is already an open request for this problem (J-${open.job_no}). Open it from Requests, or use Request a Repair if it's a new one.`, href: `/owner/request/${open.job_id}` };
    }
    const { data, error } = await db.rpc("request_repair", {
      p_property: p.propertyId,
      p_unit: p.unitId,
      p_issue: p.issue,
      p_tier: p.tier,
      p_route: "open_call",
      p_named_price_cents: null,
      p_owner_note: p.note.slice(0, 500),
      p_pro: null,
    });
    if (error) return { ok: false, message: plain(error.message) };
    const id = (data as { id: string }).id;
    message = "Done. Your repair request is started. Open it to approve the cost before any work starts.";
    href = `/owner/request/${id}`;
  } else {
    const body = p.body.trim().slice(0, 2000);
    if (!body) return { ok: false, message: "The question is empty." };
    const { error } = await db.rpc("ask_clarification", { p_job: p.jobId, p_body: body });
    if (error) return { ok: false, message: plain(error.message) };
    message = "Sent. You'll get a notice when they answer.";
  }
  revalidatePath("/owner", "layout");
  await db.from("owner_chat_messages").insert({ owner_id: user.id, role: "assistant", content: `✓ ${message}` });
  return { ok: true, message, href };
}
