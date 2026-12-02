// Mehrgeräte-Spiel über WebRTC (PeerJS). Ein Gerät ist Gastgeber und hält den Spielstand,
// die anderen verbinden sich über einen 4-stelligen Raumcode.
const PEERJS = 'assets/lib/peerjs.min.js'; // mitgeliefert, siehe assets/lib/LIESMICH.md
const PREFIX = 'siedler-hh-2026-';
// STUN-Server helfen Geräten, sich direkt zu finden (iPhone, Android, Windows).
const PEER_OPTS = {
  debug: 1,
  config: {
    iceServers: [
      { urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] },
      // Der frühere kostenlose TURN-Server (openrelay.metered.ca) antwortet nicht mehr (Dezember 2026 geprüft).
      // Klappt die direkte Verbindung nicht, läuft das Spiel über den MQTT-Vermittler (siehe unten).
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
const MQTT_JS = 'assets/lib/mqtt.min.js';
// Der erste läuft über Port 443 (wie normale Webseiten), den lassen auch strenge Netze durch.
// Der Gastgeber hört auf allen Vermittlern, ein Mitspieler nimmt den ersten, der klappt.
const BROKERS = [
  { url: 'wss://public.cloud.shiftr.io', username: 'public', password: 'public' },
  { url: 'wss://broker.emqx.io:8084/mqtt' },
  { url: 'wss://broker.hivemq.com:8884/mqtt' },
  { url: 'wss://test.mosquitto.org:8081' },
];
const TOPIC = (code) => 'siedler-hh-2026/' + code;
let mqttLoading = null;
const FORCE_RELAY = /[?&]relay\b/.test(location.search); // nur zum Testen
// Nur zum Testen: ?nopeer (direkter Weg gesperrt), ?nobroker=0,2 (diese Vermittler gesperrt), ?taub
const NO_PEER = /[?&]nopeer\b/.test(location.search);
const DEAF = /[?&]taub\b/.test(location.search); // direkte Leitung offen, aber es kommt nichts an
const NO_BROKER = (new URLSearchParams(location.search).get('nobroker') || '').split(',').filter(Boolean).map(Number);
// Kurzes Protokoll der Verbindungsschritte, geht mit jedem Feedback mit (geraetInfo in main.js)
export const NETZLOG = [];
export function netLog(m) { NETZLOG.push(new Date().toISOString().slice(11, 19) + ' ' + m); if (NETZLOG.length > 30) NETZLOG.shift(); }
function loadMqtt() {
  if (window.mqtt) return Promise.resolve();
  if (!mqttLoading) mqttLoading = new Promise((res, rej) => { const s = document.createElement('script'); s.src = MQTT_JS; s.onload = res; s.onerror = () => { mqttLoading = null; rej(new Error('Vermittler nicht erreichbar')); }; document.head.appendChild(s); });
  return mqttLoading;
}
function brokerConnect(b) {
  return new Promise((res, rej) => {
    if (NO_BROKER.includes(BROKERS.indexOf(b))) return rej(new Error('gesperrt (Test)'));
    const cl = window.mqtt.connect(b.url, { connectTimeout: 7000, reconnectPeriod: 3000, clean: true, clientId: 'svh' + Math.random().toString(36).slice(2, 10), username: b.username, password: b.password });
    const host = new URL(b.url).hostname;
    const t = setTimeout(() => { cl.end(true); netLog('Vermittler ' + host + ': keine Antwort'); rej(new Error('timeout')); }, 8000);
    cl.once('connect', () => { clearTimeout(t); netLog('Vermittler ' + host + ': verbunden'); res(cl); });
    cl.once('error', (e) => netLog('Vermittler ' + host + ': ' + (e?.message || 'Fehler')));
  });
}
// Alle Vermittler, die antworten. Gastgeber und Mitspieler nutzen alle, so treffen sie sich
// auf jeden Fall auf einem gemeinsamen (auch wenn ein Gerät noch eine ältere Version hat).
async function relayConnectAll(onEach) {
  await loadMqtt();
  const all = await Promise.all(BROKERS.map((b) => brokerConnect(b).then((cl) => { onEach(cl); return cl; }).catch(() => null)));
  const ok = all.filter(Boolean); if (!ok.length) throw new Error('Kein Vermittler erreichbar');
  return ok;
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
    // Den Vermittler sofort mit starten, unabhängig vom direkten Weg
    this.startRelay();
    await loadPeer();
    return new Promise((res, rej) => {
      if (NO_PEER) { netLog('Direkter Weg gesperrt (Test)'); this.status = 'on'; this.h.status?.('on'); return res(); }
      const peer = new window.Peer(PREFIX + this.code, PEER_OPTS);
      this.peer = peer;
      peer.on('open', () => { netLog('Raum ' + this.code + ' beim Vermittlungsdienst angemeldet'); this.status = 'on'; this.h.status?.('on'); res(); });
      peer.on('error', (e) => {
        netLog('Direkter Weg Fehler: ' + e.type);
        if (e.type === 'unavailable-id') rej(new Error('Raumcode belegt'));
        else if (this.status !== 'on' && this.relay?.length) { this.status = 'on'; this.h.status?.('on'); res(); } // Vermittler trägt das Spiel
        else { this.h.status?.('off', e); if (this.status !== 'on') rej(e); }
      });
      peer.on('disconnected', () => { netLog('Vom Vermittlungsdienst getrennt'); this.status = 'off'; this.h.status?.('off'); setTimeout(() => { try { peer.reconnect(); } catch (_) {} }, 2000); });
      peer.on('connection', (conn) => {
        conn.on('open', () => {});
        conn.on('data', (msg) => {
          if (msg?.t === 'hello') { conn.dev = msg.dev; conn.devName = msg.name; this.conns.set(msg.dev, conn); netLog('Gerät ' + (msg.name || msg.dev) + ' direkt verbunden'); }
          this.h.message(conn.dev, msg);
        });
        conn.on('close', () => { if (conn.dev && this.conns.get(conn.dev) === conn) { this.conns.delete(conn.dev); this.h.leave?.(conn.dev); } });
      });
    });
  }
  async startRelay() {
    if (this.relay) return;
    this.relay = [];
    const base = TOPIC(this.code);
    try {
      await relayConnectAll((cl) => {
        this.relay.push(cl);
        cl.subscribe(base + '/h', { qos: 1 });
        cl.on('connect', () => cl.subscribe(base + '/h', { qos: 1 }));
        cl.on('message', (_t, buf) => {
          let w; try { w = JSON.parse(buf.toString()); } catch (_) { return; }
          if (!w || !w.dev || !w.m) return;
          const cur = this.conns.get(w.dev);
          if (w.m.t === 'hello' || !cur) {
            // Antworten über denselben Vermittler, über den das Gerät gekommen ist. Ein Hallo über den Vermittler heißt:
            // beim Gerät kommt direkt nichts an, also ab jetzt über den Vermittler antworten.
            if (w.m.t === 'hello' || !cur || cur.relay || !cur.open) {
              // Das Gerät grüßt über alle Vermittler, die es erreicht, und nimmt den ersten, der antwortet.
              // Darum über jeden Vermittler antworten, über den es gegrüßt hat.
              const via = cur && cur.relay ? cur.via : new Set();
              if (!via.size) netLog('Gerät ' + (w.m.name || w.dev) + ' über Vermittler ' + cl.options.hostname);
              via.add(cl);
              if (!cur || !cur.relay) this.conns.set(w.dev, { relay: true, open: true, via, send: (msg) => { const s = JSON.stringify(msg); for (const c of via) c.publish(base + '/c/' + w.dev, s, { qos: 1 }); } });
            }
          }
          if (w.m.t === 'bye') { this.conns.delete(w.dev); this.h.leave?.(w.dev); return; }
          this.h.message(w.dev, w.m);
        });
      });
    } catch (e) { console.warn('Vermittler', e.message); }
  }
  send(dev, msg) { const c = this.conns.get(dev); if (c && c.open) c.send(msg); }
  devices() { return [...this.conns.keys()]; }
  stop() { try { this.peer?.destroy(); } catch (_) {} for (const cl of this.relay || []) { try { cl.end(true); } catch (_) {} } }
}

// Mitspieler-Gerät
export class Client {
  constructor(code, dev, name, handlers) { this.code = code; this.dev = dev; this.name = name; this.h = handlers; this.conn = null; this.closed = false; }
  async start() {
    // Kommt die direkte Verbindung nicht schnell zustande, zusätzlich über die Vermittler verbinden
    this._relayT = setTimeout(() => { if (!(this.conn && this.conn.open)) this.startRelay(); }, 4000);
    if (FORCE_RELAY || NO_PEER) { netLog('Nur Vermittler (Test)'); return this.startRelay(); }
    await loadPeer();
    try { this.peer = new window.Peer(PEER_OPTS); } catch (e) { netLog('Direkter Weg nicht möglich: ' + e.message); return this.startRelay(); }
    this.peer.on('open', () => { netLog('Beim Vermittlungsdienst angemeldet'); this.connect(); });
    this.peer.on('error', (e) => {
      netLog('Direkter Weg Fehler: ' + e.type);
      if (!this.relayOn) this.h.status?.('off', e);
      // Gastgeber dort nicht gefunden: weiter versuchen, aber gleich auch über die Vermittler
      this.startRelay(); if (e.type === 'peer-unavailable') this.retry();
    });
    this.peer.on('disconnected', () => { if (!this.closed) setTimeout(() => { try { this.peer.reconnect(); } catch (_) {} }, 2000); });
  }
  connect() {
    if (this.closed) return;
    const conn = this.peer.connect(PREFIX + this.code, { reliable: true, serialization: 'json' });
    this.conn = conn;
    conn.on('open', () => {
      netLog('Direkte Leitung offen, warte auf Antwort');
      conn.send({ t: 'hello', dev: this.dev, name: this.name, v: this.h.version });
      // Offen heißt noch nicht, dass Daten fließen (z. B. Android/Windows mit iPhone als Gastgeber).
      // Kommt nichts an, zusätzlich über die Vermittler verbinden.
      clearTimeout(this._ans); this._ans = setTimeout(() => { if (!this.directOk && !this.closed) { netLog('Direkt kommt nichts an'); this.startRelay(); } }, 4000);
    });
    conn.on('data', (m) => { if (DEAF) return; if (!this.directOk) { this.directOk = true; netLog('Direkt verbunden'); this.h.status?.('on'); } this.h.message(m); });
    conn.on('close', () => { this.directOk = false; if (!this.relayOn) this.h.status?.('off'); this.retry(); });
    conn.on('error', () => { if (!this.relayOn) this.h.status?.('off'); this.retry(); });
    clearTimeout(this._open); this._open = setTimeout(() => { if (!conn.open && !this.closed) { try { conn.close(); } catch (_) {} if (!this.relayOn) this.h.status?.('off', { type: 'timeout' }); this.startRelay(); this.retry(); } }, 15000);
  }
  retry() { if (this.closed) return; if (this.relayOn) return; clearTimeout(this._t); this._t = setTimeout(() => this.connect(), 3000); }
  async startRelay() {
    if (this.relayTry || this.closed) return;
    this.relayTry = true;
    this.h.status?.('off', { type: 'relay' });
    const base = TOPIC(this.code); const all = [];
    const hello = (cl) => cl.publish(base + '/h', JSON.stringify({ dev: this.dev, m: { t: 'hello', dev: this.dev, name: this.name, v: this.h.version } }), { qos: 1 });
    try {
      await relayConnectAll((cl) => {
        if (this.closed) return cl.end(true);
        all.push(cl);
        cl.subscribe(base + '/c/' + this.dev, { qos: 1 });
        cl.on('message', (_t, buf) => {
          let m; try { m = JSON.parse(buf.toString()); } catch (_) { return; }
          // Der erste Vermittler, über den der Gastgeber antwortet, wird genommen, die anderen beendet
          if (!this.relay) { this.relay = cl; netLog('Gastgeber antwortet über ' + cl.options.hostname); for (const o of all) if (o !== cl) try { o.end(true); } catch (_) {} }
          if (cl !== this.relay) return;
          if (!this.relayOn) { this.relayOn = true; this.h.status?.('on'); }
          this.h.message(m);
        });
        hello(cl); cl.on('connect', () => { if (!this.relay || this.relay === cl) hello(cl); });
      });
      // falls der Gastgeber noch nicht da war: Hallo wiederholen, bis eine Antwort kommt
      const again = setInterval(() => { if (this.relayOn || this.closed) return clearInterval(again); for (const cl of all) hello(cl); }, 4000);
    } catch (e) { netLog('Kein Vermittler erreichbar'); this.relayTry = false; this.h.status?.('off', { type: 'norelay' }); }
  }
  send(msg) {
    // Den Weg nehmen, über den nachweislich etwas ankommt
    if (this.conn && this.conn.open && (this.directOk || !this.relayOn)) { this.conn.send(msg); return true; }
    if (this.relay && this.relay.connected) { this.relay.publish(TOPIC(this.code) + '/h', JSON.stringify({ dev: this.dev, m: msg }), { qos: 1 }); return true; }
    return false;
  }
  stop() { this.closed = true; clearTimeout(this._relayT); try { this.send({ t: 'bye' }); } catch (_) {} try { this.peer?.destroy(); } catch (_) {} for (const cl of [this.relay].filter(Boolean)) { try { cl.end(); } catch (_) {} } }
}
