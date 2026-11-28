// Mehrgeräte-Spiel über WebRTC (PeerJS). Ein Gerät ist Gastgeber und hält den Spielstand,
// die anderen verbinden sich über einen 4-stelligen Raumcode.
const PEERJS = 'https://unpkg.com/peerjs@1.5.4/dist/peerjs.min.js';
const PREFIX = 'siedler-hh-2026-';
// Mehrere STUN-Server und ein öffentlicher TURN-Server als Umweg, falls sich iPhone und Android
// nicht direkt erreichen (z.B. Mobilfunk, getrennte WLANs, strenge Router).
const PEER_OPTS = {
  debug: 1,
  config: {
    iceServers: [
      { urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302', 'stun:global.stun.twilio.com:3478'] },
      { urls: ['turn:openrelay.metered.ca:80', 'turn:openrelay.metered.ca:443', 'turn:openrelay.metered.ca:443?transport=tcp'], username: 'openrelayproject', credential: 'openrelayproject' },
    ],
    sdpSemantics: 'unified-plan',
  },
};

let loading = null;
export function loadPeer() {
  if (window.Peer) return Promise.resolve();
  if (!loading) loading = new Promise((res, rej) => {
    const s = document.createElement('script'); s.src = PEERJS; s.onload = res; s.onerror = () => { loading = null; rej(new Error('PeerJS konnte nicht geladen werden (Internet?)')); };
    document.head.appendChild(s);
  });
  return loading;
}

// Ausweichweg, wenn keine direkte Verbindung zustande kommt (z.B. beide Geräte im Mobilfunk):
// Nachrichten laufen dann über einen öffentlichen MQTT-Vermittler (WebSocket über HTTPS).
const MQTT_JS = 'https://unpkg.com/mqtt@5.10.1/dist/mqtt.min.js';
const BROKERS = ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt'];
const TOPIC = (code) => 'siedler-hh-2026/' + code;
let mqttLoading = null;
const FORCE_RELAY = /[?&]relay\b/.test(location.search); // nur zum Testen
function loadMqtt() {
  if (window.mqtt) return Promise.resolve();
  if (!mqttLoading) mqttLoading = new Promise((res, rej) => { const s = document.createElement('script'); s.src = MQTT_JS; s.onload = res; s.onerror = () => { mqttLoading = null; rej(new Error('Vermittler nicht erreichbar')); }; document.head.appendChild(s); });
  return mqttLoading;
}
async function relayConnect() {
  await loadMqtt();
  for (const url of BROKERS) {
    try {
      const c = await new Promise((res, rej) => {
        const cl = window.mqtt.connect(url, { connectTimeout: 7000, reconnectPeriod: 3000, clean: true, clientId: 'svh' + Math.random().toString(36).slice(2, 10) });
        const t = setTimeout(() => { cl.end(true); rej(new Error('timeout')); }, 8000);
        cl.once('connect', () => { clearTimeout(t); res(cl); });
        cl.once('error', () => {});
      });
      return c;
    } catch (_) {}
  }
  throw new Error('Kein Vermittler erreichbar');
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
      const peer = new window.Peer(PREFIX + this.code, PEER_OPTS);
      this.peer = peer;
      peer.on('open', () => { this.status = 'on'; this.h.status?.('on'); res(); this.startRelay(); });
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
  async startRelay() {
    if (this.relay) return;
    try {
      const cl = await relayConnect(); this.relay = cl; const base = TOPIC(this.code);
      cl.subscribe(base + '/h', { qos: 1 });
      cl.on('message', (_t, buf) => {
        let w; try { w = JSON.parse(buf.toString()); } catch (_) { return; }
        if (!w || !w.dev || !w.m) return;
        const cur = this.conns.get(w.dev);
        if (w.m.t === 'hello' || !cur) {
          if (!cur || cur.relay || !cur.open) this.conns.set(w.dev, { relay: true, open: true, send: (msg) => cl.publish(base + '/c/' + w.dev, JSON.stringify(msg), { qos: 1 }) });
        }
        if (w.m.t === 'bye') { this.conns.delete(w.dev); this.h.leave?.(w.dev); return; }
        this.h.message(w.dev, w.m);
      });
    } catch (e) { console.warn('Vermittler', e.message); }
  }
  send(dev, msg) { const c = this.conns.get(dev); if (c && c.open) c.send(msg); }
  devices() { return [...this.conns.keys()]; }
  stop() { try { this.peer?.destroy(); } catch (_) {} try { this.relay?.end(true); } catch (_) {} }
}

// Mitspieler-Gerät
export class Client {
  constructor(code, dev, name, handlers) { this.code = code; this.dev = dev; this.name = name; this.h = handlers; this.conn = null; this.closed = false; }
  async start() {
    await loadPeer();
    this.peer = new window.Peer(PEER_OPTS);
    this.peer.on('open', () => { if (FORCE_RELAY) this.startRelay(); else this.connect(); });
    // Kommt die direkte Verbindung nicht schnell zustande, zusätzlich über den Vermittler verbinden
    this._relayT = setTimeout(() => { if (!(this.conn && this.conn.open)) this.startRelay(); }, 7000);
    this.peer.on('error', (e) => { if (!this.relayOn) this.h.status?.('off', e); if (e.type === 'peer-unavailable') this.retry(); else this.startRelay(); });
    this.peer.on('disconnected', () => { if (!this.closed) setTimeout(() => { try { this.peer.reconnect(); } catch (_) {} }, 2000); });
  }
  connect() {
    if (this.closed) return;
    const conn = this.peer.connect(PREFIX + this.code, { reliable: true, serialization: 'json' });
    this.conn = conn;
    conn.on('open', () => { this.h.status?.('on'); conn.send({ t: 'hello', dev: this.dev, name: this.name }); });
    conn.on('data', (m) => this.h.message(m));
    conn.on('close', () => { if (!this.relayOn) this.h.status?.('off'); this.retry(); });
    conn.on('error', () => { if (!this.relayOn) this.h.status?.('off'); this.retry(); });
    clearTimeout(this._open); this._open = setTimeout(() => { if (!conn.open && !this.closed) { try { conn.close(); } catch (_) {} if (!this.relayOn) this.h.status?.('off', { type: 'timeout' }); this.startRelay(); this.retry(); } }, 15000);
  }
  retry() { if (this.closed) return; if (this.relayOn) return; clearTimeout(this._t); this._t = setTimeout(() => this.connect(), 3000); }
  async startRelay() {
    if (this.relay || this.closed) return;
    this.h.status?.('off', { type: 'relay' });
    try {
      const cl = await relayConnect(); if (this.closed) { cl.end(true); return; }
      this.relay = cl; const base = TOPIC(this.code);
      cl.subscribe(base + '/c/' + this.dev, { qos: 1 });
      cl.on('message', (_t, buf) => { let m; try { m = JSON.parse(buf.toString()); } catch (_) { return; } if (!this.relayOn) { this.relayOn = true; this.h.status?.('on'); } this.h.message(m); });
      const hello = () => cl.publish(base + '/h', JSON.stringify({ dev: this.dev, m: { t: 'hello', dev: this.dev, name: this.name } }), { qos: 1 });
      hello(); cl.on('connect', hello);
      // falls der Gastgeber noch nicht da war: Hallo wiederholen, bis eine Antwort kommt
      const again = setInterval(() => { if (this.relayOn || this.closed) return clearInterval(again); hello(); }, 4000);
    } catch (e) { this.h.status?.('off', { type: 'norelay' }); }
  }
  send(msg) {
    if (this.conn && this.conn.open) { this.conn.send(msg); return true; }
    if (this.relay && this.relay.connected) { this.relay.publish(TOPIC(this.code) + '/h', JSON.stringify({ dev: this.dev, m: msg }), { qos: 1 }); return true; }
    return false;
  }
  stop() { this.closed = true; clearTimeout(this._relayT); try { this.send({ t: 'bye' }); } catch (_) {} try { this.peer?.destroy(); } catch (_) {} try { this.relay?.end(); } catch (_) {} }
}
