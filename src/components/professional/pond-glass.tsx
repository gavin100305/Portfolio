import { useMemo, useState, type MouseEvent } from "react";

type Impact = { x: number; y: number; seed: number };

// Neighbouring radial fractures share vertices where the glass separates.
function fracture({ x, y, seed }: Impact, index: number) {
  let state = seed;
  const random = () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
  const count = 11 + index * 3;
  const phase = random() * Math.PI;
  const scale = [1, 1.65, 3.1][index];
  const rays = Array.from({ length: count }, (_, i) => {
    const angle = phase + (i + random() * .65) * Math.PI * 2 / count;
    const reach = .45 + random() * .85;
    const points = [`${x},${y}`];
    let px = x, py = y;
    for (const span of [3, 4, 7, 10, 14, 20, 25, 36, 52]) {
      const direction = angle + (random() - .5) * .44;
      const step = span * reach * (1 + (scale - 1) * Math.min(1, span / 16));
      px += Math.cos(direction) * step;
      py += Math.sin(direction) * step;
      points.push(`${px.toFixed(2)},${py.toFixed(2)}`);
    }
    return { angle, points };
  });
  return <g key={index}>
    {rays.map(({ angle, points }, i) => {
      const next = rays[(i + 1) % count].points;
      const facets = [];
      let cross = "";
      for (let j = 1; j < 8; j++) {
        if (j > 1 && random() > .82 - j * .093) continue;
        const end = j + (random() > .73 ? 1 : 0);
        cross += `M${points[j]}L${next[end]}`;
        const outline = `M${points[j - 1]}L${points[j]} ${next[end]} ${next[j - 1]}Z`;
        facets.push(<path key={j} d={outline} fill="#dffaff" stroke="none"
          opacity={(j < 2 ? .68 : .22) * random() / Math.sqrt(j)} />);
      }
      const fork = angle + (random() < .5 ? -.55 : .55);
      const branch = `M${points[5]}l${Math.cos(fork)*11} ${Math.sin(fork)*11}l${Math.cos(fork+.25)*18} ${Math.sin(fork+.25)*18}`;
      const end = random() < .4 ? 6 : points.length;
      return <g key={i}>
        {facets}
        <path className="fracture" pathLength="1" d={`M${points.slice(0,end).join("L")}`}
          strokeWidth={.35 + random() * .68} style={{ animationDelay: `${random() * 55}ms` }} />
        <path className="fracture" pathLength="1" d={cross + branch} strokeWidth=".42" opacity=".78" />
      </g>;
    })}
  </g>;
}

type Point = [number, number];

// Include all four corners so the outermost fragments cover the whole pane.
function paneFragments({ x, y, seed }: Impact) {
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const corners: Point[] = [[0, 0], [700, 0], [700, 394], [0, 394]];
  const spokes: Point[][] = [];
  corners.forEach(([left, top], edge) => {
    const [right, bottom] = corners[(edge + 1) % 4];
    const count = edge % 2 ? 5 : 8;
    for (let i = 0; i < count; i++) {
      const t = (i + (i ? random() * .65 : 0)) / count;
      const dx = left + (right - left) * t - x;
      const dy = top + (bottom - top) * t - y;
      const steps = [0, .04 + random() * .08, .2 + random() * .14, .46 + random() * .18, .74 + random() * .12, 1];
      spokes.push(steps.map(r => [x + dx * r, y + dy * r]));
    }
  });
  const shards = [];
  for (const [i, spoke] of spokes.entries()) {
    const adjacent = spokes[(i + 1) % spokes.length];
    for (let j = 1; j < spoke.length; j++) {
      const points = [spoke[j - 1], spoke[j], adjacent[j], adjacent[j - 1]];
      const cx = (spoke[j][0] + adjacent[j - 1][0]) / 2;
      const cy = (spoke[j][1] + adjacent[j - 1][1]) / 2;
      const distance = Math.hypot(cx - x, cy - y);
      const speed = (45 + random() * 105) / Math.max(1, distance);
      shards.push(<polygon key={i + "-" + j} points={points.join(" ")}
        fill={random() > .5 ? "#bdedff" : "#ffffff"} fillOpacity={.045 + random() * .14}
        strokeWidth={.45 + random() * .6} style={{
          "--split": `${80 + distance * .43 + random() * 80}ms`,
          "--join": `${180 + cx * 2.6 + random() * 160}ms`,
          "--dx": `${(cx - x) * speed}px`,
          "--dy": `${(cy - y) * speed}px`,
          "--spin": `${random() * 160 - 80}deg`,
        } as React.CSSProperties} />);
    }
  }
  return shards;
}

export function ArtworkHint({ label }: { label: string }) {
  const [spot, setSpot] = useState(0);
  function move() {
    const count = matchMedia("(min-width: 1200px)").matches ? 6 : 4;
    setSpot(previous => (previous + 1 + Math.floor(Math.random() * (count - 1))) % count);
  }
  return <span key={spot} className="pond-note" data-spot={spot}
    onAnimationEnd={event => { if (event.target === event.currentTarget) move(); }}>
    <svg viewBox="0 0 46 32" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true">
      <path pathLength="1" d="M43 27Q11 34 6 4M2 13L6 3L15 10" />
    </svg>
    {label}
  </span>;
}

export function PondGlass({ stage, hit }: {
  stage: "intact" | "cracked" | "fractured" | "broken" | "repairing";
  hit: () => void;
}) {
  const [impacts, setImpacts] = useState<Impact[]>([]);
  const cracks = useMemo(() => impacts.map(fracture), [impacts]);
  const shards = useMemo(() => impacts.length === 3 ? paneFragments(impacts[2]) : null, [impacts]);
  const open = stage === "broken" || stage === "repairing";
  function strike(event: MouseEvent<HTMLButtonElement>) {
    if (open) return;
    const bounds = event.currentTarget.getBoundingClientRect();
    const x = event.detail ? (event.clientX - bounds.left) / bounds.width : .5;
    const y = event.detail ? (event.clientY - bounds.top) / bounds.height : .5;
    event.currentTarget.style.setProperty("--impact-x", `${100 * x}%`);
    const impact = { x: x * 700, y: y * 394, seed: Math.floor(Math.random() * 4294967296) };
    setImpacts(previous => stage === "intact" ? [impact] : [...previous, impact]);
    hit();
  }
  return <button type="button" className="pond-pane" onClick={strike} disabled={open}
    aria-label="Tap the pond glass">
    <svg viewBox="0 0 700 394" preserveAspectRatio="none" aria-hidden="true">
      {stage !== "intact" && stage !== "repairing" && <g className="pond-cracks">{cracks}</g>}
      {open && <g className="pond-fragments">{shards}</g>}
    </svg>
  </button>;
}
