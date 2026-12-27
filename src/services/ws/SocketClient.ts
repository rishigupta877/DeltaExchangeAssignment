import { RECONNECT } from '../../config/feed';
import type { ConnectionStatus } from './types';

/** The part of the WebSocket API used here, so tests can supply their own. */
export type SocketLike = {
  onopen: (() => void) | null;
  onmessage: ((event: { data?: unknown }) => void) | null;
  onerror: (() => void) | null;
  onclose: (() => void) | null;
  send(data: string): void;
  close(): void;
};

type Options = {
  createSocket: () => SocketLike;
  onOpen: () => void;
  onMessage: (raw: string) => void;
  onStatus: (status: ConnectionStatus) => void;
  /** Whether data should be arriving. Silence is only a fault when it should. */
  expectsData: () => boolean;
};

/** Doubles per attempt up to a cap, then picks a random point in the upper half. */
export function reconnectDelay(
  attempt: number,
  random = Math.random(),
): number {
  const ceiling = Math.min(
    RECONNECT.maxDelayMs,
    RECONNECT.baseDelayMs * 2 ** attempt,
  );
  return ceiling / 2 + (ceiling / 2) * random;
}

/** Keeps one WebSocket open from `start` to `stop`, reconnecting as needed. */
export class SocketClient {
  private socket: SocketLike | null = null;
  private isOpen = false;
  private running = false;
  private hasBeenLive = false;
  private failedAttempts = 0;
  private quietSince = 0;
  private retryTimer: ReturnType<typeof setTimeout> | undefined;
  private connectTimer: ReturnType<typeof setTimeout> | undefined;
  private stallTimer: ReturnType<typeof setInterval> | undefined;

  constructor(private readonly options: Options) {}

  start(): void {
    if (this.running) {
      return;
    }
    this.running = true;
    this.failedAttempts = 0;
    this.connect();
  }

  stop(): void {
    this.running = false;
    clearTimeout(this.retryTimer);
    this.dropSocket();
    this.options.onStatus('offline');
  }

  /** Returns false when there is no open connection to send on. */
  send(message: object): boolean {
    if (!this.socket || !this.isOpen) {
      return false;
    }
    this.socket.send(JSON.stringify(message));
    return true;
  }

  private connect(): void {
    this.options.onStatus(this.pendingStatus());

    let socket: SocketLike;
    try {
      socket = this.options.createSocket();
    } catch {
      this.scheduleRetry();
      return;
    }
    this.socket = socket;
    this.connectTimer = setTimeout(
      () => this.handleLoss(),
      RECONNECT.connectTimeoutMs,
    );

    socket.onopen = () => {
      clearTimeout(this.connectTimer);
      this.isOpen = true;
      this.hasBeenLive = true;
      this.quietSince = Date.now();
      this.stallTimer = setInterval(() => this.checkForStall(), 1000);
      this.options.onStatus('live');
      this.options.onOpen();
    };
    socket.onmessage = event => {
      // Reset the backoff only once data arrives. A server that accepts
      // connections but sends nothing should still be retried less and less.
      this.failedAttempts = 0;
      this.quietSince = Date.now();
      if (typeof event.data === 'string') {
        this.options.onMessage(event.data);
      }
    };
    // An error is always followed by a close, which triggers the retry.
    socket.onerror = () => {};
    socket.onclose = () => this.handleLoss();
  }

  private checkForStall(): void {
    if (!this.options.expectsData()) {
      this.quietSince = Date.now();
    } else if (Date.now() - this.quietSince >= RECONNECT.stallTimeoutMs) {
      this.handleLoss();
    }
  }

  private handleLoss(): void {
    this.dropSocket();
    if (this.running) {
      this.scheduleRetry();
    }
  }

  private scheduleRetry(): void {
    const delay = reconnectDelay(this.failedAttempts);
    this.failedAttempts += 1;
    this.options.onStatus(this.pendingStatus());
    this.retryTimer = setTimeout(() => this.connect(), delay);
  }

  private pendingStatus(): ConnectionStatus {
    if (this.failedAttempts >= RECONNECT.offlineAfterAttempts) {
      return 'offline';
    }
    return this.hasBeenLive || this.failedAttempts > 0
      ? 'reconnecting'
      : 'connecting';
  }

  /** Detaches handlers first, so a late event cannot affect the next socket. */
  private dropSocket(): void {
    clearTimeout(this.connectTimer);
    clearInterval(this.stallTimer);
    this.isOpen = false;
    const socket = this.socket;
    this.socket = null;
    if (!socket) {
      return;
    }
    socket.onopen = null;
    socket.onmessage = null;
    socket.onclose = null;
    socket.onerror = () => {};
    try {
      socket.close();
    } catch {
      // Already closed.
    }
  }
}
