import { act, create } from 'react-test-renderer';
import type { ProductSymbol } from '../src/config/symbols';
import { useTicker } from '../src/hooks/useMarketData';
import { marketFeed } from '../src/services/ws/marketFeed';
import type { Ticker } from '../src/services/ws/types';

const ticker = (last: number): Ticker => ({
  last,
  mark: last,
  open: 1,
  high: 1,
  low: 1,
  volume: 1,
  fundingRate: 0,
  change24h: 0,
});

test('a BTC update re-renders BTC only, and blur releases the stream', () => {
  const renders: Record<string, number> = { BTCUSD: 0, ETHUSD: 0 };
  function Probe({
    symbol,
    active,
  }: {
    symbol: ProductSymbol;
    active: boolean;
  }) {
    const data = useTicker(symbol, active);
    renders[symbol] += 1;
    return <>{data?.last}</>;
  }
  const tree = (active: boolean) => (
    <>
      <Probe symbol="BTCUSD" active={active} />
      <Probe symbol="ETHUSD" active={active} />
    </>
  );

  let renderer!: ReturnType<typeof create>;
  act(() => {
    renderer = create(tree(true));
  });
  expect(marketFeed.store.activeKeys()).toEqual([
    'v2/ticker:BTCUSD',
    'v2/ticker:ETHUSD',
  ]);

  act(() => marketFeed.store.set('v2/ticker:BTCUSD', ticker(42)));
  expect(renderer.toJSON()).toBe('42');
  expect(renders).toEqual({ BTCUSD: 2, ETHUSD: 1 });

  act(() => renderer.update(tree(false)));
  expect(marketFeed.store.activeKeys()).toEqual([]);
  // The last value stays visible while the screen is covered.
  expect(renderer.toJSON()).toBe('42');

  act(() => renderer.unmount());
});
