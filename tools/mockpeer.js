// Test-Ersatz für PeerJS: leitet Nachrichten über Playwright (window.__bus) zwischen Seiten weiter
(() => {
  const handlersOf = () => ({});
  const conns = {};
  class Conn {
    constructor(cid, peerId, remote) { this.cid = cid; this.peer = remote; this.self = peerId; this.h = {}; this.open = false; conns[cid] = this; }
    on(ev, fn) { this.h[ev] = fn; }
    send(data) { window.__bus('send', { cid: this.cid, from: this.self, to: this.peer, data: JSON.stringify(data) }); }
    close() { this.open = false; this.h.close?.(); }
  }
  let n = 0;
  class Peer {
    constructor(id, opts) {
      if (typeof id !== 'string') id = 'anon-' + Math.random().toString(36).slice(2);
      this.id = id; this.h = {}; window.__peers = window.__peers || {}; window.__peers[id] = this;
      window.__bus('register', { id }).then((ok) => setTimeout(() => (ok ? this.h.open?.(id) : this.h.error?.({ type: 'unavailable-id' })), 50));
    }
    on(ev, fn) { this.h[ev] = fn; }
    connect(target) {
      const cid = this.id + '>' + target + '#' + (n++);
      const c = new Conn(cid, this.id, target);
      window.__bus('connect', { cid, from: this.id, to: target }).then((ok) => { if (ok) { c.open = true; c.h.open?.(); } else this.h.error?.({ type: 'peer-unavailable' }); });
      return c;
    }
    destroy() {} reconnect() {}
  }
  window.Peer = Peer;
  window.__mock_incoming = (peerId, cid, from) => { const p = window.__peers[peerId]; const c = new Conn(cid, peerId, from); c.open = true; p.h.connection?.(c); setTimeout(() => c.h.open?.(), 0); };
  window.__mock_data = (cid, data) => { conns[cid]?.h.data?.(JSON.parse(data)); };
})();
