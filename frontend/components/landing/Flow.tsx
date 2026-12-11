// Document → chunks → vectors → grounded answer. Pure SVG + CSS, no JS, and the
// animation is subtle (and disabled under prefers-reduced-motion globally).
export function Flow() {
  return (
    <svg viewBox="0 0 640 140" className="h-auto w-full" role="img" aria-label="A document is split into passages, embedded as vectors, and the closest passages are used to write a cited answer.">
      <g stroke="rgb(var(--line))" strokeWidth="1.5" fill="none">
        <path d="M150 70h60M310 70h60M470 70h60" strokeDasharray="4 5" className="[stroke:rgb(var(--accent))] opacity-60" />
      </g>
      {/* document */}
      <g className="animate-drift" style={{ transformBox: "fill-box" }}>
        <rect x="52" y="28" width="76" height="92" rx="6" fill="rgb(var(--surface))" stroke="rgb(var(--line))" strokeWidth="1.5" />
        {[46, 58, 70, 82, 94].map((y, i) => <rect key={y} x="64" y={y} width={i === 4 ? 30 : 52} height="4" rx="2" fill="rgb(var(--muted))" opacity="0.5" />)}
      </g>
      {/* chunks */}
      {[40, 66, 92].map((y, i) => <rect key={y} x="212" y={y} width="96" height="18" rx="4" fill="rgb(var(--raised))" stroke="rgb(var(--line))" style={{ animation: `rise 600ms ${i * 120}ms both` }} />)}
      {/* vectors */}
      {[[372, 100], [400, 52], [428, 84], [452, 46], [446, 104]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r={i === 1 || i === 2 ? 6 : 4} fill={i === 1 || i === 2 ? "rgb(var(--accent))" : "rgb(var(--muted))"} opacity={i === 1 || i === 2 ? 1 : 0.5} />)}
      {/* answer */}
      <rect x="532" y="34" width="84" height="72" rx="8" fill="rgb(var(--accent-soft))" stroke="rgb(var(--accent))" />
      <rect x="544" y="48" width="56" height="4" rx="2" fill="rgb(var(--fg))" opacity="0.7" />
      <rect x="544" y="60" width="44" height="4" rx="2" fill="rgb(var(--fg))" opacity="0.5" />
      <rect x="544" y="82" width="18" height="12" rx="3" fill="rgb(var(--accent))" />
    </svg>
  );
}
