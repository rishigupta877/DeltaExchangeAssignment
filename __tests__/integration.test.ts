/**
 * Runs the real feed against the real mock-server code over a real socket,
 * including a server restart.
 */
import type { SocketLike } from '../src/services/ws/SocketClient';
import { createMarketFeed } from '../src/services/ws/marketFeed';
import type { Orderbook, TradeFeed } from '../src/services/ws/types';

const WebSocket = require('../server/node_modules/ws');
const { handleMessage } = require('../server/handlers');
const { generateOrderbook } = require('../server/generators/l2_orderbook');
const { generateTicker } = require('../server/generators/ticker');
const { generateTrade } = require('../server/generators/all_trades');

const generators: Record<string, (symbol: string) => object> = {
  'v2/ticker': generateTicker,
  l2_orderbook: generateOrderbook,
  all_trades: generateTrade,
};

async function startServer(port = 0) {
  const server = new WebSocket.Server({ port });
  await new Promise(resolve => server.once('listening', resolve));
  server.on('connection', (socket: any) => {
    socket.clientData = { subscriptions: new Map(), candles: new Map() };
    socket.on('message', (raw: unknown) => handleMessage(socket, raw));
  });
  const timer = setInterval(() => {
    for (const socket of server.clients) {
      for (const [channel, symbols] of socket.clientData.subscriptions) {
        for (const symbol of symbols) {
          socket.send(JSON.stringify(generators[channel](symbol)));
        }
      }
    }
  }, 5);
  return {
    port: server.address().port as number,
    subscriptions: () =>
      [...server.clients].flatMap((socket: any) =>
        [...socket.clientData.subscriptions].flatMap(([channel, symbols]) =>
          [...symbols].map(symbol => `${channel}:${symbol}`),
        ),
      ),
    close: () => {
      clearInterval(timer);
      server.clients.forEach((socket: any) => socket.terminate());
      return new Promise<void>(resolve => server.close(() => resolve()));
    },
  };
}

async function waitFor(condition: () => boolean, timeoutMs = 8000) {
  const deadline = Date.now() + timeoutMs;
  while (!condition()) {
    if (Date.now() > deadline) {
      throw new Error('Timed out');
    }
    await new Promise<void>(resolve => setTimeout(resolve, 10));
  }
}

test('streams, survives a server restart and cleans up after itself', async () => {
  const log = jest.spyOn(console, 'log').mockImplementation(() => {});
  let server = await startServer();
  const { port } = server;
  const feed = createMarketFeed(
    () => new WebSocket(`ws://localhost:${port}`) as SocketLike,
  );
  feed.start();

  try {
    const onBook = jest.fn();
    const leave = [
      feed.store.subscribe('l2_orderbook:BTCUSD', onBook, 100),
      feed.store.subscribe('all_trades:BTCUSD', jest.fn(), 250),
    ];
    await waitFor(() => onBook.mock.calls.length >= 3);
    const book = feed.store.get('l2_orderbook:BTCUSD') as Orderbook;
    expect(book.bids).toHaveLength(10);
    expect(book.spread).toBeGreaterThan(0);

    await server.close();
    await waitFor(() => feed.status.get() === 'reconnecting');
    server = await startServer(port);
    await waitFor(() => feed.status.get() === 'live');
    onBook.mockClear();
    await waitFor(() => onBook.mock.calls.length >= 3);
    await waitFor(
      () =>
        (feed.store.get('all_trades:BTCUSD') as TradeFeed)?.trades.length ===
        30,
    );
    expect(server.subscriptions().sort()).toEqual([
      'all_trades:BTCUSD',
      'l2_orderbook:BTCUSD',
    ]);

    leave.forEach(fn => fn());
    await waitFor(() => server.subscriptions().length === 0);
    expect(feed.status.get()).toBe('live');
  } finally {
    feed.stop();
    await server.close();
    log.mockRestore();
  }
}, 20_000);
