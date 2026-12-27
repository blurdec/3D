import { DurableObject } from 'cloudflare:workers';

// Invalidation only. Names, states and timer values always come from the
// authenticated D1 snapshot. Idle rooms hibernate without an interval.
export class RoomLive extends DurableObject {
  fetch(request: Request): Response {
    if (request.method === 'POST') {
      const author = request.headers.get('author');
      for (const ws of this.ctx.getWebSockets()) {
        const removed = request.headers.get('removed');
        if (removed && this.ctx.getTags(ws).includes(removed)) {
          ws.close(1000, 'Membership ended');
          continue;
        }
        if (this.ctx.getTags(ws).includes(author ?? '')) continue;
        try { ws.send('refresh'); } catch { /* disconnected */ }
      }
      return new Response(null, { status: 204 });
    }
    const pair = new WebSocketPair();
    this.ctx.acceptWebSocket(pair[1], [request.headers.get('member')!]);
    return new Response(null, { status: 101, webSocket: pair[0] });
  }
  webSocketMessage(ws: WebSocket): void { ws.close(1008, 'Read only'); }
  webSocketClose(ws: WebSocket): void { ws.close(); }
}
