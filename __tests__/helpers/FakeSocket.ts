import type { SocketLike } from '../../src/services/ws/SocketClient';

type Request = {
  type: string;
  payload: { channels: { name: string; symbols: string[] }[] };
};

export class FakeSocket implements SocketLike {
  onopen: SocketLike['onopen'] = null;
  onmessage: SocketLike['onmessage'] = null;
  onerror: SocketLike['onerror'] = null;
  onclose: SocketLike['onclose'] = null;
  sent: Request[] = [];
  closed = false;

  send(data: string) {
    this.sent.push(JSON.parse(data));
  }

  close() {
    this.closed = true;
  }

  open() {
    this.onopen?.();
  }

  receive(message: object | string) {
    const data =
      typeof message === 'string' ? message : JSON.stringify(message);
    this.onmessage?.({ data });
  }

  drop() {
    this.onclose?.();
  }
}

/** Records every socket created, newest last. */
export function fakeSocketFactory() {
  const sockets: FakeSocket[] = [];
  return {
    sockets,
    latest: () => sockets[sockets.length - 1],
    create: () => {
      const socket = new FakeSocket();
      sockets.push(socket);
      return socket;
    },
  };
}
