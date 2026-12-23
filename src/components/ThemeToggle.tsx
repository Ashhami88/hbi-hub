"use client";

import { THEME_KEY } from "@/lib/boot-script";

/**
 * Light / dark switch for the header. The label names the mode you would
 * switch to ("Light mode" while dark), as in the prototype. Both labels are
 * rendered and CSS shows the right one, so the page never flickers.
 * The visible pill is 32px tall like the prototype, inside a 44px tap area
 * (DESIGN.md: tap targets at least 44 pt).
 */
export function ThemeToggle() {
  function flip() {
    const root = document.documentElement;
    const next = root.dataset.theme === "light" ? "dark" : "light";
    root.dataset.theme = next;
    try {
      localStorage.setItem(THEME_KEY, next);
    } catch {
      // Private browsing can block storage; the switch still works for this visit.
    }
  }

  return (
    <button
      type="button"
      onClick={flip}
      className="group flex min-h-11 items-center"
    >
      <span className="flex h-8 items-center whitespace-nowrap rounded-full border border-border bg-surface px-3 text-xs font-bold group-focus-visible:outline-2 group-focus-visible:outline-accent">
        <span className="when-dark">Light mode</span>
        <span className="when-light">Dark mode</span>
      </span>
    </button>
  );
}
