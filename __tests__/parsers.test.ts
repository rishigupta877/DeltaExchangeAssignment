import {
  parseOrderbook,
  parseTicker,
  parseTrade,
} from '../src/services/ws/parsers';
import {
  orderbookMessage,
  tickerMessage,
  tradeMessage,
} from './helpers/messages';

const json = JSON.stringify;

describe('parseTicker', () => {
  test('reads numbers and numeric strings, and derives the 24h change', () => {
    expect(parseTicker(json(tickerMessage('BTCUSD')))).toEqual({
      last: 110,
      open: 100,
      mark: 110.5,
      high: 120,
      low: 90,
      volume: 1234.5,
      fundingRate: 0.001,
      change24h: 0.1,
    });
  });

  test('has no change when the open price is zero', () => {
    const ticker = parseTicker(json(tickerMessage('DOGEUSD', { open: 0 })));
    expect(ticker?.change24h).toBeNull();
  });

  test.each(['{"close":', 'null', '[]', '{}', '"text"'])(
    'rejects malformed input %s',
    raw => expect(parseTicker(raw)).toBeNull(),
  );

  test('rejects a missing or non-numeric field', () => {
    const missing = tickerMessage('BTCUSD', { mark_price: undefined });
    const invalid = tickerMessage('BTCUSD', { high: 'abc' });
    expect(parseTicker(json(missing))).toBeNull();
    expect(parseTicker(json(invalid))).toBeNull();
  });
});

describe('parseOrderbook', () => {
  test('keeps the top 10 levels with cumulative totals and spread', () => {
    const book = parseOrderbook(json(orderbookMessage('BTCUSD')));
    expect(book?.bids).toHaveLength(10);
    expect(book?.asks).toHaveLength(10);
    expect(book?.bids[2]).toEqual({ price: 998, size: 1, total: 3 });
    expect(book?.asks[9].total).toBe(20);
    expect(book?.maxTotal).toBe(20);
    expect(book?.spread).toBe(1);
    expect(book?.spreadPercent).toBeCloseTo(0.09995, 4);
  });

  test('skips negative prices, which the server sends for DOGE', () => {
    const bids = [
      ['0.000010', '1'],
      ['-0.000010', '1'],
    ];
    const book = parseOrderbook(json(orderbookMessage('DOGEUSD', { bids })));
    expect(book?.bids).toHaveLength(1);
  });

  test('has no spread when a side is empty', () => {
    const book = parseOrderbook(json(orderbookMessage('BTCUSD', { bids: [] })));
    expect(book?.bids).toEqual([]);
    expect(book?.spread).toBeNull();
  });

  test('rejects malformed input', () => {
    expect(parseOrderbook('{"bids":[[')).toBeNull();
    expect(parseOrderbook('{"bids":[]}')).toBeNull();
  });
});

describe('parseTrade', () => {
  test('takes the side from the buyer role and converts microseconds', () => {
    expect(parseTrade(json(tradeMessage('BTCUSD')), 7)).toEqual({
      id: 7,
      price: 110,
      size: 99,
      side: 'buy',
      time: 1_798_129_726_924,
    });
    const sell = tradeMessage('BTCUSD', { buyer_role: 'maker' });
    expect(parseTrade(json(sell), 8)?.side).toBe('sell');
  });

  test('rejects malformed input', () => {
    expect(parseTrade('{', 1)).toBeNull();
    expect(parseTrade('{"price":"1"}', 1)).toBeNull();
  });
});
