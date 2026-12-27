import { splitKey, type Channel, type MarketKey } from './types';

type Options = {
  getNeededKeys: () => Iterable<MarketKey>;
  /** Returns false when offline. */
  send: (message: object) => boolean;
  /** Called once a key has no listeners left. */
  onReleased: (key: MarketKey) => void;
};

type ChannelPayload = { name: Channel; symbols: string[] };

function groupByChannel(keys: MarketKey[]): ChannelPayload[] {
  const groups = new Map<Channel, string[]>();
  for (const key of keys) {
    const { channel, symbol } = splitKey(key);
    const symbols = groups.get(channel);
    if (symbols) {
      symbols.push(symbol);
    } else {
      groups.set(channel, [symbol]);
    }
  }
  return Array.from(groups, ([name, symbols]) => ({ name, symbols }));
}

/**
 * Keeps the server's subscriptions equal to the set of keys with listeners.
 * It compares against keys already *sent*, not confirmed ones, so leaving a
 * screen before the server replies still unsubscribes.
 */
export class SubscriptionManager {
  private sent = new Set<MarketKey>();
  private tracked = new Set<MarketKey>();
  private syncTimer: ReturnType<typeof setTimeout> | undefined;

  constructor(private readonly options: Options) {}

  /** Groups all listener changes from one screen transition into one sync. */
  scheduleSync = (): void => {
    if (this.syncTimer === undefined) {
      this.syncTimer = setTimeout(() => this.sync(), 0);
    }
  };

  /** A new connection starts with no subscriptions on the server. */
  handleOpen(): void {
    this.sent.clear();
    this.sync();
  }

  sync(): void {
    clearTimeout(this.syncTimer);
    this.syncTimer = undefined;

    const needed = new Set(this.options.getNeededKeys());
    const released = [...this.tracked].filter(key => !needed.has(key));
    this.tracked = needed;
    released.forEach(this.options.onReleased);

    const added = [...needed].filter(key => !this.sent.has(key));
    const removed = [...this.sent].filter(key => !needed.has(key));
    if (added.length > 0 && this.request('subscribe', added)) {
      added.forEach(key => this.sent.add(key));
    }
    if (removed.length > 0 && this.request('unsubscribe', removed)) {
      removed.forEach(key => this.sent.delete(key));
    }
  }

  private request(type: 'subscribe' | 'unsubscribe', keys: MarketKey[]) {
    return this.options.send({
      type,
      payload: { channels: groupByChannel(keys) },
    });
  }
}
