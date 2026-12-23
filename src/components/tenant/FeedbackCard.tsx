"use client";

import { useActionState, useState } from "react";
import { giveFeedback, type TenantState } from "@/app/tenant/actions";
import { CardLabel } from "./bits";

/** "How are we doing?" (spec 3.4 item 8): 1 to 5 plus an optional comment. */
export function FeedbackCard() {
  const [state, action, pending] = useActionState<TenantState, FormData>(
    giveFeedback,
    {},
  );
  const [rating, setRating] = useState(0);
  const [again, setAgain] = useState(false);

  if (state.done && !again) {
    return (
      <div className="flex shrink-0 flex-col gap-2.5 rounded-2xl border border-border bg-surface p-4">
        <span className="text-[15px] font-extrabold">{state.done}</span>
        <button
          type="button"
          onClick={() => {
            setAgain(true);
            setRating(0);
          }}
          className="self-start text-[13px] font-bold text-accent"
        >
          Send more feedback
        </button>
      </div>
    );
  }

  return (
    <form
      action={(fd) => {
        setAgain(false);
        action(fd);
      }}
      className="flex shrink-0 flex-col gap-2.5 rounded-2xl border border-border bg-surface p-4"
    >
      <div className="flex flex-col gap-0.5">
        <CardLabel>HOW ARE WE DOING?</CardLabel>
        <span className="text-xs text-text-2">
          We&apos;re always looking for ways to improve. 1 is poor, 5 is great.
        </span>
      </div>
      <div
        role="radiogroup"
        aria-label="Rating, 1 to 5"
        className="grid grid-cols-5 gap-2"
      >
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={rating === n}
            onClick={() => setRating(n)}
            className={`h-11 rounded-xl border text-[15px] font-extrabold ${
              rating === n
                ? "border-text bg-text text-bg"
                : "border-border bg-bg text-text"
            }`}
          >
            {n}
          </button>
        ))}
      </div>
      <input type="hidden" name="rating" value={rating} />
      {rating > 0 && (
        <>
          <label htmlFor="feedback-comment" className="sr-only">
            What could we do better? (optional)
          </label>
          <textarea
            id="feedback-comment"
            name="comment"
            rows={2}
            maxLength={2000}
            placeholder="What could we do better? (optional)"
            className="rounded-xl border border-border bg-bg p-3 text-sm"
          />
          <button
            type="submit"
            disabled={pending}
            className="h-12 rounded-xl bg-text text-[15px] font-extrabold text-bg disabled:opacity-60"
          >
            {pending ? "Sending…" : "Send to HBI"}
          </button>
        </>
      )}
      {state.error && (
        <p role="alert" className="text-sm font-semibold text-warn">
          {state.error}
        </p>
      )}
    </form>
  );
}
