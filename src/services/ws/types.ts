import type { ProductSymbol } from '../../config/symbols';

export type Channel = 'v2/ticker' | 'l2_orderbook' | 'all_trades';

/** Identifies one stream, e.g. `v2/ticker:BTCUSD`. */
export type MarketKey = `${Channel}:${ProductSymbol}`;

export type Ticker = {
  last: number;
  mark: number;
  open: number;
  high: number;
  low: number;
  volume: number;
  /** Fraction, e.g. 0.0001 = 0.01%. */
  fundingRate: number;
  /** Fraction, or null when the open price is zero. */
  change24h: number | null;
};

export type BookLevel = {
  price: number;
  size: number;
  /** Running total of `size` from the best price down to this level. */
  total: number;
};

export type Orderbook = {
  bids: BookLevel[];
  asks: BookLevel[];
  /** Null when either side is empty. */
  spread: number | null;
  spreadPercent: number | null;
  /** Largest cumulative total on either side; used to scale the depth bars. */
  maxTotal: number;
};

export type Trade = {
  /** Generated locally: the server does not send trade IDs. */
  id: number;
  price: number;
  size: number;
  side: 'buy' | 'sell';
  /** Milliseconds since the epoch. */
  time: number;
};

export type TradeFeed = {
  /** Newest first. */
  trades: Trade[];
  /** How many rows at the top arrived in the latest flush. */
  newCount: number;
};

export type ChannelData = {
  'v2/ticker': Ticker;
  l2_orderbook: Orderbook;
  all_trades: TradeFeed;
};

export type ConnectionStatus =
  | 'connecting'
  | 'live'
  | 'reconnecting'
  | 'offline';

export function toKey(channel: Channel, symbol: ProductSymbol): MarketKey {
  return `${channel}:${symbol}`;
}

export function splitKey(key: MarketKey): {
  channel: Channel;
  symbol: ProductSymbol;
} {
  const separator = key.lastIndexOf(':');
  return {
    channel: key.slice(0, separator) as Channel,
    symbol: key.slice(separator + 1) as ProductSymbol,
  };
}
