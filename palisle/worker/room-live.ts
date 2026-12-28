import { DurableObject } from 'cloudflare:workers';
import { roomNote } from '../src/studio';

interface NoteBudget { second: number; used: number; expires: number }
const STUDIO_TAG = 'studio-listener';

// Group state and timers always come from the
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
    const member = request.headers.get('member')!;
    const studio = request.headers.get('mode') === 'studio';
    if (studio) {
      for (const ws of this.ctx.getWebSockets(member)) {
        if (this.ctx.getTags(ws).includes(STUDIO_TAG)) ws.close(1008, 'Studio opened on another device');
      }
    }
    this.ctx.acceptWebSocket(pair[1], studio ? [member, STUDIO_TAG] : [member]);
    if (studio) pair[1].serializeAttachment({ second: 0, used: 0, expires: Date.now() + 30 * 60_000 } satisfies NoteBudget);
    return new Response(null, { status: 101, webSocket: pair[0] });
  }
  webSocketMessage(ws: WebSocket, message: string | ArrayBuffer): void {
    const tags = this.ctx.getTags(ws);
    if (!tags.includes(STUDIO_TAG)) { ws.close(1008, 'Read only'); return; }
    const now = Date.now(), budget = ws.deserializeAttachment() as NoteBudget | null;
    if (!budget || now > budget.expires) { ws.close(1000, 'Studio session expired'); return; }
    if (typeof message !== 'string' || message.length > 160) { ws.close(1008, 'Invalid note'); return; }
    const second = Math.floor(now / 1000);
    if (budget.second !== second) { budget.second = second; budget.used = 0; }
    if (++budget.used > 24) { ws.close(1008, 'Too many notes'); return; }
    ws.serializeAttachment(budget);
    try {
      const note = roomNote(JSON.parse(message));
      if (!note) { ws.close(1008, 'Invalid note'); return; }
      const payload = JSON.stringify(note);
      for (const peer of this.ctx.getWebSockets(STUDIO_TAG)) {
        if (peer !== ws) try { peer.send(payload); } catch { /* disconnected */ }
      }
    } catch { ws.close(1008, 'Invalid note'); }
  }
  webSocketClose(ws: WebSocket): void { ws.close(); }
}
