import * as E from './engine.js';
import { BOARD } from './board.js';
import { RULES_HTML, TUTORIAL } from './rules.js';
import { Host, Client, randomCode } from './net.js';

// ---------- Hilfen ----------
const $ = (sel, el = document) => el.querySelector(sel);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const LS = {
  get(k, d = null) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (_) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (_) {} },
  del(k) { try { localStorage.removeItem(k); } catch (_) {} },
};
let DEV = LS.get('svh-dev');
if (!DEV) { DEV = 'd' + Math.random().toString(36).slice(2, 10); LS.set('svh-dev', DEV); }
const RES_IMG = (r) => `assets/res/${r}.jpg`;
const colorHex = (id) => (E.COLORS.find((c) => c.id === id) || E.COLORS[0]).hex;
const DEV_ICON = { ritter: '⚔️', sieg: '🏆', erfindung: '💡', monopol: '💰', strassenbau: '🛤️' };
const HEX_R = 545, HEX_W = 470.5;

function toast(msg, err) {
  const t = document.createElement('div'); t.textContent = msg; if (err) t.className = 'err';
  $('#toast').appendChild(t); setTimeout(() => t.remove(), 3500);
}

// ---------- Zustand der App ----------
const app = {
  mode: null, // 'host' | 'client'
  lobby: null,
  state: null,
  host: null, client: null, net: 'off',
  ui: { build: null, revealed: null, lastLog: 0, lastSteal: 0, tutorial: -1, view: null, flashSeq: 0 },
};

function localSeats() {
  if (!app.lobby) return [];
  return app.lobby.players.map((p, i) => (p.device === DEV ? i : -1)).filter((i) => i >= 0);
}

// ---------- Gastgeber-Logik ----------
function saveHost() { if (app.mode === 'host') LS.set('svh-host', { lobby: app.lobby, state: app.state }); }

function syncAll() {
  if (app.mode !== 'host') return;
  saveHost();
  if (app.host) for (const dev of app.host.devices()) sendSync(dev);
  render();
}
function sendSync(dev) {
  const seats = app.lobby.players.map((p, i) => (p.device === dev ? i : -1)).filter((i) => i >= 0);
  app.host.send(dev, { t: 'sync', lobby: app.lobby, state: app.state ? E.redact(app.state, seats) : null });
}
function hostMessage(dev, m) {
  const L = app.lobby;
  if (m.t === 'hello') {
    L.devices[dev] = { name: m.name || 'Gerät', online: true };
    syncAll(); toast((m.name || 'Ein Gerät') + ' ist verbunden.');
    return;
  }
  if (m.t === 'addPlayer') {
    if (app.state) return app.host.send(dev, { t: 'err', msg: 'Das Spiel läuft bereits.' });
    const err = addPlayer(m.name, m.color, dev); if (err) return app.host.send(dev, { t: 'err', msg: err });
    syncAll(); return;
  }
  if (m.t === 'removePlayer') {
    const p = L.players[m.i]; if (!app.state && p && p.device === dev) { L.players.splice(m.i, 1); syncAll(); }
    return;
  }
  if (m.t === 'act') {
    const p = L.players[m.seat];
    if (!p || p.device !== dev) return app.host.send(dev, { t: 'err', msg: 'Dieser Spieler gehört nicht zu deinem Gerät.' });
    const err = runAction(m.seat, m.a);
    if (err) app.host.send(dev, { t: 'err', msg: err });
  }
}
function hostLeave(dev) { if (app.lobby.devices[dev]) { app.lobby.devices[dev].online = false; render(); toast((app.lobby.devices[dev].name || 'Ein Gerät') + ' hat die Verbindung verloren.'); } }

function addPlayer(name, color, device) {
  const L = app.lobby;
  name = String(name || '').trim().slice(0, 18);
  if (!name) return 'Bitte einen Namen eingeben.';
  if (L.players.length >= 6) return 'Es können höchstens 6 Personen mitspielen.';
  if (L.players.some((p) => p.color === color)) color = E.COLORS.find((c) => !L.players.some((p) => p.color === c.id))?.id;
  L.players.push({ name, color, device });
  return null;
}

function runAction(seat, a) {
  try { app.state = E.apply(app.state, seat, a); syncAll(); return null; }
  catch (e) { return e.message; }
}

// Aktion vom eigenen Gerät
function act(seat, a) {
  if (app.mode === 'host') { const err = runAction(seat, a); if (err) toast(err, true); }
  else if (app.client) { if (!app.client.send({ t: 'act', seat, a })) toast('Keine Verbindung zum Gastgeber.', true); }
}

async function startHostNet() {
  if (app.host) return;
  const L = app.lobby;
  app.host = new Host(L.code, { message: hostMessage, leave: hostLeave, status: (s) => { app.net = s; render(); } });
  try { await app.host.start(); L.netOn = true; saveHost(); render(); }
  catch (e) {
    app.host = null;
    if (e.message === 'Raumcode belegt') { L.code = randomCode(); saveHost(); return startHostNet(); }
    toast('Verbindung fehlgeschlagen: ' + e.message, true); render();
  }
}

// ---------- Mitspieler-Gerät ----------
function startClient(code, name) {
  app.mode = 'client'; app.lobby = null; app.state = null;
  LS.set('svh-client', { code, name });
  app.client = new Client(code, DEV, name, {
    message: (m) => {
      if (m.t === 'sync') { app.lobby = m.lobby; app.state = m.state; render(); }
      else if (m.t === 'err') toast(m.msg, true);
    },
    status: (s, e) => { app.net = s; if (e && e.type === 'peer-unavailable') app.netMsg = 'Gastgeber mit Code ' + code + ' nicht erreichbar, versuche erneut…'; else app.netMsg = ''; render(); },
  });
  app.client.start().catch((e) => toast(e.message, true));
  render();
}

// ---------- Rendering ----------
function render() {
  if (!app.mode) return renderStart();
  if (!app.state) return renderLobby();
  renderGame();
}

function renderStart() {
  const saved = LS.get('svh-host');
  const cl = LS.get('svh-client');
  $('#app').innerHTML = `<div class="screen"><div class="title-card">
    <img class="logo" src="assets/brett_2400.jpg" alt="">
    <h1 class="big-title">Die Siedler von Hamburg</h1>
    <p class="subtitle">Ein Brettspiel für 2 bis 6 Hamburger:innen</p>
    <div class="menu-list">
      ${saved?.state && saved.state.phase !== 'gameover' ? `<button class="btn primary" id="resume">Spiel fortsetzen</button>` : ''}
      <button class="btn ${saved?.state ? '' : 'primary'}" id="new">Neues Spiel auf diesem Gerät</button>
      <button class="btn" id="join">Einem Spiel beitreten</button>
      ${cl ? `<button class="btn" id="rejoin">Wieder verbinden mit ${esc(cl.code)}</button>` : ''}
      <div class="row" style="justify-content:center">
        <button class="btn ghost" id="rules">📜 Spielregeln</button>
        <button class="btn ghost" id="tut">🎓 Kurz-Einführung</button>
      </div>
    </div>
  </div></div>`;
  $('#new').onclick = () => {
    app.mode = 'host'; app.state = null;
    app.lobby = { code: randomCode(), players: [], devices: { [DEV]: { name: 'Gastgeber', online: true } }, opts: { realDice: false, privacy: true }, netOn: false };
    addPlayer('Spieler 1', 'rot', DEV); addPlayer('Spieler 2', 'blau', DEV);
    saveHost(); render();
  };
  if ($('#resume')) $('#resume').onclick = () => {
    app.mode = 'host'; app.lobby = saved.lobby; app.state = saved.state;
    for (const d of Object.keys(app.lobby.devices)) if (d !== DEV) app.lobby.devices[d].online = false;
    if (app.lobby.netOn) startHostNet();
    render();
  };
  $('#join').onclick = () => joinDialog();
  if ($('#rejoin')) $('#rejoin').onclick = () => startClient(cl.code, cl.name);
  $('#rules').onclick = () => rulesDialog();
  $('#tut').onclick = () => { app.ui.tutorial = 0; renderTutorial(); };
  const q = new URLSearchParams(location.search).get('join');
  if (q && !app._joinShown) { app._joinShown = true; joinDialog(q); }
}

function joinDialog(code = '') {
  const cl = LS.get('svh-client');
  modal(`<h2>Einem Spiel beitreten</h2>
    <p>Gib den Raumcode ein, der auf dem Gerät des Gastgebers angezeigt wird.</p>
    <div class="row"><input id="jc" maxlength="4" placeholder="CODE" value="${esc(code)}" style="text-transform:uppercase;font-size:28px;width:150px;letter-spacing:.2em">
    <input id="jn" placeholder="Name dieses Geräts" value="${esc(cl?.name || '')}" style="flex:1"></div>
    <div class="foot"><button class="btn" data-close>Abbrechen</button><button class="btn primary" id="jgo">Beitreten</button></div>`);
  $('#jgo').onclick = () => {
    const c = $('#jc').value.trim().toUpperCase(); const n = $('#jn').value.trim() || 'Mein Gerät';
    if (c.length !== 4) return toast('Der Code hat 4 Zeichen.', true);
    closeModal(); startClient(c, n);
  };
}

function renderLobby() {
  const L = app.lobby;
  const isHost = app.mode === 'host';
  if (!L) {
    $('#app').innerHTML = `<div class="screen"><div class="title-card"><h2>Verbinde…</h2><p>${esc(app.netMsg || 'Verbindung zum Gastgeber wird aufgebaut.')}</p><button class="btn" id="back">Zurück</button></div></div>`;
    $('#back').onclick = leave; return;
  }
  const used = new Set(L.players.map((p) => p.color));
  const joinUrl = location.origin + location.pathname + '?join=' + L.code;
  $('#app').innerHTML = `<div class="screen"><div class="title-card">
    <h1 class="big-title" style="font-size:34px">Neues Spiel</h1>
    <p class="subtitle">${isHost ? 'Lege fest, wer mitspielt. Mehrere Personen können sich ein Gerät teilen.' : 'Füge die Personen hinzu, die auf diesem Gerät spielen.'}</p>
    <h3>Mitspieler (${L.players.length}/6)</h3>
    <div class="lobby-players">${L.players.map((p, i) => {
      const mine = p.device === DEV; const dn = mine ? 'dieses Gerät' : (L.devices[p.device]?.name || 'Gerät');
      return `<div class="lp-row"><span class="swatch" style="background:${colorHex(p.color)}"></span>
        ${isHost && mine ? `<input data-name="${i}" value="${esc(p.name)}" maxlength="18">` : `<b>${esc(p.name)}</b>`}
        <span class="devtag">${esc(dn)}</span>
        ${(isHost || mine) ? `<button class="btn small ghost" data-del="${i}">✕</button>` : '<span></span>'}</div>`;
    }).join('')}</div>
    ${L.players.length < 6 ? `<div class="row" style="margin-bottom:8px"><input id="np" placeholder="Name" maxlength="18" style="flex:1;min-width:120px">
      <div class="colors">${E.COLORS.map((c) => `<button data-col="${c.id}" style="background:${c.hex}" ${used.has(c.id) ? 'disabled' : ''} title="${c.name}"></button>`).join('')}</div>
      <button class="btn" id="addp">+ Hinzufügen</button></div>` : ''}
    ${isHost ? `
      <h3 style="margin-top:14px">Andere Geräte</h3>
      ${L.netOn && app.host ? `<div class="room"><div><div class="muted">Raumcode</div><div class="code">${L.code}</div>
        <div class="muted"><span class="net ${app.net}"></span> ${app.net === 'on' ? 'bereit' : 'verbindet…'} · ${Object.keys(L.devices).length - 1} Gerät(e)</div></div>
        <div class="qr" id="qr"></div><div class="muted" style="flex:1;min-width:180px">Auf dem anderen iPad/iPhone diese Seite öffnen, „Einem Spiel beitreten“ wählen und den Code eingeben, oder den QR-Code scannen.</div></div>`
        : `<p class="muted">Jede/r kann auch auf einem eigenen iPhone oder iPad mitspielen. Dazu braucht es Internet.</p><button class="btn" id="net">📡 Andere Geräte einladen</button>`}
      <h3 style="margin-top:14px">Optionen</h3>
      <label class="chk"><input type="checkbox" id="opt-priv" ${L.opts.privacy ? 'checked' : ''}> Sichtschutz beim Weitergeben des Geräts</label>
      <label class="chk"><input type="checkbox" id="opt-dice" ${L.opts.realDice ? 'checked' : ''}> Mit echten Würfeln spielen (Augenzahl eintippen)</label>
      <div class="foot"><button class="btn" id="back">Zurück</button><button class="btn primary" id="start" ${L.players.length < 2 ? 'disabled' : ''}>Spiel starten</button></div>`
    : `<p class="muted"><span class="net ${app.net}"></span> Verbunden mit Raum <b>${esc(L.code)}</b>. Warte, bis der Gastgeber das Spiel startet.</p>
      <div class="foot"><button class="btn" id="back">Verlassen</button></div>`}
  </div></div>`;
  let col = E.COLORS.find((c) => !used.has(c.id))?.id;
  const selCol = () => document.querySelectorAll('[data-col]').forEach((b) => b.classList.toggle('sel', b.dataset.col === col));
  selCol();
  document.querySelectorAll('[data-col]').forEach((b) => (b.onclick = () => { col = b.dataset.col; selCol(); }));
  document.querySelectorAll('[data-name]').forEach((inp) => (inp.onchange = () => { L.players[+inp.dataset.name].name = inp.value.trim().slice(0, 18) || 'Spieler'; syncAll(); }));
  document.querySelectorAll('[data-del]').forEach((b) => (b.onclick = () => {
    const i = +b.dataset.del;
    if (isHost) { L.players.splice(i, 1); syncAll(); } else app.client.send({ t: 'removePlayer', i });
  }));
  if ($('#addp')) $('#addp').onclick = () => {
    const n = $('#np').value;
    if (isHost) { const err = addPlayer(n, col, DEV); if (err) return toast(err, true); syncAll(); }
    else { if (!n.trim()) return toast('Bitte einen Namen eingeben.', true); app.client.send({ t: 'addPlayer', name: n, color: col }); $('#np').value = ''; }
  };
  if ($('#np')) $('#np').onkeydown = (e) => { if (e.key === 'Enter') $('#addp').click(); };
  if ($('#net')) $('#net').onclick = () => startHostNet();
  if ($('#qr')) drawQR($('#qr'), joinUrl);
  if ($('#opt-priv')) $('#opt-priv').onchange = (e) => { L.opts.privacy = e.target.checked; saveHost(); };
  if ($('#opt-dice')) $('#opt-dice').onchange = (e) => { L.opts.realDice = e.target.checked; saveHost(); };
  $('#back').onclick = leave;
  if ($('#start')) $('#start').onclick = () => {
    if (L.players.length < 2) return;
    app.state = E.newGame(BOARD, L.players, { realDice: L.opts.realDice });
    app.ui = { ...app.ui, build: null, revealed: null, lastLog: 0 };
    syncAll();
    if (!LS.get('svh-tut-done')) { app.ui.tutorial = 0; renderTutorial(); }
  };
}

function drawQR(el, text) {
  const go = () => { try { const q = window.qrcode(0, 'M'); q.addData(text); q.make(); el.innerHTML = q.createSvgTag({ cellSize: 4, margin: 2, scalable: true }); } catch (_) {} };
  if (window.qrcode) return go();
  const s = document.createElement('script'); s.src = 'https://unpkg.com/qrcode-generator@1.4.4/qrcode.js'; s.onload = go; document.head.appendChild(s);
}

function leave() {
  if (app.client) { app.client.stop(); app.client = null; }
  if (app.host) { app.host.stop(); app.host = null; }
  app.mode = null; app.state = null; app.lobby = null; closeModal();
  history.replaceState(null, '', location.pathname);
  render();
}

// ---------- Spielansicht ----------
function viewerSeat() {
  const s = app.state; const mine = localSeats();
  if (!mine.length) return null;
  const dis = s.pending?.discard ? mine.filter((i) => s.pending.discard[i]) : [];
  if (dis.length) return dis[0];
  if (mine.includes(s.current)) return s.current;
  if (mine.includes(app.ui.viewer)) return app.ui.viewer;
  return mine[0];
}

function buildLayout() {
  $('#app').innerHTML = `<div id="game">
    <div id="topbar"><button class="btn small" id="menu">☰</button><div class="status" id="status"></div><div class="dice" id="dice"></div></div>
    <div id="players"></div>
    <div id="board"><svg id="svg" preserveAspectRatio="xMidYMid meet" xmlns="http://www.w3.org/2000/svg">
      <image href="${BOARD.image}" x="0" y="0" width="${BOARD.width}" height="${BOARD.height}"/>
      <g id="l-flash"></g><g id="l-spots"></g><g id="l-roads"></g><g id="l-pieces"></g><g id="l-targets"></g>
    </svg>
    <div class="zoom-ctl"><button class="btn" id="zin">+</button><button class="btn" id="zout">−</button><button class="btn" id="zfit" style="font-size:16px">⤢</button></div>
    <div id="hint" class="hint" style="display:none"></div><div id="banner"></div></div>
    <div id="costs"></div>
    <div id="hand"></div>
  </div>`;
  $('#menu').onclick = menuDialog;
  setupBoard();
  // Info-Flächen der Stadtteile und Wahrzeichen
  $('#l-spots').innerHTML = BOARD.vertices.filter((v) => v.kind !== 'cross').map((v) => `<circle class="spot-hit" cx="${v.x}" cy="${v.y}" r="${v.kind === 'settle' ? 190 : 230}" data-info="${v.id}"/>`).join('');
}

// Brett verschieben/zoomen
function setupBoard() {
  const svg = $('#svg'); const box = $('#board');
  const xs = BOARD.hexes.map((h) => h.x), ys = BOARD.hexes.map((h) => h.y);
  const fit = { x: Math.min(...xs) - 650, y: Math.min(...ys) - 700, w: Math.max(...xs) - Math.min(...xs) + 1300, h: Math.max(...ys) - Math.min(...ys) + 1400 };
  if (!app.ui.view) app.ui.view = { ...fit };
  const V = app.ui.view;
  const apply = () => svg.setAttribute('viewBox', `${V.x} ${V.y} ${V.w} ${V.h}`);
  apply();
  const k = () => { const r = svg.getBoundingClientRect(); return Math.max(V.w / r.width, V.h / r.height); };
  const toSvg = (px, py) => { const r = svg.getBoundingClientRect(); const kk = k(); const ox = (r.width - V.w / kk) / 2, oy = (r.height - V.h / kk) / 2; return [V.x + (px - r.left - ox) * kk, V.y + (py - r.top - oy) * kk]; };
  const zoom = (f, px, py) => {
    const r = svg.getBoundingClientRect(); if (px == null) { px = r.left + r.width / 2; py = r.top + r.height / 2; }
    const [sx, sy] = toSvg(px, py);
    const nw = Math.min(Math.max(V.w * f, 1400), BOARD.width * 1.3); const ff = nw / V.w;
    V.x = sx - (sx - V.x) * ff; V.y = sy - (sy - V.y) * ff; V.w *= ff; V.h *= ff; apply();
  };
  $('#zin').onclick = () => zoom(1 / 1.35); $('#zout').onclick = () => zoom(1.35);
  $('#zfit').onclick = () => { Object.assign(V, fit); apply(); };
  box.addEventListener('wheel', (e) => { e.preventDefault(); zoom(Math.exp(e.deltaY * 0.0015), e.clientX, e.clientY); }, { passive: false });
  const ptr = new Map(); let start = null; let moved = false;
  svg.addEventListener('pointerdown', (e) => {
    svg.setPointerCapture(e.pointerId); ptr.set(e.pointerId, { x: e.clientX, y: e.clientY });
    moved = ptr.size > 1 ? true : false;
    start = { view: { ...V }, pts: [...ptr.values()].map((p) => ({ ...p })), k: k(), target: e.target };
  });
  svg.addEventListener('pointermove', (e) => {
    if (!ptr.has(e.pointerId) || !start) return;
    ptr.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const pts = [...ptr.values()];
    if (pts.length === 1 && start.pts.length === 1) {
      const dx = pts[0].x - start.pts[0].x, dy = pts[0].y - start.pts[0].y;
      if (Math.hypot(dx, dy) > 10) moved = true;
      if (moved) { V.x = start.view.x - dx * start.k; V.y = start.view.y - dy * start.k; apply(); }
    } else if (pts.length >= 2 && start.pts.length >= 2) {
      const d0 = Math.hypot(start.pts[0].x - start.pts[1].x, start.pts[0].y - start.pts[1].y);
      const d1 = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      const mx = (pts[0].x + pts[1].x) / 2, my = (pts[0].y + pts[1].y) / 2;
      const m0x = (start.pts[0].x + start.pts[1].x) / 2, m0y = (start.pts[0].y + start.pts[1].y) / 2;
      Object.assign(V, start.view);
      // verschieben
      V.x -= (mx - m0x) * start.k; V.y -= (my - m0y) * start.k; apply();
      zoom(d0 / Math.max(d1, 1), mx, my);
    }
  });
  const end = (e) => {
    if (!ptr.has(e.pointerId)) return;
    ptr.delete(e.pointerId);
    if (!moved && ptr.size === 0 && start) onBoardTap(start.target);
    if (ptr.size === 0) start = null;
    else start = { view: { ...V }, pts: [...ptr.values()].map((p) => ({ ...p })), k: k(), target: null };
  };
  svg.addEventListener('pointerup', end); svg.addEventListener('pointercancel', end);
}

function onBoardTap(el) {
  if (!el) return;
  const s = app.state; const seat = s.current;
  const d = el.dataset || {};
  if (d.tv != null) { act(seat, { type: 'place', kind: d.kind, id: +d.tv }); return; }
  if (d.te != null) { act(seat, { type: 'place', kind: 'road', id: +d.te }); return; }
  if (d.th != null) { act(seat, { type: 'robber', hex: +d.th }); return; }
  if (d.info != null) infoDialog(+d.info);
}

const housePath = 'M-75,45 L-75,-25 L0,-95 L75,-25 L75,45 Z';
const cityPath = 'M-125,55 L-125,-25 L-35,-25 L-35,-100 L5,-150 L45,-100 L45,-25 L125,-25 L125,55 Z';

function renderBoard() {
  const s = app.state; const I = E.idx(s);
  const pcol = (i) => colorHex(s.players[i].color);
  // Straßen
  let roads = '';
  for (const [eid, o] of Object.entries(s.roads)) {
    const e = I.E[eid]; const a = I.V[e.a], b = I.V[e.b];
    const sh = 0.16; // Straße etwas kürzer als die Kante
    const x1 = a.x + (b.x - a.x) * sh, y1 = a.y + (b.y - a.y) * sh, x2 = b.x - (b.x - a.x) * sh, y2 = b.y - (b.y - a.y) * sh;
    roads += `<line class="road" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#1d0f05" stroke-width="92"/><line class="road" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${pcol(o)}" stroke-width="64"/>`;
  }
  $('#l-roads').innerHTML = roads;
  // Gebäude, Wahrzeichen, Schatzkiste
  let pcs = '';
  for (const [vid, b] of Object.entries(s.buildings)) {
    const v = I.V[vid];
    pcs += `<g transform="translate(${v.x},${v.y + 40}) scale(1.6)" data-info="${vid}"><path d="${b.type === 'city' ? cityPath : housePath}" fill="${pcol(b.owner)}" stroke="#1d0f05" stroke-width="14" stroke-linejoin="round" data-info="${vid}"/>
      ${b.type === 'city' ? '<rect x="-12" y="-80" width="34" height="40" fill="#1d0f05" opacity=".45"/>' : '<rect x="-20" y="-5" width="40" height="50" fill="#1d0f05" opacity=".45"/>'}</g>`;
  }
  for (const vid of Object.keys(s.landmarks)) {
    const v = I.V[vid]; const W = 470;
    pcs += `<image href="assets/figuren/${v.landmark}.png" x="${v.x - W / 2}" y="${v.y - W * 0.62}" width="${W}" height="${W}" preserveAspectRatio="xMidYMax meet" data-info="${vid}" style="filter:drop-shadow(0 30px 18px rgba(0,0,0,.45))"/>`;
  }
  const rh = I.H[s.robber];
  pcs += `<image href="assets/figuren/schatztruhe.png" x="${rh.x - 300}" y="${rh.y - 300}" width="600" height="490" style="filter:drop-shadow(0 25px 15px rgba(0,0,0,.5))" pointer-events="none"/>`;
  $('#l-pieces').innerHTML = pcs;
  // Ziele
  let tg = '';
  const mine = localSeats();
  if (mine.includes(s.current) && s.phase !== 'gameover' && !(s.pending?.discard)) {
    const L = E.legal(s, s.current);
    const build = s.phase === 'setup' ? (L.settlements.length ? 'settlement' : 'road') : (s.freeRoads > 0 ? 'road' : app.ui.build);
    if (build === 'road') for (const eid of L.roads) { const e = I.E[eid], a = I.V[e.a], b = I.V[e.b]; tg += `<line class="etarget" x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" data-te="${eid}"/>`; }
    const vt = (ids, kind, r) => ids.forEach((id) => { const v = I.V[id]; tg += `<circle class="target ${kind === 'landmark' ? 'lm' : ''}" cx="${v.x}" cy="${v.y}" r="${r}" data-tv="${id}" data-kind="${kind}"/>`; });
    if (build === 'settlement') vt(L.settlements, 'settlement', 150);
    if (build === 'city') vt(L.cities.map(Number), 'city', 170);
    if (build === 'landmark') vt(L.landmarks, 'landmark', 200);
    if (s.pending?.robber) for (const hid of L.hexes) { const h = I.H[hid]; tg += `<polygon class="htarget" points="${hexPts(h)}" data-th="${hid}"/>`; }
  }
  $('#l-targets').innerHTML = tg;
}
const hexPts = (h, sc = 0.94) => [[0, -HEX_R], [HEX_W, -HEX_R / 2], [HEX_W, HEX_R / 2], [0, HEX_R], [-HEX_W, HEX_R / 2], [-HEX_W, -HEX_R / 2]].map(([x, y]) => `${h.x + x * sc},${h.y + y * sc}`).join(' ');

function flashHexes(num) {
  const g = $('#l-flash'); if (!g) return;
  g.innerHTML = BOARD.hexes.filter((h) => h.number === num).map((h) => `<polygon class="hexflash" points="${hexPts(h, 0.98)}"/>`).join('');
}

function dieHTML(n, anim) {
  const P = { 1: [5], 2: [1, 9], 3: [1, 5, 9], 4: [1, 3, 7, 9], 5: [1, 3, 5, 7, 9], 6: [1, 3, 4, 6, 7, 9] }[n] || [];
  let h = ''; for (let i = 1; i <= 9; i++) h += P.includes(i) ? '<i></i>' : '<span></span>';
  return `<div class="die ${anim ? 'roll' : ''}">${h}</div>`;
}

function statusText() {
  const s = app.state; const p = s.players[s.current]; const nm = `<b>${esc(p.name)}</b>`;
  const mine = localSeats().includes(s.current);
  if (s.phase === 'gameover') return `🏆 ${esc(s.players[s.winner].name)} hat gewonnen!`;
  if (s.phase === 'startroll') return `${nm} würfelt um den Start`;
  if (s.phase === 'setup') return `${nm} setzt ${s.setup.step === 'settlement' ? (s.setup.pos >= s.players.length ? 'die zweite Siedlung' : 'die erste Siedlung') : 'eine Straße'}`;
  if (s.pending?.discard) return `Karten abgeben: ${Object.keys(s.pending.discard).map((i) => esc(s.players[i].name)).join(', ')}`;
  if (s.pending?.robber) return `${nm} versetzt die Schatzkiste`;
  if (s.pending?.steal) return `${nm} raubt eine Karte`;
  if (s.phase === 'roll') return `${nm} ist am Zug${mine ? ' – würfeln' : ''}`;
  if (s.freeRoads) return `${nm} baut ${s.freeRoads} kostenlose Straße${s.freeRoads > 1 ? 'n' : ''}`;
  return `${nm} ist am Zug${s.hasBuilt ? ' · Bauphase' : ''}`;
}

function resChips(cost) {
  return E.RES.filter((r) => cost[r]).map((r) => `<span class="rchip" style="background-image:url(${RES_IMG(r)})" title="${E.RES_NAME[r]}">${cost[r] > 1 ? `<span>${cost[r]}</span>` : ''}</span>`).join('');
}

function renderGame() {
  const s = app.state;
  if (!$('#game')) buildLayout();
  const mine = localSeats();
  const viewer = viewerSeat(); app.ui.viewer = viewer;
  const V = viewer != null ? s.players[viewer] : null;
  const isCur = viewer === s.current && mine.includes(s.current);
  if (!isCur || s.phase !== 'main') app.ui.build = null;

  // Kopfzeile
  $('#status').innerHTML = statusText();
  const diceSeq = s.log.length;
  const newRoll = s.dice && app.ui.diceShown !== JSON.stringify(s.dice) + s.turn;
  if (newRoll) { app.ui.diceShown = JSON.stringify(s.dice) + s.turn; }
  $('#dice').innerHTML = s.dice ? dieHTML(s.dice[0], newRoll) + dieHTML(s.dice[1], newRoll) : '';
  if (newRoll && s.phase !== 'startroll' && s.phase !== 'setup') flashHexes(s.dice[0] + s.dice[1]);
  if (app.mode === 'client' || app.host) $('#status').insertAdjacentHTML('beforeend', ` <span class="net ${app.net}" title="Verbindung"></span>`);

  // Spielerliste
  $('#players').innerHTML = s.players.map((p) => {
    const hc = p.res ? E.handSize(p) : p.handCount; const dc = p.dev ? p.dev.length : p.devCount;
    const vp = E.vpPublic(s, p.i) + (p.dev && mine.includes(p.i) ? p.dev.filter((d) => d.type === 'sieg').length : 0);
    const devName = app.lobby.devices[p.device]?.name;
    return `<div class="pcard ${p.i === s.current ? 'cur' : ''}"><div class="nm"><span class="dot" style="background:${colorHex(p.color)}"></span>${esc(p.name)}<span class="vp" title="Siegpunkte">${vp}</span></div>
      <div class="stats"><span title="Rohstoffkarten">🂠 ${hc}</span><span title="Entwicklungskarten">📜 ${dc}</span><span title="Ausgespielte Ritter">⚔️ ${p.knights}</span><span title="Längste Straße">🛤️ ${E.longestRoad(s, p.i)}</span></div>
      <div class="badges">${s.longest === p.i ? '<span class="badge">Handelsstraße +2</span>' : ''}${s.army === p.i ? '<span class="badge">Rittermacht +2</span>' : ''}${p.landmarks ? `<span class="badge">${p.landmarks}× Wahrzeichen</span>` : ''}${p.device !== DEV && devName ? `<span class="badge off" style="background:#e9d9b4">📱 ${esc(devName)}${app.lobby.devices[p.device]?.online === false ? ' (offline)' : ''}</span>` : ''}</div></div>`;
  }).join('') + `<div class="log" id="log">${s.log.slice(-14).reverse().map((l) => `<div>${esc(l.t)}</div>`).join('')}</div>`;

  // Baukosten
  $('#costs').innerHTML = `<h3>Baukosten</h3>` + ['road', 'settlement', 'city', 'dev', 'landmark'].map((k) => `<div class="cost"><div class="cn">${E.COST_NAME[k]}<small>${k === 'road' ? '' : k === 'city' ? '2 SP' : k === 'dev' ? '' : '1 SP'}</small></div><div class="cr">${resChips(E.COST[k])}</div></div>`).join('');

  // Hand
  renderHand(viewer, isCur);
  renderBoard();
  renderBanner(viewer);
  notify();
  pendingDialogs(viewer);
  handover(viewer);
}

function renderHand(viewer, isCur) {
  const s = app.state; const h = $('#hand');
  if (viewer == null) { h.innerHTML = `<div class="who"><b>Zuschauer</b><small>Dieses Gerät zeigt nur das Brett.</small></div>`; return; }
  const P = s.players[viewer];
  const res = P.res || {};
  let html = `<div class="who"><b style="color:${colorHex(P.color)};text-shadow:0 0 2px #000">● ${esc(P.name)}</b><small>${E.handSize(P)} Karten · ${E.vpTotal(s, viewer)} SP</small></div>`;
  html += `<div class="cards">${E.RES.map((r) => `<div class="rcard ${res[r] ? '' : 'zero'}" style="background-image:url(${RES_IMG(r)})"><span class="n">${res[r] || 0}</span><span class="lbl">${E.RES_NAME[r]}</span></div>`).join('')}</div>`;
  const groups = {};
  for (const d of P.dev || []) { const k = d.type + (d.turn === s.turn ? '-neu' : ''); groups[k] = groups[k] || { type: d.type, neu: d.turn === s.turn, n: 0 }; groups[k].n++; }
  html += `<div class="devcards">${Object.values(groups).map((g) => `<div class="dcard ${g.neu ? 'new' : ''}" data-dev="${g.type}" data-neu="${g.neu ? 1 : ''}" title="${E.DEV_TEXT[g.type]}"><span class="ic">${DEV_ICON[g.type]}</span>${E.DEV_NAME[g.type]}${g.n > 1 ? `<span class="n">${g.n}</span>` : ''}</div>`).join('')}</div>`;
  // Aktionen
  let A = '';
  if (isCur && s.phase !== 'gameover') {
    const L = E.legal(s, viewer); const pend = !!s.pending;
    if (s.phase === 'startroll') A += `<button class="btn primary" data-a="startroll">🎲 Würfeln (Start)</button>`;
    else if (s.phase === 'setup') A += `<span class="muted" style="color:#d9c49b;align-self:center">Tippe auf einen leuchtenden Platz.</span>`;
    else if (s.phase === 'roll' && !pend) A += `<button class="btn primary" data-a="roll">🎲 Würfeln</button>`;
    else if (s.phase === 'main' && !pend) {
      if (s.freeRoads) A += `<button class="btn" data-a="skipfree">Freie Straße auslassen</button>`;
      else {
        A += `<button class="btn" data-a="trade" ${s.hasBuilt ? 'disabled' : ''}>⇄ Handeln</button>`;
        const bb = (k, lbl, ok) => `<button class="btn ${app.ui.build === k ? 'on' : ''}" data-b="${k}" ${ok ? '' : 'disabled'}>${lbl}</button>`;
        A += bb('road', '🛤️ Straße', L.roads.length) + bb('settlement', '🏠 Siedlung', L.settlements.length) + bb('city', '🏰 Stadt', L.cities.length) + bb('landmark', '🗼 Wahrzeichen', L.landmarks.length);
        A += `<button class="btn" data-a="buydev" ${E.canAfford(s.players[viewer], E.COST.dev) && s.deck.length ? '' : 'disabled'}>📜 Entwicklung</button>`;
        A += `<button class="btn primary" data-a="endturn">Zug beenden ➜</button>`;
      }
    }
  }
  html += `<div class="actions">${A}</div>`;
  h.innerHTML = html;
  h.querySelectorAll('[data-a]').forEach((b) => (b.onclick = () => handAction(b.dataset.a, viewer)));
  h.querySelectorAll('[data-b]').forEach((b) => (b.onclick = () => { app.ui.build = app.ui.build === b.dataset.b ? null : b.dataset.b; renderGame(); }));
  h.querySelectorAll('[data-dev]').forEach((b) => (b.onclick = () => devDialog(viewer, b.dataset.dev, !!b.dataset.neu)));
}

function handAction(a, seat) {
  const s = app.state;
  if (a === 'trade') return tradeDialog(seat);
  if ((a === 'roll' || a === 'startroll') && s.realDice) return diceDialog(seat, a);
  if (a === 'endturn') app.ui.build = null;
  act(seat, { type: a });
}

function renderBanner(viewer) {
  const s = app.state; const b = $('#banner'); const hint = $('#hint');
  const mine = localSeats();
  // Hinweis
  let ht = '';
  if (mine.includes(s.current)) {
    if (s.phase === 'setup') ht = s.setup.step === 'settlement' ? 'Wähle einen Stadtteil für deine Siedlung' : 'Lege eine Straße an deine neue Siedlung';
    else if (s.pending?.robber && !s.pending.discard) ht = 'Tippe auf ein Feld, um die Schatzkiste zu versetzen';
    else if (s.freeRoads) ht = `Baue ${s.freeRoads} kostenlose Straße${s.freeRoads > 1 ? 'n' : ''}`;
    else if (app.ui.build) ht = { road: 'Tippe auf einen leuchtenden Weg', settlement: 'Tippe auf einen leuchtenden Stadtteil', city: 'Tippe auf eine deiner Siedlungen', landmark: 'Tippe auf ein leuchtendes Wahrzeichen' }[app.ui.build];
  }
  if (s.pending?.discard) { const w = Object.keys(s.pending.discard).filter((i) => !mine.includes(+i)); if (w.length) ht = 'Warte auf ' + w.map((i) => s.players[i].name).join(', ') + ' (Karten abgeben)'; }
  hint.style.display = ht ? '' : 'none'; hint.textContent = ht;
  // Handelsangebot
  const t = s.trade;
  if (!t) { b.innerHTML = ''; return; }
  const from = s.players[t.from];
  const desc = (r) => E.RES.filter((k) => r[k]).map((k) => r[k] + ' ' + E.RES_NAME[k]).join(', ');
  let btns = '';
  if (mine.includes(t.from)) btns = `<button class="btn small" data-tr="withdraw">Angebot zurückziehen</button>`;
  else for (const i of mine) {
    if (t.to != null && t.to !== i) continue;
    if (t.declined.includes(i)) continue;
    btns += `<button class="btn small primary" data-tr="acc" data-i="${i}">Annehmen (${esc(s.players[i].name)})</button><button class="btn small" data-tr="dec" data-i="${i}">Ablehnen (${esc(s.players[i].name)})</button>`;
  }
  b.innerHTML = `<div class="banner"><b>${esc(from.name)}</b> bietet <b>${desc(t.give)}</b> und möchte <b>${desc(t.get)}</b>${t.to != null ? ' von ' + esc(s.players[t.to].name) : ''}.
    ${t.declined.length ? `<div class="muted">Abgelehnt: ${t.declined.map((i) => esc(s.players[i].name)).join(', ')}</div>` : ''}<div class="row">${btns}</div></div>`;
  b.querySelectorAll('[data-tr]').forEach((x) => (x.onclick = () => {
    const k = x.dataset.tr;
    if (k === 'withdraw') act(t.from, { type: 'decline' });
    else act(+x.dataset.i, { type: k === 'acc' ? 'accept' : 'decline' });
  }));
}

function notify() {
  const s = app.state; const mine = localSeats();
  if (app.ui.lastLog > s.log.length || app.ui.logGame !== s.log[0]?.t + s.players.length) { app.ui.lastLog = s.log.length; app.ui.logGame = s.log[0]?.t + s.players.length; }
  const fresh = s.log.slice(app.ui.lastLog); app.ui.lastLog = s.log.length;
  for (const l of fresh.slice(-3)) if (/^Ertrag|Eine 7|errichtet|gewinnt|Längste|Rittermacht|Monopol|Nicht genug/.test(l.t)) toast(l.t);
  const st = s.lastSteal;
  if (st && st.seq !== app.ui.lastSteal) {
    app.ui.lastSteal = st.seq;
    if (st.res && mine.includes(st.thief)) toast(`${s.players[st.thief].name} raubt 1 ${E.RES_NAME[st.res]} von ${s.players[st.victim].name}.`);
    else if (st.res && mine.includes(st.victim)) toast(`${s.players[st.victim].name} verliert 1 ${E.RES_NAME[st.res]} an ${s.players[st.thief].name}.`);
  }
}

// Gerät weitergeben (mehrere Personen an einem Gerät)
function handover(viewer) {
  const s = app.state; const mine = localSeats();
  const ov = $('#handover');
  const need = app.lobby.opts?.privacy && mine.length > 1 && viewer != null && !['startroll', 'setup', 'gameover'].includes(s.phase) && app.ui.revealed !== viewer;
  if (!need) { if (ov) ov.remove(); return; }
  if (ov && ov.dataset.seat === String(viewer)) return;
  if (ov) ov.remove();
  const P = s.players[viewer];
  const why = s.pending?.discard?.[viewer] ? 'muss Karten abgeben' : 'ist am Zug';
  document.body.insertAdjacentHTML('beforeend', `<div class="handover" id="handover" data-seat="${viewer}"><div><div class="dot" style="background:${colorHex(P.color)}"></div><h1>${esc(P.name)}</h1><p style="font-size:20px">${why}. Bitte das Gerät weitergeben.</p><button class="btn primary" style="font-size:22px;padding:14px 30px">Karten zeigen</button></div></div>`);
  $('#handover button').onclick = () => { app.ui.revealed = viewer; $('#handover').remove(); renderGame(); };
}

// ---------- Dialoge ----------
function modal(html, opts = {}) {
  const root = $('#modal-root');
  root.innerHTML = `<div class="modal-bg"><div class="modal ${opts.wide ? 'wide' : ''}">${opts.noClose ? '' : '<button class="btn ghost x" data-close>✕</button>'}${html}</div></div>`;
  root.dataset.kind = opts.kind || '';
  root.querySelectorAll('[data-close]').forEach((b) => (b.onclick = closeModal));
  if (!opts.noClose) $('.modal-bg', root).onclick = (e) => { if (e.target.classList.contains('modal-bg')) closeModal(); };
  return $('.modal', root);
}
function closeModal() { const r = $('#modal-root'); r.innerHTML = ''; r.dataset.kind = ''; }

function stepperPicker(el, max, onChange, init = {}) {
  const val = Object.fromEntries(E.RES.map((r) => [r, init[r] || 0]));
  el.innerHTML = `<div class="picker">${E.RES.map((r) => `<div class="pick"><div class="rcard" style="background-image:url(${RES_IMG(r)})"><span class="lbl">${E.RES_NAME[r]}${max && max[r] != null ? ' (' + max[r] + ')' : ''}</span></div>
    <div class="stepper"><button data-m="${r}">−</button><b data-v="${r}">0</b><button data-p="${r}">+</button></div></div>`).join('')}</div>`;
  const upd = () => { E.RES.forEach((r) => (el.querySelector(`[data-v="${r}"]`).textContent = val[r])); onChange(val); };
  el.querySelectorAll('[data-m]').forEach((b) => (b.onclick = () => { const r = b.dataset.m; if (val[r] > 0) val[r]--; upd(); }));
  el.querySelectorAll('[data-p]').forEach((b) => (b.onclick = () => { const r = b.dataset.p; if (!max || val[r] < (max[r] ?? 99)) val[r]++; upd(); }));
  upd();
  return val;
}
const sumR = (v) => E.RES.reduce((a, r) => a + v[r], 0);

function pendingDialogs(viewer) {
  const s = app.state; const mine = localSeats(); const kind = $('#modal-root').dataset.kind;
  // Karten abgeben
  const need = viewer != null ? s.pending?.discard?.[viewer] : null;
  if (need && (app.ui.revealed === viewer || !(app.lobby.opts?.privacy && mine.length > 1))) {
    if (kind === 'discard-' + viewer) return;
    const P = s.players[viewer];
    const m = modal(`<h2>${esc(P.name)}: ${need} Karten abgeben</h2><p>Eine 7 wurde gewürfelt und du hast mehr als 7 Karten. Wähle ${need} Karten, die du zurücklegst.</p><div id="pk"></div>
      <div class="foot"><span class="muted" id="cnt"></span><button class="btn primary" id="ok" disabled>Abgeben</button></div>`, { noClose: true, kind: 'discard-' + viewer });
    const val = stepperPicker($('#pk', m), P.res, (v) => { const n = sumR(v); $('#cnt').textContent = n + ' / ' + need; $('#ok').disabled = n !== need; });
    $('#ok').onclick = () => { closeModal(); act(viewer, { type: 'discard', res: { ...val } }); };
    return;
  }
  if (kind && kind.startsWith('discard-') && !need) closeModal();
  // Opfer wählen
  if (s.pending?.steal && mine.includes(s.current)) {
    if (kind === 'steal') return;
    const m = modal(`<h2>Wen beraubst du?</h2><div class="menu-list">${s.pending.steal.map((i) => `<button class="btn" data-v="${i}"><span class="swatch" style="background:${colorHex(s.players[i].color)};width:22px;height:22px"></span> ${esc(s.players[i].name)} (${s.players[i].res ? E.handSize(s.players[i]) : s.players[i].handCount} Karten)</button>`).join('')}</div>`, { noClose: true, kind: 'steal' });
    m.querySelectorAll('[data-v]').forEach((b) => (b.onclick = () => { closeModal(); act(s.current, { type: 'steal', victim: +b.dataset.v }); }));
    return;
  }
  if (kind === 'steal') closeModal();
  // Sieg
  if (s.phase === 'gameover' && kind !== 'win') {
    const w = s.players[s.winner];
    modal(`<h2>🏆 ${esc(w.name)} gewinnt!</h2>
      <table class="rules" style="width:100%">${s.players.map((p) => `<tr><td><span class="swatch" style="display:inline-block;width:16px;height:16px;background:${colorHex(p.color)}"></span> ${esc(p.name)}</td><td>${p.dev ? E.vpTotal(s, p.i) : E.vpPublic(s, p.i) + '+?'} SP</td></tr>`).join('')}</table>
      <div class="foot"><button class="btn" data-close>Brett ansehen</button><button class="btn primary" id="again">Neues Spiel</button></div>`, { kind: 'win' });
    $('#again').onclick = () => { closeModal(); if (app.mode === 'host') { app.state = null; LS.set('svh-host', { lobby: app.lobby, state: null }); syncAll(); } else leave(); };
  }
}

function tradeDialog(seat) {
  const s = app.state; const P = s.players[seat];
  const m = modal(`<h2>Handeln</h2><div class="tabs"><button class="btn on" data-tab="bank">Vorrat 3:1</button><button class="btn" data-tab="p">Mitspieler</button></div><div id="tb"></div>`, { kind: 'trade' });
  const show = (tab) => {
    m.querySelectorAll('[data-tab]').forEach((b) => b.classList.toggle('on', b.dataset.tab === tab));
    const tb = $('#tb', m);
    if (tab === 'bank') {
      let give = null, get = null;
      tb.innerHTML = `<p>Gib 3 gleiche Karten ab und nimm dir 1 Karte deiner Wahl.</p><h3>Ich gebe 3×</h3><div class="picker" id="g">${E.RES.map((r) => `<button class="rcard" data-r="${r}" style="background-image:url(${RES_IMG(r)});width:100%;height:64px" ${P.res[r] >= 3 ? '' : 'disabled'}><span class="lbl">${E.RES_NAME[r]} (${P.res[r]})</span></button>`).join('')}</div>
        <h3 style="margin-top:10px">Ich bekomme 1×</h3><div class="picker" id="r">${E.RES.map((r) => `<button class="rcard" data-r="${r}" style="background-image:url(${RES_IMG(r)});width:100%;height:64px"><span class="lbl">${E.RES_NAME[r]}</span></button>`).join('')}</div>
        <div class="foot"><button class="btn primary" id="go" disabled>Tauschen</button></div>`;
      const upd = () => { tb.querySelectorAll('#g [data-r]').forEach((b) => (b.style.outline = b.dataset.r === give ? '4px solid #c8963e' : '')); tb.querySelectorAll('#r [data-r]').forEach((b) => (b.style.outline = b.dataset.r === get ? '4px solid #c8963e' : '')); $('#go', tb).disabled = !give || !get || give === get; };
      tb.querySelectorAll('#g [data-r]').forEach((b) => (b.onclick = () => { give = b.dataset.r; upd(); }));
      tb.querySelectorAll('#r [data-r]').forEach((b) => (b.onclick = () => { get = b.dataset.r; upd(); }));
      $('#go', tb).onclick = () => { act(seat, { type: 'bank', give, get }); setTimeout(() => show('bank'), 150); };
    } else {
      tb.innerHTML = `<h3>Ich gebe</h3><div id="g"></div><h3 style="margin-top:10px">Ich möchte</h3><div id="r"></div>
        <div class="row" style="margin-top:10px">An: <select id="to"><option value="">alle</option>${s.players.filter((p) => p.i !== seat).map((p) => `<option value="${p.i}">${esc(p.name)}</option>`).join('')}</select></div>
        <div class="foot"><button class="btn primary" id="go" disabled>Angebot machen</button></div>`;
      let g, r; const upd = () => { $('#go', tb).disabled = !(g && r && sumR(g) && sumR(r)); };
      g = stepperPicker($('#g', tb), P.res, upd); r = stepperPicker($('#r', tb), null, upd);
      $('#go', tb).onclick = () => { const to = $('#to', tb).value; act(seat, { type: 'offer', give: { ...g }, get: { ...r }, to: to === '' ? null : +to }); closeModal(); };
    }
  };
  m.querySelectorAll('[data-tab]').forEach((b) => (b.onclick = () => show(b.dataset.tab)));
  show('bank');
}

function devDialog(seat, type, neu) {
  const s = app.state; const isCur = seat === s.current;
  const can = isCur && !neu && type !== 'sieg' && !s.devPlayed && !s.pending && !s.freeRoads && (s.phase === 'main' || s.phase === 'roll') && !(type === 'strassenbau' && s.phase !== 'main');
  let why = '';
  if (type === 'sieg') why = 'Siegpunktkarten zählen automatisch und bleiben geheim.';
  else if (!isCur) why = 'Nur im eigenen Zug spielbar.';
  else if (neu) why = 'Diese Karte hast du in diesem Zug gekauft, du kannst sie ab dem nächsten Zug spielen.';
  else if (s.devPlayed) why = 'Du hast in diesem Zug schon eine Entwicklungskarte gespielt.';
  else if (type === 'strassenbau' && s.phase !== 'main') why = 'Erst würfeln, dann Straßen bauen.';
  const m = modal(`<h2>${DEV_ICON[type]} ${E.DEV_NAME[type]}</h2><p>${E.DEV_TEXT[type]}</p>${why ? `<p class="muted">${why}</p>` : ''}<div id="dx"></div>
    <div class="foot"><button class="btn" data-close>Schließen</button>${can ? '<button class="btn primary" id="play">Ausspielen</button>' : ''}</div>`, { kind: 'dev' });
  if (!can) return;
  let val = null, mono = null;
  if (type === 'erfindung') { val = stepperPicker($('#dx', m), Object.fromEntries(E.RES.map((r) => [r, 2])), (v) => ($('#play').disabled = sumR(v) !== 2)); }
  if (type === 'monopol') {
    $('#dx', m).innerHTML = `<div class="picker">${E.RES.map((r) => `<button class="rcard" data-r="${r}" style="background-image:url(${RES_IMG(r)});width:100%;height:64px"><span class="lbl">${E.RES_NAME[r]}</span></button>`).join('')}</div>`;
    $('#play').disabled = true;
    m.querySelectorAll('[data-r]').forEach((b) => (b.onclick = () => { mono = b.dataset.r; m.querySelectorAll('[data-r]').forEach((x) => (x.style.outline = x === b ? '4px solid #c8963e' : '')); $('#play').disabled = false; }));
  }
  $('#play').onclick = () => { closeModal(); act(seat, { type: 'playdev', card: type, res: type === 'erfindung' ? { ...val } : mono }); };
}

function diceDialog(seat, a) {
  const m = modal(`<h2>Echte Würfel</h2><p>Welche Augenzahlen zeigen die beiden Würfel?</p>
    <div class="row" style="justify-content:center;gap:20px">${[0, 1].map((k) => `<div class="row" data-d="${k}">${[1, 2, 3, 4, 5, 6].map((n) => `<button class="btn small" data-n="${n}">${n}</button>`).join('')}</div>`).join('<br>')}</div>
    <div class="foot"><button class="btn" id="rnd">Zufällig würfeln</button><button class="btn primary" id="ok" disabled>Übernehmen</button></div>`, { kind: 'dice' });
  const d = [0, 0];
  m.querySelectorAll('[data-d]').forEach((row) => row.querySelectorAll('[data-n]').forEach((b) => (b.onclick = () => { d[+row.dataset.d] = +b.dataset.n; row.querySelectorAll('[data-n]').forEach((x) => x.classList.toggle('on', x === b)); $('#ok').disabled = !(d[0] && d[1]); })));
  $('#ok').onclick = () => { closeModal(); act(seat, { type: a, dice: d }); };
  $('#rnd').onclick = () => { closeModal(); act(seat, { type: a }); };
}

function infoDialog(vid) {
  const s = app.state; const v = E.idx(s).V[vid];
  if (v.kind === 'settle') {
    const b = s.buildings[vid];
    modal(`<h2>${esc(v.name)}</h2><div class="place-info"><img src="${v.img}" alt=""><div><p style="font-size:20px"><b>${esc(v.bild)}</b></p>
      <p>${b ? `${b.type === 'city' ? 'Stadt' : 'Siedlung'} von <b>${esc(s.players[b.owner].name)}</b>` : 'Noch frei.'}</p>
      <p class="muted">Angrenzende Felder: ${E.idx(s).vHexes[vid].map((h) => { const H = E.idx(s).H[h]; return E.HEX_NAME[H.type] + (H.number ? ' ' + H.number : ''); }).join(', ')}</p></div></div>`, { kind: 'info' });
  } else {
    const L = E.LANDMARKS[v.landmark]; const built = s.landmarks[vid];
    const rw = L.reward.res ? E.RES.filter((r) => L.reward.res[r]).map((r) => E.RES_NAME[r]).join(' + ') : L.reward.road ? 'eine kostenlose Straße' : 'eine Entwicklungskarte';
    modal(`<h2>${esc(L.name)}</h2><div class="place-info"><img src="assets/figuren/${v.landmark}.png" alt="" style="border:0;background:none"><div>
      <p>Kosten: 2 Stahl, 1 Getreide · 1 Siegpunkt</p><p>Belohnung: <b>${rw}</b></p>
      <p>${built != null ? `Errichtet von <b>${esc(s.players[built].name)}</b>. Alle dürfen jetzt darüber hinweg bauen.` : 'Noch nicht gebaut. Straßen enden hier, bis das Wahrzeichen steht.'}</p>
      <img src="${v.img}" alt="" style="max-width:160px"></div></div>`, { kind: 'info' });
  }
}

function rulesDialog() { modal(`<h2>Spielregeln</h2><div class="rules">${RULES_HTML}</div>`, { wide: true, kind: 'rules' }); }

function menuDialog() {
  const isHost = app.mode === 'host';
  const m = modal(`<h2>Menü</h2><div class="menu-list">
    <button class="btn" id="m-rules">📜 Spielregeln</button>
    <button class="btn" id="m-tut">🎓 Kurz-Einführung</button>
    <button class="btn" id="m-log">📖 Spielverlauf</button>
    <button class="btn" id="m-dev">📱 Geräte &amp; Einladung</button>
    <button class="btn" id="m-leave">🚪 Zum Startbildschirm${isHost ? ' (Spiel bleibt gespeichert)' : ''}</button>
  </div>`, { kind: 'menu' });
  $('#m-rules', m).onclick = rulesDialog;
  $('#m-tut', m).onclick = () => { closeModal(); app.ui.tutorial = 0; renderTutorial(); };
  $('#m-log', m).onclick = () => modal(`<h2>Spielverlauf</h2><div class="rules">${app.state.log.slice().reverse().map((l) => `<div style="border-bottom:1px dotted #d8bf8c;padding:3px 0">${esc(l.t)}</div>`).join('')}</div>`, { wide: true });
  $('#m-dev', m).onclick = devicesDialog;
  $('#m-leave', m).onclick = () => leave();
}

function devicesDialog() {
  const L = app.lobby; const isHost = app.mode === 'host';
  const url = location.origin + location.pathname + '?join=' + L.code;
  const m = modal(`<h2>Geräte</h2>
    ${isHost ? (app.host ? `<div class="room"><div><div class="muted">Raumcode</div><div class="code">${L.code}</div><div class="muted"><span class="net ${app.net}"></span> ${app.net === 'on' ? 'bereit' : 'verbindet…'}</div></div><div class="qr" id="qr"></div></div>` : `<p>Andere Geräte sind noch nicht eingeladen.</p><button class="btn" id="neton">📡 Andere Geräte einladen</button>`) : `<p><span class="net ${app.net}"></span> Verbunden mit Raum <b>${esc(L.code)}</b>.</p>`}
    <h3 style="margin-top:12px">Wer spielt wo?</h3>
    <div class="lobby-players">${L.players.map((p, i) => `<div class="lp-row" style="grid-template-columns:34px 1fr auto"><span class="swatch" style="background:${colorHex(p.color)}"></span><b>${esc(p.name)}</b>
      ${isHost ? `<select data-seat="${i}">${Object.entries(L.devices).map(([d, info]) => `<option value="${d}" ${d === p.device ? 'selected' : ''}>${d === DEV ? 'Dieses Gerät' : esc(info.name)}${info.online === false ? ' (offline)' : ''}</option>`).join('')}</select>` : `<span class="devtag">${p.device === DEV ? 'dieses Gerät' : esc(L.devices[p.device]?.name || '')}</span>`}</div>`).join('')}</div>
    ${isHost ? '<p class="muted">Fällt ein Gerät aus, kannst du den Spieler hier einem anderen Gerät zuordnen.</p>' : ''}`, { kind: 'devices' });
  if ($('#qr', m)) drawQR($('#qr', m), url);
  if ($('#neton', m)) $('#neton', m).onclick = async () => { await startHostNet(); devicesDialog(); };
  m.querySelectorAll('[data-seat]').forEach((sel) => (sel.onchange = () => {
    const i = +sel.dataset.seat; L.players[i].device = sel.value;
    if (app.state) app.state.players[i].device = sel.value;
    syncAll();
  }));
}

function renderTutorial() {
  document.querySelector('.tut')?.remove();
  const k = app.ui.tutorial; if (k < 0 || k >= TUTORIAL.length) { app.ui.tutorial = -1; LS.set('svh-tut-done', true); return; }
  const T = TUTORIAL[k];
  document.body.insertAdjacentHTML('beforeend', `<div class="tut"><h3>${esc(T.t)}</h3><p>${esc(T.x)}</p><div class="row"><span class="steps">${k + 1} / ${TUTORIAL.length}</span><span>
    <button class="btn small ghost" id="t-skip">Überspringen</button>${k > 0 ? '<button class="btn small" id="t-back">Zurück</button>' : ''}<button class="btn small primary" id="t-next">${k === TUTORIAL.length - 1 ? 'Los geht’s!' : 'Weiter'}</button></span></div></div>`);
  $('#t-skip').onclick = () => { app.ui.tutorial = -1; renderTutorial(); };
  $('#t-next').onclick = () => { app.ui.tutorial++; renderTutorial(); };
  if ($('#t-back')) $('#t-back').onclick = () => { app.ui.tutorial--; renderTutorial(); };
}

// ---------- Start ----------
window.addEventListener('resize', () => { if (app.state && $('#svg')) { /* viewBox bleibt, SVG skaliert selbst */ } });
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
render();
window.__app = app; // für Tests
