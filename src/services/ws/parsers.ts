import { ORDERBOOK_DEPTH } from '../../config/feed';
import type { BookLevel, Orderbook, Ticker, Trade } from './types';

type Json = Record<string, unknown>;

function parseObject(raw: string): Json | null {
  try {
    const value: unknown = JSON.parse(raw);
    return typeof value === 'object' && value !== null ? (value as Json) : null;
  } catch {
    return null;
  }
}

/** The server mixes numbers and numeric strings. Returns NaN for anything else. */
function toNumber(value: unknown): number {
  if (typeof value === 'number') {
    return value;
  }
  return typeof value === 'string' && value !== '' ? Number(value) : NaN;
}

export function parseTicker(raw: string): Ticker | null {
  const json = parseObject(raw);
  if (!json) {
    return null;
  }
  const last = toNumber(json.close);
  const open = toNumber(json.open);
  const ticker: Ticker = {
    last,
    open,
    mark: toNumber(json.mark_price),
    high: toNumber(json.high),
    low: toNumber(json.low),
    volume: toNumber(json.volume),
    fundingRate: toNumber(json.funding_rate),
    // The server's `ltp_change_24h` is centred on 1, so derive it instead.
    change24h: open > 0 ? (last - open) / open : null,
  };
  const required = [
    ticker.last,
    ticker.open,
    ticker.mark,
    ticker.high,
    ticker.low,
    ticker.volume,
    ticker.fundingRate,
  ];
  return required.every(Number.isFinite) ? ticker : null;
}

/** Reads levels from the best price until `depth` valid ones are found. */
function takeLevels(side: unknown, depth: number): BookLevel[] | null {
  if (!Array.isArray(side)) {
    return null;
  }
  const levels: BookLevel[] = [];
  let total = 0;
  for (let i = 0; i < side.length && levels.length < depth; i++) {
    const level: unknown = side[i];
    if (!Array.isArray(level)) {
      continue;
    }
    const price = toNumber(level[0]);
    const size = toNumber(level[1]);
    // The mock server sends negative DOGE bids when its mid price is near zero.
    if (!(price > 0 && size > 0)) {
      continue;
    }
    total += size;
    levels.push({ price, size, total });
  }
  return levels;
}

/** Expects both sides sorted best price first, as the server sends them. */
export function parseOrderbook(
  raw: string,
  depth: number = ORDERBOOK_DEPTH,
): Orderbook | null {
  const json = parseObject(raw);
  const bids = takeLevels(json?.bids, depth);
  const asks = takeLevels(json?.asks, depth);
  if (!bids || !asks) {
    return null;
  }
  const bestBid = bids[0]?.price;
  const bestAsk = asks[0]?.price;
  let spread: number | null = null;
  let spreadPercent: number | null = null;
  if (bestBid !== undefined && bestAsk !== undefined) {
    spread = bestAsk - bestBid;
    spreadPercent = (spread / ((bestAsk + bestBid) / 2)) * 100;
  }
  return {
    bids,
    asks,
    spread,
    spreadPercent,
    maxTotal: Math.max(bids.at(-1)?.total ?? 0, asks.at(-1)?.total ?? 0),
  };
}

export function parseTrade(raw: string, id: number): Trade | null {
  const json = parseObject(raw);
  if (!json) {
    return null;
  }
  const price = toNumber(json.price);
  const size = toNumber(json.size);
  const time = toNumber(json.timestamp) / 1000;
  if (![price, size, time].every(Number.isFinite)) {
    return null;
  }
  // A buyer who is the taker crossed the spread, so the trade was a buy.
  return {
    id,
    price,
    size,
    time,
    side: json.buyer_role === 'taker' ? 'buy' : 'sell',
  };
}
