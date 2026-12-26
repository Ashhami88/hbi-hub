"use client";

import { THEME_KEY } from "@/lib/boot-script";

/**
 * Light / dark switch for every header: a glowing moon in dark mode, a sun in
 * light mode, in the corner. Both icons are rendered and CSS shows the right
 * one, so the page never flickers. 44px tap area (DESIGN.md).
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
      aria-label="Switch between light and dark mode"
      className="group flex size-11 items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-accent"
    >
      <svg className="when-light" width="40" height="40" viewBox="0 0 54 54" aria-hidden="true">
        <g className="sun-halo">
          <circle cx="27" cy="27" r="24" fill="#f6d77a" opacity="0.28" />
          <circle cx="27" cy="27" r="18" fill="#f6d77a" opacity="0.38" />
        </g>
        <g stroke="#c9962a" strokeWidth="2" strokeLinecap="round">
          <line x1="27" y1="4" x2="27" y2="9" /><line x1="27" y1="45" x2="27" y2="50" />
          <line x1="4" y1="27" x2="9" y2="27" /><line x1="45" y1="27" x2="50" y2="27" />
          <line x1="10.7" y1="10.7" x2="14.2" y2="14.2" /><line x1="39.8" y1="39.8" x2="43.3" y2="43.3" />
          <line x1="10.7" y1="43.3" x2="14.2" y2="39.8" /><line x1="39.8" y1="14.2" x2="43.3" y2="10.7" />
        </g>
        <circle cx="27" cy="27" r="10" fill="#e8b84a" stroke="#c9962a" strokeWidth="1.5" />
      </svg>
      <svg className="when-dark" width="40" height="40" viewBox="0 0 54 54" aria-hidden="true">
        <g className="moon-halo">
          <circle cx="27" cy="27" r="26" fill="#e8b84a" opacity="0.1" />
          <circle cx="27" cy="27" r="21" fill="#e8b84a" opacity="0.16" />
          <circle cx="27" cy="27" r="16" fill="#f3e3b0" opacity="0.22" />
        </g>
        <path d="M33 14a14 14 0 1 0 7 25 11.5 11.5 0 0 1-7-25z" fill="#f6ecc8" />
      </svg>
    </button>
  );
}
