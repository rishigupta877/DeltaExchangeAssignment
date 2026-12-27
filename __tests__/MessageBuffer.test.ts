import { identify, MessageBuffer } from '../src/services/ws/MessageBuffer';
import {
  orderbookMessage,
  tickerMessage,
  tradeMessage,
} from './helpers/messages';

describe('identify', () => {
  test('recognises each channel without parsing', () => {
    const parse = jest.spyOn(JSON, 'parse');
    expect(identify(JSON.stringify(tickerMessage('BTCUSD')))).toBe(
      'v2/ticker:BTCUSD',
    );
    expect(identify(JSON.stringify(orderbookMessage('ETHUSD')))).toBe(
      'l2_orderbook:ETHUSD',
    );
    expect(identify(JSON.stringify(tradeMessage('SOLUSD')))).toBe(
      'all_trades:SOLUSD',
    );
    expect(parse).not.toHaveBeenCalled();
    parse.mockRestore();
  });

  test('falls back to parsing when the formatting differs', () => {
    expect(identify('{ "type" : "all_trades", "symbol" : "BTCUSD" }')).toBe(
      'all_trades:BTCUSD',
    );
  });

  test.each([
    '',
    'not json',
    'null',
    '{"type":"v2/ticker"',
    '{"type":"v2/ticker","symbol":"NOPEUSD"}',
    '{"type":"candlestick_1m","symbol":"BTCUSD"}',
    '{"type":"subscriptions","payload":{"channels":[]}}',
  ])('ignores %s', raw => expect(identify(raw)).toBeNull());
});

describe('MessageBuffer', () => {
  test('keeps only the newest snapshot', () => {
    const buffer = new MessageBuffer();
    buffer.push('l2_orderbook:BTCUSD', 'old');
    buffer.push('l2_orderbook:BTCUSD', 'new');
    expect(buffer.take('l2_orderbook:BTCUSD')).toEqual(['new']);
    expect(buffer.has('l2_orderbook:BTCUSD')).toBe(false);
  });

  test('keeps only the newest 30 trades, in order', () => {
    const buffer = new MessageBuffer();
    for (let i = 0; i < 1000; i++) {
      buffer.push('all_trades:BTCUSD', `${i}`);
    }
    const trades = buffer.take('all_trades:BTCUSD');
    expect(trades).toHaveLength(30);
    expect(trades[0]).toBe('970');
    expect(trades[29]).toBe('999');
  });
});
