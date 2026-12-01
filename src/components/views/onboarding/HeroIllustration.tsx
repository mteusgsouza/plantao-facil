/** Ilustração em SVG: calendário com sol (diurno) e lua (noturno). */
export function HeroIllustration({ className }: { className?: string }) {
  const cells = Array.from({ length: 21 }, (_, i) => i);
  const day = new Set([0, 2, 4, 7, 9, 11, 14, 16, 18]);
  const night = new Set([1, 3, 5, 8, 10, 12, 15, 17, 19]);
  return (
    <svg viewBox="0 0 320 300" role="img" aria-label="Calendário com plantões diurnos e noturnos" className={className}>
      <circle cx="70" cy="58" r="30" className="fill-day" opacity=".95" />
      {Array.from({ length: 8 }, (_, i) => {
        const a = (i * Math.PI) / 4;
        return (
          <line
            key={i}
            x1={70 + Math.cos(a) * 38}
            y1={58 + Math.sin(a) * 38}
            x2={70 + Math.cos(a) * 48}
            y2={58 + Math.sin(a) * 48}
            className="stroke-day"
            strokeWidth="5"
            strokeLinecap="round"
          />
        );
      })}
      <path d="M262 30a34 34 0 1 0 28 56a28 28 0 0 1-28-56z" className="fill-night" />
      <circle cx="232" cy="26" r="2.5" className="fill-night" />
      <circle cx="300" cy="110" r="2" className="fill-night" />
      <circle cx="214" cy="62" r="2" className="fill-night" />
      <g transform="translate(36 100)">
        <rect width="248" height="176" rx="20" className="fill-card stroke-border" strokeWidth="2" />
        <path d="M0 40h248V20A20 20 0 0 0 228 0H20A20 20 0 0 0 0 20z" className="fill-primary" />
        <rect x="46" y="-8" width="8" height="20" rx="4" className="fill-foreground" opacity=".7" />
        <rect x="194" y="-8" width="8" height="20" rx="4" className="fill-foreground" opacity=".7" />
        {cells.map((i) => {
          const x = 16 + (i % 7) * 31;
          const y = 54 + Math.floor(i / 7) * 39;
          const kind = day.has(i) ? 'day' : night.has(i) ? 'night' : null;
          return (
            <rect
              key={i}
              x={x}
              y={y}
              width="26"
              height="32"
              rx="8"
              className={
                kind === 'day'
                  ? 'fill-day-soft stroke-day'
                  : kind === 'night'
                    ? 'fill-night-soft stroke-night'
                    : 'fill-muted'
              }
              strokeWidth={kind ? 1.5 : 0}
            />
          );
        })}
        {cells.map((i) => {
          const x = 16 + (i % 7) * 31 + 13;
          const y = 54 + Math.floor(i / 7) * 39 + 16;
          if (day.has(i)) return <circle key={i} cx={x} cy={y} r="5" className="fill-day" />;
          if (night.has(i))
            return <path key={i} d={`M${x + 1} ${y - 6}a6 6 0 1 0 5 9a5 5 0 0 1-5-9z`} className="fill-night" />;
          return null;
        })}
      </g>
    </svg>
  );
}
