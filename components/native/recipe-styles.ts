// The site's own visual recipe: Studio Slate Amber.
// The layout geometry is the platform's kit (app/frame.css); this sheet gives
// the kit its colour, type, states and motion. No hairline divider lines —
// surfaces separate by tone steps. No gradients, no shadows at rest; shadows
// only on things that really float (menus).

export const recipeStyles: string = `
/* ---------- chrome ---------- */
.ss-header { background: var(--surface); }
.ss-header .ss-brand { display: inline-flex; align-items: center; gap: 10px; color: var(--text); text-decoration: none; }
.ss-header .ss-brand img, .ss-header .ss-brand svg { width: 30px; height: 30px; display: block; }
.ss-header .ss-brand .ss-brand-name { font-family: "Big Shoulders Display", "Karla", sans-serif; font-weight: 700; font-size: 1.35rem; letter-spacing: 0.02em; color: var(--text); }
.ss-header nav a { color: var(--text); text-decoration: none; font-weight: 500; padding: 8px 2px; }
.ss-header nav a:hover { color: var(--accent); }
.ss-header nav a[aria-current="page"] { color: var(--accent); }
.ss-header .ss-header-drawer a { padding: 10px 4px; }
.ss-footer { background: var(--surface); color: var(--text); }
.ss-footer .ss-footer-title { font-family: "Big Shoulders Display", "Karla", sans-serif; font-weight: 700; font-size: 1.05rem; letter-spacing: 0.03em; margin: 0 0 4px; }
.ss-footer a { color: var(--text-muted); text-decoration: none; padding: 4px 0; }
.ss-footer a:hover { color: var(--accent); text-decoration: underline; }
.ss-footer .ss-footer-small { color: var(--text-muted); }

/* ---------- primary / secondary controls ---------- */
.ss-primary, button.ss-primary, a.ss-primary {
  display: inline-flex; align-items: center; justify-content: center; gap: 8px;
  background: var(--accent); color: var(--on-accent); border: 0; border-radius: 8px;
  padding: 14px 28px; font-weight: 700; font-size: 1rem; cursor: pointer;
  text-decoration: none; line-height: 1.2; min-height: 44px;
}
.ss-primary:hover { background: var(--accent-hover); color: var(--on-accent); }
.ss-primary:active { background: var(--accent-active); }
.ss-primary[aria-disabled="true"] { opacity: 0.45; cursor: not-allowed; }
.ss-primary[aria-busy="true"] { opacity: 0.8; cursor: progress; }
button.ss-secondary, a.ss-secondary {
  display: inline-flex; align-items: center; justify-content: center; gap: 8px;
  background: var(--surface-alt); color: var(--text); border: 1px solid var(--secondary-line);
  border-radius: 8px; padding: 12px 22px; font-weight: 700; cursor: pointer;
  text-decoration: none; line-height: 1.2; min-height: 44px;
}
button.ss-secondary:hover, a.ss-secondary:hover { border-color: var(--text-muted); color: var(--accent); }
button.ss-secondary:active { background: #2A3956; }
button.ss-secondary[aria-disabled="true"], a.ss-secondary[aria-disabled="true"] { opacity: 0.45; cursor: not-allowed; }

/* ---------- the tool panel ---------- */
.ss-tool { background: var(--surface); border-radius: var(--radius); }
.ss-hero-tool .ss-tool { padding: clamp(16px, 2.4vw, 28px); }

/* drop well */
.ss-drop {
  position: relative; border: 2px dashed var(--drop-line); border-radius: 10px;
  background: var(--surface-deep); min-height: 220px;
  display: flex; flex-direction: column; align-items: center; justify-content: center;
  gap: 10px; padding: 24px 16px; text-align: center; cursor: pointer;
  transition: border-color 0.15s ease, background-color 0.15s ease;
}
.ss-drop:hover { border-color: #8FA3C4; }
.ss-drop:focus-within { border-color: var(--accent); }
.ss-drop.is-over, .ss-drop.over { border-color: var(--accent); background: #233046; }
.ss-drop.is-over::after, .ss-drop.over::after {
  content: ""; position: absolute; inset: 0; border-radius: inherit;
  outline: 2px dashed var(--accent); outline-offset: -6px;
  animation: ss-march 1.4s linear infinite; pointer-events: none;
}
.ss-drop .ss-drop-mark { color: #6B7FA8; }
.ss-drop.is-over .ss-drop-mark, .ss-drop.over .ss-drop-mark { color: var(--accent); }
.ss-drop .ss-drop-title { font-weight: 700; font-size: 1.05rem; color: var(--text); margin: 0; }
.ss-drop .ss-drop-hint { color: var(--text-muted); font-size: var(--step--1); margin: 0; }
.ss-drop input[type="file"] { position: absolute; inset: 0; width: 100%; height: 100%; opacity: 0; cursor: pointer; font-size: 0; }
.ss-choose-btn {
  display: inline-flex; align-items: center; gap: 8px;
  background: var(--surface-alt); color: var(--text); border: 1px solid var(--secondary-line);
  border-radius: 8px; padding: 10px 18px; font-weight: 700; cursor: pointer; min-height: 44px;
}
.ss-choose-btn:hover { border-color: var(--text-muted); color: var(--accent); }
@keyframes ss-march { to { outline-offset: -16px; } }

/* file rows (ported interaction #032) */
.ss-file-list { list-style: none; margin: 14px 0 0; padding: 0; display: flex; flex-direction: column; gap: 8px; }
.ss-file-row {
  display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 4px 12px; align-items: center;
  background: var(--surface-alt); border-radius: 8px; padding: 10px 14px; text-align: left;
}
.ss-file-row .ss-file-name { font-weight: 700; color: var(--text); overflow-wrap: anywhere; min-width: 0; }
.ss-file-row .ss-file-meta { color: var(--text-muted); font-size: var(--step--1); }
.ss-file-row .ss-file-state { color: var(--text-muted); font-size: var(--step--1); justify-self: end; white-space: nowrap; }
.ss-file-row.is-error .ss-file-state { color: var(--bad); font-weight: 700; }
.ss-file-row.is-done .ss-file-state { color: var(--ok); font-weight: 700; }
.ss-file-row .ss-file-error { grid-column: 1 / -1; color: var(--bad); font-size: var(--step--1); margin: 0; overflow-wrap: anywhere; }
.ss-file-bar { grid-column: 1 / -1; height: 6px; border-radius: 999px; background: var(--surface-deep); overflow: hidden; }
.ss-file-bar i { display: block; height: 100%; width: 0%; background: var(--accent); border-radius: 999px; transition: width 0.25s ease; }
.ss-file-btn {
  background: none; border: 0; color: var(--text-muted); cursor: pointer; padding: 6px 8px;
  border-radius: 6px; font-size: var(--step--1); font-weight: 700; min-height: 32px; min-width: 32px;
}
.ss-file-btn:hover { color: var(--accent); background: var(--surface-deep); }

/* result card */
.ss-result-card { display: flex; flex-direction: column; gap: 14px; min-width: 0; }
.ss-result-arrive { animation: ss-arrive 0.35s var(--beat-ease) both; }
.ss-result-num {
  font-family: "Big Shoulders Display", "Karla", sans-serif; font-variant-numeric: tabular-nums lining-nums;
  font-weight: 700; font-size: clamp(56px, 8vw, 88px); line-height: 0.95; color: var(--accent);
  display: flex; align-items: baseline; gap: 10px; flex-wrap: wrap;
}
.ss-result-num .ss-result-unit { font-size: clamp(18px, 2.4vw, 28px); color: var(--text); font-weight: 700; letter-spacing: 0.04em; }
.ss-result-keyline { display: flex; align-items: baseline; gap: 10px; flex-wrap: wrap; }
.ss-result-key { font-size: 1.35rem; font-weight: 700; color: var(--text); }
.ss-result-camelot { color: var(--text-muted); font-weight: 700; }
.ss-result-conf { color: var(--text-muted); font-size: var(--step--1); }
.ss-kv { display: grid; grid-template-columns: auto 1fr; gap: 4px 16px; margin: 0; }
.ss-kv > dt { color: var(--text-muted); font-size: var(--step--1); }
.ss-kv > dd { margin: 0; font-weight: 700; color: var(--text); }
.ss-result-note { color: var(--text-muted); font-size: var(--step--1); margin: 0; }
.ss-result-note.is-warn { color: var(--warn); }
.ss-alt-note { color: var(--text-muted); font-size: var(--step--1); margin: 0; }

/* beat strip — the signature */
.beat-strip { display: flex; gap: 10px; align-items: flex-end; }
.beat { position: relative; width: 56px; height: 56px; border-radius: 10px; background: var(--surface-alt); }
.beat i { position: absolute; left: 50%; bottom: 9px; transform: translateX(-50%); width: 9px; height: 38%; border-radius: 4px; background: #3A4C70; }
.beat.down { background: #2A3956; }
.beat.down i { background: var(--accent); }
.beat-strip.is-live .beat i { animation: ss-beat var(--beat, 0.5s) infinite; }
.beat-strip.is-live .beat.down i { animation-name: ss-beat-down; }
.beat-strip.is-live .beat:nth-child(2) i { animation-delay: calc(var(--beat, 0.5s) * 1); }
.beat-strip.is-live .beat:nth-child(3) i { animation-delay: calc(var(--beat, 0.5s) * 2); }
.beat-strip.is-live .beat:nth-child(4) i { animation-delay: calc(var(--beat, 0.5s) * 3); }
@keyframes ss-beat { 0% { height: 64%; } 45% { height: 38%; } 100% { height: 38%; } }
@keyframes ss-beat-down { 0% { height: 100%; } 45% { height: 78%; } 100% { height: 78%; } }
@keyframes ss-arrive { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: none; } }

/* segmented control (half / full / double) */
.ss-seg { display: inline-flex; gap: 4px; background: var(--surface-deep); border-radius: 8px; padding: 4px; }
.ss-seg button {
  background: none; border: 0; border-radius: 6px; padding: 8px 14px; min-height: 40px;
  color: var(--text-muted); font-weight: 700; cursor: pointer;
}
.ss-seg button:hover { color: var(--text); }
.ss-seg button[aria-pressed="true"] { background: var(--accent); color: var(--on-accent); }
.ss-seg button[aria-checked="true"] { background: var(--accent); color: var(--on-accent); }
.ss-example-row { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; margin-top: 10px; }
.ss-example-credit { color: var(--text-muted); font-size: var(--step--1); margin: 0; }
.ss-example-credit a { color: inherit; }
.ss-meter-row { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; }

/* privacy badge */
.ss-privacy-badge { display: inline-flex; align-items: center; gap: 8px; color: var(--text-muted); font-size: var(--step--1); }
.ss-privacy-badge svg { color: var(--ok); flex: none; }

/* progress */
.ss-stage-title { font-family: "Karla", sans-serif; font-size: 1.05rem; font-weight: 700; color: var(--text); margin: 0; }
.ss-progress { height: 10px; border-radius: 999px; background: var(--surface-deep); overflow: hidden; }
.ss-progress i { display: block; height: 100%; width: 0%; background: var(--accent); border-radius: 999px; transition: width 0.3s ease; }
.ss-progress-num { color: var(--text-muted); font-size: var(--step--1); font-variant-numeric: tabular-nums; }
.ss-chips { display: flex; flex-wrap: wrap; gap: 8px; }
.ss-chip { display: inline-flex; align-items: center; gap: 6px; background: var(--surface-alt); border-radius: 999px; padding: 5px 12px; font-size: var(--step--1); color: var(--text-muted); }
.ss-chip.is-done { background: #2A3956; color: var(--accent); font-weight: 700; }

/* inputs */
.ss-input, .ss-textarea, .ss-select {
  background: var(--surface-alt); color: var(--text); border: 1px solid var(--control-line);
  border-radius: 8px; padding: 10px 14px; width: 100%; box-sizing: border-box;
}
.ss-input:focus, .ss-textarea:focus, .ss-select:focus { border-color: var(--accent); outline: none; }
.ss-input::placeholder, .ss-textarea::placeholder { color: #7B8DB0; }
.ss-label { display: block; font-weight: 700; color: var(--text); margin: 0 0 6px; }
.ss-field-hint { color: var(--text-muted); font-size: var(--step--1); margin: 6px 0 0; }
.ss-field-error { color: var(--bad); font-size: var(--step--1); margin: 6px 0 0; }

/* sections, FAQ, tables */
.ss-band { background: var(--surface); }
details.faq {
  background: var(--surface); border-radius: 10px; padding: 16px 20px; margin-bottom: 12px;
}
details.faq summary { cursor: pointer; font-weight: 700; color: var(--text); min-height: 32px; }
details.faq summary:hover { color: var(--accent); }
details.faq[open] summary { margin-bottom: 8px; }
details.faq p { color: var(--text-muted); margin: 0; }
.ss-scroll table { border-collapse: collapse; width: 100%; }
.ss-scroll th { text-align: left; font-weight: 700; color: var(--text-muted); font-size: var(--step--1); padding: 10px 14px; }
.ss-scroll td { padding: 12px 14px; vertical-align: top; }
.ss-scroll tbody tr { background: var(--surface); }
.ss-scroll tbody tr:nth-child(even) { background: var(--surface-alt); }
.ss-scroll caption { text-align: left; color: var(--text-muted); font-size: var(--step--1); padding-bottom: 8px; }

/* closing band */
.ss-closing { background: var(--surface); border-radius: var(--radius); padding: clamp(24px, 4vw, 40px); text-align: center; }

/* pricing */
.ss-plan { background: var(--surface); border-radius: var(--radius); padding: 24px; display: flex; flex-direction: column; gap: 12px; }
.ss-plan.is-featured { background: var(--surface-alt); }
.ss-plan .ss-plan-price { font-family: "Big Shoulders Display", "Karla", sans-serif; font-weight: 700; font-size: 2.6rem; line-height: 1; color: var(--accent); font-variant-numeric: tabular-nums; }
.ss-plan .ss-plan-price small { font-size: 1rem; color: var(--text-muted); font-family: "Karla", sans-serif; font-weight: 500; }
.ss-plan ul { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 8px; }
.ss-plan li { display: flex; gap: 8px; align-items: flex-start; color: var(--text); }
.ss-plan li svg { color: var(--ok); flex: none; margin-top: 3px; }
.ss-plan-flag { align-self: flex-start; background: var(--accent); color: var(--on-accent); border-radius: 999px; padding: 3px 12px; font-size: var(--step--1); font-weight: 700; }

/* ---------- forms, tap pad, plans, page heads, wait offer ---------- */
.ss-input {
  width: 100%;
  background: var(--surface-alt);
  border: 1px solid var(--control-line);
  border-radius: var(--radius-control);
  color: var(--text);
  padding: 10px 14px;
  font: inherit;
}
.ss-input::placeholder { color: var(--text-muted); opacity: 0.8; }
.ss-input:focus-visible { outline: 2px solid var(--accent); outline-offset: 1px; border-color: var(--accent); }
.ss-textarea { resize: vertical; min-height: 140px; }
.ss-contact { background: var(--surface); border-radius: var(--radius); padding: 28px; display: flex; flex-direction: column; gap: 18px; max-width: 720px; }
.ss-contact-fields { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }
@media (max-width: 720px) { .ss-contact-fields { grid-template-columns: 1fr; } }
.ss-contact-actions { display: flex; align-items: center; gap: 16px; flex-wrap: wrap; }
.ss-form-status { margin: 0; color: var(--text-muted); font-size: var(--step--1); }
.ss-form-status.is-error { color: var(--bad); }
.ss-contact-try { color: var(--text-muted); margin: 18px 0 0; }
.ss-page-head { max-width: 860px; }
.ss-page-head h1 { margin: 0 0 12px; }
.ss-lede { color: var(--text-muted); font-size: var(--step-1); line-height: 1.55; }
.ss-legal { max-width: 860px; }
.ss-legal h1 { margin: 0 0 8px; }

.ss-tap-pad {
  display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 10px;
  width: 100%; min-height: 190px;
  background: var(--accent); color: var(--on-accent);
  border: none; border-radius: 14px; cursor: pointer;
  font-family: "Big Shoulders Display", "Karla", sans-serif;
  -webkit-tap-highlight-color: transparent; touch-action: manipulation; user-select: none;
  padding: 16px;
}
.ss-tap-pad:hover { background: var(--accent-hover); }
.ss-tap-pad:active { background: var(--accent-active); }
.ss-tap-pad:focus-visible { outline: 3px solid var(--text); outline-offset: 3px; }
.ss-tap-pad-word { font-size: 2rem; font-weight: 700; letter-spacing: 0.04em; }
.ss-tap-pad-hint { font-family: "Karla", "Segoe UI", sans-serif; font-size: var(--step--1); font-weight: 400; opacity: 0.85; }
.ss-tap-inputs { display: flex; flex-direction: column; gap: 16px; }
.ss-tap-readout { display: flex; flex-direction: column; gap: 14px; }
.ss-readout-label { margin: 0; color: var(--text-muted); font-size: var(--step--1); letter-spacing: 0.02em; }
.ss-tap-meta { margin: 0; color: var(--text-muted); font-size: var(--step--1); }
.ss-tap-answer { margin: 0; max-width: 36ch; line-height: 1.5; }
.ss-tap-from { margin: 0; color: var(--accent); font-size: var(--step--1); font-weight: 700; }

.ss-plans-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 18px; align-items: stretch; }
@media (max-width: 900px) { .ss-plans-grid { grid-template-columns: 1fr; } }
.ss-plan-card { background: var(--surface); border-radius: var(--radius); padding: 24px; display: flex; flex-direction: column; gap: 12px; }
.ss-plan-name { margin: 0; font-size: var(--step-2); }
.ss-plan-price { margin: 0; font-family: "Big Shoulders Display", "Karla", sans-serif; font-size: 2.6rem; font-weight: 700; color: var(--accent); line-height: 1; font-variant-numeric: tabular-nums; }
.ss-plan-price small { font-size: var(--step--1); color: var(--text-muted); font-family: "Karla", "Segoe UI", sans-serif; font-weight: 400; margin-left: 6px; }
.ss-plan-body { margin: 0; color: var(--text-muted); font-size: var(--step--1); }
.ss-plan-coming { align-self: flex-start; margin: 0; background: var(--surface-alt); color: var(--text-muted); border-radius: 999px; padding: 4px 12px; font-size: var(--step--1); }
.ss-plan-cta { margin: auto 0 0; }
.ss-plans-note { color: var(--text-muted); font-size: var(--step--1); margin: 14px 0 0; }

.ss-wait-offer {
  background: var(--accent-soft);
  border-radius: 10px;
  padding: 14px 16px;
  display: flex; flex-direction: column; gap: 8px; align-items: flex-start;
}
.ss-wait-offer ul { margin: 0; padding-left: 18px; color: var(--text); font-size: var(--step--1); display: flex; flex-direction: column; gap: 4px; }
.ss-wait-title { margin: 0; font-weight: 700; color: var(--accent); }
.ss-wait-line { margin: 0; color: var(--text-muted); font-size: var(--step--1); }

.ss-files { list-style: none; margin: 14px 0 0; padding: 0; display: flex; flex-direction: column; gap: 8px; }
.ss-file-row {
  display: flex; align-items: center; gap: 10px; flex-wrap: wrap;
  background: var(--surface-deep, #16202e);
  border-radius: 10px; padding: 10px 12px; font-size: var(--step--1);
}
.ss-file-name { color: var(--text); word-break: break-all; }
.ss-file-meta { color: var(--text-muted); }
.ss-file-state.is-done { color: var(--accent); font-weight: 700; font-variant-numeric: tabular-nums; }
.ss-file-bar { flex-basis: 100%; height: 6px; border-radius: 999px; background: var(--surface-alt); overflow: hidden; display: block; }
.ss-file-bar i { display: block; height: 100%; background: var(--accent); border-radius: 999px; transition: width 0.3s var(--beat-ease, ease); }
.ss-file-error { flex-basis: 100%; color: var(--bad); display: flex; gap: 12px; align-items: center; flex-wrap: wrap; }
.ss-file-btn {
  border: none; background: transparent; color: var(--text-muted); cursor: pointer;
  font: inherit; font-size: var(--step--1); text-decoration: underline; text-underline-offset: 2px;
  padding: 4px 6px; border-radius: 6px; min-height: 24px; min-width: 24px;
}
.ss-file-btn:hover { color: var(--accent); }
.ss-file-btn:focus-visible { outline: 2px solid var(--text); }

/* ---------- pricing + comparison pages ---------- */
.ss-page { max-width: 1060px; margin-inline: auto; padding: 44px 24px 80px; display: flex; flex-direction: column; gap: 64px; }
.ss-page-head { max-width: 800px; }
.ss-page-head h1 { font-size: var(--step-4); margin: 0 0 12px; }
.ss-page-intro { margin: 0; font-size: var(--step-1); line-height: 1.5; max-width: 68ch; }
.ss-page-cta { margin-top: 20px; display: flex; flex-wrap: wrap; gap: 12px; }
.ss-page h2 { font-size: var(--step-3); margin: 0; text-wrap: balance; }
.ss-prose { margin: 10px 0 0; max-width: 72ch; }
.ss-table-note { margin: 10px 0 0; font-size: var(--step--1); color: var(--text-muted); }
.ss-scroll { overflow-x: auto; }
.ss-restack tr.ss-row-ours { background: var(--accent-soft); }
.ss-restack tr.ss-row-ours th { color: var(--accent); }
.ss-plan-table th:nth-child(3), .ss-plan-table td:nth-child(3),
.ss-plan-table th:nth-child(4), .ss-plan-table td:nth-child(4) { background: var(--surface-alt); }
.ss-plans-note { margin: 14px 0 0; color: var(--text-muted); font-size: var(--step--1); max-width: 68ch; }
.ss-plan-periods { display: inline-flex; gap: 4px; background: var(--surface-alt); border-radius: 999px; padding: 4px; position: relative; }
.ss-plan-periods label { cursor: pointer; border-radius: 999px; padding: 6px 16px; font-size: var(--step--1); font-weight: 700; color: var(--text-muted); min-height: 36px; display: inline-flex; align-items: center; }
.ss-plan-periods input { position: absolute; opacity: 0; pointer-events: none; }
.ss-plan-periods label:has(input:checked) { background: var(--accent); color: var(--on-accent); }
.ss-plan-periods label:has(input:focus-visible) { outline: 2px solid var(--text); outline-offset: 1px; }
.ss-plan { background: var(--surface); border-radius: var(--radius); padding: 22px; display: flex; flex-direction: column; gap: 12px; }
.ss-plan[data-featured] { border: 1px solid var(--accent); }
.ss-plan-name { font-size: var(--step-1); margin: 0; }
.ss-plan-rec { display: inline-block; font-size: var(--step--1); background: var(--accent); color: var(--on-accent); border-radius: 999px; padding: 2px 10px; margin-inline-start: 8px; vertical-align: middle; }
.ss-plan-price { margin: 0; display: flex; align-items: baseline; gap: 8px; }
.ss-plan-amount { font-size: var(--step-5); font-weight: 800; font-variant-numeric: tabular-nums; letter-spacing: -0.01em; }
.ss-plan-period { color: var(--text-muted); }
.ss-plan-terms { color: var(--text-muted); font-size: var(--step--1); max-width: 46ch; }
.ss-plan-action { margin-top: auto; display: flex; flex-direction: column; gap: 8px; }
.ss-plan-pending { display: flex; align-items: center; justify-content: center; min-height: 44px; width: 100%; border-radius: var(--radius-control); background: var(--accent-soft); color: var(--text-muted); font-weight: 700; border: 1px solid var(--accent-line); }
.ss-plan-saving { font-size: var(--step--1); color: var(--text-muted); }
.ss-plans { display: grid; gap: 16px; }
@media (min-width: 760px) { .ss-plans { grid-template-columns: 1fr 1fr; align-items: stretch; } }
.ss-compare-grid { display: grid; gap: 40px; }
.ss-compare-main { display: flex; flex-direction: column; gap: 56px; min-width: 0; }
.ss-compare-aside { min-width: 0; }
.ss-compare-aside p { margin: 8px 0 0; max-width: 60ch; }
.ss-aside-items { display: flex; flex-direction: column; gap: 12px; margin-top: 16px; }
.ss-aside-item { background: var(--surface); border-radius: var(--radius); padding: 16px 18px; }
.ss-aside-item h3 { margin: 0 0 6px; font-size: var(--step-0); }
.ss-aside-item p { margin: 0; font-size: var(--step--1); }
@media (min-width: 1000px) {
  .ss-compare-grid { grid-template-columns: minmax(0, 2fr) minmax(0, 1fr); align-items: start; }
  .ss-compare-aside { position: sticky; top: 96px; }
}
.ss-rivals { display: grid; gap: 14px; margin-top: 16px; }
@media (min-width: 640px) { .ss-rivals { grid-template-columns: 1fr 1fr; } }
.ss-rival { background: var(--surface); border-radius: var(--radius); padding: 18px 20px; }
.ss-rival h3 { margin: 0 0 6px; font-size: var(--step-0); }
.ss-rival p { margin: 0; font-size: var(--step--1); }
.ss-notes { display: grid; gap: 14px; margin-top: 16px; }
@media (min-width: 640px) { .ss-notes { grid-template-columns: 1fr 1fr; } }
@media (max-width: 760px) {
  .ss-restack thead { display: none; }
  .ss-restack tbody, .ss-restack tr, .ss-restack td, .ss-restack th[scope="row"] { display: block; }
  .ss-restack tr { background: var(--surface); border-radius: var(--radius); padding: 8px 14px; margin-block: 10px; }
  .ss-restack td { border: 0; padding: 6px 0; }
  .ss-restack td::before { content: attr(data-label); display: block; font-size: var(--step--1); color: var(--text-muted); font-weight: 700; }
}

/* ---------- responsive ---------- */
.ss-footer ul { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 6px; }
.ss-footer-group { min-width: 0; }
.ss-footer-note { max-width: 68ch; margin: 0 0 8px; }
@media (max-width: 900px) {
  .ss-result-num { font-size: clamp(48px, 16vw, 64px); }
  .beat { width: 44px; height: 44px; }
  .beat-strip { gap: 8px; }
}
@media (prefers-reduced-motion: reduce) {
  .beat-strip.is-live .beat i, .ss-drop.is-over::after, .ss-drop.over::after { animation: none !important; }
  .ss-result-arrive { animation: none; }
  .ss-progress i, .ss-file-bar i { transition: none; }
}
`;
