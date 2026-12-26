/** Decorative night skyline for the sign-in background. */
export function Skyline() {
  const b = [
    [0, 40, 22], [24, 60, 18], [44, 32, 16], [62, 52, 20], [84, 70, 16],
    [102, 44, 22], [126, 58, 14], [142, 36, 20], [164, 62, 18], [184, 48, 16],
    [202, 72, 20], [224, 40, 18], [244, 56, 20], [266, 34, 14], [282, 50, 18],
    [302, 64, 22], [326, 42, 16], [344, 56, 20], [366, 38, 24],
  ];
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 390 80"
      preserveAspectRatio="none"
      className="h-20 w-full"
    >
      {b.map(([x, h, w], i) => (
        <g key={i}>
          <rect x={x} y={80 - h} width={w} height={h} fill="#0b1220" />
          {Array.from({ length: Math.floor(h / 9) }).map((_, r) =>
            (i + r) % 3 === 0 ? null : (
              <rect
                key={r}
                x={x + 4 + ((r * 5) % Math.max(w - 8, 4))}
                y={80 - h + 5 + r * 9}
                width="2.5"
                height="3"
                fill="var(--accent)"
                opacity="0.75"
              />
            ),
          )}
        </g>
      ))}
    </svg>
  );
}
