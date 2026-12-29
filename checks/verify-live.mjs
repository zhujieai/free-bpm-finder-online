// The functional gate for Free BPM Finder Online: every control a visitor can
// use, driven with real input, on the deployed copy. Run by verify_live with
// SHIPSITE_URL and SHIPSITE_BROWSER set. Prints one VERIFY_LIVE line and exits
// 0 only when everything passed.
import { chromium, webkit } from "playwright";
import fs from "node:fs";
import path from "node:path";

const BASE = process.env.SHIPSITE_URL;
const BROWSER = process.env.SHIPSITE_BROWSER || "chromium";
const IS_CHROMIUM = BROWSER === "chromium";
const MANIFEST = process.env.SHIPSITE_FIXTURES
  ? JSON.parse(fs.readFileSync(process.env.SHIPSITE_FIXTURES, "utf8"))
  : null;

const controls = [];
const downloads = [];
const overflow = [];
let consoleErrors = [];
let failedRequests = [];
const realInput = [];
let share = null; // the site has no share links; omitted from the line

const ok = (name, cond, detail) => {
  controls.push({ name, ok: !!cond, detail: String(detail).slice(0, 120) });
  return !!cond;
};

/** A 16-bit mono PCM WAV click track at `bpm` (a synthetic ground truth). */
function clickTrackWav(bpm, seconds, sampleRate = 22050) {
  const n = Math.round(seconds * sampleRate);
  const data = Buffer.alloc(n * 2);
  const beatLen = (60 / bpm) * sampleRate;
  for (let beat = 0; beat * beatLen < n; beat++) {
    const start = Math.round(beat * beatLen);
    for (let i = 0; i < sampleRate / 10 && start + i < n; i++) {
      const t = i / sampleRate;
      // 8 ms noise attack, then a decaying 1 kHz tone: an unmissable onset.
      const amp = i < 0.008 * sampleRate ? 0.8 : 0.6 * Math.exp(-t * 60);
      const tone = i < 0.008 * sampleRate ? (Math.random() * 2 - 1) : Math.sin(2 * Math.PI * 1000 * t);
      const s = Math.max(-1, Math.min(1, amp * tone));
      data.writeInt16LE(Math.round(s * 32767), (start + i) * 2);
    }
  }
  const header = Buffer.alloc(44);
  header.write("RIFF", 0); header.writeUInt32LE(36 + data.length, 4); header.write("WAVE", 8);
  header.write("fmt ", 12); header.writeUInt32LE(16, 16); header.writeUInt16LE(1, 20);
  header.writeUInt16LE(1, 22); header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(sampleRate * 2, 28); header.writeUInt16LE(2, 32); header.writeUInt16LE(16, 34);
  header.write("data", 36); header.writeUInt32LE(data.length, 40);
  return Buffer.concat([header, data]);
}

async function watch(page) {
  page.on("console", (msg) => {
    if (msg.type() === "error" && !msg.text().includes("[Report Only]")) consoleErrors.push(msg.text().slice(0, 200));
  });
  page.on("requestfailed", (req) => {
    if (!req.url().includes(new URL(BASE).host)) return;
    const err = req.failure()?.errorText || "";
    // A load the browser itself cancelled at navigation (WebKit "Load
    // request cancelled", Chromium net::ERR_ABORTED) never reached the
    // server; only failures the site caused count.
    if (/cancel|abort|interrupt/i.test(err)) return;
    failedRequests.push(`${req.url()} ${err}`);
  });
  page.on("response", (res) => {
    if (res.url().includes(new URL(BASE).host) && res.status() >= 400) failedRequests.push(`${res.url()} ${res.status()}`);
  });
}

async function resultBpm(page, timeoutMs) {
  const num = page.locator('[data-tool-output] .ss-result-num').first();
  await page.waitForFunction(
    () => {
      const el = document.querySelector('[data-tool-output] .ss-result-num');
      return el && /\d/.test(el.textContent || "");
    },
    { timeout: timeoutMs },
  );
  return parseFloat((await num.textContent()).replace(/[^\d.]/g, ""));
}

function tempoMatches(shown, truth) {
  if (!Number.isFinite(shown) || !Number.isFinite(truth)) return false;
  return Math.abs(shown - truth) <= 2 || Math.abs(shown * 2 - truth) <= 2 || Math.abs(shown / 2 - truth) <= 2;
}

async function runFinder(page, filePath, timeoutMs, label, truthBpm, truthSeconds) {
  const t0 = Date.now();
  await page.locator('input[type="file"]').first().setInputFiles(filePath);
  let lastStage = "";
  let lastChange = Date.now();
  let finished = false;
  try {
    while (Date.now() - t0 < timeoutMs) {
      const out = page.locator('[data-tool-output] .ss-result-num').first();
      if ((await out.count()) && /\d/.test((await out.textContent()) || "")) { finished = true; break; }
      const stage = (await page.locator('[data-tool-output]').first().textContent().catch(() => "")) || "";
      const progress = (await page.locator("text=/Decoding|Finding the beat|Measuring|Reading the key|Reading|%|\\d+ of/").count()) > 0
        ? (await page.locator("text=/Decoding|Finding the beat|Measuring|Reading the key/").first().textContent().catch(() => ""))
        : "";
      const sig = `${progress}`;
      if (sig && sig !== lastStage) { lastStage = sig; lastChange = Date.now(); }
      else if (Date.now() - lastChange > 120000) break; // nothing changing for 2 min
      await page.waitForTimeout(1500);
    }
  } catch { /* timeout path reports below */ }
  const seconds = Math.round((Date.now() - t0) / 1000);
  if (!finished) {
    realInput.push({ tool: label, ok: false, finished: false, seconds, detail: "no numeric result appeared" });
    return null;
  }
  const bpm = await resultBpm(page, 5000);
  const lengthText = await page.locator('[data-tool-output] dd').last().textContent().catch(() => "");
  const [mm, ss] = lengthText.trim().split(":").map(Number);
  const shownSeconds = mm * 60 + ss;
  const goodTempo = truthBpm == null ? true : tempoMatches(bpm, truthBpm);
  const goodLength = truthSeconds == null ? true : Math.abs(shownSeconds - truthSeconds) <= 5;
  realInput.push({
    tool: label, ok: goodTempo && goodLength, finished: true, seconds,
    detail: `${bpm} BPM shown (truth ${truthBpm ?? "n/a"}), length ${lengthText.trim()} (truth ${truthSeconds ?? "n/a"}s)`,
  });
  return { bpm, lengthText: lengthText.trim() };
}

const run = async () => {
  fs.mkdirSync(".cache", { recursive: true });
  const clickWav = ".cache/click-128.wav";
  if (!fs.existsSync(clickWav)) fs.writeFileSync(clickWav, clickTrackWav(128, 16));

  const browserType = IS_CHROMIUM ? chromium : webkit;
  const browser = await browserType.launch();
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  await watch(page);

  // ---- real fixture input FIRST (Chromium only), on the deployed origin ----
  if (IS_CHROMIUM && MANIFEST) {
    const a = (MANIFEST.assignments || []).find((x) => x.tool === "bpm-finder" && x.input === "file");
    if (a && MANIFEST.fixtures[a.fixture]) {
      const fx = MANIFEST.fixtures[a.fixture];
      const file = path.join(process.cwd(), MANIFEST.dir, fx.file);
      const truth = fx.truth || {};
      await page.goto(BASE + "/", { waitUntil: "domcontentloaded" });
      const r = await runFinder(page, file, 480000, "bpm-finder", truth.bpm, truth.seconds);
      if (r) {
        // Half / Double / Full follow the setting.
        const before = r.bpm;
        await page.getByRole("radio", { name: "Half" }).click();
        const halfChecked = await page.getByRole("radio", { name: "Half" }).getAttribute("aria-checked");
        ok("half is checked after click", halfChecked === "true", `aria-checked=${halfChecked}`);
        const afterHalf = await resultBpm(page, 5000);
        ok("scale half", Math.abs(afterHalf * 2 - before) < 0.2, `${before} → ${afterHalf}`);
        await page.getByRole("radio", { name: "Double" }).click();
        const afterDouble = await resultBpm(page, 5000);
        ok("scale double", Math.abs(afterDouble - before * 2) < 0.2, `${before} → ${afterDouble}`);
        await page.getByRole("radio", { name: "Full" }).click();
        const afterFull = await resultBpm(page, 5000);
        ok("scale full", Math.abs(afterFull - before) < 0.2, `${before} → ${afterFull}`);
        // Meter 4/4 ↔ 3/4 reshapes the strip and the bar count.
        const strip4 = await page.locator('.beat-strip[data-beats="4"]').count();
        ok("meter default 4/4", strip4 > 0, `strip[data-beats=4] x${strip4}`);
        await page.locator('.ss-seg button:has-text("3/4")').click();
        const strip3 = await page.locator('.beat-strip[data-beats="3"]').count();
        const note3 = await page.locator("text=/bars of 3\\/4/").count();
        ok("meter 3/4", strip3 > 0 && note3 > 0, `strip x${strip3}, note x${note3}`);
        const checked = await page.locator('.ss-seg button:has-text("3/4")').getAttribute("aria-checked");
        ok("meter selected state", checked === "true", `aria-checked=${checked}`);
        await page.locator('.ss-seg button:has-text("4/4")').click();
        // Copy feedback.
        await page.getByRole("button", { name: "Copy" }).click();
        await page.waitForTimeout(300);
        const copied = await page.getByRole("button", { name: /Copied/ }).count();
        ok("copy feedback", copied > 0, "button flips to Copied");
        // CSV download: header row + this file in it.
        try {
          const [dl] = await Promise.all([
            page.waitForEvent("download", { timeout: 15000 }),
            page.getByRole("button", { name: "Export CSV" }).click(),
          ]);
          const p = await dl.path();
          const bytes = fs.readFileSync(p);
          const head = bytes.subarray(0, 40).toString("utf8");
          downloads.push({
            name: "csv", ok: bytes.length > 0 && /^"File","BPM"/.test(head) && bytes.includes(Buffer.from(fx.file)),
            type: head.split("\n")[0].slice(0, 30), bytes: bytes.length,
          });
        } catch (e) {
          downloads.push({ name: "csv", ok: false, type: "-", bytes: 0 });
        }
        // First screen: input, result, adjust controls and download all inside
        // the first 900px.
        const rects = {};
        for (const [name, sel] of [
          ["dropzone", '.ss-dropzone, [data-tool-input="file"], input[type="file"]'],
          ["result", '[data-tool-output]'],
          ["scale group", '.ss-seg[role="radiogroup"]'],
          ["csv button", 'button:has-text("Export CSV")'],
        ]) {
          rects[name] = await page.locator(sel).first().evaluate((el) => {
            const r = el.getBoundingClientRect();
            return Math.round(r.bottom);
          }).catch(() => 99999);
        }
        const vh = 900;
        ok("first screen fits", Object.entries(rects).every(([, b]) => b <= vh),
          `bottoms ${JSON.stringify(rects)} vs ${vh}`);
        // "Check by tapping" carries the detected value.
        const tapHref = await page.locator('a:has-text("Check by tapping")').getAttribute("href");
        ok("check-by-tapping link", /\/tap-tempo\/\?bpm=\d/.test(tapHref || ""), tapHref || "missing");
        // Start over with the result present, then a fresh run and remove-file.
        await page.getByRole("button", { name: "Start over" }).click();
        await page.waitForTimeout(300);
        ok(
          "start over",
          (await page.locator('input[type="file"]').count()) > 0 &&
            (await page.locator('[data-tool-output] .ss-result-num').count()) === 0,
          "dropzone back, old result gone",
        );
        const re = await runFinder(page, path.resolve(clickWav), 120000, "bpm-finder-restart", 128, 16);
        if (!re) ok("re-run after start over", false, "no result on second run");
        else ok("re-run after start over", tempoMatches(re.bpm, 128), `${re.bpm} vs 128`);
        const removeBtn = page.getByRole("button", { name: "Remove file" });
        if (await removeBtn.count()) {
          await removeBtn.first().click();
          await page.waitForTimeout(200);
          ok("remove file", (await page.locator('[data-tool-output] .ss-result-num').count()) === 0, "result goes with its file");
        }
      }
    }
  }

  // ---- short core flow everywhere: synthetic 128 BPM track ----
  await page.goto(BASE + "/", { waitUntil: "domcontentloaded" });
  const short = await runFinder(page, path.resolve(clickWav), 120000, "bpm-finder-synthetic", 128, 16);
  if (!short) ok("synthetic run", false, "no result for the 128 BPM click track");
  else ok("synthetic run", tempoMatches(short.bpm, 128), `${short.bpm} vs 128`);

  // ---- the sample example: a real public-domain 1918 recording (78.3 BPM) ----
  await page.goto(BASE + "/", { waitUntil: "domcontentloaded" });
  const exBtn = page.getByRole("button", { name: "Try a sample song" });
  ok("sample button present", (await exBtn.count()) > 0, "Try a sample song button");
  if (await exBtn.count()) {
    await exBtn.click();
    const exBpm = await resultBpm(page, 90000);
    ok("sample song result", tempoMatches(exBpm, 78.3), `${exBpm} vs 78.3`);
    ok("sample credit visible", (await page.locator('a[href*="archive.org"]').count()) > 0, "archive.org credit link");
    await page.getByRole("button", { name: "Start over" }).click();
    await page.waitForTimeout(200);
  }

  // ---- tap tempo page ----
  await page.goto(BASE + "/tap-tempo/", { waitUntil: "domcontentloaded" });
  const idle = await page.locator('.ss-result-num').first().textContent();
  ok("tap idle empty", !(idle || "").match(/\d/), `readout at load: ${idle.trim().slice(0, 8)}`);
  // REAL INPUT FIRST (Chromium): the tap tool's core job on the platform
  // fixture — the full 2,065-word story fed to the long-text taps input —
  // before any sample. Honest outcomes: a named "too few intervals" note with
  // the readout unchanged, or a tempo read from real numbers in the text.
  if (IS_CHROMIUM && MANIFEST) {
    const ta = (MANIFEST.assignments || []).find((x) => x.tool === "tap-tempo");
    const tf = ta && MANIFEST.fixtures[ta.fixture];
    if (tf) {
      const t0 = Date.now();
      const before = ((await page.locator(".ss-result-num").first().textContent()) || "").trim();
      const text = fs.readFileSync(path.join(process.cwd(), MANIFEST.dir, tf.file), "utf8");
      await page.fill("#tap-paste", text);
      await page.waitForTimeout(600);
      // When the note is the whole answer it replaces the number readout, so
      // the num element may be absent; only a count() read is safe.
      const numEl = page.locator(".ss-result-num");
      const after = (await numEl.count())
        ? ((await numEl.first().textContent()) || "").trim()
        : "";
      const note = await page.locator("text=/No numbers found|Only one usable/").count();
      const read = /\d/.test(after) ? parseFloat(after.replace(/[^\d.]/g, "")) : null;
      const truth = tf.truth || {};
      const honest =
        (note > 0 && !/\d/.test(after)) || // named note as the whole answer, no tempo claimed
        (note > 0 && /\d/.test(after) === /\d/.test(before)) || // previous result kept
        (read != null && read >= 30 && read <= 300);
      const good = honest && (truth.bpm == null || note > 0 || tempoMatches(read, truth.bpm));
      realInput.push({
        tool: "tap-tempo", fixtures: [ta.fixture], ok: good, finished: true,
        seconds: Math.round((Date.now() - t0) / 1000),
        detail: note > 0
          ? `${text.length}-char prose → named "too few intervals" answer${/\d/.test(after) ? ", last result kept" : ", no tempo claimed"}`
          : `prose → ${read} BPM from numbers in the text (truth ${truth.bpm ?? "n/a"})`,
      });
      ok("tap real input", good, note > 0 ? `named note${/\d/.test(after) ? ", readout kept" : " as the answer"}` : `read ${read} BPM`);
    }
  }
  // The tap sample: a steady tap at the sample song's measured tempo (78.3).
  const tapEx = page.getByRole("button", { name: "Try a sample tap" });
  ok("tap sample button", (await tapEx.count()) > 0, "Try a sample tap button");
  if (await tapEx.count()) {
    await tapEx.click();
    await page.waitForFunction(
      () => /\d/.test(document.querySelector(".ss-result-num")?.textContent || ""),
      { timeout: 5000 },
    );
    const exTap = parseFloat(((await page.locator(".ss-result-num").first().textContent()) || "").replace(/[^\d.]/g, ""));
    ok("tap sample reads song tempo", Math.abs(exTap - 78.3) < 0.2, `readout ${exTap} vs 78.3`);
    ok("tap sample credit", (await page.locator('a[href*="archive.org"]').count()) > 0, "archive.org credit link");
    await page.getByRole("button", { name: "Reset" }).click();
    await page.waitForTimeout(200);
  }
  const pad = page.locator(".ss-tap-pad");
  await pad.click();
  for (let i = 0; i < 9; i++) { await page.waitForTimeout(500); await pad.click(); }
  const tapped = parseFloat(((await page.locator(".ss-result-num").first().textContent()) || "").replace(/[^\d.]/g, ""));
  ok("tap 10 at ~500ms", tapped > 110 && tapped < 130, `readout ${tapped}`);
  const strip = await page.locator('.beat-strip').count();
  ok("tap strip", strip > 0, "beat strip visible after taps");
  if (IS_CHROMIUM && MANIFEST) {
    const a = (MANIFEST.assignments || []).find((x) => x.tool === "tap-tempo");
    if (a && MANIFEST.fixtures[a.fixture]) {
      const text = fs.readFileSync(path.join(process.cwd(), MANIFEST.dir, MANIFEST.fixtures[a.fixture].file), "utf8");
      await page.fill("#tap-paste", text.slice(0, 2000));
      await page.waitForTimeout(400);
      const note = await page.locator("text=/No numbers found|Only one usable/").count();
      const kept = !!(await page.locator(".ss-result-num").first().textContent()).match(/\d/);
      ok("paste prose rejected honestly", note > 0 && kept, "named note shown, last result kept");
    }
  }
  await page.fill("#tap-paste", "500,500,500,500,500,500,500,500,500,500,500,500");
  await page.waitForTimeout(300);
  const pasted = parseFloat(((await page.locator(".ss-result-num").first().textContent()) || "").replace(/[^\d.]/g, ""));
  ok("paste 12x500ms = 120", Math.abs(pasted - 120) < 0.1, `readout ${pasted}`);
  await page.getByRole("button", { name: "Reset" }).click();
  await page.waitForTimeout(200);
  const resetted = await page.locator(".ss-result-num").first().textContent();
  const pasteVal = await page.inputValue("#tap-paste");
  ok("reset clears", !resetted.match(/\d/) && pasteVal === "", `readout ${resetted.trim().slice(0, 4)}, field "${pasteVal}"`);
  await page.goto(BASE + "/tap-tempo/?bpm=124.8", { waitUntil: "domcontentloaded" });
  // The carried value renders on hydration; wait for it the way a visitor's tap does.
  const fromFinder = await page
    .locator("text=/Sent from the BPM finder/")
    .first()
    .waitFor({ timeout: 8000 })
    .then(() => 1)
    .catch(() => 0);
  ok("?bpm carried", fromFinder > 0, "finder value shown on the pad");

  // ---- pricing: period toggle switches the shown set; no checkout while sales are closed ----
  await page.goto(BASE + "/pricing/", { waitUntil: "domcontentloaded" });
  const planCards = await page.locator(".ss-plan").count();
  ok("pricing plans render", planCards >= 2, `${planCards} plan cards`);
  const yearlyLabel = page.locator('.ss-plan-periods label:has-text("Yearly")');
  if (await yearlyLabel.count()) {
    await yearlyLabel.click();
    await page.waitForTimeout(250);
    const yearShown = await page.locator('.ss-plan[data-billing="year"]').isVisible();
    const monthHidden = !(await page.locator('.ss-plan[data-billing="month"]').isVisible());
    ok("billing toggle switches", yearShown && monthHidden, `year visible=${yearShown}, month hidden=${monthHidden}`);
    const saveNote = await page.locator("text=/Save \$32\.88|No saving/").count();
    ok("yearly terms line", saveNote > 0, "save/stop note visible");
    await page.locator('.ss-plan-periods label:has-text("Monthly")').click();
    await page.waitForTimeout(250);
    const monthBack = await page.locator('.ss-plan[data-billing="month"]').isVisible();
    ok(
      "toggle back to monthly",
      monthBack && !(await page.locator('.ss-plan[data-billing="year"]').isVisible()),
      "month card shown again",
    );
  }
  const checkoutAnchors = await page.locator("[data-shipsite-checkout]").count();
  ok("no checkout while sales closed", checkoutAnchors === 0, `${checkoutAnchors} checkout anchors`);

  // ---- contact form: validation, then a stored message ----
  await page.goto(BASE + "/contact/", { waitUntil: "domcontentloaded" });
  const form = page.locator("form[data-shipsite-contact]");
  ok("contact form present", (await form.count()) > 0, "data-shipsite-contact form");
  await form.locator('button[type="submit"], button:has-text("Send message")').first().click();
  await page.waitForTimeout(300);
  const validation = await page.locator("text=/Write a short message|valid email/").count();
  ok("contact validation", validation > 0, "empty submit answers with a field note");
  await form.locator('input[name="email"]').fill("qa@example.com");
  await form.locator('textarea[name="message"]').fill("Verify-live smoke test — please ignore.");
  await form.locator('button:has-text("Send message")').first().click();
  await page.waitForTimeout(3000);
  const status = (await page.locator('[data-shipsite-status]').textContent().catch(() => "")) || "";
  ok("contact stored", /stored|Thanks/i.test(status), `status: ${status.trim().slice(0, 60)}`);

  // ---- every other page loads, one h1, no overflow at desktop ----
  for (const route of ["/bpm-finder-comparison/", "/privacy/", "/terms/", "/cookies/", "/refund/"]) {
    await page.goto(BASE + route, { waitUntil: "domcontentloaded" });
    const h1 = await page.locator("h1").first().textContent().catch(() => "");
    const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    ok(`page ${route}`, (h1 || "").trim().length > 4 && over <= 0, `h1 "${(h1 || "").trim().slice(0, 40)}", overflow ${over}px`);
    if (over > 0) overflow.push(`${route} +${over}px@1440`);
  }

  await ctx.close();

  // ---- phone core flow (Chromium only): no WebGPU, 390 wide, touch ----
  if (IS_CHROMIUM) {
    const pctx = await browser.newContext({
      viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true,
    });
    await pctx.addInitScript(() => { delete Navigator.prototype.gpu; });
    const pp = await pctx.newPage();
    await watch(pp);
    await pp.goto(BASE + "/", { waitUntil: "domcontentloaded" });
    const ph = await runFinder(pp, path.resolve(clickWav), 120000, "bpm-finder-phone", 128, 16);
    ok("phone run", !!ph && tempoMatches(ph.bpm, 128), ph ? `${ph.bpm} vs 128` : "no result");
    for (const route of ["/", "/tap-tempo/", "/pricing/", "/contact/", "/bpm-finder-comparison/"]) {
      await pp.goto(BASE + route, { waitUntil: "domcontentloaded" });
      const over = await pp.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      if (over > 0) overflow.push(`${route} +${over}px@390`);
    }
    // The menu keeps nav reachable on a phone.
    await pp.goto(BASE + "/", { waitUntil: "domcontentloaded" });
    const menu = pp.getByRole("button", { name: "Menu" });
    if (await menu.count()) {
      await menu.click();
      await pp.waitForTimeout(200);
      const navLinks = await pp.locator("nav a, [data-shipsite-menu] a").count();
      ok("phone menu opens", navLinks >= 3, `${navLinks} links after opening`);
    } else {
      const rowLinks = await pp.locator("header a").count();
      ok("phone nav row", rowLinks >= 3, `${rowLinks} header links without a drawer`);
    }
    await pctx.close();
  }

  await browser.close();

  consoleErrors = consoleErrors.filter((t) => !t.includes("report-only"));
  const allControlsOk = controls.every((c) => c.ok);
  const downloadsOk = downloads.every((d) => d.ok);
  const realOk = realInput.length > 0 ? realInput.every((r) => r.ok) : true;
  const pass = allControlsOk && downloadsOk && realOk && overflow.length === 0 && consoleErrors.length === 0 && failedRequests.length === 0;
  console.log("VERIFY_LIVE " + JSON.stringify({
    controls, downloads, share: undefined, realInput, overflow, consoleErrors: consoleErrors.slice(0, 6), failedRequests: failedRequests.slice(0, 6), pass,
  }));
  process.exit(pass ? 0 : 1);
};

run().catch((e) => { console.error("VERIFY_LIVE crashed:", e); process.exit(1); });
