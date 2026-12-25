const NOTES = [
  { d: "M15 34V7l21-5v26", heads: [[9, 35], [30, 29]], bar: "M15 14l21-5" },
  { d: "M17 34V4c1 8 13 8 11 19", heads: [[11, 35]], bar: "" },
  { d: "M15 34V8l21-5v26", heads: [[9, 35], [30, 30]], bar: "" },
];

/** Inked notes that float up out of her headphones. Place inside <Scene>. */
const MusicNotes = () => (
  <div className="notes" aria-hidden="true">
    {Array.from({ length: 6 }, (_, i) => {
      const n = NOTES[i % 3];
      return (
        <svg key={i} viewBox="-3 -4 48 50" className={`note note-${i % 2 ? "cyan" : "pink"}`} style={{ "--i": i, "--dx": `${[60, 150, 20, 190, 100, -10][i]}%`, "--size": [1, 0.72, 0.85, 0.6, 1.1, 0.7][i] } as React.CSSProperties}>
          {["note-ink", "note-fill"].map(cls => (
            <g key={cls} className={cls}>
              <path d={n.d} fill="none" /><path d={n.bar} fill="none" />
              {n.heads.map(([x, y]) => <ellipse key={x} cx={x} cy={y} rx="7" ry="5" transform={`rotate(-20 ${x} ${y})`} />)}
            </g>
          ))}
        </svg>
      );
    })}
  </div>
);

export default MusicNotes;
