import { MAX_TRADES, WS_URL } from '../../config/feed';
import { createStore } from '../../stores/createStore';
import { MarketDataStore } from '../../stores/marketData';
import { FlushScheduler } from './FlushScheduler';
import { identify, MessageBuffer } from './MessageBuffer';
import { parseOrderbook, parseTicker, parseTrade } from './parsers';
import { SocketClient, type SocketLike } from './SocketClient';
import { SubscriptionManager } from './SubscriptionManager';
import {
  splitKey,
  type ConnectionStatus,
  type MarketKey,
  type Trade,
  type TradeFeed,
} from './types';

/**
 * Wires the pipeline together:
 * socket -> raw buffer -> scheduler -> parsers -> store -> hooks.
 */
export function createMarketFeed(createSocket: () => SocketLike) {
  const store = new MarketDataStore();
  const status = createStore<ConnectionStatus>('connecting');
  const buffer = new MessageBuffer();
  let nextTradeId = 1;

  const flushTrades = (key: MarketKey) => {
    const fresh: Trade[] = [];
    for (const raw of buffer.take(key)) {
      const trade = parseTrade(raw, nextTradeId);
      if (trade) {
        nextTradeId += 1;
        fresh.push(trade);
      }
    }
    if (fresh.length === 0) {
      return;
    }
    const previous = store.get(key) as TradeFeed | undefined;
    const feed: TradeFeed = {
      trades: [...fresh.reverse(), ...(previous?.trades ?? [])].slice(
        0,
        MAX_TRADES,
      ),
      newCount: fresh.length,
    };
    store.set(key, feed);
  };

  const flush = (key: MarketKey) => {
    const { channel } = splitKey(key);
    if (channel === 'all_trades') {
      flushTrades(key);
      return;
    }
    const raw = buffer.take(key)[0];
    if (raw === undefined) {
      return;
    }
    const value =
      channel === 'v2/ticker' ? parseTicker(raw) : parseOrderbook(raw);
    // Malformed: keep showing the previous value.
    if (value) {
      store.set(key, value);
    }
  };

  const scheduler = new FlushScheduler({
    getActiveKeys: () => store.activeKeys(),
    getInterval: key => store.refreshInterval(key),
    hasPending: key => buffer.has(key),
    flush,
  });

  const client = new SocketClient({
    createSocket,
    onStatus: status.set,
    onOpen: () => subscriptions.handleOpen(),
    onMessage: raw => {
      const key = identify(raw);
      // Messages can still arrive after leaving a screen; ignore those.
      if (key && store.isActive(key)) {
        buffer.push(key, raw);
      }
    },
    expectsData: () => store.activeKeys().length > 0,
  });

  const subscriptions = new SubscriptionManager({
    getNeededKeys: () => store.activeKeys(),
    send: message => client.send(message),
    onReleased: key => {
      buffer.clear(key);
      scheduler.forget(key);
      // Tickers stay so the list is filled in immediately on return. An old
      // orderbook or trade list would be misleading.
      if (splitKey(key).channel !== 'v2/ticker') {
        store.delete(key);
      }
    },
  });
  store.onActiveKeysChange = subscriptions.scheduleSync;

  return {
    store,
    status,
    /** Connects, and reconnects as needed until `stop`. */
    start: () => {
      scheduler.start();
      client.start();
    },
    /** Closes the connection but keeps listeners and the last values. */
    stop: () => {
      scheduler.stop();
      client.stop();
    },
    /** Holds back updates for one stream; the newest messages stay buffered. */
    setPaused: (key: MarketKey, paused: boolean) =>
      scheduler.setPaused(key, paused),
  };
}

export type MarketFeed = ReturnType<typeof createMarketFeed>;

export const marketFeed = createMarketFeed(
  () => new WebSocket(WS_URL) as unknown as SocketLike,
);
