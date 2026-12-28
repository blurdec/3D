import { roomNote, type RoomNote } from './studio';

export type JamState = 'closed' | 'joining' | 'live' | 'offline' | 'denied';

/** A studio joins the same private room as Study Together, only while explicitly listening. */
export function studioRoom(changed: (state: JamState) => void, heard: (note: RoomNote) => void) {
  let socket: WebSocket | undefined, room = '', retry = 0, timeout = 0, failures = 0, sent = 0;
  function closeSocket(): void {
    clearTimeout(retry); clearTimeout(timeout); retry = timeout = 0;
    const before = socket; socket = undefined;
    before?.close();
  }
  function connect(): void {
    if (!room || socket || retry || document.hidden || !navigator.onLine) return;
    changed('joining');
    const ws = new WebSocket(new URL(`/api/groups/live?id=${encodeURIComponent(room)}&mode=studio`, location.href));
    socket = ws;
    timeout = window.setTimeout(() => { if (socket === ws && ws.readyState === WebSocket.CONNECTING) ws.close(); }, 10_000);
    ws.onopen = () => {
      if (socket !== ws) return;
      clearTimeout(timeout); failures = 0; changed('live');
    };
    ws.onmessage = (e) => {
      if (socket !== ws || typeof e.data !== 'string' || e.data.length > 220 || e.data === 'refresh') return;
      try { const note = roomNote(JSON.parse(e.data)); if (note) heard(note); } catch { /* ignore other room notifications */ }
    };
    ws.onclose = (e) => {
      if (socket !== ws) return;
      socket = undefined; clearTimeout(timeout);
      if ((e.code === 1000 && e.reason === 'Membership ended') || e.code === 1008 || ++failures > 4) {
        room = ''; changed('denied'); return;
      }
      changed('offline');
      retry = window.setTimeout(() => { retry = 0; connect(); }, Math.min(12_000, 1000 * 2 ** failures));
    };
  }
  const stop = (): void => { room = ''; closeSocket(); changed('closed'); };
  const suspend = (): void => { if (room) { closeSocket(); changed('offline'); } };
  addEventListener('offline', suspend);
  addEventListener('online', connect);
  document.addEventListener('visibilitychange', () => { if (document.hidden) suspend(); else connect(); });
  return {
    get room() { return room; },
    open(id: string) { closeSocket(); room = id; failures = 0; if (!navigator.onLine) changed('offline'); else connect(); },
    stop,
    send(note: RoomNote) {
      const now = performance.now();
      if (socket?.readyState !== WebSocket.OPEN || socket.bufferedAmount >= 4096 || now - sent < 48) return;
      sent = now; socket.send(JSON.stringify(note));
    },
  };
}
