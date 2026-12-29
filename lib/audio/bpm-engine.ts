// Free BPM Finder Online — in-browser tempo & key estimation.
// Everything runs on the visitor's device: the file is decoded with the Web Audio
// API and analysed locally. No upload, no network call, no account.

export type Stage = "decode" | "onsets" | "tempo" | "key";

export interface AnalyzeProgress {
  stage: Stage;
  /** Whole-job progress, 0..100. */
  pct: number;
}

export interface AnalyzeResult {
  /** Detected tempo, one decimal; null when the input is too small to measure. */
  bpm: number | null;
  /** 0..1 sharpness of the tempo estimate. */
  tempoConfidence: number;
  /** Musical key, e.g. "F minor"; null when unreadable. */
  key: string | null;
  /** Open-key (Camelot) code, e.g. "4A"; null when unreadable. */
  camelot: string | null;
  /** 0..1 margin of the key estimate. */
  keyConfidence: number;
  /** Plausible half-time reading of the detected BPM. */
  half: number | null;
  /** Plausible double-time reading of the detected BPM. */
  double: number | null;
  /** Decoded audio length in seconds. */
  durationSec: number;
  /** True when the input is too short or too flat to measure honestly. */
  tooSmall: boolean;
}

export type AnalyzeErrorCode = "unsupported" | "decode-failed";

export class AnalyzeError extends Error {
  code: AnalyzeErrorCode;
  constructor(code: AnalyzeErrorCode, fileName: string) {
    super(`${code}: ${fileName}`);
    this.code = code;
    this.name = "AnalyzeError";
  }
}

const AUDIO_EXT = new Set([
  "mp3", "wav", "m4a", "aac", "flac", "ogg", "oga", "opus",
  "webm", "mp4", "m4v", "mov", "aif", "aiff",
]);

export function looksSupported(file: File): boolean {
  const t = file.type;
  if (t) return t.startsWith("audio/") || t.startsWith("video/");
  const name = file.name.toLowerCase();
  const dot = name.lastIndexOf(".");
  if (dot < 0) return false;
  return AUDIO_EXT.has(name.slice(dot + 1));
}

const CTX_RATE = 44100;
const FFT_SIZE = 1024;
const HOP = 512;
/** Bound memory and time on very long inputs: analyse at most this many seconds. */
const MAX_ANALYZE_SEC = 480;

let sharedCtx: OfflineAudioContext | null = null;
function sharedContext(): OfflineAudioContext {
  if (!sharedCtx) sharedCtx = new OfflineAudioContext(1, 1, CTX_RATE);
  return sharedCtx;
}

const yieldToUi = (): Promise<void> =>
  new Promise((r) => {
    setTimeout(r, 0);
  });

class FFT {
  readonly size: number;
  private rev: Uint32Array;
  private cosT: Float64Array;
  private sinT: Float64Array;

  constructor(size: number) {
    this.size = size;
    const bits = Math.round(Math.log2(size));
    this.rev = new Uint32Array(size);
    for (let i = 0; i < size; i++) {
      let x = i;
      let r = 0;
      for (let b = 0; b < bits; b++) {
        r = (r << 1) | (x & 1);
        x >>= 1;
      }
      this.rev[i] = r;
    }
    const half = size >> 1;
    this.cosT = new Float64Array(half);
    this.sinT = new Float64Array(half);
    for (let i = 0; i < half; i++) {
      this.cosT[i] = Math.cos((2 * Math.PI * i) / size);
      this.sinT[i] = Math.sin((2 * Math.PI * i) / size);
    }
  }

  /** In-place forward transform (decimation in time, radix-2). */
  forward(re: Float64Array, im: Float64Array): void {
    const n = this.size;
    for (let i = 0; i < n; i++) {
      const j = this.rev[i];
      if (j > i) {
        let t = re[i];
        re[i] = re[j];
        re[j] = t;
        t = im[i];
        im[i] = im[j];
        im[j] = t;
      }
    }
    for (let len = 2; len <= n; len <<= 1) {
      const halfLen = len >> 1;
      const step = n / len;
      for (let base = 0; base < n; base += len) {
        for (let j = 0; j < halfLen; j++) {
          const k = j * step;
          const wr = this.cosT[k];
          const wi = -this.sinT[k];
          const ir = base + j;
          const jr = ir + halfLen;
          const xr = re[jr] * wr - im[jr] * wi;
          const xi = re[jr] * wi + im[jr] * wr;
          re[jr] = re[ir] - xr;
          im[jr] = im[ir] - xi;
          re[ir] += xr;
          im[ir] += xi;
        }
      }
    }
  }
}

function round1(x: number): number {
  return Math.round(x * 10) / 10;
}

function clamp01(x: number): number {
  return x < 0 ? 0 : x > 1 ? 1 : x;
}

// Krumhansl–Schmuckler key profiles.
const KS_MAJOR = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88];
const KS_MINOR = [6.33, 2.68, 3.52, 5.38, 2.6, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17];
const TONIC = ["C", "Db", "D", "Eb", "E", "F", "Gb", "G", "Ab", "A", "Bb", "B"];
const CAMELOT_MAJOR = ["8B", "3B", "10B", "5B", "12B", "7B", "2B", "9B", "4B", "11B", "6B", "1B"];
const CAMELOT_MINOR = ["5A", "12A", "7A", "2A", "9A", "4A", "11A", "6A", "3A", "8A", "10A", "1A"];

function pearson(a: number[], b: number[]): number {
  const n = a.length;
  let ma = 0;
  let mb = 0;
  for (let i = 0; i < n; i++) {
    ma += a[i];
    mb += b[i];
  }
  ma /= n;
  mb /= n;
  let num = 0;
  let da = 0;
  let dbv = 0;
  for (let i = 0; i < n; i++) {
    const x = a[i] - ma;
    const y = b[i] - mb;
    num += x * y;
    da += x * x;
    dbv += y * y;
  }
  const den = Math.sqrt(da * dbv);
  return den > 1e-12 ? num / den : 0;
}

export async function analyzeFile(
  file: File,
  onProgress: (p: AnalyzeProgress) => void,
): Promise<AnalyzeResult> {
  if (!looksSupported(file)) throw new AnalyzeError("unsupported", file.name);

  // 1. Decode on-device.
  onProgress({ stage: "decode", pct: 3 });
  let audio: AudioBuffer;
  try {
    const bytes = await file.arrayBuffer();
    audio = await sharedContext().decodeAudioData(bytes);
  } catch {
    throw new AnalyzeError("decode-failed", file.name);
  }
  const sr = audio.sampleRate;
  const use = Math.min(audio.length, Math.round(MAX_ANALYZE_SEC * sr));
  const mono = new Float32Array(use);
  const channels = audio.numberOfChannels;
  for (let c = 0; c < channels; c++) {
    const d = audio.getChannelData(c);
    for (let i = 0; i < use; i++) mono[i] += d[i];
  }
  if (channels > 1) {
    for (let i = 0; i < use; i++) mono[i] /= channels;
  }
  onProgress({ stage: "decode", pct: 14 });
  await yieldToUi();

  // 2. Spectral flux (onset strength) + pitch-class energy, frame by frame.
  const frames = Math.max(0, Math.floor((use - FFT_SIZE) / HOP));
  const fft = new FFT(FFT_SIZE);
  const flux = new Float64Array(frames);
  const chroma = new Float64Array(12);
  const chromaW = new Float64Array(12);
  const hann = new Float64Array(FFT_SIZE);
  for (let i = 0; i < FFT_SIZE; i++) {
    hann[i] = 0.5 * (1 - Math.cos((2 * Math.PI * i) / (FFT_SIZE - 1)));
  }
  // Per-bin pitch class and frequency gate, precomputed (bin -> Hz is fixed).
  const halfBins = FFT_SIZE >> 1;
  const binPc = new Int32Array(halfBins);
  for (let k = 2; k < halfBins; k++) {
    const freq = (k * sr) / FFT_SIZE;
    if (freq < 55 || freq > 5200) {
      binPc[k] = -1;
    } else {
      const midi = 69 + 12 * Math.log2(freq / 440);
      binPc[k] = ((Math.round(midi) % 12) + 12) % 12;
    }
  }
  const prevMag = new Float64Array(halfBins + 1);
  const mag = new Float64Array(halfBins + 1);
  const re = new Float64Array(FFT_SIZE);
  const im = new Float64Array(FFT_SIZE);
  const CHROMA_EVERY = 4;

  for (let f = 0; f < frames; f++) {
    const off = f * HOP;
    for (let i = 0; i < FFT_SIZE; i++) {
      re[i] = mono[off + i] * hann[i];
      im[i] = 0;
    }
    fft.forward(re, im);
    let energy = 0;
    let fluxV = 0;
    for (let k = 0; k <= halfBins; k++) {
      const m = Math.sqrt(re[k] * re[k] + im[k] * im[k]);
      mag[k] = m;
      energy += m;
      const d = m - prevMag[k];
      if (d > 0) fluxV += d;
    }
    flux[f] = fluxV;
    if (f % CHROMA_EVERY === 0 && energy > 1e-9) {
      for (let k = 2; k < halfBins; k++) {
        const pc = binPc[k];
        if (pc < 0) continue;
        chroma[pc] += mag[k] * energy;
        chromaW[pc] += energy;
      }
    }
    prevMag.set(mag);
    if ((f & 255) === 0) {
      onProgress({ stage: "onsets", pct: 14 + 52 * (f / Math.max(1, frames)) });
      await yieldToUi();
    }
  }

  // 3. Tempo: local-mean subtraction, then autocorrelation of the onset envelope.
  onProgress({ stage: "tempo", pct: 68 });
  await yieldToUi();
  const envRate = sr / HOP;
  const smoothW = Math.max(1, Math.round(envRate * 0.12));
  const detrended = new Float64Array(frames);
  for (let i = 0; i < frames; i++) {
    let acc = 0;
    let cnt = 0;
    for (let j = Math.max(0, i - smoothW); j < Math.min(frames, i + smoothW); j++) {
      acc += flux[j];
      cnt++;
    }
    const d = flux[i] - acc / cnt;
    detrended[i] = d > 0 ? d : 0;
  }
  let fluxMax = 0;
  for (let i = 0; i < frames; i++) if (detrended[i] > fluxMax) fluxMax = detrended[i];
  if (fluxMax > 0) {
    for (let i = 0; i < frames; i++) detrended[i] /= fluxMax;
  }

  let bpm: number | null = null;
  let tempoConfidence = 0;
  if (frames >= 8 && fluxMax > 1e-6) {
    const lagMin = Math.max(2, Math.round((envRate * 60) / 200));
    const lagMax = Math.min(frames - 2, Math.round((envRate * 60) / 60));
    const ac = new Float64Array(lagMax + 2);
    let acMean = 0;
    let acCnt = 0;
    for (let lag = lagMin; lag <= lagMax; lag++) {
      let s = 0;
      const lim = frames - lag;
      for (let i = 0; i < lim; i++) s += detrended[i] * detrended[i + lag];
      ac[lag] = s / lim;
      acMean += ac[lag];
      acCnt++;
    }
    acMean = acCnt > 0 ? acMean / acCnt : 0;
    let bestLag = 0;
    let bestScore = -Infinity;
    for (let lag = lagMin; lag <= lagMax; lag++) {
      if (ac[lag] >= ac[lag - 1] && ac[lag] >= ac[lag + 1]) {
        const d = ac[lag - 1];
        const a = ac[lag];
        const b = ac[lag + 1];
        const denom = d - 2 * a + b;
        const shift = denom !== 0 ? (d - b) / (2 * denom) : 0;
        const lagRefined = lag + Math.max(-0.5, Math.min(0.5, shift));
        const r2 = 2 * lag <= lagMax ? ac[2 * lag] : 0;
        const score = a + 0.35 * r2;
        if (score > bestScore) {
          bestScore = score;
          bestLag = lagRefined;
        }
      }
    }
    if (bestLag > 0 && bestLag * 4 <= frames) {
      bpm = round1((60 * envRate) / bestLag);
      const ratio = bestScore / (acMean + 1e-9);
      tempoConfidence = clamp01((ratio - 1) / 1.4);
    }
  }
  onProgress({ stage: "key", pct: 82 });
  await yieldToUi();

  // 4. Key: energy-weighted chroma correlated with major/minor profiles.
  let key: string | null = null;
  let camelot: string | null = null;
  let keyConfidence = 0;
  let anyChroma = false;
  for (let pc = 0; pc < 12; pc++) {
    if (chromaW[pc] > 1e-9) {
      chroma[pc] /= chromaW[pc];
      anyChroma = true;
    } else {
      chroma[pc] = 0;
    }
  }
  if (anyChroma) {
    const vec: number[] = Array.from(chroma);
    let bestR = -Infinity;
    let secondR = -Infinity;
    let bestTonic = 0;
    let bestMinor = false;
    for (let mode = 0; mode < 2; mode++) {
      const profile = mode === 0 ? KS_MAJOR : KS_MINOR;
      for (let t = 0; t < 12; t++) {
        const rotated: number[] = [];
        for (let i = 0; i < 12; i++) rotated.push(profile[(i - t + 12) % 12]);
        const r = pearson(vec, rotated);
        if (r > bestR) {
          secondR = bestR;
          bestR = r;
          bestTonic = t;
          bestMinor = mode === 1;
        } else if (r > secondR) {
          secondR = r;
        }
      }
    }
    key = `${TONIC[bestTonic]} ${bestMinor ? "minor" : "major"}`;
    camelot = bestMinor ? CAMELOT_MINOR[bestTonic] : CAMELOT_MAJOR[bestTonic];
    keyConfidence = clamp01((bestR - secondR) / 0.3);
  }

  const tooSmall = frames < 8 || bpm === null || !anyChroma;
  onProgress({ stage: "key", pct: 96 });

  return {
    bpm: tooSmall ? bpm : bpm,
    tempoConfidence: tooSmall ? 0 : tempoConfidence,
    key: tooSmall && keyConfidence < 0.08 ? null : key,
    camelot: tooSmall && keyConfidence < 0.08 ? null : camelot,
    keyConfidence: tooSmall ? 0 : keyConfidence,
    half: bpm !== null ? round1(bpm / 2) : null,
    double: bpm !== null ? round1(bpm * 2) : null,
    durationSec: audio.duration,
    tooSmall,
  };
}
