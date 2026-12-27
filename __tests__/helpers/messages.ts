/** Messages with the same fields and key order as the mock server's. */
export const tickerMessage = (symbol: string, overrides: object = {}) => ({
  turnover_usd: 910,
  underlying_asset_symbol: symbol.replace('USD', ''),
  open: 100,
  mark_price: '110.5',
  symbol,
  close: 110,
  funding_rate: '0.001000000000000000',
  type: 'v2/ticker',
  high: 120,
  low: 90,
  ltp_change_24h: '1.0050',
  turnover_symbol: 'USD',
  volume: 1234.5,
  ...overrides,
});

export const tradeMessage = (symbol: string, overrides: object = {}) => ({
  buyer_role: 'taker',
  price: '110.0',
  product_id: 27,
  seller_role: 'taker',
  size: 99,
  symbol,
  timestamp: 1_798_129_726_924_000,
  type: 'all_trades',
  ...overrides,
});

export const orderbookMessage = (symbol: string, overrides: object = {}) => ({
  type: 'l2_orderbook',
  symbol,
  bids: Array.from({ length: 500 }, (_, i) => [`${1000 - i}`, '1.0000']),
  asks: Array.from({ length: 500 }, (_, i) => [`${1001 + i}`, '2.0000']),
  timestamp: 1_798_129_726_924_000,
  ...overrides,
});
