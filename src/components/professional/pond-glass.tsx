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
      const split = random() * 85;
      return <g key={i}>
        {facets}
        <path className="fracture" pathLength="1" d={`M${points.slice(0,end).join("L")}`}
          strokeWidth={.35 + random() * .68} style={{ animationDelay: `${random() * 55}ms` }} />
        <path className="fracture" pathLength="1" d={cross + branch} strokeWidth=".42" opacity=".78" />
        {index === 2 && <g transform={`translate(${x} ${y})`}>
          <g className="glass-fragment" style={{
            animationDelay: `${split + 115}ms`,
            "--shard-x": `${Math.cos(angle) * 95}px`,
            "--shard-y": `${Math.sin(angle) * 90}px`,
            "--shard-turn": `${Math.cos(angle) * 76}deg`,
          } as React.CSSProperties}>
            <path transform={`translate(${-x} ${-y})`} d={`M${points[1]}L${points[6]} ${next[4]}Z`}
              fill="#e0faff44" strokeWidth=".65" />
          </g>
        </g>}
      </g>;
    })}
  </g>;
}

export function PondGlass({ stage, hit }: {
  stage: "intact" | "cracked" | "fractured" | "broken" | "repairing";
  hit: () => void;
}) {
  const [impacts, setImpacts] = useState<Impact[]>([]);
  const cracks = useMemo(() => impacts.map(fracture), [impacts]);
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
      {stage !== "intact" && cracks}
    </svg>
  </button>;
}
