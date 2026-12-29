"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { MessageCircle, Send, X } from "lucide-react";
import Link from "next/link";
import { askHbiPro, confirmProProposal, loadProChat, type ChatLine } from "@/app/pro/chat-actions";
import type { ProProposal as Proposal } from "@/lib/pro-chat";

const starters = ["What offers are open?", "How much have I earned this week?", "Which jobs are still open?"];

/** Floating "Ask HBI" button and panel on every Pro page. You confirm before anything happens. */
export function AskHbiPro() {
  const [open, setOpen] = useState(false);
  const [lines, setLines] = useState<ChatLine[]>([]);
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [pending, start] = useTransition();
  const [proposal, setProposal] = useState<Proposal | null>(null);
  const [outcome, setOutcome] = useState<{ ok: boolean; message: string; href?: string } | null>(null);
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open || loaded) return;
    let live = true;
    loadProChat().then((h) => {
      if (live) {
        setLines(h);
        setLoaded(true);
      }
    });
    return () => {
      live = false;
    };
  }, [open, loaded]);

  useEffect(() => {
    end.current?.scrollIntoView({ block: "end" });
  }, [lines, pending, open]);

  function send(q: string) {
    const question = q.trim();
    if (!question || pending) return;
    setError(null);
    setProposal(null);
    setOutcome(null);
    setText("");
    setLines((l) => [...l, { role: "user", content: question }]);
    start(async () => {
      const r = await askHbiPro(question);
      if (r.ok) {
        setLines((l) => [...l, { role: "assistant", content: r.reply }]);
        setProposal(r.proposal ?? null);
      } else setError(r.error);
    });
  }

  function confirm() {
    if (!proposal || pending) return;
    const p = proposal;
    start(async () => {
      const r = await confirmProProposal(p);
      setOutcome(r);
      setProposal(null);
      if (r.ok) setLines((l) => [...l, { role: "assistant", content: `✓ ${r.message}` }]);
    });
  }

  return (
    <>
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Ask HBI"
          className="glow fixed right-4 bottom-24 z-40 flex h-12 items-center gap-2 rounded-full bg-accent px-4 text-sm font-extrabold text-bg shadow-lg lg:bottom-6 lg:right-6"
        >
          <MessageCircle aria-hidden size={20} /> Ask HBI
        </button>
      )}
      {open && (
        <section
          role="dialog"
          aria-label="Ask HBI"
          className="fixed inset-x-0 bottom-0 z-50 flex h-[80dvh] flex-col rounded-t-3xl border border-border bg-surface shadow-2xl lg:inset-x-auto lg:right-6 lg:bottom-6 lg:h-[560px] lg:w-[400px] lg:rounded-3xl"
        >
          <header className="flex items-center justify-between border-b border-border px-4 py-3">
            <span className="flex flex-col">
              <span className="text-[15px] font-extrabold">Ask HBI</span>
              <span className="text-[11px] text-text-2">Answers from your own offers, jobs and pay. You confirm before anything is sent.</span>
            </span>
            <button type="button" onClick={() => setOpen(false)} aria-label="Close" className="flex size-9 items-center justify-center rounded-full border border-border">
              <X aria-hidden size={18} />
            </button>
          </header>
          <div className="flex flex-1 flex-col gap-2.5 overflow-y-auto px-4 py-3">
            {loaded && lines.length === 0 && (
              <div className="flex flex-col gap-2">
                <p className="text-[13px] text-text-2">Ask about your offers, jobs, tickets or pay.</p>
                {starters.map((s) => (
                  <button key={s} type="button" onClick={() => send(s)} className="rounded-xl border border-border px-3 py-2 text-left text-[13px] font-bold">
                    {s}
                  </button>
                ))}
              </div>
            )}
            {lines.map((m, i) => (
              <div
                key={i}
                className={`max-w-[85%] rounded-2xl px-3 py-2 text-[14px] leading-snug whitespace-pre-wrap ${
                  m.role === "user" ? "self-end bg-accent text-bg" : "self-start border border-border bg-bg/40"
                }`}
              >
                {m.content}
              </div>
            ))}
            {pending && <div className="self-start rounded-2xl border border-border px-3 py-2 text-[13px] text-text-2">Looking it up…</div>}
            {proposal && (
              <div className="flex flex-col gap-2 self-stretch rounded-2xl border border-accent/70 bg-bg/40 p-3">
                <span className="text-[11px] font-extrabold tracking-[0.15em] text-accent">PLEASE CONFIRM</span>
                <span className="text-[14px] leading-snug">{proposal.summary}</span>
                <div className="grid grid-cols-2 gap-2">
                  <button type="button" onClick={confirm} disabled={pending} className="h-10 rounded-xl bg-accent text-[14px] font-extrabold text-bg disabled:opacity-40">
                    Confirm
                  </button>
                  <button type="button" onClick={() => setProposal(null)} disabled={pending} className="h-10 rounded-xl border border-border text-[14px] font-bold">
                    Cancel
                  </button>
                </div>
              </div>
            )}
            {outcome && (
              <div role="status" className={`self-start rounded-2xl border px-3 py-2 text-[13px] ${outcome.ok ? "border-good/50 text-good-text" : "border-warn/60 text-warn"}`}>
                {!outcome.ok && outcome.message}
                {outcome.href && (
                  <Link href={outcome.href} onClick={() => setOpen(false)} className="ml-1 font-extrabold underline">
                    Open it
                  </Link>
                )}
              </div>
            )}
            {error && <div role="alert" className="self-start rounded-2xl border border-warn/60 px-3 py-2 text-[13px] text-warn">{error}</div>}
            <div ref={end} />
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              send(text);
            }}
            className="flex items-center gap-2 border-t border-border p-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]"
          >
            <input
              value={text}
              onChange={(e) => setText(e.target.value)}
              maxLength={1000}
              placeholder="Ask a question"
              aria-label="Your question"
              className="h-11 min-w-0 flex-1 rounded-xl border border-border bg-bg px-3 text-[14px]"
            />
            <button type="submit" disabled={pending || !text.trim()} aria-label="Send" className="flex size-11 items-center justify-center rounded-xl bg-accent text-bg disabled:opacity-40">
              <Send aria-hidden size={18} />
            </button>
          </form>
        </section>
      )}
    </>
  );
}
