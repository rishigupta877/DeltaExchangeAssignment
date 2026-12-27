import { RECONNECT } from '../src/config/feed';
import { createMarketFeed } from '../src/services/ws/marketFeed';
import { reconnectDelay } from '../src/services/ws/SocketClient';
import type { TradeFeed } from '../src/services/ws/types';
import { fakeSocketFactory } from './helpers/FakeSocket';
import {
  orderbookMessage,
  tickerMessage,
  tradeMessage,
} from './helpers/messages';

/** Runs the zero-delay timer that groups subscription changes. */
const sync = () => jest.advanceTimersByTime(1);
const request = (type: string, name: string, symbols: string[]) => ({
  type,
  payload: { channels: [{ name, symbols }] },
});

let stopFeed = () => {};
function setup() {
  const factory = fakeSocketFactory();
  const feed = createMarketFeed(factory.create);
  stopFeed = feed.stop;
  feed.start();
  return { ...factory, feed };
}

beforeEach(() => jest.useFakeTimers());
afterEach(() => {
  stopFeed();
  jest.useRealTimers();
});

describe('subscriptions', () => {
  test('one subscribe for the first listener, one unsubscribe after the last', () => {
    const { feed, latest } = setup();
    latest().open();

    const first = feed.store.subscribe('v2/ticker:BTCUSD', jest.fn(), 500);
    const second = feed.store.subscribe('v2/ticker:BTCUSD', jest.fn(), 250);
    sync();
    expect(latest().sent).toEqual([
      request('subscribe', 'v2/ticker', ['BTCUSD']),
    ]);

    first();
    sync();
    expect(latest().sent).toHaveLength(1);

    second();
    second(); // Unsubscribing twice is harmless.
    sync();
    expect(latest().sent[1]).toEqual(
      request('unsubscribe', 'v2/ticker', ['BTCUSD']),
    );
    expect(latest().sent).toHaveLength(2);
  });

  test('groups a screen change into one message per type', () => {
    const { feed, latest } = setup();
    latest().open();
    const leaveList = (['BTCUSD', 'ETHUSD', 'SOLUSD'] as const).map(symbol =>
      feed.store.subscribe(`v2/ticker:${symbol}`, jest.fn(), 500),
    );
    sync();

    feed.store.subscribe('v2/ticker:BTCUSD', jest.fn(), 250);
    feed.store.subscribe('l2_orderbook:BTCUSD', jest.fn(), 100);
    feed.store.subscribe('all_trades:BTCUSD', jest.fn(), 250);
    leaveList.forEach(leave => leave());
    sync();

    expect(latest().sent).toHaveLength(3);
    expect(latest().sent[1].payload.channels).toEqual([
      { name: 'l2_orderbook', symbols: ['BTCUSD'] },
      { name: 'all_trades', symbols: ['BTCUSD'] },
    ]);
    expect(latest().sent[2]).toEqual(
      request('unsubscribe', 'v2/ticker', ['ETHUSD', 'SOLUSD']),
    );
  });

  test('sends nothing when a listener leaves and returns immediately', () => {
    const { feed, latest } = setup();
    latest().open();
    const leave = feed.store.subscribe('v2/ticker:BTCUSD', jest.fn(), 500);
    sync();
    leave();
    feed.store.subscribe('v2/ticker:BTCUSD', jest.fn(), 500);
    sync();
    expect(latest().sent).toHaveLength(1);
  });

  test('leaves nothing subscribed after 30 visits', () => {
    const { feed, latest } = setup();
    latest().open();
    const active = new Set<string>();
    for (let i = 0; i < 30; i++) {
      const leave = (['v2/ticker', 'l2_orderbook', 'all_trades'] as const).map(
        channel => feed.store.subscribe(`${channel}:BTCUSD`, jest.fn(), 100),
      );
      sync();
      leave.forEach(fn => fn());
      sync();
    }
    for (const { type, payload } of latest().sent) {
      for (const { name } of payload.channels) {
        type === 'subscribe' ? active.add(name) : active.delete(name);
      }
    }
    expect(latest().sent).toHaveLength(60);
    expect(active.size).toBe(0);
    expect(feed.store.activeKeys()).toEqual([]);
  });
});

describe('connection', () => {
  test('restores all needed keys after a reconnect, including new ones', () => {
    const { feed, latest, sockets } = setup();
    expect(feed.status.get()).toBe('connecting');
    latest().open();
    expect(feed.status.get()).toBe('live');
    const leave = feed.store.subscribe('v2/ticker:BTCUSD', jest.fn(), 500);
    feed.store.subscribe('v2/ticker:ETHUSD', jest.fn(), 500);
    sync();

    latest().drop();
    expect(feed.status.get()).toBe('reconnecting');
    leave();
    feed.store.subscribe('v2/ticker:SOLUSD', jest.fn(), 500);
    jest.advanceTimersByTime(RECONNECT.baseDelayMs);
    expect(sockets).toHaveLength(2);
    latest().open();

    expect(latest().sent).toEqual([
      request('subscribe', 'v2/ticker', ['ETHUSD', 'SOLUSD']),
    ]);
  });

  test('reports offline after repeated failures but keeps retrying', () => {
    const { feed, latest, sockets } = setup();
    for (let i = 0; i < RECONNECT.offlineAfterAttempts; i++) {
      latest().drop();
      jest.advanceTimersByTime(RECONNECT.maxDelayMs - 8_000);
    }
    expect(feed.status.get()).toBe('offline');
    const count = sockets.length;
    jest.advanceTimersByTime(60_000);
    expect(sockets.length).toBeGreaterThan(count);
    // The newest attempt may have timed out already; wait for the next one.
    while (latest().closed) {
      jest.advanceTimersByTime(100);
    }
    latest().open();
    expect(feed.status.get()).toBe('live');
  });

  test('backs off with random delays up to a cap', () => {
    expect(reconnectDelay(0, 0)).toBe(250);
    expect(reconnectDelay(0, 1)).toBe(500);
    expect(reconnectDelay(3, 1)).toBe(4000);
    expect(reconnectDelay(50, 1)).toBe(RECONNECT.maxDelayMs);
  });

  test('reconnects when subscribed data stalls', () => {
    const { feed, latest, sockets } = setup();
    latest().open();
    feed.store.subscribe('v2/ticker:BTCUSD', jest.fn(), 500);
    latest().receive(tickerMessage('BTCUSD'));
    jest.advanceTimersByTime(RECONNECT.stallTimeoutMs + 2_000);
    expect(sockets[0].closed).toBe(true);
    expect(sockets).toHaveLength(2);
  });

  test('does not treat silence as a stall when nothing is subscribed', () => {
    const { latest, sockets } = setup();
    latest().open();
    jest.advanceTimersByTime(60_000);
    expect(sockets).toHaveLength(1);
  });

  test('abandons a connection attempt that never opens', () => {
    const { sockets } = setup();
    jest.advanceTimersByTime(RECONNECT.connectTimeoutMs + 1_000);
    expect(sockets[0].closed).toBe(true);
    expect(sockets).toHaveLength(2);
  });

  test('stop closes the socket; start restores the subscriptions', () => {
    const { feed, latest, sockets } = setup();
    latest().open();
    feed.store.subscribe('v2/ticker:BTCUSD', jest.fn(), 500);
    sync();

    feed.stop();
    expect(sockets[0].closed).toBe(true);
    expect(feed.status.get()).toBe('offline');
    jest.advanceTimersByTime(60_000);
    expect(sockets).toHaveLength(1);

    feed.start();
    latest().open();
    expect(latest().sent).toEqual([
      request('subscribe', 'v2/ticker', ['BTCUSD']),
    ]);
  });
});

describe('publishing', () => {
  test('many messages produce a few updates per second', () => {
    const { feed, latest } = setup();
    latest().open();
    const onTicker = jest.fn();
    const onBook = jest.fn();
    feed.store.subscribe('v2/ticker:BTCUSD', onTicker, 500);
    feed.store.subscribe('l2_orderbook:BTCUSD', onBook, 100);
    for (let ms = 0; ms < 2000; ms += 2) {
      latest().receive(tickerMessage('BTCUSD', { close: ms }));
      latest().receive(orderbookMessage('BTCUSD'));
      jest.advanceTimersByTime(2);
    }
    expect(onTicker.mock.calls.length).toBeGreaterThanOrEqual(4);
    expect(onTicker.mock.calls.length).toBeLessThanOrEqual(5);
    expect(onBook.mock.calls.length).toBeGreaterThanOrEqual(19);
    expect(onBook.mock.calls.length).toBeLessThanOrEqual(21);
  });

  test('a BTC update does not notify ETH listeners', () => {
    const { feed, latest } = setup();
    latest().open();
    const onBtc = jest.fn();
    const onEth = jest.fn();
    feed.store.subscribe('v2/ticker:BTCUSD', onBtc, 500);
    feed.store.subscribe('v2/ticker:ETHUSD', onEth, 500);
    latest().receive(tickerMessage('BTCUSD'));
    jest.advanceTimersByTime(1000);
    expect(onBtc).toHaveBeenCalledTimes(1);
    expect(onEth).not.toHaveBeenCalled();
  });

  test('malformed messages keep the previous value', () => {
    const { feed, latest } = setup();
    latest().open();
    feed.store.subscribe('v2/ticker:BTCUSD', jest.fn(), 500);
    latest().receive(tickerMessage('BTCUSD'));
    jest.advanceTimersByTime(500);
    const before = feed.store.get('v2/ticker:BTCUSD');
    expect(before).toBeDefined();
    latest().receive('garbage');
    latest().receive('{"type":"v2/ticker","symbol":"BTCUSD","close":');
    jest.advanceTimersByTime(1000);
    expect(feed.store.get('v2/ticker:BTCUSD')).toBe(before);
  });

  test('trades are newest first, capped at 30, with unique ids', () => {
    const { feed, latest } = setup();
    latest().open();
    feed.store.subscribe('all_trades:BTCUSD', jest.fn(), 250);
    const read = () => feed.store.get('all_trades:BTCUSD') as TradeFeed;
    for (let i = 1; i <= 25; i++) {
      latest().receive(tradeMessage('BTCUSD', { size: i }));
    }
    jest.advanceTimersByTime(250);
    expect(read().newCount).toBe(25);
    for (let i = 26; i <= 35; i++) {
      latest().receive(tradeMessage('BTCUSD', { size: i }));
    }
    jest.advanceTimersByTime(250);
    expect(read().newCount).toBe(10);
    expect(read().trades.map(t => t.size)).toEqual(
      Array.from({ length: 30 }, (_, i) => 35 - i),
    );
    expect(new Set(read().trades.map(t => t.id)).size).toBe(30);
  });

  test('pausing holds trades back; resuming shows the newest', () => {
    const { feed, latest } = setup();
    latest().open();
    const listener = jest.fn();
    feed.store.subscribe('all_trades:BTCUSD', listener, 250);
    feed.setPaused('all_trades:BTCUSD', true);
    latest().receive(tradeMessage('BTCUSD'));
    jest.advanceTimersByTime(1000);
    expect(listener).not.toHaveBeenCalled();
    feed.setPaused('all_trades:BTCUSD', false);
    jest.advanceTimersByTime(100);
    expect(listener).toHaveBeenCalledTimes(1);
  });

  test('clears orderbook and trades on exit, and ignores late messages', () => {
    const { feed, latest } = setup();
    latest().open();
    const leave = [
      feed.store.subscribe('l2_orderbook:BTCUSD', jest.fn(), 100),
      feed.store.subscribe('v2/ticker:BTCUSD', jest.fn(), 250),
    ];
    latest().receive(orderbookMessage('BTCUSD'));
    latest().receive(tickerMessage('BTCUSD'));
    jest.advanceTimersByTime(300);
    expect(feed.store.get('l2_orderbook:BTCUSD')).toBeDefined();

    leave.forEach(fn => fn());
    sync();
    latest().receive(orderbookMessage('BTCUSD'));
    jest.advanceTimersByTime(1000);
    expect(feed.store.get('l2_orderbook:BTCUSD')).toBeUndefined();
    expect(feed.store.get('v2/ticker:BTCUSD')).toBeDefined();
  });
});
