"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { MessageSquare, Send, X } from "lucide-react";
import { loadJobMessages, sendJobMessage } from "@/app/job-messages/actions";
import type { JobMessage } from "@/config/messages";

type Channel = "tenant" | "owner";
export type ChatChannel = { id: Channel; label: string; who: string };

const refreshEvery = 20_000;

/**
 * One chat for a job: a gold chat button in the corner opens a panel from the bottom.
 * With more than one channel, small tabs at the top choose who the message goes to.
 * The tenant and owner conversations stay separate, so neither sees the other's.
 */
export function JobChat({
  jobId,
  channels,
  startOpen = false,
  inline = false,
}: {
  jobId: string;
  channels: ChatChannel[];
  startOpen?: boolean;
  /** A normal button in the page (for lists of jobs) instead of the floating corner button. */
  inline?: boolean;
}) {
  const [open, setOpen] = useState(startOpen);
  const [channel, setChannel] = useState<Channel>(channels[0].id);
  const [byChannel, setByChannel] = useState<Partial<Record<Channel, JobMessage[]>>>({});
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const list = useRef<HTMLDivElement>(null);
  const followTail = useRef(true);
  const current = channels.find((c) => c.id === channel) ?? channels[0];
  const messages = byChannel[channel];

  const reload = useCallback(
    async (which: Channel) => {
      const result = await loadJobMessages(jobId, which);
      if (result.error) {
        setError(result.error);
        return;
      }
      setError(null);
      setByChannel((prev) => ({ ...prev, [which]: result.messages ?? [] }));
    },
    [jobId],
  );

  useEffect(() => {
    if (!open) return;
    const first = window.setTimeout(() => void reload(channel), 0);
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") void reload(channel);
    }, refreshEvery);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(timer);
    };
  }, [open, channel, reload]);

  useEffect(() => {
    if (open && followTail.current && list.current)
      list.current.scrollTop = list.current.scrollHeight;
  }, [messages, open, channel]);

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
    await reload(channel);
    setBusy(false);
  };

  return (
    <>
      {!open && inline && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="flex h-11 items-center justify-center gap-2 rounded-xl border border-accent text-sm font-extrabold text-accent"
        >
          <MessageSquare aria-hidden size={17} /> Job chat
        </button>
      )}
      {!open && !inline && (
        <div className="pointer-events-none fixed inset-x-0 bottom-24 z-40 mx-auto flex w-full max-w-[390px] justify-end px-4">
          <button
            type="button"
            onClick={() => setOpen(true)}
            aria-label="Open job chat"
            className="pointer-events-auto flex h-14 w-14 items-center justify-center rounded-full bg-accent text-bg shadow-[0_0_18px_color-mix(in_srgb,var(--accent)_60%,transparent)]"
          >
            <MessageSquare aria-hidden size={26} />
          </button>
        </div>
      )}

      {open && (
        <>
          <button
            type="button"
            aria-label="Close chat"
            onClick={() => setOpen(false)}
            className="fixed inset-0 z-40 bg-black/40"
          />
          <section
            role="dialog"
            aria-label="Job chat"
            className="fixed inset-x-0 bottom-0 z-50 mx-auto flex h-[62dvh] w-full max-w-[390px] flex-col gap-2 rounded-t-3xl border border-accent/50 bg-surface p-3.5 pb-[calc(0.875rem+env(safe-area-inset-bottom))]"
          >
            <div className="flex items-center gap-2">
              <span className="flex items-center gap-2 text-[15px] font-extrabold">
                <MessageSquare aria-hidden size={17} /> Job chat
              </span>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close chat"
                className="ml-auto flex size-9 items-center justify-center rounded-full border border-border"
              >
                <X aria-hidden size={18} />
              </button>
            </div>

            {channels.length > 1 && (
              <div role="tablist" aria-label="Who to message" className="flex gap-1 rounded-xl border border-border bg-bg p-1">
                {channels.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    role="tab"
                    aria-selected={c.id === channel}
                    onClick={() => {
                      followTail.current = true;
                      setError(null);
                      setChannel(c.id);
                    }}
                    className={`h-9 flex-1 rounded-lg text-[13px] font-bold ${c.id === channel ? "bg-accent text-bg" : "text-text-2"}`}
                  >
                    {c.label}
                  </button>
                ))}
              </div>
            )}

            <p className="text-[11px] leading-snug text-text-2">
              Only {current.who} can read these messages. Don&apos;t send phone numbers, entry codes or payment details.
            </p>

            <div
              ref={list}
              role="log"
              aria-label="Messages about this job"
              aria-live="polite"
              onScroll={(event) => {
                const box = event.currentTarget;
                followTail.current = box.scrollTop + box.clientHeight >= box.scrollHeight - 48;
              }}
              className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto rounded-xl bg-bg p-2.5"
            >
              {messages === undefined && !error && (
                <span className="py-3 text-center text-xs text-text-2">Loading messages…</span>
              )}
              {messages?.length === 0 && (
                <span className="py-3 text-center text-xs text-text-2">No messages yet. Start the conversation about this job.</span>
              )}
              {messages?.map((m) => <Bubble key={m.id} message={m} />)}
            </div>

            {error && (
              <p role="alert" className="text-[13px] font-semibold text-warn">{error}</p>
            )}

            <form onSubmit={send} className="flex items-end gap-2">
              <label htmlFor={`job-chat-${jobId}`} className="sr-only">Write a message about this job</label>
              <textarea
                id={`job-chat-${jobId}`}
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                maxLength={2000}
                rows={2}
                placeholder={`Message ${current.label.toLowerCase()}`}
                className="min-w-0 flex-1 resize-none rounded-xl border border-border bg-bg p-3 text-sm"
              />
              <button
                type="submit"
                aria-label="Send message"
                disabled={busy || draft.trim().length === 0 || draft.length > 2000}
                className="flex size-11 shrink-0 items-center justify-center rounded-full bg-accent text-bg disabled:opacity-50"
              >
                <Send aria-hidden size={18} />
              </button>
            </form>
          </section>
        </>
      )}
    </>
  );
}

function Bubble({ message }: { message: JobMessage }) {
  const time = new Date(message.created_at).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  return (
    <article className={`flex flex-col gap-0.5 rounded-xl px-3 py-2 ${message.is_mine ? "ml-5 self-end bg-accent/15" : "mr-5 self-start bg-surface"}`}>
      <span className="text-[10px] font-bold text-text-2">
        {message.is_mine ? "You" : `${message.sender_name} · ${message.sender_role}`}
        {` · ${time}`}
      </span>
      <p className="whitespace-pre-wrap break-words text-[13px] leading-snug">{message.body}</p>
    </article>
  );
}
