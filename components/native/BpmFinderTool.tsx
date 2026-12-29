"use client";

// The BPM & key finder. Files are dropped or picked, decoded with the Web
// Audio API and analyzed one at a time on the visitor's device — tempo to one
// decimal, key + Camelot, an honest confidence note and half/double
// alternatives per file, plus a CSV export of every result. Nothing uploads.
// The result column renders exactly one of: working, success, error — never
// two at once, and nothing before the first file runs.
//
// Selling is closed (free-first launch): if a queue runs longer than 15 s the
// tool shows the wait offer once, softly — a waitlist card naming what the
// planned Pro tier will add (the pricing contract's numbers), no price and no
// buy control (data-shipsite-wait-offer="waitlist").

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import { Dropzone, ToolFrame } from "@/components/Layout";
import { BeatMark, BeatStrip } from "@/components/site/BeatMark";
import { AnalyzeError, analyzeFile } from "@/lib/audio/bpm-engine";
import type { AnalyzeResult, Stage } from "@/lib/audio/bpm-engine";
import { formatMessage, type UiStrings } from "@/lib/ui-strings";
import { track } from "@/lib/shipsite-events";

const WAIT_MS = 15000;

type ItemState = "queued" | "working" | "done" | "error";
type ErrorCode = "unsupported_format" | "decode_failed";
type Scale = "half" | "full" | "double";
type ToolState = "idle" | "working" | "success" | "error";

type Item = {
  id: number;
  file: File;
  name: string;
  size: number;
  state: ItemState;
  progress: number;
  stage: Stage | null;
  result?: AnalyzeResult;
  error?: ErrorCode;
};

function extOf(name: string): string {
  const dot = name.lastIndexOf(".");
  return dot >= 0 ? name.slice(dot + 1).toLowerCase() : "";
}

function csvCell(value: string): string {
  return `"${value.replace(/"/g, '""')}"`;
}

function confidenceKey(result: AnalyzeResult): "confidenceHigh" | "confidenceMedium" | "confidenceLow" | "confidenceNone" {
  if (result.tooSmall || result.bpm === null) return "confidenceNone";
  if (result.tempoConfidence >= 0.55 && result.keyConfidence >= 0.35) return "confidenceHigh";
  if (result.tempoConfidence >= 0.3) return "confidenceMedium";
  return "confidenceLow";
}

function confidenceWord(result: AnalyzeResult, t: UiStrings): string {
  const key = confidenceKey(result);
  if (key === "confidenceHigh") return t.confWordHigh;
  if (key === "confidenceMedium") return t.confWordModerate;
  if (key === "confidenceLow") return t.confWordLow;
  return t.confWordNone;
}

export default function BpmFinderTool({ t }: { t: UiStrings }) {
  const [items, setItems] = useState<Item[]>([]);
  const [over, setOver] = useState(false);
  const [scale, setScale] = useState<Scale>("full");
  const [meter, setMeter] = useState<4 | 3>(4);
  const [copied, setCopied] = useState(false);
  const [csvNote, setCsvNote] = useState<string | null>(null);
  const [waitOffer, setWaitOffer] = useState(false);
  const itemsRef = useRef<Item[]>([]);
  const nextId = useRef(1);
  const pumping = useRef(false);
  const dragDepth = useRef(0);
  const waitTimer = useRef<number | null>(null);
  const waitShown = useRef(false);
  const waitDismissed = useRef(false);
  const lastJob = useRef<{
    outcome: "ok" | "error";
    ms: number;
    dur: number;
    fmt: string;
    bpm: number | null;
  } | null>(null);
  const jobReported = useRef(true);

  const writeItems = useCallback((updater: (previous: Item[]) => Item[]) => {
    itemsRef.current = updater(itemsRef.current);
    setItems(itemsRef.current);
  }, []);

  const reportJob = useCallback((next: string) => {
    const job = lastJob.current;
    if (!job || jobReported.current) return;
    jobReported.current = true;
    track("tool_job", {
      outcome: job.outcome,
      ms: Math.round(job.ms),
      lane: "device",
      dur_s: Math.round(job.dur),
      fmt: job.fmt,
      next,
    });
  }, []);

  useEffect(() => {
    const onHide = () => reportJob("leave");
    window.addEventListener("pagehide", onHide);
    return () => window.removeEventListener("pagehide", onHide);
  }, [reportJob]);

  const pump = useCallback(async () => {
    if (pumping.current) return;
    pumping.current = true;
    try {
      for (;;) {
        const next = itemsRef.current.find((item) => item.state === "queued");
        if (!next) break;
        const startedAt = Date.now();
        writeItems((all) =>
          all.map((item) =>
            item.id === next.id ? { ...item, state: "working", progress: 1, stage: "decode" } : item,
          ),
        );
        try {
          const result = await analyzeFile(next.file, (progress) => {
            writeItems((all) =>
              all.map((item) =>
                item.id === next.id
                  ? { ...item, progress: progress.pct, stage: progress.stage }
                  : item,
              ),
            );
          });
          writeItems((all) =>
            all.map((item) =>
              item.id === next.id
                ? { ...item, state: "done", progress: 100, stage: null, result }
                : item,
            ),
          );
          lastJob.current = {
            outcome: "ok",
            ms: Date.now() - startedAt,
            dur: result.durationSec,
            fmt: extOf(next.name),
            bpm: result.bpm,
          };
          jobReported.current = false;
        } catch (error) {
          const code: ErrorCode =
            error instanceof AnalyzeError && error.code === "unsupported" ? "unsupported_format" : "decode_failed";
          writeItems((all) =>
            all.map((item) =>
              item.id === next.id ? { ...item, state: "error", progress: 0, stage: null, error: code } : item,
            ),
          );
          lastJob.current = {
            outcome: "error",
            ms: Date.now() - startedAt,
            dur: 0,
            fmt: extOf(next.name),
            bpm: null,
          };
          jobReported.current = false;
        }
      }
    } finally {
      pumping.current = false;
    }
  }, [writeItems]);

  const addFiles = useCallback(
    (list: FileList | File[]) => {
      const incoming = Array.from(list);
      if (!incoming.length) return;
      reportJob("another");
      setCsvNote(null);
      writeItems((all) => [
        ...all,
        ...incoming.map((file) => ({
          id: nextId.current++,
          file,
          name: file.name,
          size: file.size,
          state: "queued" as const,
          progress: 0,
          stage: null,
        })),
      ]);
      void pump();
    },
    [pump, reportJob, writeItems],
  );

  // A file picked before hydration never reaches the synthetic onChange (the
  // slow-phone visitor's selection), so on mount take anything already sitting
  // in the input and run it through the same path.
  useEffect(() => {
    const input = document.querySelector<HTMLInputElement>('input[data-tool-input="file"]');
    if (input?.files?.length) {
      addFiles(input.files);
      input.value = "";
    }
  }, [addFiles]);

  const retryItem = useCallback(
    (id: number) => {
      reportJob("retry");
      setCsvNote(null);
      writeItems((all) =>
        all.map((item) => (item.id === id ? { ...item, state: "queued", progress: 0, stage: null, error: undefined } : item)),
      );
      void pump();
    },
    [pump, reportJob, writeItems],
  );

  const removeItem = useCallback(
    (id: number) => {
      writeItems((all) => all.filter((item) => item.id !== id));
    },
    [writeItems],
  );

  const startOver = useCallback(() => {
    writeItems(() => []);
    setScale("full");
    setMeter(4);
    setCsvNote(null);
    setWaitOffer(false);
    waitShown.current = false;
    if (waitTimer.current !== null) {
      window.clearTimeout(waitTimer.current);
      waitTimer.current = null;
    }
  }, [writeItems]);

  const changeScale = useCallback(
    (next: Scale) => {
      reportJob("adjust");
      setScale(next);
    },
    [reportJob],
  );

  const changeMeter = useCallback(
    (next: 4 | 3) => {
      reportJob("adjust");
      setMeter(next);
    },
    [reportJob],
  );

  // The marked sample: a real public-domain recording bundled with the site,
  // fed through the same addFiles path a dropped or picked file takes.
  const [sampleBusy, setSampleBusy] = useState(false);
  const [sampleError, setSampleError] = useState<string | null>(null);
  const sampleUrl = "/sample/sample-song.mp3";
  const sampleItemUrl =
    "https://archive.org/details/78_ja-da-ja-da-ja-da-jing-jing-jing_d-bud-bernie-bob-carleton_gbia0527037a";
  const useSample = useCallback(async () => {
    if (sampleBusy) return;
    setSampleError(null);
    setSampleBusy(true);
    try {
      const res = await fetch(sampleUrl);
      if (!res.ok) throw new Error(String(res.status));
      const buf = await res.arrayBuffer();
      await addFiles([new File([buf], "ja-da-1918.mp3", { type: "audio/mpeg" })]);
    } catch {
      setSampleError(t.sampleFailed);
    } finally {
      setSampleBusy(false);
    }
  }, [addFiles, sampleBusy, t.sampleFailed]);

  const latest = useMemo(() => {
    const done = items.filter((item) => item.state === "done" && item.result);
    return done.length ? done[done.length - 1] : null;
  }, [items]);

  const current = items.find((item) => item.state === "working");
  const working = items.some((item) => item.state === "working" || item.state === "queued");
  const allFailed = items.length > 0 && items.every((item) => item.state === "error");
  const lastError = [...items].reverse().find((item) => item.error)?.error;

  const doneCount = items.filter((item) => item.state === "done").length;
  const overall = Math.min(
    100,
    Math.round(((doneCount + (current ? current.progress / 100 : 0)) / Math.max(1, items.length)) * 100),
  );
  const stageIndex = current?.stage ? (["decode", "onsets", "tempo", "key"] as Stage[]).indexOf(current.stage) : -1;
  const stageNames = [t.stageDecode, t.stageOnsets, t.stageTempo, t.stageKey];

  const shownBpm =
    latest?.result == null
      ? null
      : scale === "half"
        ? latest.result.half
        : scale === "double"
          ? latest.result.double
          : latest.result.bpm;

  const copyResult = useCallback(async () => {
    const result = latest?.result;
    if (!result) return;
    const text =
      result.bpm === null
        ? t.confidenceNone
        : `${result.bpm.toFixed(1)} BPM, ${result.key ?? "unknown key"}${result.camelot ? ` (${result.camelot})` : ""}, ${confidenceWord(result, t).toLowerCase()} confidence`;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      const area = document.createElement("textarea");
      area.value = text;
      document.body.appendChild(area);
      area.select();
      try {
        document.execCommand("copy");
        setCopied(true);
        window.setTimeout(() => setCopied(false), 2000);
      } catch {
        setCopied(false);
      }
      document.body.removeChild(area);
    }
  }, [latest, t]);

  const exportCsv = useCallback(() => {
    reportJob("download");
    const rows = items.filter((item) => item.state === "done" && item.result);
    if (!rows.length) {
      setCsvNote(t.csvEmpty);
      return;
    }
    const head = ["File", "BPM", "Key", "Camelot", "Confidence", "Half time BPM", "Double time BPM", "Meter", "Length (s)"];
    const lines = rows.map((item) => {
      const result = item.result!;
      return [
        item.name,
        result.bpm === null ? "" : result.bpm.toFixed(1),
        result.key ?? "",
        result.camelot ?? "",
        confidenceWord(result, t),
        result.half === null ? "" : result.half.toFixed(1),
        result.double === null ? "" : result.double.toFixed(1),
        meter === 3 ? "3/4" : "4/4",
        String(Math.round(result.durationSec)),
      ]
        .map(csvCell)
        .join(",");
    });
    const csv = `${[head.map(csvCell).join(","), ...lines].join("\r\n")}\r\n`;
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "bpm-results.csv";
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 5000);
    setCsvNote(t.csvSaved);
  }, [items, meter, reportJob, t]);

  const waitCard: ReactNode = waitOffer ? (
    <aside className="ss-wait-offer" data-shipsite-wait-offer="waitlist" aria-live="polite">
      <p className="ss-wait-title">{t.waitOfferTitle}</p>
      <ul>
        <li>{t.waitOfferB1}</li>
        <li>{t.waitOfferB2}</li>
      </ul>
      <p className="ss-wait-line">{t.waitOfferLine}</p>
      <button
        type="button"
        className="ss-file-btn"
        onClick={() => {
          setWaitOffer(false);
          waitDismissed.current = true;
        }}
      >
        {t.waitDismiss}
      </button>
    </aside>
  ) : null;

  useEffect(() => {
    if (working) {
      if (waitTimer.current === null && !waitShown.current && !waitDismissed.current) {
        waitTimer.current = window.setTimeout(() => {
          waitShown.current = true;
          setWaitOffer(true);
          track("paywall_shown", { where: "processing", moment: "wait", reason: "wait", offer: "waitlist" });
        }, WAIT_MS);
      }
    } else if (waitTimer.current !== null) {
      window.clearTimeout(waitTimer.current);
      waitTimer.current = null;
    }
  }, [working]);

  const fileRows: ReactNode = items.length ? (
    <ul className="ss-files" aria-label={t.filesList}>
      {items.map((item) => (
        <li key={item.id} className="ss-file-row" data-state={item.state}>
          <span className="ss-file-name">{item.name}</span>
          <span className="ss-file-meta">{item.state === "done" ? t.fileDone : item.state === "error" ? t.fileFailed : item.state === "working" ? t.fileWorking : t.fileQueued}</span>
          {item.state === "working" ? (
            <span className="ss-file-bar" aria-hidden="true">
              <i style={{ width: `${Math.round(item.progress)}%` }} />
            </span>
          ) : null}
          {item.state === "done" && item.result?.bpm != null ? (
            <span className="ss-file-state is-done">
              {item.result.bpm.toFixed(1)} {t.bpmLabel} — {item.result.key ?? ""}
              {item.result.camelot ? ` (${item.result.camelot})` : ""}
            </span>
          ) : null}
          {item.state === "error" ? (
            <span className="ss-file-error">
              {item.error === "unsupported_format" ? t.errUnsupported : t.errDecode}
              <button type="button" className="ss-file-btn" onClick={() => retryItem(item.id)}>
                {t.retry}
              </button>
            </span>
          ) : null}
          <button type="button" className="ss-file-btn" aria-label={`${t.removeFile}: ${item.name}`} onClick={() => removeItem(item.id)}>
            ×
          </button>
        </li>
      ))}
    </ul>
  ) : null;

  const inputNode = (
    <div className="ss-finder-inputs">
      <div
        className="ss-drop-wrap"
        onDragEnter={(event) => {
          event.preventDefault();
          dragDepth.current += 1;
          setOver(true);
        }}
        onDragOver={(event) => event.preventDefault()}
        onDragLeave={() => {
          dragDepth.current -= 1;
          if (dragDepth.current <= 0) {
            dragDepth.current = 0;
            setOver(false);
          }
        }}
        onDrop={(event) => {
          event.preventDefault();
          dragDepth.current = 0;
          setOver(false);
          if (event.dataTransfer.files.length) addFiles(event.dataTransfer.files);
        }}
      >
        <Dropzone
          over={over}
          choose={t.chooseFile}
          file={
            <input
              type="file"
              multiple
              accept="audio/*,video/*,.mp3,.wav,.m4a,.flac,.ogg,.oga,.opus,.aac,.webm,.mp4,.m4v,.mov,.aif,.aiff"
              data-tool-input="file"
              onChange={(event) => {
                if (event.target.files?.length) addFiles(event.target.files);
                event.target.value = "";
              }}
            />
          }
        >
          <BeatMark className="ss-drop-mark" quiet={over} />
          <p className="ss-drop-title">{t.dropTitle}</p>
          <p className="ss-drop-hint">{t.dropHint}</p>
        </Dropzone>
        <div className="ss-example-row">
          <button
            type="button"
            className="ss-secondary"
            data-shipsite-example
            data-shipsite-sample
            aria-busy={sampleBusy}
            disabled={sampleBusy}
            onClick={useSample}
          >
            {sampleBusy ? t.sampleLoading : t.sampleSongLabel}
          </button>
          <p className="ss-example-credit" data-shipsite-example-credit>
            {t.sampleCreditBefore}
            <a href={sampleItemUrl} target="_blank" rel="noopener noreferrer">{t.archiveCreditLink}</a>
            {t.sampleCreditAfter}
          </p>
          {sampleError ? (
            <p className="ss-example-credit" role="alert">{sampleError}</p>
          ) : null}
        </div>
      </div>
      {fileRows}
      <p className="ss-privacy-badge">{t.privacyBadge}</p>
    </div>
  );

  let state: ToolState = "idle";
  let resultNode: ReactNode = null;
  if (working) {
    state = "working";
    resultNode = (
      <div className="ss-card" data-tool-output>
        <h3 className="ss-stage-title" aria-live="polite">
          {current ? stageNames[Math.max(0, stageIndex)] : t.stageDecode}
          {items.length > 1 ? <span className="ss-stage-file">{` — ${formatMessage(t.ofFiles, { done: doneCount, n: items.length })}`}</span> : null}
        </h3>
        <div
          className="ss-progressbar"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={overall}
        >
          <i style={{ width: `${overall}%` }} />
        </div>
        <div className="ss-stage-chips" aria-hidden="true">
          {stageNames.map((name, index) => (
            <span key={name} className={`ss-chip${stageIndex > index || (!current && doneCount > 0) ? " is-done" : ""}${index === stageIndex ? " is-now" : ""}`}>
              {name}
            </span>
          ))}
        </div>
        {waitCard}
      </div>
    );
  } else if (latest?.result) {
    const result = latest.result;
    const word = confidenceWord(result, t);
    const noteKey = confidenceKey(result);
    const beats = shownBpm !== null ? Math.round((result.durationSec * shownBpm) / 60) : 0;
    const bars = Math.max(1, Math.round(beats / meter));
    state = "success";
    resultNode = (
      <div className="ss-card ss-result" data-tool-output>
        <div className="ss-result-arrive">
          <p className="ss-result-num">
            {shownBpm === null ? t.dashValue : shownBpm.toFixed(1)}
            <span className="ss-result-unit">{t.bpmLabel}</span>
          </p>
          {result.bpm !== null ? (
            <BeatStrip bpm={shownBpm} live beats={meter} ariaLabel={meter === 3 ? t.beatStripAriaThree : t.beatStripAriaFour} />
          ) : null}
        </div>
        <div className="ss-result-keyline">
          <span className="ss-kv-pair">
            <span className="ss-kv-label">{t.keyLabel}</span>
            <span className="ss-result-key">{result.key ?? t.dashValue}</span>
          </span>
          {result.camelot ? (
            <span className="ss-kv-pair">
              <span className="ss-kv-label">{t.camelotLabel}</span>
              <span className="ss-result-camelot">{result.camelot}</span>
            </span>
          ) : null}
        </div>
        {result.bpm !== null ? (
          <div className="ss-seg" role="radiogroup" aria-label={t.scaleGroupLabel}>
            <button type="button" role="radio" aria-checked={scale === "half"} onClick={() => changeScale("half")}>
              {t.halftime}
            </button>
            <button type="button" role="radio" aria-checked={scale === "full"} onClick={() => changeScale("full")}>
              {t.normaltime}
            </button>
            <button type="button" role="radio" aria-checked={scale === "double"} onClick={() => changeScale("double")}>
              {t.doubletime}
            </button>
          </div>
        ) : null}
        {result.bpm !== null ? (
          <div className="ss-meter-row">
            <div className="ss-seg" role="radiogroup" aria-label={t.meterLabel}>
              <button type="button" role="radio" aria-checked={meter === 4} onClick={() => changeMeter(4)}>
                {t.meter44}
              </button>
              <button type="button" role="radio" aria-checked={meter === 3} onClick={() => changeMeter(3)}>
                {t.meter34}
              </button>
            </div>
            <p className="ss-alt-note">{formatMessage(t.barsNote, { beats, bars, meter: meter === 3 ? t.meter34 : t.meter44 })}</p>
          </div>
        ) : null}
        <dl className="ss-kv">
          <div>
            <dt>{t.confidenceLabel}</dt>
            <dd>{word}</dd>
          </div>
          <div>
            <dt>{t.lengthLabel}</dt>
            <dd>
              {Math.floor(result.durationSec / 60)}:{String(Math.round(result.durationSec % 60)).padStart(2, "0")}
            </dd>
          </div>
        </dl>
        <p className="ss-result-note" aria-live="polite">
          {noteKey === "confidenceHigh" ? t.confidenceHigh : noteKey === "confidenceMedium" ? t.confidenceMedium : noteKey === "confidenceLow" ? t.confidenceLow : t.confidenceNone}
        </p>
        {result.bpm !== null && result.half !== null && result.double !== null ? (
          <p className="ss-alt-note">{formatMessage(t.altTimeNote, { half: result.half.toFixed(1), double: result.double.toFixed(1) })}</p>
        ) : null}
        <div className="ss-result-actions">
          <button type="button" className="ss-secondary" onClick={copyResult}>
            {copied ? t.copied : t.copyResult}
          </button>
          <button type="button" className="ss-secondary" onClick={exportCsv}>
            {t.exportCsv}
          </button>
          <a className="ss-secondary" href={result.bpm !== null ? `/tap-tempo/?bpm=${result.bpm.toFixed(1)}` : "/tap-tempo/"}>
            {t.checkByTapping}
          </a>
          <button type="button" className="ss-secondary" onClick={startOver}>
            {t.startOver}
          </button>
        </div>
        <p className="ss-csv-note" aria-live="polite">{csvNote}</p>
      </div>
    );
  } else if (allFailed) {
    state = "error";
    resultNode = (
      <div className="ss-card ss-result-error" data-tool-output>
        <p className="ss-result-errline" aria-live="assertive">
          {lastError === "unsupported_format" ? t.errUnsupported : t.errDecode}
        </p>
        <div className="ss-result-actions">
          <button type="button" className="ss-secondary" onClick={startOver}>
            {t.startOver}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div data-capability="bpm-finder" data-operation="tool-spec" data-state={state}>
      <ToolFrame
        id="tool"
        label={t.bpmToolLabel}
        input={inputNode}
        result={resultNode}
        state={state}
        error={lastError}
      />
    </div>
  );
}
