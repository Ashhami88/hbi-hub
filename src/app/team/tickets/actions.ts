"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { isTicketSource } from "@/lib/tickets";

type TicketState = { error?: string; done?: boolean };

function friendly(message: string): string {
  if (/already has/i.test(message)) return "Someone already has this ticket. Refresh the page.";
  if (/department can claim|department can escalate/i.test(message)) return "Only people in this ticket's department can do that.";
  if (/Lead of this department/i.test(message)) return "Only a department Lead or an Admin can send a ticket to another department.";
  if (/Only the person who has this ticket/i.test(message)) return "Only the person who has this ticket, or a Lead, can resolve it.";
  if (/closed or does not exist/i.test(message)) return "This ticket is already closed. Refresh the page.";
  return "That didn't work. Try again.";
}

async function run(
  fn: "claim_ticket" | "route_ticket" | "escalate_ticket" | "resolve_ticket",
  source: string,
  id: string,
  department?: string,
): Promise<TicketState> {
  if (!isTicketSource(source)) return { error: "Unknown ticket." };
  const db = await createClient();
  const args =
    fn === "route_ticket"
      ? { p_source: source, p_id: id, p_department: department }
      : { p_source: source, p_id: id };
  const { error } = await db.rpc(fn, args);
  if (error) return { error: friendly(error.message) };
  revalidatePath("/team/tickets");
  revalidatePath("/team/live");
  return { done: true };
}

export async function claimTicket(source: string, id: string): Promise<TicketState> {
  return run("claim_ticket", source, id);
}
export async function escalateTicket(source: string, id: string): Promise<TicketState> {
  return run("escalate_ticket", source, id);
}
export async function routeTicket(
  source: string,
  id: string,
  department: string,
): Promise<TicketState> {
  return run("route_ticket", source, id, department);
}
export async function resolveTicket(source: string, id: string): Promise<TicketState> {
  return run("resolve_ticket", source, id);
}
