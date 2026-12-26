/** Decorative night skyline: three depth layers, a horizon glow and softly twinkling lights. */
type Row = [number, number, number];

const far: Row[] = [
  [0, 52, 26], [28, 70, 20], [50, 46, 24], [76, 78, 18], [96, 58, 26], [124, 44, 20],
  [146, 74, 22], [170, 56, 18], [190, 66, 26], [218, 48, 20], [240, 80, 18], [260, 54, 24],
  [286, 62, 20], [308, 46, 26], [336, 72, 18], [356, 50, 34],
];
const mid: Row[] = [
  [0, 40, 22], [24, 60, 18], [44, 32, 16], [62, 52, 20], [84, 70, 16], [102, 44, 22],
  [126, 58, 14], [142, 36, 20], [164, 62, 18], [184, 48, 16], [202, 72, 20], [224, 40, 18],
  [244, 56, 20], [266, 34, 14], [282, 50, 18], [302, 64, 22], [326, 42, 16], [344, 56, 20],
  [366, 38, 24],
];
const near: Row[] = [
  [0, 24, 34], [40, 30, 26], [90, 22, 40], [150, 28, 30], [215, 20, 44], [280, 30, 28],
  [330, 22, 60],
];

function Layer({
  rows,
  fill,
  lights,
  seed,
}: {
  rows: Row[];
  fill: string;
  lights: number;
  seed: number;
}) {
  return (
    <g>
      {rows.map(([x, h, w], i) => (
        <g key={i}>
          <rect x={x} y={90 - h} width={w} height={h} fill={fill} />
          {Array.from({ length: Math.floor(h / 8) }).map((_, r) => {
            const k = (i * 7 + r * 3 + seed) % 11;
            if (k > lights) return null;
            const cx = x + 3 + ((r * 5 + i * 3) % Math.max(w - 6, 4));
            const slow = k % 3;
            return (
              <rect
                key={r}
                x={cx}
                y={90 - h + 4 + r * 8}
                width="2"
                height="2.5"
                fill="var(--accent)"
                className={`cl cl-${slow}`}
                style={{ animationDelay: `${((i * 13 + r * 7 + seed) % 9) * 0.7}s` }}
              />
            );
          })}
        </g>
      ))}
    </g>
  );
}

export function Skyline() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 390 90"
      preserveAspectRatio="none"
      className="h-24 w-full"
    >
      <defs>
        <linearGradient id="horizon" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#e8b84a" stopOpacity="0" />
          <stop offset="1" stopColor="#e8b84a" stopOpacity="0.22" />
        </linearGradient>
      </defs>
      <rect x="0" y="30" width="390" height="60" fill="url(#horizon)" />
      <Layer rows={far} fill="#16233f" lights={3} seed={2} />
      <Layer rows={mid} fill="#0d1628" lights={5} seed={5} />
      <Layer rows={near} fill="#060a12" lights={2} seed={9} />
      <rect x="0" y="88" width="390" height="2" fill="var(--accent)" opacity="0.35" />
    </svg>
  );
}
