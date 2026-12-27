import type { MarketKey } from '../services/ws/types';

type Listener = () => void;

/**
 * Latest value per `channel:symbol`, with listeners per key, so a BTC update
 * never notifies an ETH row. Listeners also decide which streams are needed:
 * a key is active while it has at least one.
 */
export class MarketDataStore {
  private data = new Map<MarketKey, unknown>();
  private listeners = new Map<MarketKey, Map<Listener, number>>();

  /** Called when a key gains its first listener or loses its last. */
  onActiveKeysChange: () => void = () => {};

  get(key: MarketKey): unknown {
    return this.data.get(key);
  }

  /** Always pass a new object; React compares by reference. */
  set(key: MarketKey, value: unknown): void {
    this.data.set(key, value);
    const listeners = this.listeners.get(key);
    if (listeners) {
      [...listeners.keys()].forEach(listener => listener());
    }
  }

  delete(key: MarketKey): void {
    this.data.delete(key);
  }

  subscribe(key: MarketKey, listener: Listener, refreshMs: number): () => void {
    let listeners = this.listeners.get(key);
    if (!listeners) {
      listeners = new Map();
      this.listeners.set(key, listeners);
      this.onActiveKeysChange();
    }
    listeners.set(listener, refreshMs);

    return () => {
      const current = this.listeners.get(key);
      if (current?.delete(listener) && current.size === 0) {
        this.listeners.delete(key);
        this.onActiveKeysChange();
      }
    };
  }

  isActive(key: MarketKey): boolean {
    return this.listeners.has(key);
  }

  activeKeys(): MarketKey[] {
    return [...this.listeners.keys()];
  }

  /** The fastest rate any current listener asked for. */
  refreshInterval(key: MarketKey): number {
    return Math.min(...(this.listeners.get(key)?.values() ?? []));
  }
}
