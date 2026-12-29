// The words the site's own code writes, in every language the site serves.
//
// Page copy lives in content/*.json. Everything else a visitor reads comes
// from here: a tool's labels, buttons, placeholders, progress and result
// states, error messages and their fixes, aria-labels, the header's and the
// footer's own words. A component never writes a sentence inline.
//
// How a page uses it: the page (a server component) knows its language
// (the resolved locale's code, or siteConfig.language) and passes
// `uiStringsFor(language)` to its "use client" tool as a prop; the tool
// renders `t.someKey`. This module imports nothing, so a client component
// that does import it ships only these strings, never lib/site-config.json.

/** Every string the site's code uses, in the primary language. */
const primary = {
  // chrome
  skipToContent: "Skip to content",
  menuOpen: "Menu",
  footerShipsite: "Free website by ShipSite",
  footerCopyright: "© Free BPM Finder Online",

  // BPM finder tool
  bpmToolLabel: "BPM and key finder",
  bpmOutputLabel: "Detected tempo and key",
  chooseFile: "Choose file",
  dropTitle: "Drop an audio or video file",
  dropHint: "or pick one — MP3, WAV, M4A, FLAC, OGG, MP4 and more",
  privacyBadge: "Runs in your browser — files never leave your device",
  filesList: "Files",
  fileQueued: "Queued",
  fileWorking: "Reading",
  fileDone: "Done",
  fileFailed: "Failed",
  stageDecode: "Decoding audio",
  stageOnsets: "Finding the beat",
  stageTempo: "Measuring the tempo",
  stageKey: "Reading the key",
  bpmLabel: "BPM",
  keyLabel: "Key",
  camelotLabel: "Camelot",
  confidenceLabel: "Confidence",
  lengthLabel: "Length",
  confidenceHigh: "High — steady beat, safe to beatmatch",
  confidenceMedium: "Moderate — faint beat, check by ear",
  confidenceLow: "Low — no steady pulse, tap it instead",
  confidenceNone: "Too little audio here to measure — try a longer file",
  beatStripAriaFour: "Four beats pulsing at the detected tempo, amber on the one",
  beatStripAriaThree: "Three beats pulsing at the detected tempo, amber on the one",
  halftime: "Half",
  normaltime: "Full",
  doubletime: "Double",
  scaleGroupLabel: "Tempo multiple",
  meterLabel: "Bars",
  meter44: "4/4",
  meter34: "3/4",
  barsNote: "≈ {beats} beats — {bars} bars of {meter}",
  sampleSongLabel: "Try a sample song",
  sampleLoading: "Loading sample…",
  sampleFailed: "The sample could not load — check your connection and try again.",
  sampleCreditBefore: "Sample: “Ja-Da” (1918) by Bernie & Carleton — ",
  tapSampleLabel: "Try a sample tap",
  tapSampleCreditBefore: "Sample: a steady tap at the tempo our engine measures for “Ja-Da” (1918), the same ",
  archiveCreditLink: "public-domain recording on the Internet Archive",
  sampleCreditAfter: ".",
  tapSampleIntervals: "766,766,766,766,766,766,766,766,766,766,766,766",
  copyResult: "Copy",
  copied: "Copied",
  exportCsv: "Export CSV",
  csvEmpty: "Analyze a file first — the export collects every result on the page.",
  checkByTapping: "Check by tapping",
  startOver: "Start over",
  retry: "Retry",
  removeFile: "Remove file",
  errUnsupported: "That file isn't audio or video. Drop an audio or video file — MP3, WAV, M4A, FLAC, OGG or MP4.",
  errDecode: "Your browser couldn't decode this file. It may be damaged or in a format the browser can't read — try MP3 or WAV.",

  // result words + values
  confWordHigh: "High",
  confWordModerate: "Moderate",
  confWordLow: "Low",
  confWordNone: "—",
  dashValue: "—",
  altTimeNote: "Half time {half} BPM, double time {double} BPM",
  filesOne: "1 file",
  filesMany: "{n} files",
  ofFiles: "{done} of {n} files",
  copyFail: "Copying failed — select the text instead.",
  csvSaved: "Saved bpm-results.csv",
  closingAction: "Find a BPM now",
  homeClosingTitle: "Find your tempo now",
  homeClosingLine: "Drop a file and the answer stays on your device — free, no account.",
  pricingComingSoon: "Coming soon — sales are not open yet. The free tools need no account and stay free.",
  useItNow: "Use it now",
  contactTryTool: "Want to try the tools first? Open the free [BPM and key finder](/).",
  tapClosingTitle: "Tap a tempo now",
  tapClosingLine: "The pad is ready — every reading stays on your device.",
  pricingClosingTitle: "Start with the free finder",
  pricingClosingLine: "Every reading runs in your browser, free, with no account.",
  comingSoonShort: "Coming soon",
  billingLegend: "Billing period",
  billingMonthly: "Monthly billing",
  billingYearly: "Yearly billing",
  bestValue: "Best value",
  pricePerMonth: "per month",
  paymentsNotSetUp: "Payments are not set up yet",
  pricingSaveYearly: "Save $32.88 a year compared to monthly billing.",
  pricingNoSaving: "No saving compared to yearly billing — stop whenever.",
  lastCheckedLead: "Prices and limits last checked",
  waitOfferTitle: "Batch analysis is coming",
  waitOfferLine: "The planned Pro tier adds big batches and priority lanes for long queues — free single files stay exactly as they are.",
  waitOfferB1: "Planned: analyze up to 100 files in one run",
  waitOfferB2: "Planned: 50 batch runs a day",
  waitDismiss: "Not now",

  // tap tempo tool
  tapToolLabel: "Tap tempo",
  tapPadHint: "Tap the pad in time with the beat — or press the Space key",
  tapPadAria: "Tap to record the beat",
  tapPadVerb: "Tap",
  tapPasteLabel: "Or paste tap intervals in milliseconds",
  tapPastePlaceholder: "e.g. 500, 500, 500, 500",
  tappedBpm: "Tapped BPM",
  tapsCount: "{n} taps",
  tapAverage: "average of your last taps",
  tapReset: "Reset",
  tapFromFinder: "Sent from the BPM finder:",
  tapSettle: "The average settles after about 4 taps",
  tapNoIntervals: "No numbers found in that text — paste intervals like 500, 500, 500.",
  tapNeedMore: "Only one usable tap interval in that text — a tempo needs at least two. Paste intervals like 500, 500, 500, or tap the pad.",
  tapTryFinder: "Have a file? Find its BPM and key",

  // contact form
  contactName: "Your name",
  contactEmail: "Your email",
  contactMessage: "Your message",
  contactSend: "Send message",
  contactSending: "Sending…",
  contactSent: "Thanks — your message is stored. We reply by email.",
  contactFailed: "Couldn't send your message. Check your connection and try again.",
  contactEmailInvalid: "Add a valid email so we can reply.",
  contactMessageRequired: "Write a short message first.",
} satisfies Record<string, string>;

export type UiStringKey = keyof typeof primary;
export type UiStrings = Record<UiStringKey, string>;

/** Each secondary language, keyed by its locale code ("es", "pt"). Written
 * for that market, not translated word for word: its examples, units and
 * genres are the ones its visitors know. A key left out shows the primary
 * text, which QA reports on that locale's pages. */
const translations: Record<string, Partial<UiStrings>> = {};

/** The strings of one language, the primary text filling any key it lacks. */
export function uiStringsFor(language: string): UiStrings {
  const code = (language || "").trim().toLowerCase();
  const own = translations[code] ?? translations[code.split("-")[0]] ?? {};
  return { ...primary, ...own } as UiStrings;
}

/** Fill "{name}" slots: formatMessage(t.toolErrorTooLarge, { limit: "50 MB" }). */
export function formatMessage(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (slot, name: string) => (name in values ? String(values[name]) : slot));
}

/** A number as this language writes it (1,234.5 or 1.234,5). */
export function formatNumber(value: number, language: string, options?: Intl.NumberFormatOptions): string {
  return new Intl.NumberFormat(language || "en", options).format(value);
}

/** A price in its own currency, as this language writes it (R$ 29,90, 9,99 €). */
export function formatPrice(amount: number, currency: string, language: string): string {
  return new Intl.NumberFormat(language || "en", { style: "currency", currency }).format(amount);
}
