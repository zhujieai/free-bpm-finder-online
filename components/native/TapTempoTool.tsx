"use client";

// Tap tempo: one big pad built for pressing in rhythm, the live tapped BPM
// large beside it, Reset next to the pad. Every press is recorded as a beat
// interval; the readout averages the last presses and updates on every tap.
// The text field takes pasted intervals in milliseconds (the same numbers a
// tap session produces) and updates live while it is typed. No network at
// all. The tool has no observable working state, so the root carries
// data-shipsite-manual-tasks and the start/outcome are tracked in the
// actions themselves.

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Field, ToolFrame } from "@/components/Layout";
import { BeatStrip } from "@/components/site/BeatMark";
import { formatMessage, type UiStrings } from "@/lib/ui-strings";
import { track } from "@/lib/shipsite-events";

function parseIntervals(text: string): number[] {
  const matches = text.match(/\d+(?:\.\d+)?/g);
  if (!matches) return [];
  return matches.map(Number).filter((ms) => ms >= 50 && ms <= 5000);
}

export default function TapTempoTool({ t }: { t: UiStrings }) {
  // The readout starts empty: nothing stands in for a result before the
  // visitor has tapped (or pasted) anything.
  const [intervals, setIntervals] = useState<number[]>([]);
  const [paste, setPaste] = useState("");
  const [pasteNote, setPasteNote] = useState<string | null>(null);
  const [fromFinder, setFromFinder] = useState<number | null>(null);
  const intervalsRef = useRef<number[]>(intervals);
  const lastTapRef = useRef<number | null>(null);
  const startedRef = useRef(false);
  const completedRef = useRef(false);

  useEffect(() => {
    const raw = new URLSearchParams(window.location.search).get("bpm");
    if (raw) {
      const value = Number(raw);
      if (Number.isFinite(value) && value > 0) setFromFinder(value);
    }
  }, []);

  const bpm = useMemo(() => {
    const last = intervals.slice(-12);
    if (!last.length) return null;
    const sum = last.reduce((total, ms) => total + ms, 0);
    return (60000 * last.length) / sum;
  }, [intervals]);

  const tap = useCallback(() => {
    const now = performance.now();
    const previous = lastTapRef.current;
    lastTapRef.current = now;
    if (!startedRef.current) {
      startedRef.current = true;
      completedRef.current = false;
      track("task_start");
    }
    if (previous !== null) {
      const gap = now - previous;
      if (gap >= 50 && gap <= 5000) {
        const next = [...intervalsRef.current, gap];
        intervalsRef.current = next;
        setIntervals(next);
        if (next.length >= 4 && !completedRef.current) {
          completedRef.current = true;
          track("task_complete");
        }
      }
    }
  }, []);

  const applyPaste = useCallback(
    (text: string) => {
      setPaste(text);
      const parsed = parseIntervals(text);
      if (text.trim() && parsed.length < 2) {
        // One interval is not a tempo: a stray digit in pasted prose (the
        // real-fixture case) must never read as a confident BPM. Named note,
        // previous result untouched.
        setPasteNote(parsed.length ? t.tapNeedMore : t.tapNoIntervals);
        return;
      }
      setPasteNote(null);
      intervalsRef.current = parsed;
      setIntervals(parsed);
      lastTapRef.current = null;
      // One start and one final outcome per paste session, not per keystroke:
      // the start fires when intervals first exist, the outcome once four land
      // (the same rule the taps use).
      if (parsed.length && !startedRef.current) {
        startedRef.current = true;
        completedRef.current = false;
        track("task_start");
      }
      if (parsed.length >= 4 && !completedRef.current) {
        completedRef.current = true;
        track("task_complete");
      }
    },
    [t.tapNeedMore, t.tapNoIntervals],
  );

  // The marked sample: real beat intervals from the bundled public-domain
  // recording, fed through the same paste path a visitor's text takes.
  const sampleItemUrl =
    "https://archive.org/details/78_ja-da-ja-da-ja-da-jing-jing-jing_d-bud-bernie-bob-carleton_gbia0527037a";
  const useSampleTap = useCallback(() => {
    applyPaste(t.tapSampleIntervals);
  }, [applyPaste, t.tapSampleIntervals]);

  const reset = useCallback(() => {
    lastTapRef.current = null;
    intervalsRef.current = [];
    setIntervals([]);
    setPaste("");
    startedRef.current = false;
    completedRef.current = false;
    setPasteNote(null);
  }, []);

  // Mutually exclusive states: idle (nothing answered yet) · result (an
  // answer is on screen — a tempo, or the named note when the paste read
  // holds none). Nothing in this tool fails: a paste without a tempo gets
  // a named note where the tempo lands, so there is no error state.
  const state: "idle" | "result" = intervals.length || pasteNote ? "result" : "idle";

  const input = (
    <div className="ss-tap-inputs">
      <button
        type="button"
        className="ss-tap-pad"
        data-jtbd-action="tap"
        onPointerDown={(event) => {
          event.preventDefault();
          tap();
        }}
        onKeyDown={(event) => {
          if (event.key === " " || event.key === "Enter") {
            event.preventDefault();
            tap();
          }
        }}
      >
        <span className="ss-tap-pad-word">{t.tapPadVerb}</span>
        <span className="ss-tap-pad-hint">{t.tapPadHint}</span>
      </button>
      <Field label={t.tapPasteLabel} htmlFor="tap-paste">
        <input
          id="tap-paste"
          name="taps"
          type="text"
          className="ss-input ss-numerals"
          inputMode="decimal"
          autoComplete="off"
          value={paste}
          onChange={(event) => applyPaste(event.target.value)}
          placeholder={t.tapPastePlaceholder}
          data-tool-input="taps"
          aria-describedby="tap-paste-note"
        />
      </Field>
      <p id="tap-paste-note" className="ss-hint" aria-live="polite">
        {pasteNote && intervals.length === 0 ? t.tapSettle : pasteNote ?? t.tapSettle}
      </p>
      <div className="ss-example-row">
        <button type="button" className="ss-secondary" data-shipsite-example data-shipsite-sample onClick={useSampleTap}>
          {t.tapSampleLabel}
        </button>
        <p className="ss-example-credit" data-shipsite-example-credit>
          {t.tapSampleCreditBefore}
          <a href={sampleItemUrl} target="_blank" rel="noopener noreferrer">{t.archiveCreditLink}</a>
          {t.sampleCreditAfter}
        </p>
      </div>
    </div>
  );

  const result = (
    <div className="ss-tap-readout" data-tool-output>
      {bpm === null && pasteNote ? (
        // The paste was read but holds no tempo: the note is the answer,
        // shown where the tempo lands, with no number claimed in its place.
        <p className="ss-tap-answer" aria-live="polite">{pasteNote}</p>
      ) : (
        <>
          <p className="ss-readout-label">{t.tappedBpm}</p>
          <p className="ss-result-num">
            {bpm === null ? t.dashValue : bpm.toFixed(1)}
            <span className="ss-result-unit">{t.bpmLabel}</span>
          </p>
          <BeatStrip bpm={bpm === null ? null : Math.round(bpm * 10) / 10} ariaLabel={t.beatStripAriaFour} />
          <p className="ss-tap-meta">
            {formatMessage(t.tapsCount, { n: intervals.length })} — {t.tapAverage}
          </p>
        </>
      )}
      {fromFinder !== null ? (
        <p className="ss-tap-from">
          {t.tapFromFinder} {fromFinder.toFixed(1)} {t.bpmLabel}
        </p>
      ) : null}
      <div className="ss-result-actions">
        <button
          type="button"
          className="ss-secondary"
          aria-disabled={intervals.length ? undefined : "true"}
          onClick={() => {
            if (intervalsRef.current.length) reset();
          }}
        >
          {t.tapReset}
        </button>
      </div>
    </div>
  );

  return (
    <div
      data-capability="tap-tempo"
      data-operation="tool-spec"
      data-state={state}
      data-shipsite-manual-tasks
    >
      <ToolFrame id="tool" label={t.tapToolLabel} input={input} result={result} state={state} />
    </div>
  );
}
