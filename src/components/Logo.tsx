/** The HBI mark: a rounded square with a house, and the B shaped into the doorway. */
export function Logo({ size = 44 }: { size?: number }) {
  return (
    <svg
      role="img"
      aria-label="HBI logo"
      width={size}
      height={size}
      viewBox="0 0 120 120"
      className="shrink-0"
    >
      <rect x="12" y="12" width="96" height="96" rx="24" fill="var(--text)" />
      <path
        d="M34 90 V52 L60 30 L86 52 V90"
        fill="none"
        stroke="var(--bg)"
        strokeWidth="7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="60" cy="62" r="9" fill="var(--accent)" />
      <path d="M55 66 H65 L68 84 H52 Z" fill="var(--accent)" />
    </svg>
  );
}
