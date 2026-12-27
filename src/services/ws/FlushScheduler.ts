import { FLUSH_TICK_MS } from '../../config/feed';
import type { MarketKey } from './types';

type Options = {
  getActiveKeys: () => Iterable<MarketKey>;
  getInterval: (key: MarketKey) => number;
  hasPending: (key: MarketKey) => boolean;
  flush: (key: MarketKey) => void;
};

/** Publishes buffered data at a fixed rate per key, whatever the server speed. */
export class FlushScheduler {
  private timer: ReturnType<typeof setInterval> | undefined;
  private lastFlush = new Map<MarketKey, number>();
  private paused = new Set<MarketKey>();

  constructor(private readonly options: Options) {}

  start(): void {
    if (this.timer === undefined) {
      this.timer = setInterval(() => this.tick(), FLUSH_TICK_MS);
    }
  }

  stop(): void {
    clearInterval(this.timer);
    this.timer = undefined;
  }

  setPaused(key: MarketKey, paused: boolean): void {
    if (paused) {
      this.paused.add(key);
    } else {
      this.paused.delete(key);
    }
  }

  forget(key: MarketKey): void {
    this.lastFlush.delete(key);
    this.paused.delete(key);
  }

  private tick(): void {
    const now = Date.now();
    for (const key of this.options.getActiveKeys()) {
      if (this.paused.has(key) || !this.options.hasPending(key)) {
        continue;
      }
      // Timers fire slightly early or late, so allow half a tick of slack.
      const due =
        (this.lastFlush.get(key) ?? 0) +
        this.options.getInterval(key) -
        FLUSH_TICK_MS / 2;
      if (now >= due) {
        this.lastFlush.set(key, now);
        this.options.flush(key);
      }
    }
  }
}
