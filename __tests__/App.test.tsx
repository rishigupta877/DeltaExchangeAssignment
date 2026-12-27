import { createAsyncStorage } from '@react-native-async-storage/async-storage';
import { AppState, ScrollView, Text, TextInput } from 'react-native';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import App from '../App';
import { STRESS_LEVELS } from '../src/features/stressTest/stressLevel';
import { favoritesStore } from '../src/stores/favorites';
import { themeStore } from '../src/stores/theme';
import { FakeSocket } from './helpers/FakeSocket';
import {
  orderbookMessage,
  tickerMessage,
  tradeMessage,
} from './helpers/messages';

const storage = createAsyncStorage('crypto-price-tracker');
let app: ReactTestRenderer;
let sockets: FakeSocket[];
let appStateListener: (state: string) => void;
let speed: object;

const socket = () => sockets[sockets.length - 1];
const advance = (ms: number) => act(() => jest.advanceTimersByTimeAsync(ms));

/** The streams the server would currently be sending. */
function subscribed(): string[] {
  const active = new Set<string>();
  for (const { type, payload } of socket().sent) {
    for (const { name, symbols } of payload.channels) {
      for (const symbol of symbols) {
        const key = `${name}:${symbol}`;
        type === 'subscribe' ? active.add(key) : active.delete(key);
      }
    }
  }
  return [...active].sort();
}

const textOf = (node: unknown): string =>
  Array.isArray(node)
    ? node.map(textOf).join('')
    : typeof node === 'string' || typeof node === 'number'
    ? String(node)
    : '';
const texts = () =>
  app.root.findAllByType(Text).map(node => textOf(node.props.children));

async function press(label: string) {
  // The last match is the innermost: the button itself, not its wrapper.
  const target = app.root
    .findAll(
      node =>
        typeof node.props.onPress === 'function' &&
        (node.props.accessibilityLabel === label ||
          node
            .findAllByType(Text)
            .some(text => textOf(text.props.children) === label)),
    )
    .at(-1);
  if (!target) {
    throw new Error(`Nothing to press called ${label}`);
  }
  await act(async () => target.props.onPress());
  await advance(50);
}

async function launch() {
  await act(async () => {
    app = create(<App />);
  });
  await act(async () => socket().open());
  await advance(50);
}

beforeEach(async () => {
  jest.useFakeTimers();
  await storage.clear();
  favoritesStore.set(new Set());
  themeStore.set('light');
  sockets = [];
  speed = STRESS_LEVELS.normal;
  (globalThis as any).WebSocket = function MockWebSocket() {
    const next = new FakeSocket();
    sockets.push(next);
    return next;
  };
  (globalThis as any).fetch = jest.fn(async (_url, options) => {
    if (options?.body) {
      speed = JSON.parse(options.body);
    }
    return { ok: true, json: async () => speed };
  });
  jest
    .spyOn(AppState, 'addEventListener')
    .mockImplementation((_type, listener) => {
      appStateListener = listener as typeof appStateListener;
      return { remove: jest.fn() } as any;
    });
});

afterEach(async () => {
  await act(async () => app.unmount());
  jest.restoreAllMocks();
  jest.useRealTimers();
});

test('lists six live products and shows connection status', async () => {
  await launch();
  expect(subscribed()).toHaveLength(6);
  expect(texts()).toEqual(
    expect.arrayContaining(['Live', 'BTCUSD', 'Dogecoin']),
  );

  await act(async () => socket().receive(tickerMessage('BTCUSD')));
  await advance(500);
  expect(texts()).toEqual(expect.arrayContaining(['110.0', '+10.00%']));

  await act(async () => socket().drop());
  expect(texts()).toContain('Reconnecting');
  expect(texts()).toContain('110.0');
});

test('searches by name or symbol', async () => {
  await launch();
  const search = async (value: string) => {
    await act(async () =>
      app.root.findByType(TextInput).props.onChangeText(value),
    );
    await advance(50);
  };
  await search('  ether');
  expect(texts()).toContain('ETHUSD');
  expect(texts()).not.toContain('BTCUSD');
  expect(subscribed()).toEqual(['v2/ticker:ETHUSD']);
  await search('xrpu');
  expect(texts()).toContain('XRPUSD');
  await search('zzz');
  expect(texts()).toContain('No matching products.');
});

test('favorites and theme are restored on the next launch', async () => {
  await launch();
  await press('Favorites');
  expect(texts()).toContain('Tap a star to add a favorite.');
  await press('All');
  await press('Favorite SOLUSD');
  await press('Dark mode');
  await act(async () => app.unmount());

  favoritesStore.set(new Set());
  themeStore.set('light');
  await launch();
  expect(texts()).toContain('Light mode');
  await press('Favorites');
  expect(texts()).toContain('SOLUSD');
  expect(texts()).not.toContain('BTCUSD');
});

test('detail shows all sections and swaps streams both ways', async () => {
  await launch();
  await press('BTCUSD');
  const detailStreams = [
    'all_trades:BTCUSD',
    'l2_orderbook:BTCUSD',
    'v2/ticker:BTCUSD',
  ];
  expect(subscribed()).toEqual(detailStreams);

  await act(async () => {
    socket().receive(tickerMessage('BTCUSD'));
    socket().receive(orderbookMessage('BTCUSD'));
    socket().receive(tradeMessage('BTCUSD', { price: '777.0' }));
  });
  await advance(300);
  expect(texts()).toEqual(
    expect.arrayContaining([
      'Mark price',
      '110.5',
      '+0.1000%',
      'Spread 1.0 (0.100%)',
      '991.0',
      '1,010.0',
      '777.0',
      'Buy',
    ]),
  );
  expect(texts()).not.toContain('990.0'); // An eleventh bid.

  await press('Back');
  expect(subscribed()).toHaveLength(6);
  expect(subscribed()).not.toContain('l2_orderbook:BTCUSD');
});

test('trades hold still while the user scrolls', async () => {
  await launch();
  await press('BTCUSD');
  // The last one belongs to the detail screen; the list is mounted below it.
  const scroll = app.root
    .findAllByType(ScrollView)
    .filter(node => node.props.onScrollBeginDrag)
    .at(-1)!;
  await act(async () => scroll.props.onScrollBeginDrag());
  await act(async () =>
    socket().receive(tradeMessage('BTCUSD', { price: '777.0' })),
  );
  await advance(1000);
  expect(texts()).not.toContain('777.0');
  await act(async () => scroll.props.onScrollEndDrag());
  await advance(500);
  expect(texts()).toContain('777.0');
});

test('closes in the background and restores streams on return', async () => {
  await launch();
  await press('BTCUSD');
  const before = subscribed();
  await act(async () => appStateListener('background'));
  expect(socket().closed).toBe(true);
  await advance(60_000);
  expect(sockets).toHaveLength(1);

  await act(async () => appStateListener('active'));
  await act(async () => socket().open());
  await advance(50);
  expect(sockets).toHaveLength(2);
  expect(subscribed()).toEqual(before);
});

test('30 visits to detail leave no extra streams', async () => {
  await launch();
  for (let i = 0; i < 30; i++) {
    await press('ETHUSD');
    await press('Back');
  }
  expect(subscribed()).toHaveLength(6);
  expect(subscribed().every(key => key.startsWith('v2/ticker'))).toBe(true);
  expect(sockets).toHaveLength(1);
});

test('changes the server speed', async () => {
  await launch();
  await press('Extreme');
  expect(speed).toEqual(STRESS_LEVELS.extreme);
  const selected = app.root
    .findAll(node => node.props.accessibilityState?.selected === true)
    .flatMap(node => node.findAllByType(Text))
    .map(node => textOf(node.props.children));
  expect(selected).toContain('Extreme');
});
