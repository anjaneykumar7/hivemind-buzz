/** Decorative honeycomb with a live player count in the middle. */
const R = 26;
const W = R * Math.sqrt(3);

const hexPoints = (x: number, y: number) =>
  [0, 1, 2, 3, 4, 5]
    .map((a) => {
      const t = (Math.PI / 180) * (60 * a - 30);
      return `${(x + R * 0.92 * Math.cos(t)).toFixed(1)},${(y + R * 0.92 * Math.sin(t)).toFixed(1)}`;
    })
    .join(' ');

const CELLS = Array.from({ length: 32 }, (_, i) => {
  const row = Math.floor(i / 8);
  const col = i % 8;
  return {
    id: i,
    x: 24 + col * W + (row % 2 ? W / 2 : 0),
    y: 30 + row * R * 1.5,
    lit: (col * 7 + row * 3) % 5 < 3,
  };
});

export const Hive = ({ count, label }: { count: number; label: string }) => (
  <svg className="hive" viewBox="0 0 400 190" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    {CELLS.map((c) => (
      <polygon
        key={c.id}
        className={c.lit ? 'cell-lit' : 'cell-dim'}
        style={{ animationDelay: `${(c.id % 7) * 0.4}s` }}
        points={hexPoints(c.x, c.y)}
      />
    ))}
    <rect x="96" y="62" width="208" height="66" rx="16" className="hive-plate" />
    <text x="200" y="98" textAnchor="middle" className="hive-count">
      {count.toLocaleString()}
    </text>
    <text x="200" y="118" textAnchor="middle" className="hive-label">
      {label}
    </text>
  </svg>
);
