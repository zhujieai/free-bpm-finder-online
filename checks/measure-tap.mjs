// MEASURE: the tap pad's average math, driven through the deployed page.
// 12 pasted intervals of 500 ms must read exactly 120.0 BPM (60000*12/6000);
// a 2000 ms outlier then 13x700 must fall back to the last-12 average (85.7),
// so a stale readout from case 1 cannot pass case 2.
import { chromium, webkit } from "playwright";

const BASE = process.env.SHIPSITE_URL;
const browserType = process.env.SHIPSITE_BROWSER === "webkit" ? webkit : chromium;
const browser = await browserType.launch();
const page = await browser.newPage();
let okAll = true;

// The paste handler is React's onChange: a fill fired before hydration is
// wiped when React mounts, so fill and re-fill until the readout matches.
async function fillPasteUntil(text, match, timeoutMs = 12000) {
  const deadline = Date.now() + timeoutMs;
  let lastErr;
  while (Date.now() < deadline) {
    await page.fill("#tap-paste", text);
    try {
      await page.waitForFunction(
        (m) => {
          const t = document.querySelector(".ss-result-num")?.textContent || "";
          const v = parseFloat(t.replace(/[^\d.]/g, ""));
          return Number.isFinite(v) && Math.abs(v - m) < 0.05;
        },
        match,
        { timeout: 1500 },
      );
      return parseFloat(((await page.locator(".ss-result-num").first().textContent()) || "").replace(/[^\d.]/g, ""));
    } catch (e) {
      lastErr = e;
      await page.waitForTimeout(250);
    }
  }
  throw lastErr;
}

try {
  await page.goto(BASE + "/tap-tempo/", { waitUntil: "load" });
  const shown = await fillPasteUntil("500,500,500,500,500,500,500,500,500,500,500,500", 120);
  const okAvg = Math.abs(shown - 120) < 0.05;
  okAll = okAll && okAvg;
  console.log("MEASURE " + JSON.stringify({ name: "tap average of 12x500ms", ok: okAvg, value: shown, unit: "BPM", detail: "expected exactly 120.0" }));

  // Last-12 rule: a wild 2000 ms first interval must fall out of the average
  // once 12 newer 700 ms intervals follow. Last-12 says 60000/700 = 85.7 BPM;
  // a naive average of all 13 would read 75.7, a stale 120 would also fail.
  const shown2 = await fillPasteUntil("2000,700,700,700,700,700,700,700,700,700,700,700,700,700", 85.7);
  const okLast12 = Math.abs(shown2 - 85.7) < 0.05;
  okAll = okAll && okLast12;
  console.log("MEASURE " + JSON.stringify({ name: "tap average uses only the last 12", ok: okLast12, value: shown2, unit: "BPM", detail: "2000ms outlier + 13x700 reads 85.7 (last-12 rule); naive mean would be 75.7" }));
} catch (e) {
  okAll = false;
  console.log("MEASURE " + JSON.stringify({ name: "tap average", ok: false, error: String(e).slice(0, 120) }));
}
await browser.close();
process.exit(okAll ? 0 : 1);
