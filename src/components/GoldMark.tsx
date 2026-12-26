/** The gold skyline-building mark used on the sign-in screen. */
export function GoldMark({ width = 150 }: { width?: number }) {
  return (
    <svg
      role="img"
      aria-label="HBI logo"
      width={width}
      viewBox="0 0 160 90"
      fill="none"
      stroke="var(--accent)"
      strokeWidth="3"
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      <path d="M8 84 H152" />
      <path d="M32 84 V50 L50 38 V84" />
      <path d="M50 84 V20 L80 6 L110 20 V84" />
      <path d="M110 84 V46 L128 56 V84" />
      <path d="M66 84 V34 M80 84 V12 M94 84 V34" />
    </svg>
  );
}
