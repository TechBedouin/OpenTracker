export interface VoiceToneMetrics {
  toneScore: number;
  pitchVar: number;
  rateWPM: number;
  sentiment: "calm" | "elevated" | "agitated" | "flat" | "unknown";
  rmsAvg: number;
  pitchAvg: number;
  durationSec: number;
}

interface PitchDetector {
  close(): void;
}

const PITCH_MIN_HZ = 75;
const PITCH_MAX_HZ = 400;

function autocorrelatePitch(buffer: Float32Array, sampleRate: number): number | null {
  const SIZE = buffer.length;
  let rms = 0;
  for (let i = 0; i < SIZE; i += 1) {
    const v = buffer[i] ?? 0;
    rms += v * v;
  }
  rms = Math.sqrt(rms / SIZE);
  if (rms < 0.01) return null;
  const minLag = Math.floor(sampleRate / PITCH_MAX_HZ);
  const maxLag = Math.floor(sampleRate / PITCH_MIN_HZ);
  let bestLag = -1;
  let bestCorr = 0;
  let foundGoodCorr = false;
  const correlations = new Array(maxLag + 1);
  for (let lag = minLag; lag <= maxLag; lag += 1) {
    let corr = 0;
    for (let i = 0; i < SIZE - lag; i += 1) {
      const a = buffer[i] ?? 0;
      const b = buffer[i + lag] ?? 0;
      corr += a * b;
    }
    corr /= SIZE - lag;
    correlations[lag] = corr;
    if (corr > 0.9 && corr > bestCorr) {
      bestCorr = corr;
      bestLag = lag;
      foundGoodCorr = true;
    } else if (!foundGoodCorr && corr > bestCorr) {
      bestCorr = corr;
      bestLag = lag;
    }
  }
  if (bestLag <= 0) return null;
  return sampleRate / bestLag;
}

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  if (value < 0) return 0;
  if (value > 1) return 1;
  return value;
}

export function classifyTone(
  pitchVar: number,
  rmsAvg: number,
  rateWPM: number
): VoiceToneMetrics["sentiment"] {
  if (rateWPM > 0 && rateWPM < 60) return "flat";
  if (pitchVar > 60 && rmsAvg > 0.06) return "agitated";
  if (pitchVar > 35) return "elevated";
  return "calm";
}

export function aggregateTone(
  pitches: number[],
  rmsSamples: number[],
  durationSec: number,
  wordCount: number
): VoiceToneMetrics {
  const validPitches = pitches.filter((p) => p !== null);
  const pitchAvg =
    validPitches.length > 0
      ? validPitches.reduce((a, b) => a + b, 0) / validPitches.length
      : 0;
  const pitchVar =
    validPitches.length > 1
      ? Math.sqrt(
          validPitches.reduce((a, b) => a + (b - pitchAvg) ** 2, 0) /
            (validPitches.length - 1)
        )
      : 0;
  const rmsAvg =
    rmsSamples.length > 0
      ? rmsSamples.reduce((a, b) => a + b, 0) / rmsSamples.length
      : 0;
  const rateWPM = durationSec > 0 ? Math.round((wordCount / durationSec) * 60) : 0;
  const sentiment = classifyTone(pitchVar, rmsAvg, rateWPM);

  const volumeNorm = clamp01(rmsAvg / 0.1);
  const pitchStability = clamp01(1 - pitchVar / 80);
  const pace = clamp01(rateWPM / 180);
  const toneScore = clamp01(pitchStability * 0.5 + (1 - volumeNorm) * 0.3 + pace * 0.2);

  return {
    toneScore,
    pitchVar,
    rateWPM,
    sentiment,
    rmsAvg,
    pitchAvg,
    durationSec,
  };
}

export function wordsFromTranscript(transcript: string): number {
  if (!transcript) return 0;
  return transcript.trim().split(/\s+/).filter(Boolean).length;
}

export interface AnalyzerController extends PitchDetector {
  start(): Promise<void>;
  stop(): Promise<VoiceToneMetrics>;
}

export interface AnalyzerOptions {
  onPitch?: (hz: number | null) => void;
  onRms?: (rms: number) => void;
  transcript?: string;
  audioElement?: HTMLAudioElement;
}

export async function createAudioAnalyzer(
  options: AnalyzerOptions = {}
): Promise<AnalyzerController> {
  if (typeof window === "undefined") {
    return {
      async start() {},
      async stop() {
        return aggregateTone([], [], 0, 0);
      },
      close() {},
    };
  }
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  const audioCtx = new (window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
  const source = audioCtx.createMediaStreamSource(stream);
  const analyser = audioCtx.createAnalyser();
  analyser.fftSize = 2048;
  source.connect(analyser);
  const buffer = new Float32Array(analyser.fftSize);
  const pitches: number[] = [];
  const rmsSamples: number[] = [];
  let running = true;
  let startTime = 0;

  const tick = () => {
    if (!running) return;
    analyser.getFloatTimeDomainData(buffer);
    let sum = 0;
    for (let i = 0; i < buffer.length; i += 1) {
      const v = buffer[i] ?? 0;
      sum += v * v;
    }
    const rms = Math.sqrt(sum / buffer.length);
    rmsSamples.push(rms);
    options.onRms?.(rms);
    const pitch = autocorrelatePitch(buffer, audioCtx.sampleRate);
    if (pitch) pitches.push(pitch);
    options.onPitch?.(pitch);
    requestAnimationFrame(tick);
  };

  return {
    async start() {
      running = true;
      startTime = performance.now();
      tick();
    },
    async stop() {
      running = false;
      const elapsed = (performance.now() - startTime) / 1000;
      stream.getTracks().forEach((t) => t.stop());
      await audioCtx.close().catch(() => undefined);
      const wc = wordsFromTranscript(options.transcript ?? "");
      return aggregateTone(pitches, rmsSamples, elapsed, wc);
    },
    close() {
      running = false;
      stream.getTracks().forEach((t) => t.stop());
      void audioCtx.close().catch(() => undefined);
    },
  };
}
