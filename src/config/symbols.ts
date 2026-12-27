/** Symbols the mock server supports. `precision` is the number of price decimals. */
export const PRODUCTS = [
  { symbol: 'BTCUSD', name: 'Bitcoin', precision: 1 },
  { symbol: 'ETHUSD', name: 'Ethereum', precision: 2 },
  { symbol: 'XRPUSD', name: 'XRP', precision: 4 },
  { symbol: 'SOLUSD', name: 'Solana', precision: 4 },
  { symbol: 'PAXGUSD', name: 'PAX Gold', precision: 2 },
  { symbol: 'DOGEUSD', name: 'Dogecoin', precision: 6 },
] as const;

export type Product = (typeof PRODUCTS)[number];
export type ProductSymbol = Product['symbol'];
