import { INTERVALS_URL } from '../../config/feed';
import { createStore } from '../../stores/createStore';

type Intervals = Record<string, { min: number; max: number }>;

/** Milliseconds between messages. `normal` matches the server's defaults. */
export const STRESS_LEVELS = {
  normal: {
    all_trades: { min: 5, max: 20 },
    l2_orderbook: { min: 10, max: 40 },
    'v2/ticker': { min: 10, max: 50 },
  },
  fast: {
    all_trades: { min: 2, max: 8 },
    l2_orderbook: { min: 5, max: 15 },
    'v2/ticker': { min: 5, max: 20 },
  },
  extreme: {
    all_trades: { min: 1, max: 2 },
    l2_orderbook: { min: 1, max: 5 },
    'v2/ticker': { min: 1, max: 5 },
  },
} satisfies Record<string, Intervals>;

export type StressLevel = keyof typeof STRESS_LEVELS;

/** Null when the server's speed is unknown or matches no preset. */
export const stressStore = createStore<StressLevel | null>(null);

export function matchLevel(intervals: Intervals): StressLevel | null {
  const levels = Object.keys(STRESS_LEVELS) as StressLevel[];
  return (
    levels.find(level =>
      Object.entries(STRESS_LEVELS[level]).every(
        ([channel, { min, max }]) =>
          intervals[channel]?.min === min && intervals[channel]?.max === max,
      ),
    ) ?? null
  );
}

async function request(options?: RequestInit): Promise<void> {
  const response = await fetch(INTERVALS_URL, options);
  if (!response.ok) {
    throw new Error(`Server replied ${response.status}`);
  }
  stressStore.set(matchLevel((await response.json()) as Intervals));
}

export const loadStressLevel = () => request();

export const applyStressLevel = (level: StressLevel) =>
  request({
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(STRESS_LEVELS[level]),
  });
