import { useCallback, useSyncExternalStore } from 'react';
import { REFRESH_MS } from '../config/feed';
import type { ProductSymbol } from '../config/symbols';
import { marketFeed } from '../services/ws/marketFeed';
import { toKey, type Channel, type ChannelData } from '../services/ws/types';
import { useStore } from '../stores/createStore';

const noop = () => {};

/**
 * Reads one stream. Being mounted with `active` is what keeps the stream
 * subscribed on the server; pass the screen's focus state.
 */
function useChannel<C extends Channel>(
  channel: C,
  symbol: ProductSymbol,
  active: boolean,
  refreshMs: number,
): ChannelData[C] | undefined {
  const key = toKey(channel, symbol);
  const subscribe = useCallback(
    (listener: () => void) =>
      active ? marketFeed.store.subscribe(key, listener, refreshMs) : noop,
    [active, key, refreshMs],
  );
  const getSnapshot = () =>
    marketFeed.store.get(key) as ChannelData[C] | undefined;
  return useSyncExternalStore(subscribe, getSnapshot);
}

export const useTicker = (
  symbol: ProductSymbol,
  active: boolean,
  refreshMs: number = REFRESH_MS.listTicker,
) => useChannel('v2/ticker', symbol, active, refreshMs);

export const useOrderbook = (symbol: ProductSymbol, active: boolean) =>
  useChannel('l2_orderbook', symbol, active, REFRESH_MS.orderbook);

export const useTrades = (symbol: ProductSymbol, active: boolean) =>
  useChannel('all_trades', symbol, active, REFRESH_MS.trades);

export const useConnectionStatus = () => useStore(marketFeed.status);
