// The BPM & key finder: the site's main tool, entirely in the browser.
// A visitor drops one or more audio or video files; each is decoded with the
// Web Audio API, its onset envelope drives a tempo estimate, its spectrum
// drives a key estimate, and each file's result lands on its own row while
// the newest fills the big readout. Nothing uploads — the privacy badge
// states that and the code keeps it true (no fetch, no XHR, no sendBeacon).
//
// Ported from the approved first-screen comp (reference interaction #032):
// marching dashed border while a file drags over the well, one progress bar
// per queued file, results as they finish, named errors that keep every
// earlier result, half/double time in place, and Copy / Export CSV actions.

"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import { Dropzone, ToolFrame } from "@/components/Layout";
import { BeatMark, BeatStrip } from "@/components/site/BeatMark";
import { AnalyzeError, analyzeFile } from "@/lib/audio/bpm-engine";
import type { AnalyzeResult, Stage } from "@/lib/audio/bpm-engine";
import { formatMessage, type UiStrings } from "@/lib/ui-strings";

type ItemState = "queued" | "working" | "done" | "error";
type ErrorCode = "unsupported_format" | "decode_failed";
type Scale = "half" | "full" | "double";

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

const STAGES: Stage[] = ["decode", "onsets", "tempo", "key"];

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatDuration(seconds: number): string {
  const safe = Math.max(0, Math.round(seconds));
  return `${Math.floor(safe / 60)}:${String(safe % 60).padStart(2, "0")}`;
}

function csvCell(value: string): string {
  return `"${value.replace(/"/g, '""')}"`;
}

function confidenceKey(result: AnalyzeResult): "high" | "moderate" | "low" | "none" {
  if (result.tooSmall || result.bpm === null) return "none";
  if (result.tempoConfidence >= 0.55 && result.keyConfidence >= 0.35) return "high";
  if (result.tempoConfidence >= 0.3) return "moderate";
  return "low";
}

export default function BpmFinderTool({ t, dropLabel }: { t: UiStrings; dropLabel?: string }) {
  const [items, setItems] = useState<Item[]>([]);
  const [over, setOver] = useState(false);
  const [scale, setScale] = useState<Scale>("full");
  const [copied, setCopied] = useState(false);
  const [csvNote, setCsvNote] = useState<string | null>(null);
  const dragDepth = useRef(0);
  const itemsRef = useRef<Item[]>([]);
  const nextId = useRef(1);
  const pumping = useRef(false);

  const write = useCallback((updater: (previous: Item[]) => Item[]) => {
    itemsRef.current = updater(itemsRef.current);
    setItems(itemsRef.current);
  }, []);

  const patch = useCallback((id: number, changes: Partial<Item>) => {
    write((previous) => previous.map((item) => (item.id === id ? { ...item, ...changes } : item)));
  }, [write]);

  const pump = useCallback(async () => {
    if (pumping.current) return;
    pumping.current = true;
    try {
      for (;;) {
        const next = itemsRef.current.find((item) => item.state === "queued");
        if (!next) break;
        patch(next.id, { state: "working", progress: 2, stage: "decode", error: undefined });
        try {
          const result = await analyzeFile(next.file, (progress) => {
            patch(next.id, { progress: progress.pct, stage: progress.stage });
          });
          patch(next.id, { state: "done", progress: 100, stage: null, result });
        } catch (error) {
          const code: ErrorCode = error instanceof AnalyzeError && error.code === "unsupported" ? "unsupported_format" : "decode_failed";
          patch(next.id, { state: "error", progress: 0, stage: null, error: code });
        }
      }
    } finally {
      pumping.current = false;
    }
  }, [patch]);

  const addFiles = useCallback((files: FileList | File[]) => {
    const incoming = Array.from(files);
    if (!incoming.length) return;
    setCsvNote(null);
    write((previous) => [
      ...previous,
      ...incoming.map((file) => ({
        id: nextId.current++,
        file,
        name: file.name,
        size: file.size,
        state: "queued" as ItemState,
        progress: 0,
        stage: null,
      })),
    ]);
    void pump();
  }, [pump, write]);

  const removeItem = useCallback((id: number) => {
    write((previous) => previous.filter((item) => item.id !== id));
  }, [write]);

  const retryItem = useCallback((id: number) => {
    setCsvNote(null);
    patch(id, { state: "queued", progress: 0, stage: null, error: undefined });
    void pump();
  }, [patch, pump]);

  const working = items.some((item) => item.state === "working" || item.state === "queued");
  const done = useMemo(() => items.filter((item) => item.state === "done" && item.result), [items]);
  const latest = done.length ? done[done.length - 1] : null;
  const erroredOnly = items.length > 0 && items.every((item) => item.state === "error");
  const current = items.find((item) => item.state === "working") ?? null;
  const finishedCount = items.filter((item) => item.state !== "queued" && item.state !== "working").length;

  const state: "idle" | "working" | "success" | "error" = working
    ? "working"
    : latest
      ? "success"
      : erroredOnly
        ? "error"
        : "idle";
  const lastError = erroredOnly ? items[items.length - 1]?.error : undefined;

  // ---- result column, one state at a time ----
  let resultNode: ReactNode = null;

  if (working && current) {
    const stageIndex = current.stage ? STAGES.indexOf(current.stage) : 0;
    const overall = Math.round(((finishedCount + current.progress / 100) / Math.max(1, items.length)) * 100);
    resultNode = (
      <div className="ss-result-card">
        <p className="ss-stage-title" aria-live="polite">
          {t[`stage${current.stage ? current.stage[0].toUpperCase() + current.stage.slice(1) : "Decode"}` as keyof UiStrings] ?? t.stageDecode}
          {" — "}
          {current.name}
        </p>
        <div
          className="ss-progress"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={overall}
        >
          <i style={{ width: `${overall}%` }} />
        </div>
        <p className="ss-progress-num">{overall}%</p>
        <div className="ss-chips">
          {STAGES.map((stage, index) => (
            <span key={stage} className={`ss-chip${index < stageIndex ? " is-done" : ""}`}>
              {index < stageIndex ? "✓ " : ""}{t[`stage${stage[0].toUpperCase() + stage.slice(1)}` as keyof UiStrings]}
            </span>
          ))}
        </div>
        {items.length > 1 ? (
          <p className="ss-result-note">{formatMessage(t.ofFiles, { done: finishedCount, n: items.length })}</p>
        ) : null}
      </div>
    );
  } else if (latest?.result) {
    const r = latest.result;
    const shown = scale === "half" ? r.half : scale === "double" ? r.double : r.bpm;
    const conf = confidenceKey(r);
    const confWord = conf === "high" ? t.confWordHigh : conf === "moderate" ? t.confWordModerate : conf === "low" ? t.confWordLow : t.confWordNone;
    const confNote = t[`confidence${conf[0].toUpperCase()}${conf.slice(1)}` as keyof UiStrings];
    resultNode = (
      <div className="ss-result-card">
        <div className="ss-result-num ss-result-arrive">
          {shown === null ? t.dashValue : shown.toFixed(1)}
          <span className="ss-result-unit">{t.bpmLabel}</span>
        </div>
        <BeatStrip bpm={r.bpm} ariaLabel={t.beatStripAria} />
        <dl className="ss-kv">
          <dt>{t.bpmLabel}</dt>
          <dd>{r.bpm === null ? t.dashValue : r.bpm.toFixed(1)}</dd>
          <dt>{t.keyLabel}</dt>
          <dd>{r.key ?? t.dashValue}</dd>
          <dt>{t.camelotLabel}</dt>
          <dd>{r.camelot ?? t.dashValue}</dd>
          <dt>{t.confidenceLabel}</dt>
          <dd>{confWord}</dd>
          <dt>{t.lengthLabel}</dt>
          <dd>{formatDuration(r.durationSec)}</dd>
        </dl>
        <p className={`ss-result-note${conf === "low" || conf === "none" ? " is-warn" : ""}`}>{confNote}</p>
        {r.bpm !== null && r.half !== null && r.double !== null ? (
          <p className="ss-alt-note">{formatMessage(t.altTimeNote, { half: r.half.toFixed(1), double: r.double.toFixed(1) })}</p>
        ) : null}
        <div className="ss-seg" role="group" aria-label={t.altTimeNote.replace(/\{[^}]+\}/g, "…")}>
          <button type="button" aria-pressed={scale === "half"} onClick={() => setScale("half")}>{t.halftime}</button>
          <button type="button" aria-pressed={scale === "full"} onClick={() => setScale("full")}>{t.normaltime}</button>
          <button type="button" aria-pressed={scale === "double"} onClick={() => setScale("double")}>{t.doubletime}</button>
        </div>
        <div className="ss-result-actions">
          <button
            type="button"
            className="ss-secondary"
            onClick={() => {
              const text = r.bpm === null
                ? `${latest.name}: no measurable tempo`
                : `${latest.name}: ${r.bpm.toFixed(1)} BPM, ${r.key ?? "unknown key"}${r.camelot ? ` (${r.camelot})` : ""}`;
              const finish = () => {
                setCopied(true);
                window.setTimeout(() => setCopied(false), 2000);
              };
              if (navigator.clipboard?.writeText) {
                navigator.clipboard.writeText(text).then(finish, () => window.alert(t.copyFail));
              } else {
                const box = document.createElement("textarea");
                box.value = text;
                document.body.appendChild(box);
                box.select();
                document.execCommand("copy");
                box.remove();
                finish();
              }
            }}
          >
            {copied ? t.copied : t.copyResult}
          </button>
          <button type="button" className="ss-secondary" onClick={() => {
            const rows = done.filter((item) => item.result);
            if (!rows.length) {
              setCsvNote(t.csvEmpty);
              return;
            }
            const head = ["File", "BPM", "Key", "Camelot", "Confidence", "Half time BPM", "Double time BPM", "Length"].map(csvCell).join(",");
            const lines = rows.map((item) => {
              const res = item.result!;
              const conf2 = confidenceKey(res);
              return [
                item.name,
                res.bpm === null ? "" : res.bpm.toFixed(1),
                res.key ?? "",
                res.camelot ?? "",
                conf2 === "high" ? t.confWordHigh : conf2 === "moderate" ? t.confWordModerate : conf2 === "low" ? t.confWordLow : "",
                res.half === null ? "" : res.half.toFixed(1),
                res.double === null ? "" : res.double.toFixed(1),
                formatDuration(res.durationSec),
              ].map(csvCell).join(",");
            });
            const blob = new Blob([`${head}\r\n${lines.join("\r\n")}\r\n`], { type: "text/csv;charset=utf-8" });
            const url = URL.createObjectURL(blob);
            const link = document.createElement("a");
            link.href = url;
            link.download = "bpm-results.csv";
            link.click();
            window.setTimeout(() => URL.revokeObjectURL(url), 5000);
            setCsvNote(t.csvSaved);
          }}>
            {t.exportCsv}
          </button>
          <a className="ss-secondary" href={r.bpm !== null ? `/tap-tempo/?bpm=${r.bpm.toFixed(1)}` : "/tap-tempo/"}>
            {t.checkByTapping}
          </a>
          <button type="button" className="ss-file-btn" onClick={() => { write(() => []); setScale("full"); }}>
            {t.startOver}
          </button>
        </div>
        {csvNote ? <p className="ss-result-note" role="status">{csvNote}</p> : null}
      </div>
    );
  } else if (erroredOnly && lastError) {
    resultNode = (
      <div className="ss-result-card" role="alert">
        <p className="ss-result-note is-warn">{lastError === "unsupported_format" ? t.errUnsupported : t.errDecode}</p>
      </div>
    );
  }

  // ---- input column ----
  const inputNode = (
    <div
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
        addFiles(event.dataTransfer.files);
      }}
    >
      <Dropzone
        over={over}
        file={
          <input
            type="file"
            multiple
            accept="audio/*,video/*,.mp3,.wav,.m4a,.aac,.flac,.ogg,.oga,.opus,.webm,.mp4,.m4v,.mov,.aif,.aiff"
            onChange={(event) => {
              if (event.target.files) addFiles(event.target.files);
              event.target.value = "";
            }}
          />
        }
        choose={t.chooseFile}
      >
        <BeatMark size={44} quiet />
        <p className="ss-drop-title">{dropLabel ?? t.dropTitle}</p>
        <p className="ss-drop-hint">{t.dropHint}</p>
      </Dropzone>
      {items.length ? (
        <ul className="ss-file-list">
          {items.map((item) => (
            <li key={item.id} className={`ss-file-row${item.state === "error" ? " is-error" : ""}${item.state === "done" ? " is-done" : ""}`}>
              <span className="ss-file-name">{item.name}</span>
              <span className="ss-file-state">
                {item.state === "queued" ? t.fileQueued
                  : item.state === "working" ? `${t.fileWorking} ${Math.round(item.progress)}%`
                  : item.state === "done"
                    ? item.result?.bpm != null
                      ? `${item.result.bpm.toFixed(1)} ${t.bpmLabel}${item.result.key ? ` · ${item.result.key}${item.result.camelot ? ` ${item.result.camelot}` : ""}` : ""}`
                      : t.fileDone
                    : t.fileFailed}
              </span>
              {item.state === "working" ? (
                <span className="ss-file-bar"><i style={{ width: `${item.progress}%` }} /></span>
              ) : null}
              {item.state === "error" && item.error ? (
                <p className="ss-file-error">
                  {item.error === "unsupported_format" ? t.errUnsupported : t.errDecode}{" "}
                  <button type="button" className="ss-file-btn" onClick={() => retryItem(item.id)}>{t.retry}</button>
                </p>
              ) : null}
              <button type="button" className="ss-file-btn" aria-label={`${t.removeFile}: ${item.name}`} onClick={() => removeItem(item.id)}>✕</button>
            </li>
          ))}
        </ul>
      ) : null}
      <p className="ss-privacy-badge">
        <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <rect x="3" y="7" width="10" height="7" rx="2" stroke="currentColor" strokeWidth="1.6" />
          <path d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2" stroke="currentColor" strokeWidth="1.6" />
        </svg>
        {t.privacyBadge}
      </p>
    </div>
  );

  return (
    <ToolFrame
      id="tool"
      label={t.bpmToolLabel}
      input={inputNode}
      result={resultNode}
      state={state}
      error={lastError}
    />
  );
}
