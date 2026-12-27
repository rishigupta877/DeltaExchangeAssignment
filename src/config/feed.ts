/**
 * `localhost` works for the iOS simulator and, through `adb reverse`, for
 * Android. For a physical iPhone, use the Mac's network address instead.
 */
const HOST = 'localhost';

export const WS_URL = `ws://${HOST}:8080`;
export const INTERVALS_URL = `http://${HOST}:3000/intervals`;

/** How often each view receives new data, whatever the server speed. */
export const REFRESH_MS = {
  listTicker: 500,
  detailTicker: 250,
  orderbook: 100,
  trades: 250,
} as const;

/** Scheduler resolution. Every refresh rate should be a multiple of this. */
export const FLUSH_TICK_MS = 50;

export const ORDERBOOK_DEPTH = 10;
export const MAX_TRADES = 30;

export const RECONNECT = {
  baseDelayMs: 500,
  maxDelayMs: 15_000,
  /** Give up on a connection attempt that never opens. */
  connectTimeoutMs: 8_000,
  /** Reconnect when an active subscription delivers nothing for this long. */
  stallTimeoutMs: 6_000,
  /** Report "Offline" after this many failed attempts. Retries continue. */
  offlineAfterAttempts: 4,
} as const;
