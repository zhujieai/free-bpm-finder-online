// The site's signature mark: the four-beat bar with its amber downbeat.
// The same four bars are the logo (public/brand/logo.svg), the drop well's
// mark (quiet variant) and, drawn live from the tool's own output, the beat
// strip on the result card. One object, one graphic language.

export function BeatMark({ size = 44, quiet = false, className }: { size?: number; quiet?: boolean; className?: string }) {
  const rest = quiet ? "#9FB0CC" : "#E8EDF6";
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      <rect x="8" y="12" width="9" height="40" rx="4" fill="#FFB43A" />
      <rect x="23" y="20" width="9" height="24" rx="4" fill={rest} />
      <rect x="38" y="16" width="9" height="32" rx="4" fill={rest} />
      <rect x="53" y="22" width="9" height="20" rx="4" fill={rest} />
    </svg>
  );
}

/** The live beat strip: blocks whose inner bars pulse at `bpm`, the
 *  downbeat amber. `beats` follows the visitor's meter choice (4/4 or 3/4).
 *  Rendered only when the tool has a real tempo. */
export function BeatStrip({ bpm, live = true, ariaLabel, beats = 4 }: { bpm: number | null; live?: boolean; ariaLabel: string; beats?: 3 | 4 }) {
  if (!bpm) return null;
  const beat = (60 / bpm).toFixed(3);
  return (
    <div className={`beat-strip${live ? " is-live" : ""}`} role="img" aria-label={ariaLabel} data-beats={beats} style={{ ["--beat" as string]: `${beat}s` }}>
      {Array.from({ length: beats }, (_, index) => (
        <span key={index} className={`beat${index === 0 ? " down" : ""}`}><i /></span>
      ))}
    </div>
  );
}
