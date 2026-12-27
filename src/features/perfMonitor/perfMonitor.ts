import NativePerfStats from '../../../specs/NativePerfStats';
import { createStore } from '../../stores/createStore';

export type PerfSample = {
  uiFps: number | null;
  jsFps: number;
  cpuPercent: number | null;
  ramMb: number | null;
};

export type Stat = { average: number; min: number; max: number };

export type PerfSummary = {
  /** Screen and server speed, e.g. "Products / fast". */
  label: string;
  samples: number;
} & Record<keyof PerfSample, Stat | null>;

type Totals = { count: number; sum: number; min: number; max: number };
const METRICS = ['uiFps', 'jsFps', 'cpuPercent', 'ramMb'] as const;
const SAMPLE_MS = 1000;

export const perfStore = createStore<PerfSample | null>(null);

/** Averages and extremes per label, for the README results table. */
export class PerfRecorder {
  private entries = new Map<string, Map<keyof PerfSample, Totals>>();

  add(label: string, sample: PerfSample): void {
    let entry = this.entries.get(label);
    if (!entry) {
      entry = new Map();
      this.entries.set(label, entry);
    }
    for (const metric of METRICS) {
      const value = sample[metric];
      if (value === null) {
        continue;
      }
      const totals = entry.get(metric);
      if (totals) {
        totals.count += 1;
        totals.sum += value;
        totals.min = Math.min(totals.min, value);
        totals.max = Math.max(totals.max, value);
      } else {
        entry.set(metric, { count: 1, sum: value, min: value, max: value });
      }
    }
  }

  summaries(): PerfSummary[] {
    return Array.from(this.entries, ([label, entry]) => {
      const stat = (metric: keyof PerfSample): Stat | null => {
        const totals = entry.get(metric);
        return totals
          ? {
              average: totals.sum / totals.count,
              min: totals.min,
              max: totals.max,
            }
          : null;
      };
      return {
        label,
        samples: entry.get('jsFps')?.count ?? 0,
        uiFps: stat('uiFps'),
        jsFps: stat('jsFps'),
        cpuPercent: stat('cpuPercent'),
        ramMb: stat('ramMb'),
      };
    });
  }

  reset(): void {
    this.entries.clear();
  }
}

export const perfRecorder = new PerfRecorder();

let label = '';
let labelChanged = true;

/** The first sample after a change is discarded: it covers both labels. */
export function setPerfLabel(next: string): void {
  if (next !== label) {
    label = next;
    labelChanged = true;
  }
}

/** Samples once a second until the returned function is called. */
export function startPerfMonitor(): () => void {
  let running = true;
  let frames = 0;
  let windowStart = Date.now();
  let timer: ReturnType<typeof setTimeout> | undefined;
  labelChanged = true;

  const onFrame = () => {
    frames += 1;
    if (running) {
      requestAnimationFrame(onFrame);
    }
  };

  const takeSample = async () => {
    const now = Date.now();
    const jsFps = (frames * 1000) / Math.max(1, now - windowStart);
    frames = 0;
    windowStart = now;
    // Decided before awaiting, so a change meanwhile affects the next sample.
    const sampleLabel = labelChanged ? null : label;
    labelChanged = false;

    const native = await NativePerfStats?.sample().catch(() => null);
    if (!running) {
      return;
    }
    const sample: PerfSample = {
      uiFps: native?.uiFps ?? null,
      jsFps,
      cpuPercent: native?.cpuPercent ?? null,
      ramMb: native?.ramMb ?? null,
    };
    perfStore.set(sample);
    if (sampleLabel !== null) {
      perfRecorder.add(sampleLabel, sample);
    }
    // Chained rather than repeating, so slow samples cannot pile up.
    timer = setTimeout(takeSample, SAMPLE_MS);
  };

  NativePerfStats?.start();
  requestAnimationFrame(onFrame);
  timer = setTimeout(takeSample, SAMPLE_MS);

  return () => {
    running = false;
    clearTimeout(timer);
    NativePerfStats?.stop();
  };
}
