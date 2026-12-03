const dotLetters = {
  G: ["01110", "10001", "10000", "10111", "10001", "10001", "01110"],
  S: ["01111", "10000", "10000", "01110", "00001", "00001", "11110"],
  a: ["00000", "00000", "01110", "00001", "01111", "10001", "01111"],
  v: ["00000", "00000", "10001", "10001", "10001", "01010", "00100"],
  i: ["00100", "00000", "01100", "00100", "00100", "00100", "01110"],
  n: ["00000", "00000", "10110", "11001", "10001", "10001", "10001"],
  o: ["00000", "00000", "01110", "10001", "10001", "10001", "01110"],
  r: ["00000", "00000", "10110", "11001", "10000", "10000", "10000"],
  e: ["00000", "00000", "01110", "10001", "11111", "10000", "01111"],
  s: ["00000", "00000", "01111", "10000", "01110", "00001", "11110"],
};

type DotLetter = keyof typeof dotLetters;

function DotGlyph({ letter, position }: { letter: DotLetter; position: number }) {
  return dotLetters[letter].flatMap((row, y) => [...row].map((dot, x) => dot === "1" ?
    <circle key={`${x}-${y}`} cx={3 + (position * 6 + x) * 3.4} cy={3 + y * 3.4} r="1.1"
      fill={letter === "G" && y === 3 && x === 4 ? "var(--folio-accent)" : "currentColor"} /> : null));
}

export function DotMonogram() {
  return <svg viewBox="0 0 40 26" className="h-4 w-6" aria-hidden="true">
    <DotGlyph letter="G" position={0} />
    <DotGlyph letter="S" position={1} />
  </svg>;
}

export function ExpandableDotMonogram() {
  return <span className="folio-home-wordmark" aria-hidden="true">
    <svg viewBox="0 0 244 26" width="146.4" height="16">
      <DotGlyph letter="G" position={0} />
      <g className="folio-home-wordmark-s"><DotGlyph letter="S" position={1} /></g>
      <g className="folio-home-wordmark-letters">
        {(["a", "v", "i", "n"] as const).map((letter, index) =>
          <DotGlyph key={letter} letter={letter} position={index + 1} />)}
        {(["o", "a", "r", "e", "s"] as const).map((letter, index) =>
          <DotGlyph key={letter} letter={letter} position={index + 7} />)}
      </g>
    </svg>
  </span>;
}

