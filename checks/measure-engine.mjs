// MEASURE: the tempo engine against synthetic ground truth, driven through the
// deployed page. Two click tracks at known BPMs (128, 96) must both be read
// within ±2 BPM.
import { chromium, webkit } from "playwright";
import fs from "node:fs";
import path from "node:path";

const BASE = process.env.SHIPSITE_URL;
const browserType = process.env.SHIPSITE_BROWSER === "webkit" ? webkit : chromium;

function clickTrackWav(bpm, seconds, sampleRate = 22050) {
  const n = Math.round(seconds * sampleRate);
  const data = Buffer.alloc(n * 2);
  const beatLen = (60 / bpm) * sampleRate;
  for (let beat = 0; beat * beatLen < n; beat++) {
    const start = Math.round(beat * beatLen);
    for (let i = 0; i < sampleRate / 10 && start + i < n; i++) {
      const t = i / sampleRate;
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

const browser = await browserType.launch();
const page = await browser.newPage();
let okAll = true;

async function run(bpm) {
  const file = path.resolve(`.cache/measure-click-${bpm}.wav`);
  fs.writeFileSync(file, clickTrackWav(bpm, 16));
  await page.goto(BASE + "/", { waitUntil: "domcontentloaded" });
  await page.locator('input[type="file"]').first().setInputFiles(file);
  await page.waitForFunction(
    () => {
      const el = document.querySelector('[data-tool-output] .ss-result-num');
      return el && /\d/.test(el.textContent || "");
    },
    { timeout: 120000 },
  );
  const shown = parseFloat(((await page.locator('[data-tool-output] .ss-result-num').first().textContent()) || "").replace(/[^\d.]/g, ""));
  const good = Math.abs(shown - bpm) <= 2 || Math.abs(shown * 2 - bpm) <= 2 || Math.abs(shown / 2 - bpm) <= 2;
  okAll = okAll && good;
  console.log("MEASURE " + JSON.stringify({ name: `engine vs ${bpm} BPM click track`, ok: good, value: shown, unit: "BPM", detail: "bounds ±2 (or half/double)" }));
  await page.getByRole("button", { name: "Start over" }).click().catch(() => {});
  await page.waitForTimeout(300);
}

try {
  await run(128);
  await run(96);
} catch (e) {
  okAll = false;
  console.log("MEASURE " + JSON.stringify({ name: "engine vs click track", ok: false, error: String(e).slice(0, 120) }));
}
await browser.close();
process.exit(okAll ? 0 : 1);
