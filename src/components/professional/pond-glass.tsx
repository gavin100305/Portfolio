import { useState, type MouseEvent } from "react";

type Impact = { x: number; y: number; seed: number };

// Each new impact keeps its own fracture pattern through subsequent renders.
function fracture({ x, y, seed }: Impact, index: number) {
  let state = seed;
  const random = () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
  const rays = 8 + index * 3;
  const paths = [];
  const phase = random() * Math.PI;
  for (let i = 0; i < rays; i++) {
    const angle = phase + (i + random() * .64) * Math.PI * 2 / rays;
    const reach = (85 + index * 108) * (.32 + random());
    const points = [`M${x} ${y}`];
    const branches = [];
    let px = x, py = y;
    for (let j = 0; j < 13; j++) {
      const direction = angle + (random() - .5) * .78;
      const step = reach * (.025 + j * .009);
      px += step * Math.cos(direction);
      py += step * Math.sin(direction);
      points.push(`L${px} ${py}`);
      if (random() < .22) {
        const fork = direction + (random() < .5 ? -1 : 1) * (.4 + random());
        branches.push(`M${px} ${py}l${step * Math.cos(fork)} ${step * Math.sin(fork)}l${step * Math.cos(fork + .45)} ${step * Math.sin(fork + .45)}`);
      }
    }
    paths.push(<path key={i} pathLength="1" d={points.join("") + branches.join("")}
      strokeWidth={.42 + random() * .75} style={{ animationDelay: `${random() * 48}ms` }} />);
  }
  return <g key={index}>{paths}</g>;
}

export function PondGlass({ stage, hit }: {
  stage: "intact" | "cracked" | "fractured" | "broken" | "repairing";
  hit: () => void;
}) {
  const [impacts, setImpacts] = useState<Impact[]>([]);
  const open = stage === "broken" || stage === "repairing";
  function strike(event: MouseEvent<HTMLButtonElement>) {
    if (open) return;
    const bounds = event.currentTarget.getBoundingClientRect();
    const x = event.detail ? (event.clientX - bounds.left) / bounds.width : .5;
    const y = event.detail ? (event.clientY - bounds.top) / bounds.height : .5;
    event.currentTarget.style.setProperty("--impact-x", `${100 * x}%`);
    event.currentTarget.style.setProperty("--impact-y", `${100 * y}%`);
    const impact = { x: x * 700, y: y * 394, seed: Math.floor(Math.random() * 4294967296) };
    setImpacts(previous => stage === "intact" ? [impact] : [...previous, impact]);
    hit();
  }
  return <button type="button" className="pond-pane" onClick={strike} disabled={open}
    aria-label="Tap the pond glass">
    <svg viewBox="0 0 700 394" preserveAspectRatio="none" aria-hidden="true">
      {stage !== "intact" && impacts.map(fracture)}
    </svg>
  </button>;
}
