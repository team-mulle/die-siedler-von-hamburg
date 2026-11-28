// Mehrgeräte-Spiel über WebRTC (PeerJS). Ein Gerät ist Gastgeber und hält den Spielstand,
// die anderen verbinden sich über einen 4-stelligen Raumcode.
const PEERJS = 'https://unpkg.com/peerjs@1.5.4/dist/peerjs.min.js';
const PREFIX = 'siedler-hh-2026-';

let loading = null;
export function loadPeer() {
  if (window.Peer) return Promise.resolve();
  if (!loading) loading = new Promise((res, rej) => {
    const s = document.createElement('script'); s.src = PEERJS; s.onload = res; s.onerror = () => { loading = null; rej(new Error('PeerJS konnte nicht geladen werden (Internet?)')); };
    document.head.appendChild(s);
  });
  return loading;
}

export function randomCode() {
  const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let c = ''; for (let i = 0; i < 4; i++) c += A[Math.floor(Math.random() * A.length)];
  return c;
}

// Gastgeber
export class Host {
  constructor(code, handlers) { this.code = code; this.h = handlers; this.conns = new Map(); this.peer = null; this.status = 'off'; }
  async start() {
    await loadPeer();
    return new Promise((res, rej) => {
      const peer = new window.Peer(PREFIX + this.code, { debug: 1 });
      this.peer = peer;
      peer.on('open', () => { this.status = 'on'; this.h.status?.('on'); res(); });
      peer.on('error', (e) => {
        if (e.type === 'unavailable-id') rej(new Error('Raumcode belegt'));
        else { this.h.status?.('off', e); if (this.status !== 'on') rej(e); }
      });
      peer.on('disconnected', () => { this.status = 'off'; this.h.status?.('off'); setTimeout(() => { try { peer.reconnect(); } catch (_) {} }, 2000); });
      peer.on('connection', (conn) => {
        conn.on('open', () => {});
        conn.on('data', (msg) => {
          if (msg?.t === 'hello') { conn.dev = msg.dev; conn.devName = msg.name; this.conns.set(msg.dev, conn); }
          this.h.message(conn.dev, msg);
        });
        conn.on('close', () => { if (conn.dev && this.conns.get(conn.dev) === conn) { this.conns.delete(conn.dev); this.h.leave?.(conn.dev); } });
      });
    });
  }
  send(dev, msg) { const c = this.conns.get(dev); if (c && c.open) c.send(msg); }
  devices() { return [...this.conns.keys()]; }
  stop() { try { this.peer?.destroy(); } catch (_) {} }
}

// Mitspieler-Gerät
export class Client {
  constructor(code, dev, name, handlers) { this.code = code; this.dev = dev; this.name = name; this.h = handlers; this.conn = null; this.closed = false; }
  async start() {
    await loadPeer();
    this.peer = new window.Peer({ debug: 1 });
    this.peer.on('open', () => this.connect());
    this.peer.on('error', (e) => { this.h.status?.('off', e); if (e.type === 'peer-unavailable') this.retry(); });
    this.peer.on('disconnected', () => { if (!this.closed) setTimeout(() => { try { this.peer.reconnect(); } catch (_) {} }, 2000); });
  }
  connect() {
    if (this.closed) return;
    const conn = this.peer.connect(PREFIX + this.code, { reliable: true });
    this.conn = conn;
    conn.on('open', () => { this.h.status?.('on'); conn.send({ t: 'hello', dev: this.dev, name: this.name }); });
    conn.on('data', (m) => this.h.message(m));
    conn.on('close', () => { this.h.status?.('off'); this.retry(); });
  }
  retry() { if (this.closed) return; clearTimeout(this._t); this._t = setTimeout(() => this.connect(), 3000); }
  send(msg) { if (this.conn && this.conn.open) { this.conn.send(msg); return true; } return false; }
  stop() { this.closed = true; try { this.peer?.destroy(); } catch (_) {} }
}
