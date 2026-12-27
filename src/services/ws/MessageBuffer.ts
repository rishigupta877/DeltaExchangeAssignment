import { MAX_TRADES } from '../../config/feed';
import { PRODUCTS } from '../../config/symbols';
import { toKey, type Channel, type MarketKey } from './types';

const CHANNELS: readonly Channel[] = [
  'v2/ticker',
  'l2_orderbook',
  'all_trades',
];

/** Every valid key, so unknown channels and symbols are rejected by lookup. */
const KEYS = new Map<string, MarketKey>(
  CHANNELS.flatMap(channel =>
    PRODUCTS.map(({ symbol }) => {
      const key = toKey(channel, symbol);
      return [key, key] as const;
    }),
  ),
);

const TYPE_MARK = '"type":"';
const SYMBOL_MARK = '"symbol":"';

function readField(raw: string, mark: string): string | null {
  const found = raw.indexOf(mark);
  if (found === -1) {
    return null;
  }
  const start = found + mark.length;
  const end = raw.indexOf('"', start);
  return end === -1 ? null : raw.slice(start, end);
}

/** Finds a message's stream with two string searches; parses only if those fail. */
export function identify(raw: string): MarketKey | null {
  let type: unknown = readField(raw, TYPE_MARK);
  if (type === 'subscriptions') {
    return null;
  }
  let symbol: unknown = readField(raw, SYMBOL_MARK);
  if (type === null || symbol === null) {
    try {
      const json = JSON.parse(raw);
      type = json?.type;
      symbol = json?.symbol;
    } catch {
      return null;
    }
  }
  return KEYS.get(`${type}:${symbol}`) ?? null;
}

/**
 * Holds unparsed messages between flushes. Tickers and orderbooks are full
 * snapshots, so only the newest matters; trades keep the newest `MAX_TRADES`.
 */
export class MessageBuffer {
  private pending = new Map<MarketKey, string[]>();

  push(key: MarketKey, raw: string): void {
    const messages = this.pending.get(key);
    if (!messages) {
      this.pending.set(key, [raw]);
    } else if (key.startsWith('all_trades')) {
      messages.push(raw);
      // Trim in batches: shifting on every message would cost more.
      if (messages.length >= MAX_TRADES * 2) {
        messages.splice(0, messages.length - MAX_TRADES);
      }
    } else {
      messages[0] = raw;
    }
  }

  has(key: MarketKey): boolean {
    return this.pending.has(key);
  }

  /** Removes and returns the pending messages, oldest first. */
  take(key: MarketKey): string[] {
    const messages = this.pending.get(key) ?? [];
    this.pending.delete(key);
    return messages.slice(-MAX_TRADES);
  }

  clear(key: MarketKey): void {
    this.pending.delete(key);
  }
}
