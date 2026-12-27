"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { MessageSquare, Send } from "lucide-react";
import {
  loadJobMessages,
  sendJobMessage,
} from "@/app/job-messages/actions";
import type { JobMessage } from "@/config/messages";

const refreshEvery = 20_000;

export function JobConversation({
  jobId,
  channel = "tenant",
  title = "Job messages",
  who = "this job's tenant, assigned pro and HBI Operations/Admin",
  startOpen = false,
}: {
  jobId: string;
  channel?: "tenant" | "owner";
  title?: string;
  who?: string;
  startOpen?: boolean;
}) {
  const [open, setOpen] = useState(startOpen);
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [messages, setMessages] = useState<JobMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState<string | null>(null);
  const list = useRef<HTMLDivElement>(null);
  const followTail = useRef(true);

  const reload = useCallback(async () => {
    const result = await loadJobMessages(jobId, channel);
    if (result.error) {
      setError(result.error);
      return;
    }
    setError(null);
    setMessages(result.messages ?? []);
    setLoaded(true);
  }, [jobId, channel]);

  useEffect(() => {
    if (open && !loaded) void reload();
  }, [open, loaded, reload]);

  useEffect(() => {
    if (!open || !loaded) return;
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") void reload();
    }, refreshEvery);
    return () => window.clearInterval(timer);
  }, [open, loaded, reload]);

  useEffect(() => {
    if (open && followTail.current && list.current)
      list.current.scrollTop = list.current.scrollHeight;
  }, [messages, open]);

  const send = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy || !draft.trim()) return;
    setBusy(true);
    setError(null);
    const result = await sendJobMessage(jobId, draft, channel);
    if (result.error) {
      setError(result.error);
      setBusy(false);
      return;
    }
    setDraft("");
    followTail.current = true;
    await reload();
    setBusy(false);
  };

  return (
    <section className="flex flex-col gap-2 rounded-2xl border border-border bg-surface p-3.5">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        className="flex min-h-10 items-center gap-2 text-left text-sm font-extrabold"
      >
        <MessageSquare aria-hidden="true" size={17} />
        {title}
        <span className="ml-auto text-xs font-semibold text-text-2">
          {open ? "Hide" : "Open"}
        </span>
      </button>

      {open && (
        <>
          <p className="text-xs leading-snug text-text-2">
            Only {who} can read these messages. Don&apos;t send phone numbers, entry codes
            or payment details.
          </p>
          <div
            ref={list}
            role="log"
            aria-label="Messages about this job"
            aria-live="polite"
            onScroll={(event) => {
              const box = event.currentTarget;
              followTail.current =
                box.scrollTop + box.clientHeight >= box.scrollHeight - 48;
            }}
            className="flex max-h-[320px] min-h-[72px] flex-col gap-2 overflow-y-auto rounded-xl bg-bg p-2.5"
          >
            {!loaded && !error && (
              <span className="py-3 text-center text-xs text-text-2">
                Loading messages…
              </span>
            )}
            {loaded && messages.length === 0 && (
              <span className="py-3 text-center text-xs text-text-2">
                No messages yet. Start the conversation about this job.
              </span>
            )}
            {messages.map((message) => (
              <MessageBubble key={message.id} message={message} />
            ))}
          </div>

          <form onSubmit={send} className="flex flex-col gap-2">
            <label htmlFor={`job-message-${jobId}`} className="sr-only">
              Write a message about this job
            </label>
            <textarea
              id={`job-message-${jobId}`}
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              maxLength={2000}
              rows={2}
              placeholder="Write a message about this job"
              className="resize-y rounded-xl border border-border bg-bg p-3 text-sm"
            />
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] text-text-2">
                {draft.length}/2,000
              </span>
              <button
                type="submit"
                disabled={busy || draft.trim().length === 0 || draft.length > 2000}
                className="flex h-10 items-center justify-center gap-2 rounded-xl bg-text px-4 text-sm font-extrabold text-bg disabled:opacity-50"
              >
                <Send aria-hidden="true" size={15} />
                {busy ? "Sending…" : "Send"}
              </button>
            </div>
          </form>
          {error && (
            <p role="alert" className="text-[13px] font-semibold text-warn">
              {error}
            </p>
          )}
        </>
      )}
    </section>
  );
}

function MessageBubble({ message }: { message: JobMessage }) {
  const time = new Date(message.created_at).toLocaleTimeString([], {
    hour: "numeric",
    minute: "2-digit",
  });
  return (
    <article
      className={`flex flex-col gap-0.5 rounded-xl px-3 py-2 ${message.is_mine ? "ml-5 self-end bg-accent/15" : "mr-5 self-start bg-surface"}`}
    >
      <span className="text-[10px] font-bold text-text-2">
        {message.is_mine ? "You" : `${message.sender_name} · ${message.sender_role}`}
        {` · ${time}`}
      </span>
      <p className="whitespace-pre-wrap break-words text-[13px] leading-snug">
        {message.body}
      </p>
    </article>
  );
}
