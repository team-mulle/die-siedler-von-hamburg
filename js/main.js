import * as E from './engine.js';
import { BOARD } from './board.js';
import { RULES_HTML, TUTORIAL, ALS_APP_HTML } from './rules.js';
import { Host, Client, randomCode, NETZLOG } from './net.js';
import { botAct, botFallback } from './bot.js';
import { CHANGELOG } from './changelog.js';
import { PLACE_INFO, LANDMARK_INFO } from './places.js';
import { ICON } from './icons.js';
import { CARD_INFO } from './texte.js';
import { $, BG, BOT_NAMES, CANVAS, CARD_DEV, CARD_RES, colorHex, esc, gameKey, hexPts, LM_FIG, LM_UMRISS, LS, PIPS, RES_IMG, SIDE, sumR, TABLE, TAFEL, toast, VP_FOR } from './hilfen.js';
import { BI, CHEST, DEV_ICON, logHTML, resChips, rewardIcons, rulesWithCards, rulesWithSymbols, rulesWithVP } from './symbole.js';
import { view3d } from './modell3d.js';
import { feedbackDialog, storeFeedback } from './feedback.js';
import { entwDialog, entwTap } from './entwickler.js';
import { BOT_ANGEBOT_WARTEN_S } from './einstellungen.js';

// ---------- Fehlerprotokoll und Spielstand (Hilfen wie $, LS, toast stehen in hilfen.js) ----------
// Fehlerprotokoll: die letzten Fehlermeldungen merken, damit sie im Feedback mitgeschickt werden können
const FEHLER = LS.get('svh-fehler', []);
function merkeFehler(m) {
  let v = '?'; try { v = VERSION; } catch (_) {}
  FEHLER.push({ at: new Date().toISOString(), v, m: String(m).slice(0, 300) });
  if (FEHLER.length > 10) FEHLER.splice(0, FEHLER.length - 10);
  LS.set('svh-fehler', FEHLER);
}
window.addEventListener('error', (e) => merkeFehler((e.message || 'Fehler') + (e.filename ? ' (' + e.filename.split('/').pop() + ':' + e.lineno + ')' : '')));
window.addEventListener('unhandledrejection', (e) => merkeFehler('Promise: ' + (e.reason?.message || e.reason)));
// Spielstand kompakt (ohne das feste Spielbrett) zum Kopieren und Mitschicken – und zurück
export function kompakt() {
  const st = { ...app.state, board: { hexes: app.state.board.hexes }, log: app.state.log.slice(-40) };
  return JSON.stringify({ version: VERSION, lobby: app.lobby, state: st });
}
export function vollstaendig(st) { if (st?.board && !st.board.vertices) st.board = { ...BOARD, hexes: st.board.hexes }; return st; }
export function geraetInfo() {
  const standalone = window.matchMedia?.('(display-mode: standalone)').matches || navigator.standalone;
  const L = app.lobby;
  return {
    Geraet: navigator.userAgent,
    Bildschirm: `${innerWidth}×${innerHeight}, Faktor ${devicePixelRatio}${standalone ? ', als App installiert' : ', im Browser'}`,
    Modus: app.mode === 'host' ? 'Gastgeber' + (L?.netOn ? ' mit Mehrgeräte-Spiel' : ' (ein Gerät)') : app.mode === 'client' ? 'Mitspieler-Gerät' : 'Startbildschirm',
    Spieler: L?.players ? L.players.map((p) => p.name + (p.device === 'bot' ? ' (Computer)' : '')).join(', ') : '-',
    Verbindung: NETZLOG.length ? NETZLOG.slice(-15).join('\n') : '-',
    Fehler: FEHLER.length ? FEHLER.slice(-5).map((f) => `${f.at.slice(0, 16).replace('T', ' ')} [${f.v}] ${f.m}`).join('\n') : 'keine',
  };
}
export let DEV = LS.get('svh-dev');
if (!DEV) { DEV = 'd' + Math.random().toString(36).slice(2, 10); LS.set('svh-dev', DEV); }
export const VERSION = '1.0.46';
// ---------- Zustand der App ----------
export const app = {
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
export function saveHost() { if (app.mode === 'host') { LS.set('svh-host', { lobby: app.lobby, state: app.state }); LS.set('svh-last', 'host'); } }

export function syncAll() {
  if (app.mode !== 'host') return;
  saveHost();
  if (app.host) for (const dev of app.host.devices()) sendSync(dev);
  render();
  scheduleBots();
}
// Weniger Daten: das Brett geht nur einmal pro Verbindung mit, vom Spielverlauf nur die letzten Einträge
app.sent = {};
function sendSync(dev) {
  const seats = app.lobby.players.map((p, i) => (p.device === dev ? i : -1)).filter((i) => i >= 0);
  let st = null;
  if (app.state) {
    st = E.redact(app.state, seats);
    const key = gameKey(app.state);
    const sent = app.sent[dev] || (app.sent[dev] = {});
    st.gameKey = key;
    if (sent.board === key) { delete st.board; st.boardRef = key; } else sent.board = key;
    if (st.log.length > 40) { st.logTail = true; st.log = st.log.slice(-40); }
  }
  app.host.send(dev, { t: 'sync', v: VERSION, lobby: app.lobby, state: st, undo: app.state ? seats.filter((i) => undoAvail(i)) : [] });
}
// Mitspieler-Gerät: Brett und Verlauf wieder zusammensetzen
function mergeSync(st) {
  if (!st) { app.cBoard = null; app.cLog = null; return st; }
  if (st.board) app.cBoard = { key: st.gameKey, board: st.board };
  else if (st.boardRef && app.cBoard?.key === st.boardRef) st.board = app.cBoard.board;
  if (st.logTail && app.cLog?.length && app.cLogKey === st.gameKey) {
    const first = st.log[0]?.n ?? 0; const keep = app.cLog.filter((l) => l.n < first);
    st.log = [...keep, ...st.log].slice(-300);
  }
  app.cLog = st.log; app.cLogKey = st.gameKey;
  delete st.boardRef; delete st.logTail;
  return st;
}
function hostMessage(dev, m) {
  const L = app.lobby;
  if (m.t === 'needBoard') { delete app.sent[dev]; sendSync(dev); return; }
  if (m.t === 'hello') {
    delete app.sent[dev];
    L.devices[dev] = { name: m.name || 'Gerät', online: true };
    // Andere Version auf dem Gerät (ältere schicken gar keine mit): Hinweis, damit alle gleich spielen
    const vt = app.ui.vToast || (app.ui.vToast = {});
    if (m.v !== VERSION && vt[dev] !== (m.v || '-')) { vt[dev] = m.v || '-'; toast((m.name || 'Ein Gerät') + ' hat ' + (m.v ? 'Version ' + m.v : 'eine ältere Version') + ', hier ist ' + VERSION + '. Auf dem Gerät die App schließen und neu öffnen.', true); }
    // Hat der Computer vertretungsweise gespielt, gehört der Platz wieder diesem Gerät
    for (const [i, P] of L.players.entries()) if (P.awayFrom === dev) { P.device = dev; delete P.awayFrom; if (app.state) app.state.players[i].device = dev; toast(P.name + ' spielt wieder selbst.'); }
    syncAll(); toast((m.name || 'Ein Gerät') + ' ist verbunden.'); render();
    return;
  }
  if (m.t === 'addPlayer') {
    if (app.state) return app.host.send(dev, { t: 'err', msg: 'Das Spiel läuft bereits.' });
    const err = addPlayer(m.name, m.color, dev); if (err) return app.host.send(dev, { t: 'err', msg: err });
    syncAll(); return;
  }
  if (m.t === 'setColor') {
    const p = L.players[m.i];
    if (!app.state && p && p.device === dev && !L.players.some((q) => q.color === m.color) && E.COLORS.some((c) => c.id === m.color)) { p.color = m.color; syncAll(); }
    return;
  }
  if (m.t === 'feedback') { storeFeedback({ ...m.fb, device: L.devices[dev]?.name || 'Gerät' }); app.host.send(dev, { t: 'info', msg: 'Danke! Dein Feedback ist beim Gastgeber angekommen.' }); return; }
  if (m.t === 'removePlayer') {
    const p = L.players[m.i]; if (!app.state && p && p.device === dev) { L.players.splice(m.i, 1); syncAll(); }
    return;
  }
  if (m.t === 'undo') {
    const p = L.players[m.seat]; if (!p || p.device !== dev) return;
    const err = runUndo(m.seat); if (err) app.host.send(dev, { t: 'err', msg: err });
    return;
  }
  if (m.t === 'act') {
    const p = L.players[m.seat];
    if (!p || p.device !== dev) return app.host.send(dev, { t: 'err', msg: 'Dieser Spieler gehört nicht zu deinem Gerät.' });
    const err = runAction(m.seat, m.a);
    if (err) app.host.send(dev, { t: 'err', msg: err });
  }
}
function hostLeave(dev) { if (app.lobby.devices[dev]) { app.lobby.devices[dev].online = false; app.lobby.devices[dev].offSince = Date.now(); render(); setTimeout(render, OFFLINE_HINWEIS_S * 1000 + 200); toast((app.lobby.devices[dev].name || 'Ein Gerät') + ' hat die Verbindung verloren.'); } }

// Gastgeber: Ist jemand, auf den das Spiel wartet, länger offline, Hinweis mit Knopf „Computer spielt für …“
const OFFLINE_HINWEIS_S = 20;
function offlineNotice() {
  let el = $('#offline'); const s = app.state; const L = app.lobby;
  const wait = !s || app.mode !== 'host' || s.phase === 'gameover' ? [] : [...new Set([s.current, ...Object.keys(s.pending?.discard || {}).map(Number)])]
    .filter((i) => { const d = L.players[i]?.device; const info = L.devices[d]; return d && d !== DEV && d !== 'bot' && info?.online === false && Date.now() - (info.offSince || 0) >= OFFLINE_HINWEIS_S * 1000; });
  if (!wait.length) { el?.remove(); return; }
  if (!el) { el = document.createElement('div'); el.id = 'offline'; document.body.appendChild(el); }
  el.innerHTML = wait.map((i) => `<div class="banner"><b>${esc(L.players[i].name)}</b> ist offline. <button class="btn small primary" data-bot="${i}">${ICON('roboter')}Computer spielt für ${esc(L.players[i].name)}</button></div>`).join('');
  el.querySelectorAll('[data-bot]').forEach((b) => (b.onclick = () => {
    const i = +b.dataset.bot; const P = L.players[i];
    P.awayFrom = P.device; P.device = 'bot'; if (app.state) app.state.players[i].device = 'bot';
    L.devices.bot = L.devices.bot || { name: 'Computer', online: true };
    toast(`Der Computer spielt für ${P.name}, bis das Gerät zurück ist.`); syncAll(); render();
  }));
}

function addPlayer(name, color, device) {
  const L = app.lobby;
  name = String(name || '').trim().slice(0, 18);
  if (!name) return 'Bitte einen Namen eingeben.';
  if (L.players.length >= E.MAX_PLAYERS) return 'Es können höchstens ' + E.MAX_PLAYERS + ' Personen mitspielen.';
  if (!color || L.players.some((p) => p.color === color)) color = E.COLORS.find((c) => !L.players.some((p) => p.color === c.id))?.id;
  L.players.push({ name, color, device });
  return null;
}

// Rückgängig: der Gastgeber merkt sich den Stand vor der letzten Bau- oder Tauschaktion
const UNDO_LABEL = { place: 'Bauen', bank: 'Tausch mit dem Vorrat' };
// Erfindung lässt sich auch zurücknehmen (falls die falschen Rohstoffe gewählt wurden); die Karte kommt zurück auf die Hand
const undoLabel = (a) => (a.type === 'playdev' ? (a.card === 'erfindung' ? 'Erfindung' : null) : UNDO_LABEL[a.type]);
function runAction(seat, a) {
  try {
    const before = app.state;
    let st = before;
    if (app.entwWurf && a.type === 'roll') { // Entwicklermodus: festgelegter Wurf
      const w = app.entwWurf; app.entwWurf = null; const d1 = Math.min(6, w - 1);
      a = { ...a, dice: [d1, w - d1] }; st = { ...before, realDice: true };
    }
    const next = E.apply(st, seat, a);
    if (st !== before) next.realDice = before.realDice;
    const human = app.lobby.players[seat]?.device !== 'bot';
    const ok = human && undoLabel(a) && seat === before.current && next.phase !== 'gameover' && next.deck.length === before.deck.length && !next.pending;
    app.undo = ok ? { state: before, seat, label: undoLabel(a), seq: next.seq + ':' + next.log.length } : null;
    app.state = next; syncAll(); return null;
  }
  catch (e) { return e.message; }
}
function undoAvail(seat) { const u = app.undo; return !!u && u.seat === seat && u.seq === app.state.seq + ':' + app.state.log.length; }
function runUndo(seat) {
  if (!undoAvail(seat)) return 'Das lässt sich nicht mehr rückgängig machen.';
  // neue, fortlaufende Nummer für den Eintrag (höher als alle bisherigen), sonst verschluckt der Verlauf beim Mitspieler Einträge
  const n = (app.state.logN || app.state.log.length) + 1;
  app.state = app.undo.state; app.undo = null;
  app.state = { ...app.state, logN: n, log: [...app.state.log, { t: app.state.players[seat].name + ' nimmt die letzte Aktion zurück.', p: seat, n }] };
  syncAll(); return null;
}

// Computer-Gegner: der Gastgeber führt ihre Züge mit kurzer Pause aus
let botTimer = null;
export function scheduleBots() {
  if (app.mode !== 'host' || !app.state || botTimer) return;
  const s = app.state; if (s.phase === 'gameover') return;
  const seats = app.lobby.players.map((p, i) => (p.device === 'bot' ? i : -1)).filter((i) => i >= 0);
  if (!seats.length) return;
  // Tauschangebot eines Computers: nach BOT_ANGEBOT_WARTEN_S Sekunden ohne Zusage zurückziehen
  if (s.trade && seats.includes(s.trade.from)) { const id = s.trade.id; clearTimeout(app.botOfferT); app.botOfferT = setTimeout(() => { if (app.state?.trade?.id === id && !(app.state.trade.accepted || []).length) runAction(app.state.trade.from, { type: 'decline' }); }, BOT_ANGEBOT_WARTEN_S * 1000); }
  const order = [...seats.filter((i) => s.pending?.discard?.[i]), ...seats.filter((i) => s.trade && i !== s.current), ...seats.filter((i) => i === s.current)];
  for (const i of order) {
    const a = botAct(s, i); if (!a) continue;
    const fast = a.type === 'discard' || a.type === 'decline' || a.type === 'accept' || a.type === 'sbpdone';
    botTimer = setTimeout(() => {
      botTimer = null;
      if (app.state !== s) return scheduleBots();
      let err = runAction(i, a);
      if (err) { const f = botFallback(app.state, i); if (f) err = runAction(i, f); }
      if (err) console.warn('Computer-Zug fehlgeschlagen', a, err);
      scheduleBots();
    }, fast ? 450 : (a.type === 'roll' ? 900 : 750));
    return;
  }
}

// Aktion vom eigenen Gerät
function act(seat, a) {
  if (app.mode === 'host') { const err = runAction(seat, a); if (err) toast(err, true); }
  else if (app.client) { if (!app.client.send({ t: 'act', seat, a })) toast('Keine Verbindung zum Gastgeber.', true); }
}

function canUndo(seat) { return app.mode === 'host' ? undoAvail(seat) : (app.clientUndo || []).includes(seat); }
function doUndo(seat) {
  if (app.mode === 'host') { const err = runUndo(seat); if (err) toast(err, true); }
  else if (app.client) app.client.send({ t: 'undo', seat });
}

async function startHostNet() {
  if (app.host) return;
  const L = app.lobby;
  app.host = new Host(L.code, { message: hostMessage, leave: hostLeave, status: (s) => { app.net = s; render(); } });
  try { await app.host.start(); L.netOn = true; app.codeTries = 0; app.netMsg = ''; saveHost(); render(); }
  catch (e) {
    app.host = null;
    if (e.message === 'Raumcode belegt') {
      // Nach einem Neuladen ist der alte Code oft noch kurz belegt: einige Sekunden denselben Code erneut versuchen.
      app.codeTries = (app.codeTries || 0) + 1;
      if (app.codeTries <= 5) { app.netMsg = 'Raumcode ' + L.code + ' wird wieder eingerichtet …'; render(); return void setTimeout(startHostNet, 2000); }
      const oldCode = L.code; L.code = randomCode(); app.codeTries = 0; saveHost();
      await startHostNet();
      modal(`<h2>Neuer Raumcode</h2><p>Der alte Code ${esc(oldCode)} war nicht mehr frei. Die anderen Geräte treten bitte neu bei mit:</p>
        <div class="bigcode">${esc(L.code)}</div><div class="foot"><button class="btn primary" data-close>OK</button></div>`);
      return;
    }
    toast('Verbindung fehlgeschlagen: ' + e.message, true); render();
  }
}

// ---------- Mitspieler-Gerät ----------
function startClient(code, name) {
  app.mode = 'client'; app.lobby = null; app.state = null;
  LS.set('svh-client', { code, name }); LS.set('svh-last', 'client');
  app.client = new Client(code, DEV, name, {
    version: VERSION,
    message: (m) => {
      if (m.t === 'sync') {
        if (m.v && m.v !== VERSION && app.ui.vWarn !== m.v) { app.ui.vWarn = m.v; versionHint(m.v); }
        if (m.state && !m.state.board && app.cBoard?.key !== m.state.boardRef) { app.client.send({ t: 'needBoard' }); return; }
        app.lobby = m.lobby; app.state = mergeSync(m.state); app.clientUndo = m.undo || []; render();
      }
      else if (m.t === 'err') toast(m.msg, true);
      else if (m.t === 'info') toast(m.msg);
    },
    status: (s, e) => { app.net = s; if (e && e.type === 'peer-unavailable') app.netMsg = 'Gastgeber mit Code ' + code + ' nicht erreichbar, versuche erneut…'; else if (e && e.type === 'relay') app.netMsg = 'Direkte Verbindung klappt nicht, ich versuche es über einen Vermittler…'; else if (e && e.type === 'norelay') app.netMsg = 'Auch der Vermittler ist nicht erreichbar. Bitte Internetverbindung prüfen.'; else if (e && e.type === 'timeout') app.netMsg = 'Der Gastgeber ist gefunden, aber die Verbindung kommt nicht zustande. Ich versuche es über einen Umweg erneut… Tipp: Beide Geräte ins selbe WLAN, Gastgeber-Gerät nicht sperren.'; else app.netMsg = ''; render(); },
  });
  app.client.start().catch((e) => toast(e.message, true));
  // Hängt es länger, liegt es oft an einer älteren Version auf dem Gastgeber-Gerät
  clearTimeout(app._langT); app._langT = setTimeout(() => { if (app.mode === 'client' && !app.lobby) { app.netMsg = 'Das dauert ungewöhnlich lange. Bitte auf dem Gastgeber-Gerät die App ganz schließen und neu öffnen (es braucht mindestens Version 1.0.33), dann hier „Zurück“ und neu beitreten.'; render(); } }, 20000);
  render();
}

// Gastgeber und dieses Gerät haben verschiedene Versionen
function versionHint(hv) {
  const neuer = (x) => x.split('.').map(Number).reduce((a, n) => a * 1000 + n, 0);
  const alt = neuer(hv) > neuer(VERSION);
  modal(`<h2>Verschiedene Versionen</h2><p>Der Gastgeber hat Version ${esc(hv)}, dieses Gerät Version ${VERSION}.</p>
    <p>${alt ? 'Hol dir hier die neue Version. Danach verbindet sich das Gerät von selbst wieder.' : 'Bitte auf dem Gerät des Gastgebers die App schließen und neu öffnen, damit es die neue Version lädt.'}</p>
    <div class="foot">${alt ? '<button class="btn primary" id="v-upd">Jetzt aktualisieren</button>' : ''}<button class="btn" data-close>Weiter so</button></div>`, { kind: 'version' });
  if ($('#v-upd')) $('#v-upd').onclick = () => {
    const go = () => location.reload();
    navigator.serviceWorker?.getRegistration().then((r) => r && r.update()).catch(() => {}).finally(() => setTimeout(go, 1500));
  };
}

// ---------- Rendering ----------
export function render() {
  if (!app.mode) return renderStart();
  if (!app.state) {
    renderLobby();
    // Wer mit dem eigenen Handy beitritt, bekommt die Einführung beim ersten Mal in der Wartehalle angeboten
    if (app.mode === 'client' && app.lobby && !LS.get('svh-tut-done') && !app.ui.tutOffered && app.ui.tutorial < 0) { app.ui.tutOffered = true; app.ui.tutorial = 0; renderTutorial(); }
    return;
  }
  renderGame(); offlineNotice();
  if (tradeRefresh && $('#modal-root')?.dataset.kind === 'trade' && $('#modal-root .modal')) tradeRefresh();
}

function renderStart() {
  const saved = LS.get('svh-host');
  const cl = LS.get('svh-client');
  $('#app').innerHTML = `<div class="screen"><div class="title-card start">
    <img class="logo-word" src="assets/logo.png" alt="Die Siedler von Hamburg">
    <p class="subtitle">Ein Brettspiel für 2 bis 8 Hamburger:innen</p>
    <div class="menu-list">
      ${saved?.state && saved.state.phase !== 'gameover' ? `<button class="btn primary" id="resume">Spiel fortsetzen</button>` : ''}
      <button class="btn ${saved?.state ? '' : 'primary'}" id="new">Neues Spiel auf diesem Gerät</button>
      <button class="btn" id="join">Einem Spiel beitreten</button>
      ${cl ? `<button class="btn" id="rejoin">Wieder verbinden mit ${esc(cl.code)}</button>` : ''}
      <div class="row" style="justify-content:center">
        <button class="btn ghost" id="rules">${ICON('regeln')}Spielregeln</button>
        <button class="btn ghost" id="tut">${ICON('einfuehrung')}Kurz-Einführung</button>
        <button class="btn ghost" id="fb">${ICON('feedback')}Feedback</button>
        ${istApp() ? '' : `<button class="btn ghost" id="alsapp">${ICON('homeplus')}Als App speichern</button>`}
        ${LS.get('svh-entw', false) ? '<button class="btn ghost" id="entw">' + ICON('entw') + 'Entwicklermodus</button>' : ''}
      </div>
    </div>
    <div class="version">Version ${VERSION} <button class="vinfo" id="vinfo" title="Versionsverlauf" aria-label="Versionsverlauf">i</button></div>
  </div></div>`;
  $('#new').onclick = () => {
    if (saved?.state && saved.state.phase !== 'gameover' && !$('#new').dataset.sure) {
      const m = modal(`<h2>Neues Spiel starten?</h2><p>Auf diesem Gerät ist noch ein Spiel gespeichert. Wenn du ein neues Spiel startest, wird das alte Spiel überschrieben.</p>
        <div class="foot"><button class="btn" data-close>Abbrechen</button><button class="btn primary" id="new-sure">Ja, neues Spiel</button></div>`, { kind: 'confirm' });
      $('#new-sure', m).onclick = () => { closeModal(); $('#new').dataset.sure = 1; $('#new').click(); };
      return;
    }
    app.mode = 'host'; app.state = null;
    app.lobby = { code: randomCode(), players: [], devices: { [DEV]: { name: 'Gastgeber', online: true } }, opts: { realDice: false, privacy: true, randomNumbers: false }, netOn: false };
    addPlayer('Spieler 1', 'rot', DEV); addPlayer('Spieler 2', 'blau', DEV);
    saveHost(); render();
  };
  if ($('#resume')) $('#resume').onclick = () => {
    app.mode = 'host'; app.lobby = saved.lobby; app.state = saved.state;
    for (const d of Object.keys(app.lobby.devices)) if (d !== DEV) app.lobby.devices[d].online = false;
    if (app.lobby.netOn) startHostNet();
    render(); scheduleBots();
  };
  $('#join').onclick = () => joinDialog();
  if ($('#rejoin')) $('#rejoin').onclick = () => startClient(cl.code, cl.name);
  $('#rules').onclick = () => rulesDialog();
  if ($('#alsapp')) $('#alsapp').onclick = alsAppDialog;
  $('#tut').onclick = () => { app.ui.tutorial = 0; renderTutorial(); };
  $('#fb').onclick = () => feedbackDialog();
  $('#vinfo').onclick = () => changelogDialog();
  $('.version').onclick = entwTap;
  if ($('#entw')) $('#entw').onclick = entwDialog;
  const q = new URLSearchParams(location.search).get('join');
  if (q && !app._joinShown) { app._joinShown = true; joinDialog(q); return; }
  // Nach einem Neuladen (z. B. Update) automatisch ins laufende Spiel zurück.
  if (!app._autoResumed) {
    app._autoResumed = true; const last = LS.get('svh-last');
    if (last === 'host' && $('#resume')) return $('#resume').click();
    if (last === 'client' && $('#rejoin')) return $('#rejoin').click();
  }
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
    <p class="subtitle">${isHost ? 'Wer spielt mit? Mehrere können sich ein Gerät teilen.' : 'Füge die Personen hinzu, die auf diesem Gerät spielen.'}</p>
    <h3>Mitspieler (${L.players.length}/${E.MAX_PLAYERS})</h3>
    <div class="lobby-players">${L.players.map((p, i) => {
      const mine = p.device === DEV; const bot = p.device === 'bot';
      const dn = bot ? 'Computer' : mine ? 'dieses Gerät' : (L.devices[p.device]?.name || 'Gerät');
      const canCol = mine || (isHost && bot);
      return `<div class="lp-row ${app.ui.colorPick === i ? 'picking' : ''}"><button class="swatch ${canCol ? 'can' : ''}" ${canCol ? `data-pick="${i}"` : 'disabled'} style="background:${colorHex(p.color)}" title="Farbe ändern"></button>
        ${isHost && mine ? `<input data-name="${i}" value="${esc(p.name)}" maxlength="18">` : `<b>${bot ? ICON('roboter') : ''}${esc(p.name)}</b>`}
        <span class="devtag">${bot && isHost ? `<select data-lvl="${i}"><option value="">normal</option><option value="leicht" ${p.level === 'leicht' ? 'selected' : ''}>leicht</option></select>` : (bot ? ICON('roboter') : '') + esc(dn)}</span>
        ${(isHost || mine) ? `<button class="btn small ghost" data-del="${i}">✕</button>` : '<span></span>'}
        ${app.ui.colorPick === i ? `<div class="colors pickrow">${E.COLORS.map((c) => `<button data-setcol="${c.id}" style="background:${c.hex}" ${used.has(c.id) && c.id !== p.color ? 'disabled' : ''} class="${c.id === p.color ? 'sel' : ''}" title="${c.name}"></button>`).join('')}</div>` : ''}</div>`;
    }).join('')}</div>
    ${L.players.length < E.MAX_PLAYERS ? `<div class="row" style="margin-bottom:8px"><input id="np" placeholder="Name" maxlength="18" style="flex:1;min-width:120px">
      <div class="colors">${E.COLORS.map((c) => `<button data-col="${c.id}" style="background:${c.hex}" ${used.has(c.id) ? 'disabled' : ''} title="${c.name}"></button>`).join('')}</div>
      <button class="btn" id="addp">+ Hinzufügen</button>${isHost ? '<button class="btn" id="addbot" title="Computer-Gegner hinzufügen">+ ' + ICON('roboter') + 'Computer</button>' : ''}</div>` : ''}
    ${isHost ? `
      <h3 style="margin-top:14px">Andere Geräte</h3>
      ${L.netOn && app.host ? `<div class="room"><div><div class="muted">Raumcode</div><div class="code">${L.code}</div>
        <div class="muted"><span class="net ${app.net}"></span> ${app.net === 'on' ? 'bereit' : 'verbindet…'} · ${Object.keys(L.devices).length - 1} Gerät(e)</div></div>
        <div class="qr" id="qr"></div><div class="muted" style="flex:1;min-width:180px">QR-Code scannen oder „Einem Spiel beitreten“ wählen und den Code eingeben.</div></div>`
        : `<p class="muted">Mitspielen auf eigenen Handys (braucht Internet).</p><button class="btn" id="net">${ICON('einladen')}Andere Geräte einladen</button>`}
      <h3 style="margin-top:14px">Optionen</h3>
      <label class="chk"><input type="checkbox" id="opt-priv" ${L.opts.privacy ? 'checked' : ''}> Sichtschutz beim Weitergeben</label>
      <label class="chk"><input type="checkbox" id="opt-dice" ${L.opts.realDice ? 'checked' : ''}> Echte Würfel benutzen</label>
      <label class="chk"><input type="checkbox" id="opt-rnd" ${L.opts.randomNumbers ? 'checked' : ''}> Zahlen zufällig verteilen${L.players.length >= 5 ? ' <span class="muted">(empfohlen)</span>' : ''}</label>
      <label class="chk"><input type="checkbox" id="opt-voice" ${LS.get('svh-voice', true) ? 'checked' : ''}> Würfelzahl ansagen</label>
      <label class="chk"><input type="checkbox" id="opt-board" ${L.opts.boardOnly ? 'checked' : ''}> Dieses Gerät ist nur das Spielbrett</label>
      <label class="chk"><input type="checkbox" id="opt-sbp" ${L.opts.sbp ? 'checked' : ''}> Sonderbauphase <span class="muted">(ab ${E.SBP_FROM} Personen, siehe Spielregeln)</span></label>
      <div class="foot"><button class="btn" id="back">Zurück</button><button class="btn primary" id="start" ${L.players.length < 2 ? 'disabled' : ''}>Spiel starten</button></div>`
    : `<p class="muted"><span class="net ${app.net}"></span> Verbunden mit Raum <b>${esc(L.code)}</b>. Warte, bis der Gastgeber das Spiel startet.</p>
      <div class="foot"><button class="btn" id="back">Verlassen</button></div>`}
  </div></div>`;
  // Nur Spielbrett: Raumcode und QR-Code ganz nach oben, damit niemand scrollen muss
  const room = document.querySelector('.title-card .room'); if (isHost && L.opts.boardOnly && room) document.querySelector('.title-card .subtitle').after(room);
  let col = E.COLORS.find((c) => !used.has(c.id))?.id;
  const selCol = () => document.querySelectorAll('[data-col]').forEach((b) => b.classList.toggle('sel', b.dataset.col === col));
  selCol();
  document.querySelectorAll('[data-col]').forEach((b) => (b.onclick = () => { col = b.dataset.col; selCol(); }));
  document.querySelectorAll('[data-lvl]').forEach((sel) => (sel.onchange = () => { const p = L.players[+sel.dataset.lvl]; if (sel.value) p.level = sel.value; else delete p.level; syncAll(); }));
  document.querySelectorAll('[data-name]').forEach((inp) => (inp.onchange = () => { L.players[+inp.dataset.name].name = inp.value.trim().slice(0, 18) || 'Spieler'; syncAll(); }));
  document.querySelectorAll('[data-del]').forEach((b) => (b.onclick = () => {
    const i = +b.dataset.del;
    if (isHost) { L.players.splice(i, 1); syncAll(); } else app.client.send({ t: 'removePlayer', i });
  }));
  if ($('#addp')) $('#addp').onclick = () => {
    const n = $('#np').value;
    if (isHost && L.opts.boardOnly) return toast('Dieses Gerät ist nur das Spielbrett. Bitte auf einem eigenen Gerät beitreten.', true);
    if (isHost) { const err = addPlayer(n, col, DEV); if (err) return toast(err, true); syncAll(); }
    else { if (!n.trim()) return toast('Bitte einen Namen eingeben.', true); app.client.send({ t: 'addPlayer', name: n, color: col }); $('#np').value = ''; }
  };
  if ($('#np')) $('#np').onkeydown = (e) => { if (e.key === 'Enter') $('#addp').click(); };
  if ($('#net')) $('#net').onclick = () => startHostNet();
  if ($('#qr')) drawQR($('#qr'), joinUrl);
  if ($('#opt-priv')) $('#opt-priv').onchange = (e) => { L.opts.privacy = e.target.checked; saveHost(); };
  if ($('#opt-dice')) $('#opt-dice').onchange = (e) => { L.opts.realDice = e.target.checked; saveHost(); };
  if ($('#opt-rnd')) $('#opt-rnd').onchange = (e) => { L.opts.randomNumbers = e.target.checked; saveHost(); };
  if ($('#opt-sbp')) $('#opt-sbp').onchange = (e) => { L.opts.sbp = e.target.checked; saveHost(); };
  if ($('#opt-voice')) $('#opt-voice').onchange = (e) => LS.set('svh-voice', e.target.checked);
  if ($('#opt-board')) $('#opt-board').onchange = (e) => {
    L.opts.boardOnly = e.target.checked;
    if (L.opts.boardOnly && L.players.some((p) => p.device === DEV)) toast('Spieler an diesem Gerät bitte entfernen und auf eigenen Geräten beitreten lassen.', true);
    if (L.opts.boardOnly && !L.netOn) startHostNet();
    saveHost(); renderLobby();
  };
  document.querySelectorAll('[data-pick]').forEach((b) => (b.onclick = () => { app.ui.colorPick = app.ui.colorPick === +b.dataset.pick ? null : +b.dataset.pick; renderLobby(); }));
  document.querySelectorAll('[data-setcol]').forEach((b) => (b.onclick = () => {
    const i = app.ui.colorPick; const c = b.dataset.setcol; app.ui.colorPick = null;
    if (isHost) { if (!L.players.some((q, k) => k !== i && q.color === c)) L.players[i].color = c; syncAll(); }
    else { app.client.send({ t: 'setColor', i, color: c }); renderLobby(); }
  }));
  if ($('#addbot')) $('#addbot').onclick = () => {
    const nm = BOT_NAMES.find((n) => !L.players.some((p) => p.name === n || p.name === n + ' 🤖')) || 'Computer';
    const err = addPlayer(nm, col, 'bot'); if (err) return toast(err, true);
    L.devices.bot = { name: 'Computer', online: true }; syncAll();
  };
  $('#back').onclick = leave;
  if ($('#start')) $('#start').onclick = () => {
    if (L.players.length < 2) return;
    if (L.players.every((p) => p.device === 'bot')) return toast('Mindestens eine Person muss mitspielen.', true);
    app.state = E.newGame(BOARD, L.players, { realDice: L.opts.realDice, randomNumbers: L.opts.randomNumbers, sbp: !!L.opts.sbp && L.players.length >= E.SBP_FROM });
    app.ui = { ...app.ui, build: null, revealed: null, lastLog: 0 };
    syncAll();
    if (!LS.get('svh-tut-done')) { app.ui.tutorial = 0; renderTutorial(); }
  };
}

function drawQR(el, text) {
  const go = () => { try { const q = window.qrcode(0, 'M'); q.addData(text); q.make(); el.innerHTML = q.createSvgTag({ cellSize: 4, margin: 2, scalable: true }); } catch (_) {} };
  if (window.qrcode) return go();
  const s = document.createElement('script'); s.src = 'assets/lib/qrcode.js'; s.onload = go; document.head.appendChild(s);
}

function leave() {
  if (app.client) { app.client.stop(); app.client = null; }
  if (app.host) { app.host.stop(); app.host = null; }
  app.mode = null; app.state = null; app.lobby = null; closeModal(); LS.set('svh-last', null);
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
  if (app.ui.b3d) { app.ui.b3d.stop(); app.ui.b3d = null; }
  $('#app').innerHTML = `<div id="game">
    <div id="topbar"><button class="btn small" id="menu">☰</button><div class="status" id="status"></div><div class="dice" id="dice"></div></div>
    <div id="players"></div>
    <div id="board"><div id="pan"><svg id="svg" preserveAspectRatio="xMidYMid meet" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <pattern id="perg" patternUnits="userSpaceOnUse" width="2400" height="2400"><image href="assets/pergament.jpg" width="2400" height="2400"/></pattern>
        <linearGradient id="fx" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
        <mask id="mL" maskContentUnits="objectBoundingBox"><rect width="1" height="1" fill="url(#fx)"/></mask>
        <linearGradient id="fxr" x1="1" x2="0" y1="0" y2="0"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
        <mask id="mR" maskContentUnits="objectBoundingBox"><rect width="1" height="1" fill="url(#fxr)"/></mask>
        <linearGradient id="fy" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
        <mask id="mT" maskContentUnits="objectBoundingBox"><rect width="1" height="1" fill="url(#fy)"/></mask>
        <linearGradient id="fyb" x1="0" x2="0" y1="1" y2="0"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
        <mask id="mB" maskContentUnits="objectBoundingBox"><rect width="1" height="1" fill="url(#fyb)"/></mask>
      </defs>
      <rect id="perg-rand" x="-60000" y="-60000" width="130000" height="130000" fill="url(#perg)"/>
      <image href="assets/umgebung.jpg" x="${BG.x}" y="${BG.y}" width="${BG.w}" height="${BG.h}" preserveAspectRatio="none"/>
      <!-- Der weiche Übergang zur Umgebung ist in die Brettbilder eingebacken (tools/rand_einbacken.py), keine Masken mehr -->
      <image href="assets/brett_klein.jpg" x="${CANVAS.x}" y="${CANVAS.y}" width="${CANVAS.size}" height="${CANVAS.size}" preserveAspectRatio="none"/>
      <g id="l-tiles"></g>
      <g id="l-side"></g>
      <g id="l-chips"></g><g id="l-hexhit"></g>
    </svg>
    <svg id="svg-glow" preserveAspectRatio="xMidYMid meet" xmlns="http://www.w3.org/2000/svg"><g id="l-flash"></g></svg>
    <svg id="svg-oben" preserveAspectRatio="xMidYMid meet" xmlns="http://www.w3.org/2000/svg">
      <g id="l-spots"></g><g id="l-roads"></g><g id="l-pieces"></g><g id="l-targets"></g>
    </svg></div>
    <div class="zoom-ctl"><button class="btn" id="z3d" title="3D-Ansicht ein/aus">3D</button><button class="btn" id="zin">+</button><button class="btn" id="zout">−</button><button class="btn" id="zfit" style="font-size:16px">⤢</button></div>
    <div id="hint" class="hint" style="display:none"></div><div id="banner"></div><div id="yield"></div></div>
    <div id="costs"></div>
    <div id="hand"></div>
  </div>`;
  $('#menu').onclick = menuDialog;
  setupBoard();
  // Info-Flächen der Stadtteile und Wahrzeichen
  $('#l-spots').innerHTML = BOARD.vertices.filter((v) => v.kind !== 'cross').map((v) => `<circle class="spot-hit" cx="${v.x}" cy="${v.kind === 'settle' ? v.y - 43 : v.y}" r="${v.kind === 'settle' ? 185 : 230}" data-info="${v.id}"/>`).join('');
  $('#l-hexhit').innerHTML = BOARD.hexes.map((h) => `<polygon class="hex-hit" points="${hexPts(h, 0.9)}" data-hinfo="${h.id}"/>`).join('');
  $('#z3d').onclick = () => toggle3d(!app.ui.b3d);
  if (LS.get('svh-3d')) toggle3d(true);
}

// 3D-Ansicht (vorläufig, js/brett3d.js): wird erst beim Einschalten geladen. Die 2D-Ebenen bleiben die Grundlage,
// die 3D-Ansicht liest Figuren und Ziele daraus und meldet Tipps an onBoardTap.
let b3dBusy = false;
async function toggle3d(on) {
  if (b3dBusy) return; b3dBusy = true;
  const box = $('#board');
  try {
    if (on && !app.ui.b3d) {
      box.classList.add('b3d');
      try {
        const m = await import('./brett3d.js');
        if (!box.isConnected) return;
        app.ui.b3d = await m.start(box, { view: app.ui.view, onTap: onBoardTap, onLost: () => { toggle3d(false); toast('3D-Ansicht wurde beendet (Grafik-Speicher).', true); } });
      } catch (e) { box.classList.remove('b3d'); console.error(e); toast('Die 3D-Ansicht geht auf diesem Gerät leider nicht.', true); LS.set('svh-3d', false); return; }
      $('#l-tiles').innerHTML = ''; // scharfe 2D-Kacheln freigeben (Speicher)
      if (app.state) app.ui.b3d.sync(app.state);
      LS.set('svh-3d', true);
    } else if (!on && app.ui.b3d) {
      const v = app.ui.b3d.stop(); app.ui.b3d = null; box.classList.remove('b3d');
      if (v && app.ui.view) Object.assign(app.ui.view, v);
      app.ui.applyView?.(); LS.set('svh-3d', false);
    }
  } finally { b3dBusy = false; const b = $('#z3d'); if (b) b.textContent = app.ui.b3d ? '2D' : '3D'; }
}

// Brett verschieben/zoomen
// Für flüssiges Bewegen auf iPad/iPhone: Während der Finger auf dem Brett ist, wird das fertig gemalte Bild nur
// verschoben/vergrößert (CSS-Transform, macht die Grafikkarte). Erst beim Loslassen wird der Ausschnitt (viewBox)
// übernommen und das Brett einmal scharf neu gemalt.
function setupBoard() {
  const svg = $('#svg'); const oben = $('#svg-oben'); const glow = $('#svg-glow'); const perg = $('#perg-rand'); const pan = $('#pan'); const box = $('#board');
  const xs = BOARD.hexes.map((h) => h.x), ys = BOARD.hexes.map((h) => h.y);
  const fit = { x: Math.min(...xs) - 650, y: Math.min(...ys) - 700, w: Math.max(...xs) - Math.min(...xs) + 1300, h: Math.max(...ys) - Math.min(...ys) + 1400 };
  const fresh = !app.ui.view; if (fresh) app.ui.view = { ...fit };
  const V = app.ui.view;
  // Größe der Brettfläche merken (nicht bei jeder Fingerbewegung neu messen, das kostet auf dem iPad Zeit)
  let R = null; const rect = () => (R && R.width ? R : (R = box.getBoundingClientRect()));
  // sichtbarer Ausschnitt (das SVG zeigt bei abweichendem Seitenverhältnis mehr als die viewBox)
  const vis = () => { const r = rect(); const ar = r.width && r.height ? r.width / r.height : V.w / V.h; return { w: Math.max(V.w, V.h * ar), h: Math.max(V.h, V.w / ar) }; };
  const clampV = () => {
    let a = vis(); let cx = V.x + V.w / 2, cy = V.y + V.h / 2;
    // Nie mehr zeigen als den Pergament-Hintergrund: sonst sieht man dessen Ränder (Wunsch von Johannes, 1.0.44)
    const f = Math.min(1, BG.w / a.w, BG.h / a.h);
    if (f < 1) { V.w *= f; V.h *= f; a = vis(); }
    const lim = (c, half, lo, hi) => (hi - lo <= 2 * half ? (lo + hi) / 2 : Math.min(Math.max(c, lo + half), hi - half));
    cx = lim(cx, a.w / 2, BG.x, BG.x + BG.w); cy = lim(cy, a.h / 2, BG.y, BG.y + BG.h);
    V.x = cx - V.w / 2; V.y = cy - V.h / 2;
  };
  let C = null; // zuletzt übernommener Ausschnitt
  let wheelTimer = null;
  let liveRaf = 0;
  const apply = (inGeste) => {
    if (inGeste !== true) { clearTimeout(wheelTimer); R = null; }
    clampV();
    const vb = `${V.x} ${V.y} ${V.w} ${V.h}`; svg.setAttribute('viewBox', vb); oben.setAttribute('viewBox', vb); glow.setAttribute('viewBox', vb);
    // Maske fürs Leuchten (spart die Medaillons aus) als CSS-Maske: die legt die Grafikkarte darüber, ohne jedes Mal neu zu rechnen
    { const r = rect(); if (r.width) { const kk = Math.max(V.w / r.width, V.h / r.height); const ox = (r.width - V.w / kk) / 2, oy = (r.height - V.h / kk) / 2; const sz = CANVAS.size / kk;
      glow.style.setProperty('--gm-x', `${ox + (CANVAS.x - V.x) / kk}px`); glow.style.setProperty('--gm-y', `${oy + (CANVAS.y - V.y) / kk}px`); glow.style.setProperty('--gm-s', `${sz}px`); } }
    // Pergament außen nur malen, wenn der Ausschnitt über die Umgebung hinausreicht (spart Malarbeit)
    { const a = vis(); const cx = V.x + V.w / 2, cy = V.y + V.h / 2; const aussen = cx - a.w / 2 < BG.x || cx + a.w / 2 > BG.x + BG.w || cy - a.h / 2 < BG.y || cy + a.h / 2 > BG.y + BG.h;
      if (perg.style.display !== (aussen ? '' : 'none')) perg.style.display = aussen ? '' : 'none'; }
    pan.style.transform = ''; C = { ...V }; scheduleTiles();
  };
  // Vorschau während der Geste: Bild des Ausschnitts C so verschieben/skalieren, dass es Ausschnitt V zeigt
  const preview = () => {
    clampV(); if (!C) return apply();
    const r = rect(); const kk = (w) => Math.max(w.w / r.width, w.h / r.height);
    const k0 = kk(C), k1 = kk(V); const sc = k0 / k1;
    const ox0 = (r.width - C.w / k0) / 2, oy0 = (r.height - C.h / k0) / 2, ox1 = (r.width - V.w / k1) / 2, oy1 = (r.height - V.h / k1) / 2;
    const tx = ox1 + (C.x - V.x) / k1 - ox0 * sc, ty = oy1 + (C.y - V.y) / k1 - oy0 * sc;
    pan.style.transform = `translate(${tx}px,${ty}px) scale(${sc})`;
    // einmal pro Bild den echten Ausschnitt nachziehen, damit keine leeren Flächen entstehen
    if (!liveRaf) liveRaf = requestAnimationFrame(() => { liveRaf = 0; if (pan.style.transform) apply(true); });
  };
  // Grundansicht: auf dem Tablet das ganze Spielfeld, auf dem Handy füllt das Spielfeld die Fläche ganz aus
  app.ui.applyView = () => { R = null; apply(); };
  app.ui.resetView = () => {
    if (app.ui.b3d) return; // in 3D bleibt die Kamera, wo sie ist
    R = null; const r = rect(); if (!r.width || !r.height) return;
    const ar = r.width / r.height; const phone = Math.min(innerWidth, innerHeight) < 600;
    let w = fit.w, h = fit.h;
    if (phone) { if (w / h > ar) w = h * ar; else h = w / ar; }
    // Breite Bildschirme (z. B. Laptop 16:9): Fehlt nur wenig, dann Lager links und Wahrzeichen-Liste rechts ganz zeigen
    else if (fit.h * ar < TABLE.w && fit.h * ar > TABLE.w * 0.85) { const y0 = Math.min(fit.y, SIDE.piles.y - 200); Object.assign(V, { x: TABLE.x, y: y0, w: TABLE.w, h: fit.y + fit.h - y0 }); apply(); return; }
    Object.assign(V, { x: fit.x + (fit.w - w) / 2, y: fit.y + (fit.h - h) / 2, w, h }); apply();
  };
  apply(); if (fresh) requestAnimationFrame(() => app.ui.resetView());
  // Ändert sich die Größe der Brettfläche (Drehen, Baukosten auf/zu), Maske und Ausschnitt neu ausrichten
  if (window.ResizeObserver) new ResizeObserver(() => { R = null; if (!pan.style.transform) apply(); }).observe(box);
  const k = () => { const r = rect(); return Math.max(V.w / r.width, V.h / r.height); };
  const toSvg = (px, py) => { const r = rect(); const kk = k(); const ox = (r.width - V.w / kk) / 2, oy = (r.height - V.h / kk) / 2; return [V.x + (px - r.left - ox) * kk, V.y + (py - r.top - oy) * kk]; };
  const zoom = (f, px, py, live) => {
    const r = rect(); if (px == null) { px = r.left + r.width / 2; py = r.top + r.height / 2; }
    const [sx, sy] = toSvg(px, py);
    // Herauszoomen: höchstens etwas mehr als den ganzen Tisch zeigen und nie über den Hintergrund hinaus
    const a = vis(); const maxF = Math.min(BG.w / a.w, BG.h / a.h, 1.15 * Math.max(TABLE.w / a.w, TABLE.h / a.h)); const nw = Math.min(Math.max(V.w * f, 1000), V.w * Math.max(maxF, 1)); const ff = nw / V.w;
    V.x = sx - (sx - V.x) * ff; V.y = sy - (sy - V.y) * ff; V.w *= ff; V.h *= ff;
    if (live) preview(); else apply();
  };
  $('#zin').onclick = () => (app.ui.b3d ? app.ui.b3d.zoom(1 / 1.35) : zoom(1 / 1.35)); $('#zout').onclick = () => (app.ui.b3d ? app.ui.b3d.zoom(1.35) : zoom(1.35));
  $('#zfit').onclick = () => { if (app.ui.b3d) return app.ui.b3d.top(); if (Math.abs(V.w - fit.w) < 5 && Math.abs(V.x - fit.x) < 5) Object.assign(V, { ...TABLE }); else Object.assign(V, fit); apply(); };
  // Mausrad und Zwei-Finger-Zoom (Trackpad meldet ihn mit ctrlKey) zoomen. Wischt man auf dem Trackpad schräg oder seitlich,
  // wird das Brett verschoben (bleibt für die laufende Wischbewegung so, auch wenn sie danach senkrecht weitergeht).
  let wheelPanUntil = 0;
  box.addEventListener('wheel', (e) => {
    e.preventDefault();
    const now = Date.now(); const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 400 : 1;
    if (!e.ctrlKey && (e.deltaX !== 0 || now < wheelPanUntil)) {
      wheelPanUntil = now + 250; const kk = k();
      V.x += e.deltaX * unit * kk; V.y += e.deltaY * unit * kk; preview();
    } else zoom(Math.exp(e.deltaY * unit * (e.ctrlKey ? 0.01 : 0.0015)), e.clientX, e.clientY, true);
    clearTimeout(wheelTimer); wheelTimer = setTimeout(apply, 150);
  }, { passive: false });
  const ptr = new Map(); let start = null; let moved = false;
  pan.addEventListener('pointerdown', (e) => {
    if (!ptr.size) R = null;
    pan.setPointerCapture(e.pointerId); ptr.set(e.pointerId, { x: e.clientX, y: e.clientY });
    moved = ptr.size > 1 ? true : false;
    start = { view: { ...V }, pts: [...ptr.values()].map((p) => ({ ...p })), k: k(), target: e.target };
  });
  pan.addEventListener('pointermove', (e) => {
    if (!ptr.has(e.pointerId) || !start) return;
    ptr.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const pts = [...ptr.values()];
    if (pts.length === 1 && start.pts.length === 1) {
      const dx = pts[0].x - start.pts[0].x, dy = pts[0].y - start.pts[0].y;
      if (Math.hypot(dx, dy) > 10) moved = true;
      if (moved) { V.x = start.view.x - dx * start.k; V.y = start.view.y - dy * start.k; preview(); }
    } else if (pts.length >= 2 && start.pts.length >= 2) {
      const d0 = Math.hypot(start.pts[0].x - start.pts[1].x, start.pts[0].y - start.pts[1].y);
      const d1 = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      const mx = (pts[0].x + pts[1].x) / 2, my = (pts[0].y + pts[1].y) / 2;
      const m0x = (start.pts[0].x + start.pts[1].x) / 2, m0y = (start.pts[0].y + start.pts[1].y) / 2;
      Object.assign(V, start.view);
      // verschieben
      V.x -= (mx - m0x) * start.k; V.y -= (my - m0y) * start.k; clampV();
      zoom(d0 / Math.max(d1, 1), mx, my, true);
    }
  });
  const end = (e) => {
    if (!ptr.has(e.pointerId)) return;
    ptr.delete(e.pointerId);
    if (!moved && ptr.size === 0 && start) onBoardTap(start.target);
    if (ptr.size === 0) { start = null; if (pan.style.transform) apply(); }
    else start = { view: { ...V }, pts: [...ptr.values()].map((p) => ({ ...p })), k: k(), target: null };
  };
  pan.addEventListener('pointerup', end); pan.addEventListener('pointercancel', end);
}

// Hochaufgelöste Kacheln nur für den sichtbaren Ausschnitt laden (schont den Speicher auf iPhone/iPad)
let tileTimer = null;
// höchstens alle 120 ms prüfen – auch während der Finger noch schiebt, damit scharfe Stellen rechtzeitig kommen
function scheduleTiles() { if (!tileTimer) tileTimer = setTimeout(() => { tileTimer = null; updateTiles(); }, 120); }
function updateTiles() {
  if (app.ui.b3d) return; // die 3D-Ansicht lädt ihre eigenen Kacheln
  const g = $('#l-tiles'); const box = $('#board'); if (!g || !box) return;
  const V = app.ui.view; const r = box.getBoundingClientRect(); if (!r.width) return;
  const k = Math.max(V.w / r.width, V.h / r.height); const pxPerUnit = (window.devicePixelRatio || 1) / k;
  // Ebene 1: 4×4 Kacheln mit 0,5 px/Einheit, Ebene 2: 8×8 Kacheln in voller Auflösung
  const lvl = pxPerUnit > 0.55 ? 2 : pxPerUnit > 0.22 ? 1 : 0;
  const want = new Set();
  if (lvl) {
    const n = lvl === 2 ? 8 : 4; const T = Math.ceil(CANVAS.size / n);
    const cw = V.w, ch = V.h, ex = Math.max(cw, ch) * 0.25;
    for (let row = 0; row < n; row++) for (let c = 0; c < n; c++) {
      const x = CANVAS.x + c * T, y = CANVAS.y + row * T;
      if (x + T < V.x - ex || x > V.x + Math.max(cw, r.width * k) + ex || y + T < V.y - ex || y > V.y + Math.max(ch, r.height * k) + ex) continue;
      want.add(`t${lvl}/${row}${c}`);
    }
  }
  for (const im of [...g.children]) if (!want.has(im.dataset.t)) im.remove();
  tilesWanted = want;
  const have = new Set([...g.children].map((im) => im.dataset.t));
  for (const t of want) if (!have.has(t) && !tilesPending.has(t)) {
    // Bild erst im Hintergrund entpacken, dann einsetzen (sonst stockt das Brett auf dem iPad kurz)
    tilesPending.add(t); const pre = new Image(); pre.src = `assets/${t}.jpg`;
    (pre.decode ? pre.decode() : Promise.resolve()).catch(() => {}).then(() => { tilesPending.delete(t); if (tilesWanted.has(t) && g.isConnected && !g.querySelector(`[data-t="${t}"]`)) addTile(g, t); });
  }
}
let tilesWanted = new Set(); const tilesPending = new Set();
function addTile(g, t) {
  const n = t[1] === '2' ? 8 : 4; const T = Math.ceil(CANVAS.size / n); const row = +t[3], c = +t[4];
  const w = Math.min(T, CANVAS.size - c * T), h = Math.min(T, CANVAS.size - row * T);
  const im = document.createElementNS('http://www.w3.org/2000/svg', 'image');
  im.setAttribute('href', `assets/${t}.jpg`); im.setAttribute('x', CANVAS.x + c * T); im.setAttribute('y', CANVAS.y + row * T);
  im.setAttribute('width', w); im.setAttribute('height', h); im.setAttribute('preserveAspectRatio', 'none'); im.dataset.t = t;
  if (n === 8) g.appendChild(im); else g.insertBefore(im, g.firstChild);
}

function onBoardTap(el) {
  if (!el || Date.now() - (app.ui.overlayTap || 0) < 350) return; // zweiter Tipp eines Doppeltipps (z. B. auf die neuen Karten)
  const s = app.state; const seat = s.current;
  const d = el.dataset || {};
  // Startaufstellung: erst vormerken, dann mit „Bestätigen“ setzen (Vertippen lässt sich so korrigieren)
  if (s.phase === 'setup' && (d.tv != null || d.te != null)) {
    app.ui.tent = d.tv != null ? { kind: d.kind, id: +d.tv } : { kind: 'road', id: +d.te };
    renderGame(); return;
  }
  // nach dem Bauen ist die Auswahl beendet, der Hinweis verschwindet
  if (d.tv != null) { if (!s.freeRoads) app.ui.build = null; act(seat, { type: 'place', kind: d.kind, id: +d.tv }); renderGame(); return; }
  if (d.te != null) { if (!s.freeRoads) app.ui.build = null; act(seat, { type: 'place', kind: 'road', id: +d.te }); renderGame(); return; }
  if (d.th != null) { act(seat, { type: 'robber', hex: +d.th }); return; }
  if (d.tafel) { tafelDialog(d.tafel); return; }
  const lmEl = el.closest && el.closest('.side-lm'); if (lmEl) { infoDialog(+lmEl.dataset.info); return; }
  if (d.info != null) infoDialog(+d.info);
  else if (d.hinfo != null) hexDialog(+d.hinfo);
}

// Spielfiguren (gerenderte 3D-Figuren). Bildmitte = Fußpunkt der Figur.
const PIECE = { settlement: 300, city: 320, road: 300 };
function roadKind(a, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  if (Math.abs(dx) < Math.abs(dy) * 0.3) return 'v';
  return dx * dy < 0 ? 'd' : 'u';
}
function chipSVG(h) {
  const red = h.number === 6 || h.number === 8; const p = PIPS(h.number);
  const dots = Array.from({ length: p }, (_, k) => `<circle cx="${h.x + (k - (p - 1) / 2) * 30}" cy="${h.y + 102}" r="10" fill="${red ? '#a3201a' : '#2a1a0c'}"/>`).join('');
  return `<g class="chip"><circle cx="${h.x}" cy="${h.y}" r="150" fill="#f3e3bd" stroke="#3b2414" stroke-width="14"/><circle cx="${h.x}" cy="${h.y}" r="128" fill="none" stroke="#b08a4e" stroke-width="5"/>
    <text x="${h.x}" y="${h.y + 30}" text-anchor="middle" font-family="IM Fell English SC, serif" font-size="${p >= 4 ? 150 : 125}" fill="${red ? '#a3201a' : '#2a1a0c'}">${h.number}</text>${dots}</g>`;
}

function renderBoard() {
  const s = app.state; const I = E.idx(s);
  const pc = (i) => s.players[i].color;
  // Zahlenchips im Zufallsmodus (überdecken die gedruckten Zahlen)
  const chipKey = s.randomNumbers ? s.board.hexes.map((h) => h.number).join(',') : '';
  if (app.ui.chipKey !== chipKey) { app.ui.chipKey = chipKey; $('#l-chips').innerHTML = s.randomNumbers ? s.board.hexes.filter((h) => h.number).map(chipSVG).join('') : ''; }
  // Zuletzt gewürfelte Felder: pulsierender Rand bis zum nächsten Wurf
  const y = s.lastYield;
  // Leuchten nur im Zug des Würfelnden, beim nächsten Spieler erlischt es
  const glow = y && y.hexes && (y.turn == null || y.turn === s.turn);
  // Felder ohne Gebäude ringsum leuchten schwächer – dort hätte es etwas geben können
  const busy = (h) => h.verts.some((v) => s.buildings[v]);
  // bei einer 7 leuchtet das Feld der Schatzkiste in ihrer Farbe
  const flashIds = y && y.roll === 7 ? (s.robber != null ? [s.robber] : []) : (y?.hexes || []);
  $('#l-flash').innerHTML = glow ? flashIds.map((id) => { const h = I.H[id]; const pts = hexPts(h, 0.95); const c = id === y.robbed || y.roll === 7 ? 'blocked' : busy(h) ? '' : 'weak'; return `<polygon class="hexglow ${c}" points="${pts}"/><polygon class="hexpulse ${c}" points="${pts}"/>`; }).join('') : '';
  // Straßen
  let roads = '';
  for (const [eid, o] of Object.entries(s.roads)) {
    const e = I.E[eid]; const a = I.V[e.a], b = I.V[e.b]; const W = PIECE.road;
    const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
    roads += `<image href="assets/pieces/road_${roadKind(a, b)}_${pc(o)}.png" x="${mx - W / 2}" y="${my - W / 2}" width="${W}" height="${W}"/>`;
  }
  $('#l-roads').innerHTML = roads;
  // Gebäude (von hinten nach vorne), Wahrzeichen, Schatzkiste
  let pcs = '';
  const items = [];
  for (const [vid, b] of Object.entries(s.buildings)) {
    const v = I.V[vid]; const W = PIECE[b.type];
    // mittig auf dem Medaillon (Mitte 43 über der Kreuzung), das Namensband darunter bleibt frei
    const top = b.type === 'city' ? v.y - 232 : v.y - 206;
    items.push([v.y, `<image href="assets/pieces/${b.type}_${pc(b.owner)}.png" x="${v.x - W / 2}" y="${top}" width="${W}" height="${W}" data-info="${vid}"/>`]);
  }
  for (const vid of Object.keys(s.landmarks)) {
    const v = I.V[vid]; const f = LM_FIG[v.landmark];
    items.push([v.y, `<image href="assets/figuren/${v.landmark}.png" x="${v.x + f.x}" y="${v.y + f.y}" width="${f.w}" height="${f.h}" preserveAspectRatio="none" class="fig" data-info="${vid}"/>`]);
  }
  const rh = I.H[s.robber];
  // Die Schatzkiste steht auf der Zahl und verdeckt sie
  items.push([rh.y + 1, `<image href="assets/figuren/schatztruhe.png" x="${rh.x - 205}" y="${rh.y - 215}" width="410" height="330" class="fig" pointer-events="none"/>`]);
  items.sort((p, q) => p[0] - q[0]);
  pcs = items.map((x) => x[1]).join('');
  $('#l-pieces').innerHTML = pcs;
  // Ziele
  let tg = '';
  const mine = localSeats();
  if (mine.includes(s.current) && s.phase !== 'gameover' && !(s.pending?.discard)) {
    const L = E.legal(s, s.current);
    const build = s.phase === 'setup' ? (L.settlements.length ? 'settlement' : 'road') : (s.freeRoads > 0 ? 'road' : app.ui.build);
    if (build === 'road') for (const eid of L.roads) { const e = I.E[eid], a = I.V[e.a], b = I.V[e.b]; tg += `<line class="etarget" x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" data-te="${eid}"/>`; }
    // Der Ring liegt genau auf dem Medaillon des Stadtteils (Kreismitte 43 Einheiten über der Kreuzung)
    const vt = (ids, kind, r) => ids.forEach((id) => { const v = I.V[id]; tg += `<circle class="target ${kind === 'landmark' ? 'lm' : ''}" cx="${v.x}" cy="${kind === 'landmark' ? v.y : v.y - 43}" r="${r}" data-tv="${id}" data-kind="${kind}"/>`; });
    if (build === 'settlement') vt(L.settlements, 'settlement', 178);
    if (build === 'city') vt(L.cities.map(Number), 'city', 190);
    if (build === 'landmark') vt(L.landmarks, 'landmark', 200);
    if (s.pending?.robber) for (const hid of L.hexes) { const h = I.H[hid]; tg += `<polygon class="htarget" points="${hexPts(h)}" data-th="${hid}"/>`; }
  }
  // vorgemerkter Platz in der Startaufstellung: Figur halb durchsichtig zeigen
  const T0 = app.ui.tent;
  if (T0 && s.phase === 'setup' && (T0.kind === 'road') === (s.setup.step !== 'settlement') && mine.includes(s.current)) {
    const col = pc(s.current);
    if (T0.kind === 'road') { const e = I.E[T0.id], a = I.V[e.a], b = I.V[e.b]; const W = PIECE.road; const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2; tg += `<image class="ghost" href="assets/pieces/road_${roadKind(a, b)}_${col}.png" x="${mx - W / 2}" y="${my - W / 2}" width="${W}" height="${W}" pointer-events="none"/>`; }
    else { const v = I.V[T0.id]; const W = PIECE.settlement; tg += `<image class="ghost" href="assets/pieces/settlement_${col}.png" x="${v.x - W / 2}" y="${v.y - 206}" width="${W}" height="${W}" pointer-events="none"/>`; }
  } else app.ui.tent = null;
  $('#l-targets').innerHTML = tg;
  app.ui.b3d?.sync(s);
  renderSide();
  renderYield();
}

// Spielfeldrand: Lager der Spieler (übrige Figuren, Sondertafeln), Kartenstapel, Wahrzeichen mit Belohnung
const FONT = `font-family="IM Fell English SC, Alegreya, serif"`;
function rewardText(L) { return L.reward.res ? E.RES.filter((r) => L.reward.res[r]).map((r) => E.RES_NAME[r]).join(' + ') : L.reward.road ? '1 Straße gratis' : L.reward.dev + (L.reward.dev > 1 ? ' Entwicklungskarten' : ' Entwicklungskarte'); }
function renderSide() {
  const s = app.state; const g = $('#l-side'); if (!g) return;
  const key = JSON.stringify([s.players.map((p) => [p.color, p.name, p.left, p.landmarks]), s.bank, s.deck.length, s.longest, s.army, s.landmarks]);
  if (g.dataset.key === key) return; g.dataset.key = key;
  const T = (x, y, txt, size, extra = '') => `<text x="${x}" y="${y}" ${FONT} font-size="${size}" fill="#3a2210" ${extra}>${esc(txt)}</text>`;
  const panel = (x, y, w, h, stroke = '#8b6a3e') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="60" fill="#f4e6c4" fill-opacity=".82" stroke="${stroke}" stroke-width="10"/>`;
  const tafel = (k, x, y, w = 300) => `<image href="${TAFEL[k]}" x="${x}" y="${y}" width="${w}" height="${w * 440 / 380}" data-tafel="${k}" class="side-tafel"/>`;
  let h = '';
  // Freie Sondertafeln unten links (dort ist neben dem Brett Platz, auch unter 8 Lagern)
  const L0 = SIDE.lager; const S0 = SIDE.tafeln;
  h += panel(S0.x, S0.y, 1550, 960) + T(S0.x + 80, S0.y + 130, 'Sondertafeln', 110);
  const slot = (k, x, holder, label) => holder == null ? tafel(k, x, S0.y + 190, 560)
    : `<rect x="${x}" y="${S0.y + 190}" width="560" height="648" rx="30" fill="none" stroke="#8b6a3e" stroke-width="6" stroke-dasharray="30 20"/>` + T(x + 280, S0.y + 470, label, 64, 'text-anchor="middle"') + T(x + 280, S0.y + 560, 'liegt bei ' + s.players[holder].name, 58, 'text-anchor="middle" opacity=".8"');
  h += slot('longest', S0.x + 120, s.longest, 'Handelsstraße') + slot('army', S0.x + 870, s.army, 'Piratenmacht');
  // Lager der Spieler
  s.players.forEach((p, i) => {
    const x = L0.x, y = L0.y + i * L0.h; const c = colorHex(p.color);
    h += `<g id="lager-${i}">${panel(x, y, L0.w, L0.h - 80, c)}<rect x="${x + 30}" y="${y + 30}" width="40" height="${L0.h - 140}" rx="20" fill="${c}"/>`;
    h += T(x + 110, y + 140, p.name, 100);
    const pcs = [['settlement', p.left.settlement, 300], ['city', p.left.city, 320], ['road', p.left.road, 300]];
    pcs.forEach(([k, n, W], j) => {
      const px = x + 80 + j * 270, py = y + 150;
      h += `<image href="assets/pieces/${k === 'road' ? 'road_u' : k}_${p.color}.png" x="${px}" y="${py + (k === 'city' ? -20 : 0)}" width="${W}" height="${W}" opacity="${n ? 1 : .25}"/>`;
      h += T(px + 150, py + 380, '× ' + n, 100, 'text-anchor="middle"');
    });
    // Sondertafeln liegen neben dem Rahmen des Spielers
    // gleiche Größe wie auf dem Sondertafel-Platz (560 breit, 648 hoch = Rahmenhöhe)
    if (s.longest === i) h += tafel('longest', x + L0.w + 40, y - 4, 553);
    if (s.army === i) h += tafel('army', x + L0.w + 40 + (s.longest === i ? 580 : 0), y - 4, 553);
    h += '</g>';
  });
  // Kartenstapel: Rohstoffe offen, Entwicklungen verdeckt
  const P0 = SIDE.piles;
  h += panel(P0.x - 80, P0.y - 260, 1780, 1500) + T(P0.x + 20, P0.y - 120, 'Vorrat', 110);
  E.RES.forEach((r, j) => {
    const x = P0.x + j * 330, y = P0.y; const n = s.bank[r];
    const depth = Math.min(4, Math.ceil(n / 4));
    for (let d = depth; d >= 1; d--) h += `<rect x="${x + d * 9}" y="${y - d * 9}" width="280" height="420" rx="20" fill="#e9dcc0" stroke="#7a5a35" stroke-width="4"/>`;
    h += `<g id="pile-${r}"><image href="${n ? CARD_RES(r) : 'assets/karten/rueckseite_rohstoff.png'}" x="${x}" y="${y}" width="280" height="420" opacity="${n ? 1 : .35}"/></g>`;
    h += T(x + 140, y + 520, String(n), 100, 'text-anchor="middle"');
  });
  {
    const x = P0.x, y = P0.y + 700; const n = s.deck.length; const depth = Math.min(5, Math.ceil(n / 6));
    for (let d = depth; d >= 1; d--) h += `<rect x="${x + d * 9}" y="${y - d * 9}" width="280" height="420" rx="20" fill="#5b5552" stroke="#2c2826" stroke-width="4"/>`;
    h += `<g id="pile-dev"><image href="assets/karten/rueckseite_entwicklung.png" x="${x}" y="${y}" width="280" height="420" opacity="${n ? 1 : .3}"/></g>`;
    h += T(x + 380, y + 170, 'Entwicklungskarten', 90) + T(x + 380, y + 290, n + ' im Stapel', 80, 'opacity=".8"');
  }
  // Wahrzeichen: Belohnung, ungebaute Figuren stehen auf ihrem Umriss
  const M0 = SIDE.lm; const I = E.idx(s);
  const lmV = s.board.vertices.filter((v) => v.kind === 'landmark');
  h += panel(M0.x - 80, M0.y - 250, 1780, lmV.length * M0.h / 2 + 330) + T(M0.x + 20, M0.y - 110, 'Wahrzeichen', 110);
  lmV.forEach((v, k) => {
    const L = E.LANDMARKS[v.landmark]; const f = LM_FIG[v.landmark]; const built = s.landmarks[v.id];
    const col = k % 2, row = Math.floor(k / 2); const x = M0.x + col * 840, y = M0.y + row * M0.h;
    // Umriss und Figur genau so zueinander wie auf dem Brett (Umriss-Maße aus tools/wahrzeichen/lmman.json), dann ins Feld eingepasst
    const u = LM_UMRISS[v.landmark]; const ux0 = u[0] - u[2] / 2, uy0 = u[1] - u[3] / 2;
    const bx0 = Math.min(ux0, f.x), by0 = Math.min(uy0, f.y), bx1 = Math.max(ux0 + u[2], f.x + f.w), by1 = Math.max(uy0 + u[3], f.y + f.h);
    const sc = Math.min(330 / (bx1 - bx0), 340 / (by1 - by0));
    const ox = x + 175 - (bx0 + bx1) / 2 * sc, oy = y + 190 - (by0 + by1) / 2 * sc; const cx = ox, cy = oy;
    h += `<g data-info="${v.id}" class="side-lm"><rect x="${x}" y="${y}" width="800" height="${M0.h - 30}" rx="30" fill="#fff8e6" fill-opacity=".55"/>`;
    // Umriss in Draufsicht, die Figur steht darauf (wie auf dem Brett: Bildrechteck relativ zur Umrissmitte)
    h += `<image href="assets/figuren/umriss_${v.landmark}.png" x="${ox + ux0 * sc}" y="${oy + uy0 * sc}" width="${u[2] * sc}" height="${u[3] * sc}" preserveAspectRatio="xMidYMid meet"/>`;
    if (built == null) h += `<image href="assets/figuren/${v.landmark}.png" x="${ox + f.x * sc}" y="${oy + f.y * sc}" width="${f.w * sc}" height="${f.h * sc}" preserveAspectRatio="none" class="fig"/>`;
    else h += `<circle cx="${cx}" cy="${cy}" r="46" fill="${colorHex(s.players[built].color)}" stroke="#fff" stroke-width="8"/>`;
    h += T(x + 360, y + 110, (L.name.replace('Museumsdorf Volksdorf', 'Museumsdorf').replace('Leuchtturm Wittenbergen', 'Leuchtturm').replace('Kirchwerder Wiesen', 'Kirchwerder W.').replace('Hamburger Hafen', 'Hafen')), 74, 'data-fit="420"');
    // Belohnung als Symbole: Rohstoffkarten, Straße oder Entwicklungskarte, dazu der Siegpunkt
    { let ix = x + 360; const card = (href) => { const t = `<image href="${href}" x="${ix}" y="${y + 135}" width="76" height="114"/>`; ix += 88; return t; };
      if (L.reward.res) for (const r of E.RES) for (let n = 0; n < (L.reward.res[r] || 0); n++) h += card(CARD_RES(r));
      if (L.reward.road) { h += `<image href="assets/icons/b_road.png" x="${ix - 20}" y="${y + 110}" width="150" height="150"/>`; ix += 130; }
      if (L.reward.dev) for (let n = 0; n < L.reward.dev; n++) h += card('assets/karten/rueckseite_entwicklung.png');
      h += `<image href="assets/sp.png" x="${ix + 4}" y="${y + 144}" width="96" height="96"/>`; }
    h += T(x + 360, y + 320, built == null ? 'noch frei' : 'gebaut: ' + s.players[built].name, 50, `fill="${built == null ? '#6b5236' : '#8e2a1f'}" data-fit="420"`);
    h += '</g>';
  });
  g.innerHTML = h;
  // zu lange Texte in ihre Spalte einpassen
  g.querySelectorAll('[data-fit]').forEach((t) => { const w = +t.dataset.fit; const n = t.textContent.length; if (n * +t.getAttribute('font-size') * 0.56 > w) { t.setAttribute('textLength', w); t.setAttribute('lengthAdjust', 'spacingAndGlyphs'); } });
}

// Was zuletzt verteilt wurde – bleibt bis zum nächsten Wurf sichtbar
function renderYield() {
  const s = app.state; const el = $('#yield'); if (!el) return;
  const y = s.lastYield;
  if (!y || s.phase === 'setup' || s.phase === 'startroll') { el.innerHTML = ''; return; }
  let body;
  if (y.roll === 7) body = '<span class="muted">Eine 7 – kein Ertrag, die Schatzkiste zieht um.</span>';
  else {
    const rows = (y.want || []).map((w, i) => { const c = E.RES.filter((k) => w[k]); return c.length ? `<div class="yrow"><span class="dot" style="background:${colorHex(s.players[i].color)}"></span><span class="yn">${esc(s.players[i].name)}</span> ${c.map((k) => `<span class="ccard cnum" style="background-image:url(${CARD_RES(k)})" title="${w[k]} ${E.RES_NAME[k]}">${w[k] > 1 ? `<span>${w[k]}</span>` : ''}</span>`).join('')}</div>` : ''; }).join('');
    body = rows || '<span class="muted">Niemand erhält etwas.</span>';
    if (y.hexes.includes(y.robbed)) body += '<div class="muted">Ein Feld war von der Schatzkiste blockiert.</div>';
  }
  // Neuer Wurf: Kasten aufklappen und nach ein paar Sekunden von selbst wieder einklappen
  if (app.ui.yieldSeq !== y.seq) {
    app.ui.yieldSeq = y.seq; app.ui.yieldOpen = true; clearTimeout(app.ui.yieldT);
    app.ui.yieldT = setTimeout(() => { if (app.ui.yieldSeq === y.seq && !app.ui.yieldPinned) { app.ui.yieldOpen = false; renderYield(); } }, 6000);
  }
  const key = y.seq + '|' + app.ui.yieldOpen;
  if (el.dataset.key === key) return; el.dataset.key = key;
  el.innerHTML = `<div class="yield ${app.ui.yieldOpen === false ? 'closed' : ''}"><div class="yh" id="ytoggle"><b>Wurf ${y.roll}</b><span>${app.ui.yieldOpen === false ? '▸' : '▾'}</span></div><div class="yb">${body}</div></div>`;
  $('#ytoggle').onclick = () => { app.ui.yieldOpen = app.ui.yieldOpen === false; app.ui.yieldPinned = app.ui.yieldOpen; renderYield(); };
  placeYield();
}
// Wurf-Kasten und Tauschangebot stehen beide oben auf dem Brett: Überdecken sie sich, rutscht der Wurf-Kasten unter das Angebot
function placeYield() {
  const y = $('#yield .yield'); const bn = $('#banner .banner'); if (!y) return;
  y.style.top = ''; y.style.maxHeight = ''; y.style.overflowY = ''; y.style.display = '';
  const box = $('#board').getBoundingClientRect();
  if (bn) {
    const a = y.getBoundingClientRect(), r = bn.getBoundingClientRect();
    if (r.width && r.left < a.right && r.right > a.left && r.top < a.bottom && r.bottom > a.top) y.style.top = Math.round(r.bottom - box.top + 6) + 'px';
  }
  // Auf kleinen Bildschirmen nicht über die Zoom-Knöpfe ragen (dann im Kasten scrollen)
  const z = $('#board .zoom-ctl'); if (!z) return;
  const a = y.getBoundingClientRect(), zr = z.getBoundingClientRect();
  if (zr.width && zr.left < a.right && zr.right > a.left && zr.top < a.bottom) {
    // kein Platz mehr (z. B. Handy quer mit Tauschangebot): Wurf-Kasten so lange ausblenden
    if (zr.top - a.top < 50) y.style.display = 'none';
    else { y.style.maxHeight = Math.round(zr.top - a.top - 6) + 'px'; y.style.overflowY = 'auto'; }
  }
}

function dieHTML(n, anim) {
  const P = { 1: [5], 2: [1, 9], 3: [1, 5, 9], 4: [1, 3, 7, 9], 5: [1, 3, 5, 7, 9], 6: [1, 3, 4, 6, 7, 9] }[n] || [];
  let h = ''; for (let i = 1; i <= 9; i++) h += P.includes(i) ? '<i></i>' : '<span></span>';
  return `<div class="die ${anim ? 'roll' : ''}">${h}</div>`;
}

function statusText() {
  const s = app.state; const p = s.players[s.current]; const nm = `<b>${esc(p.name)}</b>`;
  const mine = localSeats().includes(s.current);
  if (s.phase === 'gameover') return `${ICON('pokal')}${esc(s.players[s.winner].name)} hat gewonnen!`;
  if (s.phase === 'startroll') return `${nm} würfelt um den Start`;
  if (s.phase === 'setup') return `${nm} setzt ${s.setup.step === 'settlement' ? (s.setup.pos >= s.players.length ? 'die zweite Siedlung' : 'die erste Siedlung') : 'eine Straße'}`;
  if (s.pending?.discard) return `Karten abgeben: ${Object.keys(s.pending.discard).map((i) => esc(s.players[i].name)).join(', ')}`;
  if (s.pending?.robber) return `${nm} versetzt die Schatzkiste`;
  if (s.pending?.steal) return `${nm} raubt eine Karte`;
  if (s.phase === 'roll') return `${nm} ist am Zug${mine ? ' – würfeln' : ''}`;
  if (s.freeRoads) return `${nm} baut ${s.freeRoads} kostenlose Straße${s.freeRoads > 1 ? 'n' : ''}`;
  if (s.phase === 'sbp') return `Sonderbauphase: ${nm} darf bauen`;
  return `${nm} ist am Zug`;
}

function renderGame() {
  const s = app.state;
  if (!$('#game')) buildLayout();
  const mine = localSeats();
  const viewer = viewerSeat(); app.ui.viewer = viewer;
  const V = viewer != null ? s.players[viewer] : null;
  const isCur = viewer === s.current && mine.includes(s.current);
  if (!isCur || (s.phase !== 'main' && s.phase !== 'sbp')) app.ui.build = null;
  if (app.ui.lastCur !== s.current) {
    const first = app.ui.lastCur == null; const prevLocal = mine.includes(app.ui.lastCur); app.ui.lastCur = s.current;
    if (!first) requestAnimationFrame(() => app.ui.resetView?.());
    // Ton nur, wenn der Zug von außerhalb an dieses Gerät kommt (am gemeinsamen Gerät sieht man den Wechsel ohnehin)
    if (!first && mine.includes(s.current) && !prevLocal && ['roll', 'sbp', 'setup', 'startroll'].includes(s.phase)) yourTurnSignal();
  }
  keepAwake();

  // Kopfzeile
  $('#status').innerHTML = statusText();
  const diceSeq = s.log.length;
  const newRoll = s.dice && app.ui.diceShown !== JSON.stringify(s.dice) + s.turn;
  if (newRoll) { app.ui.diceShown = JSON.stringify(s.dice) + s.turn; }
  $('#dice').innerHTML = s.dice ? dieHTML(s.dice[0], newRoll) + dieHTML(s.dice[1], newRoll) : '';
  if (app.mode === 'client' || app.host) $('#status').insertAdjacentHTML('beforeend', ` <span class="net ${app.net}" title="Verbindung"></span>`);

  // Spielerliste
  const mineP = localSeats(); const compact = s.players.length >= 5;
  $('#players').innerHTML = s.players.map((p) => {
    const hc = p.res ? E.handSize(p) : p.handCount; const dc = p.dev ? p.dev.length : p.devCount;
    // Siegpunktkarten zählen nur in der eigenen Ansicht mit, die anderen sollen sie nicht sehen
    const vp = E.vpPublic(s, p.i) + (p.dev && p.i === viewer ? p.dev.filter((d) => d.type === 'sieg').length : 0);
    const devName = app.lobby.devices[p.device]?.name;
    const myBtn = mineP.length > 1 && mineP.includes(p.i) && p.res ? `<button class="btn small mybtn" data-my="${p.i}" title="Nur ${esc(p.name)} schaut"><span class="ccard" style="background-image:url(assets/karten/rueckseite_rohstoff.png)"></span><span class="mbt">Meine Karten</span></button>` : '';
    return `<div class="pcard ${p.i === s.current ? 'cur' : ''} ${compact ? 'compact' : ''}"><div class="nm"><span class="dot" style="background:${colorHex(p.color)}"></span><span class="pn">${esc(p.name)}</span>${s.longest === p.i ? `<span class="stf" title="Längste Handelsstraße +2" data-tafel="longest"><img src="${TAFEL.longest}" alt=""></span>` : ''}${s.army === p.i ? `<span class="stf" title="Größte Piratenmacht +2" data-tafel="army"><img src="${TAFEL.army}" alt=""></span>` : ''}<span class="vp" title="Siegpunkte">${vp}</span></div>
      <div class="stats"><span class="rc" title="Rohstoffkarten"><i class="mini rk"></i>${hc}</span><span title="Entwicklungskarten"><i class="mini ek"></i>${dc}</span><span title="Ausgespielte Piraten">${CHEST}${p.knights}</span><span title="Längste zusammenhängende Straße"><img class="stroad" src="assets/icons/b_road.png" alt="">${E.longestRoad(s, p.i)}</span><span class="slm" title="Gebaute Wahrzeichen"><img class="stroad" src="assets/icons/b_landmark.png" alt="">${p.landmarks || 0}</span></div>
      <div class="badges">${s.longest === p.i ? '<span class="badge tafel" data-tafel="longest"><img src="' + TAFEL.longest + '" alt="">Handelsstraße +2</span>' : ''}${s.army === p.i ? '<span class="badge tafel" data-tafel="army"><img src="' + TAFEL.army + '" alt="">Piratenmacht +2</span>' : ''}${p.landmarks ? `<span class="badge">${p.landmarks}× Wahrzeichen</span>` : ''}${p.device === 'bot' ? '<span class="badge off" style="background:#e9d9b4">' + ICON('roboter') + 'Computer</span>' : ''}${p.device !== DEV && p.device !== 'bot' && devName ? `<span class="badge off" style="background:#e9d9b4">${ICON('handy')}${esc(devName)}${app.lobby.devices[p.device]?.online === false ? ' (offline)' : ''}</span>` : ''}${myBtn}</div></div>`;
  }).join('') + `<div class="log" id="log">${s.log.slice(-14).reverse().map((l) => `<div>${logHTML(l.t, rollColor(l))}</div>`).join('')}</div>`;
  $('#players').querySelectorAll('[data-my]').forEach((b) => (b.onclick = () => myCards(+b.dataset.my)));

  $('#players').querySelectorAll('[data-tafel]').forEach((b) => (b.onclick = () => tafelDialog(b.dataset.tafel)));
  // Baukosten
  const cOpen = LS.get('svh-costs-open', innerWidth > 900 && innerHeight < innerWidth && innerHeight > 520);
  $('#costs').classList.toggle('closed', !cOpen); $('#game').classList.toggle('costs-closed', !cOpen);
  $('#costs').innerHTML = `<h3 id="costs-t" title="Ein- und ausklappen">Baukosten <span class="tog">${cOpen ? '▾' : '▸'}</span></h3>` + ['road', 'settlement', 'city', 'dev', 'landmark'].map((k) => `<div class="cost"><div class="cn">${BI(k)}${E.COST_NAME[k]}<small>${VP_FOR[k] ? `<span class="vpicon">+${VP_FOR[k]} SP</span>` : k === 'dev' ? `<i class="mini ek"></i>${s.deck.length}` : ''}</small></div><div class="cr">${resChips(E.COST[k])}</div></div>`).join('');
  $('#costs-t').onclick = () => { LS.set('svh-costs-open', !cOpen); renderGame(); };

  // Hand
  renderHand(viewer, isCur);
  renderBoard();
  renderBanner(viewer); placeYield();
  animateCards();
  notify();
  pendingDialogs(viewer);
  handover(viewer);
  showNewCards(viewer);
  showNews(viewer);
}

// Was haben die anderen gemacht? Ausgespielte Entwicklungskarten (und Raub) werden jeder Person einmal gezeigt:
// auf eigenen Geräten sofort, beim gemeinsamen Gerät nach der Übergabe am Anfang des eigenen Zuges – egal wie lange das her ist.
function showNews(viewer) {
  const s = app.state; if (viewer == null || $('#handover') || document.querySelector('.newcards') || document.querySelector('.news')) return;
  if (['startroll', 'setup'].includes(s.phase)) return;
  // Nur wenn mehrere Personen an diesem Gerät spielen; eigene Geräte sehen alles ohnehin sofort
  if (localSeats().length < 2) return;
  const ev = newsEvents(viewer, true);
  if (!ev.length) return;
  const item = (e) => newsItem(e, viewer, true);
  document.body.insertAdjacentHTML('beforeend', `<div class="news"><div class="nwbox"><h3>${localSeats().length > 1 ? 'Seit deinem letzten Zug, ' + esc(s.players[viewer].name) : 'Neu im Spiel'}</h3>${ev.slice(-8).map(item).join('')}<button class="btn primary">OK</button></div></div>`);
  const w = document.querySelector('.news');
  const close = () => { w.remove(); };
  w.querySelector('button').onclick = close; w.onclick = (e) => { if (e.target === w) close(); };
  // Geraubte Karte fliegt zu der Person, die sie geraubt hat
  w.querySelectorAll('[data-fly]').forEach((c, k) => setTimeout(() => {
    const from = rectOf(c); if (!from) return;
    // zu der Person, die geraubt hat (ihre Spielerkarte), sonst nach oben
    const th = rectOf(document.querySelectorAll('#players .pcard')[+c.dataset.thief]); const top = { left: innerWidth / 2 - 20, top: -40, width: 40, height: 60 };
    const to = th && th.top >= 0 && th.bottom <= innerHeight && th.left >= 0 && th.right <= innerWidth ? th : top;
    flyCard(CARD_RES(c.dataset.fly), from, to, 0); c.classList.add('gone');
  }, 700 + k * 300));
}

// Neuigkeiten für eine Person seit ihrem letzten Blick (mark: als gesehen merken)
function newsEvents(viewer, mark) {
  const s = app.state; const key = gameKey(s);
  const last = s.log.length ? s.log[s.log.length - 1].n : 0;
  const all = LS.get('svh-news', {}); if (all.key !== key) { all.key = key; all.seen = {}; for (const P of s.players) all.seen[P.i] = last; LS.set('svh-news', all); }
  const seen = all.seen[viewer] ?? 0;
  const ev = s.log.filter((e) => e.n > seen && e.ev && e.ev.p !== viewer && (e.ev.dev || (e.ev.steal && e.ev.v === viewer)));
  if (mark) { all.seen[viewer] = last; LS.set('svh-news', all); }
  return ev;
}
// Eine Neuigkeit als Zeile. big: mit großem Kartenbild (eigenes Fenster), sonst kompakt für den Übergabe-Bildschirm,
// dort bleibt die geraubte Rohstoffart verborgen (die anderen sehen den Bildschirm noch)
function newsItem(e, viewer, big) {
  const s = app.state; const x = e.ev; const name = (i) => esc(s.players[i]?.name || '?');
  if (x.steal) {
    const txt = `<b>${name(x.p)}</b> hat dir ${x.res && big ? `<b>1 ${E.RES_NAME[x.res]}</b>` : 'eine Rohstoffkarte'} geraubt.`;
    return big ? `<div class="nw">${x.res ? `<div class="nwc" data-fly="${x.res}" data-thief="${x.p}" style="background-image:url(${CARD_RES(x.res)})"></div>` : `<div class="nwc steal">${CHEST}</div>`}<div>${txt}</div></div>` : `<div class="ho-nw">${CHEST}<span>${txt}</span></div>`;
  }
  let t = `<b>${name(x.p)}</b> spielt <b>${E.DEV_NAME[x.dev]}</b>`;
  if (x.dev === 'ritter') t += ' und versetzt die Schatzkiste.';
  else if (x.dev === 'erfindung') t += ' und nimmt sich ' + resChips(x.res) + ' aus dem Vorrat.';
  else if (x.dev === 'strassenbau') t += ' und baut zwei Straßen.';
  else if (x.dev === 'monopol') { t += ' auf ' + E.RES_NAME[x.r] + ' und bekommt insgesamt ' + x.n + '.'; const mine = x.from?.[viewer]; if (mine) t += `<br>Du hast ${resChips({ [x.r]: mine })} abgegeben.`; else if (x.from) t += '<br>Du hattest keine.'; }
  return big ? `<div class="nw"><div class="nwc" style="background-image:url(${CARD_DEV(x.dev)})"></div><div>${t}</div></div>` : `<div class="ho-nw"><img class="ho-nwc" src="${CARD_DEV(x.dev)}" alt=""><span>${t}</span></div>`;
}

// Neue Karten groß zeigen und in die eigene Hand fliegen lassen:
// gezogene Entwicklungskarten sofort, Rohstoffe, die man zwischen den eigenen Zügen bekommen hat, beim Übergeben des Geräts
function handHidden() { const s = app.state; const mine = localSeats(); return !!(app.lobby.opts?.privacy && mine.length > 1 && !mine.includes(s.current)); }
function showNewCards(viewer) {
  const s = app.state; if (viewer == null || $('#handover')) return;
  const P = s.players[viewer]; if (!P.res) return;
  if (handHidden()) return; // verdeckte Hand: neue Karten erst zeigen, wenn die Person selbst schaut
  app.ui.seen = app.ui.seen || {}; const key = gameKey(s);
  const prev = app.ui.seen[viewer]; const cur = { key, res: { ...P.res }, dev: (P.dev || []).length };
  const switched = app.ui.lastShownViewer !== viewer; app.ui.lastShownViewer = viewer; app.ui.seen[viewer] = cur;
  if (!prev || prev.key !== key) return;
  const cards = [];
  if (cur.dev > prev.dev) for (const d of P.dev.slice(prev.dev)) cards.push({ img: CARD_DEV(d.type, viewer), big: true, t: E.DEV_NAME[d.type], to: 'dev', type: d.type });
  if (switched) for (const r of E.RES) for (let n = 0; n < Math.min(6, cur.res[r] - prev.res[r]); n++) cards.push({ img: CARD_RES(r), t: E.RES_NAME[r], to: r });
  if (!cards.length) return;
  document.querySelector('.newcards')?.remove();
  const resN = cards.filter((c) => !c.big).length;
  const title = cards.some((c) => c.big) && !resN ? `${esc(P.name)} zieht: ${cards.filter((c) => c.big).map((c) => c.t).join(', ')}` : `Neu für ${esc(P.name)}: ${cards.length} Karte${cards.length > 1 ? 'n' : ''}`;
  document.body.insertAdjacentHTML('beforeend', `<div class="newcards"><div class="t">${title}</div><div class="row">${cards.map((c, k) => `<div class="nc ${c.big ? 'big' : ''}" data-to="${c.to}" data-type="${c.type || ''}" style="background-image:url(${c.img});animation-delay:${k * 0.08}s"></div>`).join('')}</div></div>`);
  const w = document.querySelector('.newcards');
  const fly = () => {
    if (!w.isConnected || w.classList.contains('out')) return; w.classList.add('out'); app.ui.overlayTap = Date.now();
    w.querySelectorAll('.nc').forEach((el, k) => { const to = el.dataset.to; const t = (to === 'dev' ? (rectOf($(`#hand .dcard[data-dev="${el.dataset.type}"]`)) || handDevSlot()) : rectOf($(`#hand .rcard[data-r="${to}"]`))) || rectOf($('#hand .cards')) || rectOf($('#hand')); const r = el.getBoundingClientRect(); el.style.animation = 'none'; if (t) el.style.transform = `translate(${t.left + t.width / 2 - r.left - r.width / 2}px, ${t.top + t.height / 2 - r.top - r.height / 2}px) scale(.3)`; el.style.transition = `transform .7s cubic-bezier(.5,0,.7,1) ${k * 0.06}s, opacity .25s ${0.55 + k * 0.06}s`; el.style.opacity = '0'; });
    setTimeout(() => { w.remove(); if (app.state) showNews(viewer); }, 1300);
  };
  w.onclick = fly; setTimeout(fly, cards.some((c) => c.big) ? 1900 : 1500);
}

function renderHand(viewer, isCur) {
  const s = app.state; const h = $('#hand');
  if (viewer == null) { h.innerHTML = boardOnlyPanel(); return; }
  const P = s.players[viewer];
  // Sichtschutz: Ist jemand am Zug, der nicht an diesem Gerät sitzt (anderes Gerät oder Computer), liegen die Karten verdeckt
  const mineAll = localSeats();
  if (app.lobby.opts?.privacy && mineAll.length > 1 && !mineAll.includes(s.current) && !s.pending?.discard?.[viewer] && s.phase !== 'gameover' && s.phase !== 'startroll' && s.phase !== 'setup') {
    h.innerHTML = `<div class="who"><b>${esc(s.players[s.current].name)} ist am Zug</b><small>Eure Karten liegen verdeckt.</small></div><div class="cards hidden-hand">${mineAll.map((i) => `<button class="btn mycards" data-my="${i}"><span class="dot" style="background:${colorHex(s.players[i].color)}"></span>Karten von ${esc(s.players[i].name)}</button>`).join('')}</div>`;
    h.querySelectorAll('[data-my]').forEach((b) => (b.onclick = () => myCards(+b.dataset.my)));
    return;
  }
  const res = P.res || {};
  let html = `<div class="who"><b style="color:${colorHex(P.color)};text-shadow:0 0 2px #000">● ${esc(P.name)}</b><small>${E.handSize(P)} Karten · ${E.vpTotal(s, viewer)} SP</small></div>`;
  html += `<div class="cards">${E.RES.map((r) => `<div class="rcard face ${res[r] ? '' : 'zero'}" data-r="${r}" style="background-image:url(${CARD_RES(r)})" title="${E.RES_NAME[r]}"><span class="n">${res[r] || 0}</span></div>`).join('')}</div>`;
  const groups = {};
  for (const d of P.dev || []) { const k = d.type + (d.turn === s.turn ? '-neu' : ''); groups[k] = groups[k] || { type: d.type, neu: d.turn === s.turn, n: 0 }; groups[k].n++; }
  html += `<div class="devcards">${Object.values(groups).map((g) => `<div class="dcard face ${g.neu ? 'new' : ''}" data-dev="${g.type}" data-neu="${g.neu ? 1 : ''}" title="${E.DEV_NAME[g.type]}: ${E.DEV_TEXT[g.type]}" style="background-image:url(${CARD_DEV(g.type, viewer)})">${g.n > 1 ? `<span class="n">${g.n}</span>` : ''}</div>`).join('')}</div>`;
  // Aktionen
  let A = '';
  if (isCur && s.phase !== 'gameover') {
    const L = E.legal(s, viewer); const pend = !!s.pending;
    if (s.phase === 'startroll') A += `<button class="btn primary" data-a="startroll">${ICON('wuerfel')}Würfeln (Start)</button>`;
    else if (s.phase === 'setup' && app.ui.tent) A += `<button class="btn" data-a="tentno">↶ Anders wählen</button><button class="btn primary" data-a="tentok">✓ ${app.ui.tent.kind === 'road' ? 'Straße' : 'Siedlung'} bestätigen</button>`;
    else if (s.phase === 'setup') A += `<span class="muted" style="color:#f1e2bf;align-self:center">Tippe auf einen leuchtenden Platz.</span>`;
    else if (s.phase === 'roll' && !pend) A += `<button class="btn primary" data-a="roll">${ICON('wuerfel')}Würfeln</button>`;
    else if (s.phase === 'sbp' && !pend) {
      const bb = (k, lbl, ok) => `<button class="btn ${app.ui.build === k ? 'on' : ''} ${ok ? '' : 'off'}" data-b="${k}" ${ok ? '' : `data-why="${esc(whyNot(viewer, k))}"`}>${lbl}</button>`;
      A += `<span class="muted sbp-hint">Sonderbauphase: bauen oder Entwicklung kaufen, kein Handel.</span>`;
      A += bb('road', BI('road') + 'Straße', L.roads.length) + bb('settlement', BI('settlement') + 'Siedlung', L.settlements.length) + bb('city', BI('city') + 'Stadt', L.cities.length) + bb('landmark', BI('landmark') + 'Wahrzeichen', L.landmarks.length);
      const devOk2 = E.canAfford(s.players[viewer], E.COST.dev) && s.deck.length;
      A += `<button class="btn ${devOk2 ? '' : 'off'}" data-a="buydev" ${devOk2 ? '' : `data-why="${esc(whyNot(viewer, 'dev'))}"`}>${BI('dev')}Entwicklung</button>`;
      A += `<button class="btn primary" data-a="sbpdone">Fertig ➜</button>`;
    }
    else if (s.phase === 'main' && !pend) {
      if (s.freeRoads) A += `<button class="btn" data-a="skipfree">${BI('road')}Freie Straße auslassen</button>`;
      else {
        // Ausgegraute Knöpfe bleiben antippbar und erklären, warum es gerade nicht geht
        A += `<button class="btn" data-a="trade">⇄ Handeln</button>`;
        const bb = (k, lbl, ok) => `<button class="btn ${app.ui.build === k ? 'on' : ''} ${ok ? '' : 'off'}" data-b="${k}" ${ok ? '' : `data-why="${esc(whyNot(viewer, k))}"`}>${lbl}</button>`;
        A += bb('road', BI('road') + 'Straße', L.roads.length) + bb('settlement', BI('settlement') + 'Siedlung', L.settlements.length) + bb('city', BI('city') + 'Stadt', L.cities.length) + bb('landmark', BI('landmark') + 'Wahrzeichen', L.landmarks.length);
        const devOk = E.canAfford(s.players[viewer], E.COST.dev) && s.deck.length;
        A += `<button class="btn ${devOk ? '' : 'off'}" data-a="buydev" ${devOk ? '' : `data-why="${esc(whyNot(viewer, 'dev'))}"`}>${BI('dev')}Entwicklung</button>`;
        A += `<button class="btn primary" data-a="endturn">Zug beenden ➜</button>`;
      }
    }
    if (canUndo(viewer)) A = `<button class="btn undo" data-a="undo" title="Letzte Aktion zurücknehmen">↶ Rückgängig</button>` + A;
  }
  html += `<div class="actions">${A}</div>`;
  h.innerHTML = html;
  h.querySelectorAll('[data-a]').forEach((b) => (b.onclick = () => (tooFast() ? null : b.dataset.why ? toast(b.dataset.why, true) : handAction(b.dataset.a, viewer))));
  h.querySelectorAll('[data-b]').forEach((b) => (b.onclick = () => { if (tooFast()) return; if (b.dataset.why) return toast(b.dataset.why, true); app.ui.build = app.ui.build === b.dataset.b ? null : b.dataset.b; renderGame(); }));
  h.querySelectorAll('[data-dev]').forEach((b) => (b.onclick = () => devDialog(viewer, b.dataset.dev, !!b.dataset.neu)));
}

// Doppeltippen: Nach einem Tipp auf einen Knopf der Hand kurz keine weiteren annehmen. Sonst trifft der zweite Tipp
// den neuen Knopf an derselben Stelle (z. B. „Würfeln“, dann sofort „Zug beenden“).
function tooFast() { const t = Date.now(); if (t - (app.ui.handTap || 0) < 350) return true; app.ui.handTap = t; return false; }

// Gerät nur als Spielbrett: große Anzeige für Würfel und Ertrag statt einer Hand
function boardOnlyPanel() {
  const s = app.state; const y = s.lastYield; const d = s.dice;
  const cur = s.players[s.current];
  const gains = y && y.want ? Object.entries(y.want).filter(([, r]) => r && Object.values(r).some((n) => n > 0)).map(([i, r]) => `<span class="bo-g"><span class="dot" style="background:${colorHex(s.players[i].color)}"></span>${esc(s.players[i].name)} ${resChips(r)}</span>`).join('') : '';
  return `<div class="boardonly"><div class="bo-dice">${d ? d.map((n) => `<span class="bo-die">${n}</span>`).join('') + `<b>${d[0] + d[1]}</b>` : '<span class="muted">Noch nicht gewürfelt</span>'}</div>
    <div class="bo-info"><div class="bo-cur"><span class="dot" style="background:${colorHex(cur.color)}"></span>${statusText()}</div>${gains ? `<div class="bo-gains">${gains}</div>` : y && y.roll === 7 ? '<div class="bo-gains">Eine 7! Die Schatzkiste wandert.</div>' : ''}</div></div>`;
}

// „Meine Karten“: jede Person an diesem Gerät kann mit Sichtschutz in die eigenen Karten schauen
function myCards(seat, then) {
  const s = app.state; const P = s.players[seat]; if (!P?.res) return;
  const m = modal(`<h2>Karten von ${esc(P.name)}</h2><p>Nur ${esc(P.name)} sollte jetzt auf den Bildschirm schauen.</p><div class="foot"><button class="btn" data-close>Abbrechen</button><button class="btn primary" id="mc-show">Ich bin ${esc(P.name)} – zeigen</button></div>`, { kind: 'mycards' });
  $('#mc-show', m).onclick = () => {
    const dev = (P.dev || []);
    const m2 = modal(`<h2>Karten von ${esc(P.name)}</h2><div class="mc-row">${E.RES.map((r) => `<div class="tcard ${P.res[r] ? '' : 'off'}" style="background-image:url(${CARD_RES(r)})"><span class="n">${P.res[r]}</span></div>`).join('')}</div>
      ${dev.length ? `<div class="mc-row">${dev.map((d) => `<div class="tcard dev" style="background-image:url(${CARD_DEV(d.type, seat)})"></div>`).join('')}</div>` : '<p class="muted">Keine Entwicklungskarten.</p>'}
      <div id="mc-extra"></div><div class="foot"><button class="btn primary" data-close>Verdecken</button></div>`, { kind: 'mycards', wide: true });
    if (then) then(m2);
  };
}

// „Du bist dran“: kurzer Ton und ein blinkender Rand, wenn ein Spieler dieses Geräts an die Reihe kommt
let audioCtx = null;
function yourTurnSignal() {
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    const t = audioCtx.currentTime; const o = audioCtx.createOscillator(); const g = audioCtx.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(660, t); o.frequency.setValueAtTime(880, t + 0.12);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.25, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.35);
    o.connect(g).connect(audioCtx.destination); o.start(t); o.stop(t + 0.4);
  } catch (_) {}
  document.body.classList.remove('yourturn'); void document.body.offsetWidth; document.body.classList.add('yourturn');
  setTimeout(() => document.body.classList.remove('yourturn'), 2600);
}
addEventListener('pointerdown', () => { try { if (audioCtx?.state === 'suspended') audioCtx.resume(); else if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)(); } catch (_) {} }, { once: true });

// Bildschirm wach halten, solange ein Spiel läuft
let wakeLock = null;
let wakeBusy = false; // keine zweite Anfrage, solange die erste noch läuft (sonst bleiben Sperren übrig)
async function keepAwake() {
  if (wakeBusy) return;
  const want = !!app.state && app.state.phase !== 'gameover' && !document.hidden;
  wakeBusy = true;
  try {
    if (want && !wakeLock && 'wakeLock' in navigator) { wakeLock = await navigator.wakeLock.request('screen'); wakeLock.addEventListener('release', () => { wakeLock = null; }); }
    else if (!want && wakeLock) { await wakeLock.release(); wakeLock = null; }
  } catch (_) { wakeLock = null; }
  wakeBusy = false;
}
document.addEventListener('visibilitychange', keepAwake);

// Warum ist ein Knopf ausgegraut?
function whyNot(seat, k) {
  const s = app.state; const P = s.players[seat];
  const miss = (cost) => E.RES.filter((r) => (P.res[r] || 0) < (cost[r] || 0)).map((r) => `${cost[r] - (P.res[r] || 0)} ${E.RES_NAME[r]}`).join(', ');
  if (k === 'dev') return !s.deck.length ? 'Der Stapel mit Entwicklungskarten ist leer.' : 'Dir fehlt: ' + miss(E.COST.dev) + '.';
  if (k === 'road') { if (P.left.road <= 0) return 'Du hast alle ' + E.LIMITS.road + ' Straßen verbaut.'; if (!E.canAfford(P, E.COST.road)) return 'Dir fehlt: ' + miss(E.COST.road) + '.'; return 'Es gibt keinen freien Weg, der an deine Straßen oder Gebäude anschließt.'; }
  if (k === 'settlement') { if (P.left.settlement <= 0) return 'Alle ' + E.LIMITS.settlement + ' Siedlungen stehen schon auf dem Brett. Baue eine davon zur Stadt aus, dann wird eine Siedlung wieder frei.'; if (!E.canAfford(P, E.COST.settlement)) return 'Dir fehlt: ' + miss(E.COST.settlement) + '.'; return 'Kein freier Stadtteil liegt an deinen Straßen. Baue zuerst eine Straße zu einem freien Stadtteil.'; }
  if (k === 'city') { if (P.left.city <= 0) return 'Du hast alle ' + E.LIMITS.city + ' Städte gebaut.'; if (!E.canAfford(P, E.COST.city)) return 'Dir fehlt: ' + miss(E.COST.city) + '.'; return 'Du hast keine Siedlung, die du zur Stadt ausbauen kannst.'; }
  if (k === 'landmark') { if (!E.canAfford(P, E.COST.landmark)) return 'Dir fehlt: ' + miss(E.COST.landmark) + '.'; return 'Kein freies Wahrzeichen liegt an deinen Straßen. Baue zuerst eine Straße dorthin.'; }
  return '';
}

function handAction(a, seat) {
  const s = app.state;
  if (a === 'trade') return tradeDialog(seat);
  if (a === 'undo') return doUndo(seat);
  if (a === 'tentok') { const t = app.ui.tent; app.ui.tent = null; if (t) act(seat, { type: 'place', kind: t.kind, id: t.id }); return renderGame(); }
  if (a === 'tentno') { app.ui.tent = null; return renderGame(); }
  if ((a === 'roll' || a === 'startroll') && s.realDice) return diceDialog(seat, a);
  if (a === 'endturn' || a === 'sbpdone') app.ui.build = null;
  act(seat, { type: a });
}

function renderBanner(viewer) {
  const s = app.state; const b = $('#banner'); const hint = $('#hint');
  const mine = localSeats();
  // Hinweis
  let ht = '';
  if (mine.includes(s.current)) {
    if (s.phase === 'setup' && app.ui.tent) ht = '✓ Platz vorgemerkt: unten bestätigen oder einen anderen Platz antippen';
    else if (s.phase === 'setup') ht = s.setup.step === 'settlement' ? BI('settlement') + `Wähle einen Stadtteil für deine ${s.setup.pos >= s.players.length ? 'zweite' : 'erste'} Siedlung` : BI('road') + `Lege eine Straße an deine ${s.setup.pos >= s.players.length ? 'zweite' : 'erste'} Siedlung`;
    else if (s.pending?.robber && !s.pending.discard) ht = CHEST + 'Tippe auf ein Feld, um die Schatzkiste zu versetzen';
    else if (s.freeRoads) ht = BI('road') + `Baue ${s.freeRoads} kostenlose Straße${s.freeRoads > 1 ? 'n' : ''}`;
    else if (app.ui.build) ht = BI(app.ui.build) + { road: 'Tippe auf einen leuchtenden Weg', settlement: 'Tippe auf einen leuchtenden Stadtteil', city: 'Tippe auf eine deiner Siedlungen', landmark: 'Tippe auf ein leuchtendes Wahrzeichen' }[app.ui.build];
  }
  if (s.pending?.discard) { const w = Object.keys(s.pending.discard).filter((i) => !mine.includes(+i)); if (w.length) ht = 'Warte auf ' + esc(w.map((i) => s.players[i].name).join(', ')) + ' (Karten abgeben)'; }
  hint.style.display = ht ? '' : 'none'; hint.innerHTML = ht;
  // Handelsangebot
  const t = s.trade;
  if (!t) { b.innerHTML = ''; return; }
  const from = s.players[t.from];
  const desc = (r) => `<span class="bcards">${resChips(r)}</span>`;
  let btns = '';
  const acc = t.accepted || []; const cnt = t.counters || {};
  if (mine.includes(t.from)) {
    // Anbieter wählt aus den Zusagen und Gegenangeboten
    for (const k of acc) btns += `<button class="btn small primary" data-tr="conf" data-i="${k}">Tauschen mit ${esc(s.players[k].name)}</button>`;
    for (const k of Object.keys(cnt)) btns += `<button class="btn small primary" data-tr="confc" data-i="${k}">Gegenangebot von ${esc(s.players[k].name)} annehmen: gibt ${desc(cnt[k].give)} für ${desc(cnt[k].get)}</button>`;
    btns += `<button class="btn small" data-tr="withdraw">Angebot zurückziehen</button>`;
  }
  const shared = mine.length > 1;
  for (const i of mine) {
    if (i === t.from) continue;
    if (t.to != null && t.to !== i) continue;
    if (t.declined.includes(i) || acc.includes(i) || cnt[i]) continue;
    // Gemeinsames Gerät: die Person am Zug wählt direkt, mit wem sie tauscht; nur diese Person schaut kurz und bestätigt
    if (shared && mine.includes(t.from)) btns += `<button class="btn small" data-tr="check" data-i="${i}">${esc(s.players[i].name)}</button>`;
    else if (shared) btns += `<button class="btn small" data-tr="check" data-i="${i}">Angebot prüfen (${esc(s.players[i].name)})</button>`;
    else {
      const lack = E.RES.filter((k) => (t.get[k] || 0) > (s.players[i].res?.[k] ?? 99));
      btns += `<button class="btn small primary ${lack.length ? 'off' : ''}" data-tr="acc" data-i="${i}" ${lack.length ? `data-why="${esc('Du hast nicht genug ' + lack.map((k) => E.RES_NAME[k]).join(' und ') + '.')}"` : ''}>Annehmen</button><button class="btn small" data-tr="ctr" data-i="${i}">Gegenangebot</button><button class="btn small" data-tr="dec" data-i="${i}">Ablehnen</button>`;
    }
  }
  const nm = (l) => l.map((k) => esc(s.players[k].name)).join(', ');
  if (shared && mine.includes(t.from) && btns.includes('data-tr="check"')) btns = btns.replace('<button class="btn small" data-tr="check"', '<span class="muted">Tauschen mit:</span> <button class="btn small" data-tr="check"');
  b.innerHTML = `<div class="banner"><b>${esc(from.name)}</b> bietet <b>${desc(t.give)}</b> und möchte <b>${desc(t.get)}</b>${t.to != null ? ' von ' + esc(s.players[t.to].name) : ''}.
    ${acc.length ? `<div class="muted">Würden tauschen: ${nm(acc)}</div>` : ''}${Object.keys(cnt).length ? `<div class="muted">Gegenangebot: ${nm(Object.keys(cnt).map(Number))}</div>` : ''}${t.declined.length ? `<div class="muted">Abgelehnt: ${nm(t.declined)}</div>` : ''}<div class="row">${btns}</div></div>`;
  b.querySelectorAll('[data-tr]').forEach((x) => (x.onclick = () => {
    if (x.dataset.why) return toast(x.dataset.why, true);
    const k = x.dataset.tr; const who = +x.dataset.i;
    if (k === 'withdraw') act(t.from, { type: 'decline' });
    else if (k === 'conf') act(t.from, { type: 'confirm', with: who });
    else if (k === 'confc') act(t.from, { type: 'confirm', with: who, counter: true });
    else if (k === 'ctr') counterDialog(who);
    else if (k === 'check') myCards(who, (m) => {
      const lack = E.RES.filter((r) => (t.get[r] || 0) > (s.players[who].res?.[r] ?? 0));
      $('#mc-extra', m).innerHTML = `<p><b>${esc(s.players[who].name)}</b>, ${mine.includes(t.from) ? 'möchtest du tauschen?' : 'hier ist das Angebot.'} <b>${esc(from.name)}</b> bietet ${desc(t.give)} und möchte ${desc(t.get)}.</p>${lack.length ? `<p class="muted">Dafür fehlt dir ${lack.map((r) => E.RES_NAME[r]).join(' und ')}.</p>` : ''}
        <div class="row">${lack.length ? '' : `<button class="btn primary" id="mc-acc">${mine.includes(t.from) ? 'Tauschen' : 'Annehmen'}</button>`}<button class="btn" id="mc-ctr">Gegenangebot</button><button class="btn" id="mc-dec">Ablehnen</button></div>`;
      if ($('#mc-acc', m)) $('#mc-acc', m).onclick = () => { closeModal(); act(who, { type: 'accept' }); if (mine.includes(t.from)) act(t.from, { type: 'confirm', with: who }); };
      $('#mc-dec', m).onclick = () => { closeModal(); act(who, { type: 'decline' }); };
      $('#mc-ctr', m).onclick = () => counterDialog(who);
    });
    else act(who, { type: k === 'acc' ? 'accept' : 'decline' });
  }));
}

function counterDialog(seat) {
  const s = app.state; const t = s.trade; const P = s.players[seat]; if (!t || !P?.res) return;
  const m = modal(`<h2>Gegenangebot an ${esc(s.players[t.from].name)}</h2><h3>Ich gebe</h3><div id="cg"></div><h3 style="margin-top:10px">Ich möchte</h3><div id="cr"></div>
    <div class="foot"><button class="btn" data-close>Abbrechen</button><button class="btn primary" id="cgo" disabled>Gegenangebot machen</button></div>`, { kind: 'trade' });
  let g, r; const upd = () => { $('#cgo', m).disabled = !(g && r && sumR(g) && sumR(r)); };
  g = stepperPicker($('#cg', m), P.res, upd, t.get); r = stepperPicker($('#cr', m), null, upd, t.give);
  $('#cgo', m).onclick = () => { closeModal(); act(seat, { type: 'counter', give: { ...g }, get: { ...r } }); };
}

// Farbe der Person, die gewürfelt hat (für den Würfel im Spielverlauf)
function rollColor(l) { const p = l.p != null ? app.state?.players[l.p] : null; return p ? colorHex(p.color) : null; }
// Live-Meldung: gebaute Figur als 3D-Bild in der Spielerfarbe statt des Wortes, Wahrzeichen mit Namen und Figur (seit 1.0.39)
function notifyHTML(l) {
  let h = logHTML(l.t, rollColor(l)); const p = l.p != null ? app.state?.players[l.p] : null; if (!p) return h;
  const fig = (src, alt, cls = '') => `<img class="tfig ${cls}" src="${src}" alt="${alt}" title="${alt}">`;
  const bw = (w) => new RegExp(`<span class="bword">[^]*?${w}</span>`);
  if (/gründet eine Siedlung/.test(l.t)) return h.replace(new RegExp('eine ' + bw('Siedlung').source), fig(`assets/pieces/settlement_${p.color}.png`, 'Siedlung'));
  if (/zur Stadt aus/.test(l.t)) return h.replace(bw('Stadt'), fig(`assets/pieces/city_${p.color}.png`, 'Stadt'));
  if (/baut eine Straße/.test(l.t)) return h.replace(new RegExp('eine ' + bw('Straße').source), fig(`assets/pieces/road_u_${p.color}.png`, 'Straße'));
  const lm = /errichtet (.+?) und erhält/.exec(l.t); const key = lm && Object.keys(E.LANDMARKS).find((k) => E.LANDMARKS[k].name === lm[1]);
  if (key) return `<span class="trow">${fig(`assets/figuren/${key}.png`, lm[1], 'lm')}<span>${h.replace('errichtet ' + esc(lm[1]), `errichtet <b>${esc(lm[1])}</b>`)}</span></span>`;
  return h;
}
function notify() {
  const s = app.state; const mine = localSeats();
  if (!app.ui.stealInit) { app.ui.stealInit = true; app.ui.lastSteal = s.lastSteal?.seq || 0; }
  const lastN = s.log.length ? s.log[s.log.length - 1].n : 0;
  if (app.ui.logGame !== gameKey(s) || app.ui.lastLogN == null || app.ui.lastLogN > lastN) { app.ui.lastLogN = lastN; app.ui.logGame = gameKey(s); }
  const fresh = s.log.filter((l) => l.n > app.ui.lastLogN); app.ui.lastLogN = lastN;
  const lastRoll = fresh.map((l) => /würfelt (\d+)\./.exec(l.t)).filter(Boolean).pop(); if (lastRoll && s.phase !== 'startroll') sayRoll(+lastRoll[1]);
  // Bauen auf einem anderen Gerät (oder vom Computer) wird kurz gemeldet, damit alle mitbekommen, was entsteht
  const fremd = (l) => l.p != null && !mine.includes(l.p) && /baut eine Straße|gründet eine Siedlung|zur Stadt aus/.test(l.t) && s.phase !== 'setup';
  if (s.phase !== 'gameover') for (const l of fresh.slice(-3)) if (/^Eine 7|errichtet|gewinnt|Längste|Piratenmacht|Monopol|Nicht genug|spielt|Boberger Dünen und erhält|tauscht mit/.test(l.t) || fremd(l)) toast(notifyHTML(l), false, true);
  const st = s.lastSteal;
  if (st && st.seq !== app.ui.lastSteal) {
    app.ui.lastSteal = st.seq;
    if (app.ui.stealInit && st.victim != null) stealFlip(st);
  }
}

// Karten fliegen zwischen Vorrat und Spielern hin und her
function rectOf(el) { const r = el?.getBoundingClientRect(); return r && r.width ? r : null; }
function handDevSlot() { const d = document.querySelectorAll('#hand .devcards .dcard'); return rectOf(d[d.length - 1]) || rectOf($('#hand .devcards')) || rectOf($('#hand .cards')); }
function flyCard(img, from, to, delay, back) {
  const W = 46, H = 69;
  if (document.querySelector('#handover, .handover')) return; // nicht über dem Sichtschutz
  const el = document.createElement('div'); el.className = 'flycard';
  el.style.backgroundImage = `url(${back || img})`;
  const sx = from.left + from.width / 2 - W / 2, sy = from.top + from.height / 2 - H / 2;
  const tx = to.left + to.width / 2 - W / 2, ty = to.top + to.height / 2 - H / 2;
  el.style.transform = `translate(${sx}px,${sy}px) scale(.8)`;
  document.body.appendChild(el);
  setTimeout(() => { el.style.transform = `translate(${tx}px,${ty}px) scale(1)`; el.style.opacity = '.95'; }, 30 + delay);
  setTimeout(() => { el.style.opacity = '0'; }, 750 + delay);
  setTimeout(() => el.remove(), 1100 + delay);
}
function animateCards() {
  const s = app.state; const snap = { game: gameKey(s), bank: { ...s.bank }, deck: s.deck.length, p: s.players.map((p) => ({ res: p.res ? { ...p.res } : null, hc: p.res ? E.handSize(p) : p.handCount, dc: p.dev ? p.dev.length : p.devCount })) };
  const prev = app.ui.animSnap; app.ui.animSnap = snap;
  if (!prev || prev.game !== snap.game || document.hidden || $('#handover')) return;
  const box = rectOf($('#board')); if (!box) return;
  const clampR = (r) => { if (!r) return { left: box.right - 60, top: box.top + 20, width: 40, height: 60 }; const cx = Math.min(Math.max(r.left + r.width / 2, box.left + 20), box.right - 20), cy = Math.min(Math.max(r.top + r.height / 2, box.top + 20), box.bottom - 20); return { left: cx - 20, top: cy - 30, width: 40, height: 60 }; };
  const target = (i, r) => (i === app.ui.viewer ? (r === 'dev' ? handDevSlot() : r ? rectOf($(`#hand .rcard[data-r="${r}"]`)) : null) || rectOf($('#hand .cards')) : null) || rectOf(document.querySelectorAll('#players .pcard')[i]);
  let delay = 0; const step = () => (delay = Math.min(delay + 90, 900));
  for (const r of E.RES) {
    const pile = clampR(rectOf($('#pile-' + r)));
    s.players.forEach((p, i) => {
      const a = prev.p[i], b = snap.p[i]; const t = target(i, r); if (!t) return;
      const d = a.res && b.res ? b.res[r] - a.res[r] : 0;
      if (!d) return;
      // nur Bewegungen mit dem Vorrat (Rauben zeigt eine eigene Animation)
      if (Math.sign(prev.bank[r] - snap.bank[r]) !== Math.sign(d)) return;
      for (let k = 0; k < Math.min(Math.abs(d), 4); k++) { if (d > 0) flyCard(CARD_RES(r), pile, t, step()); else flyCard(CARD_RES(r), t, pile, step()); }
    });
  }
  // Verdeckte Mitspieler: nur die Kartenzahl ist bekannt
  const bankOut = E.RES.reduce((a, r) => a + Math.max(0, prev.bank[r] - snap.bank[r]), 0);
  if (bankOut) s.players.forEach((p, i) => { const a = prev.p[i], b = snap.p[i]; if (a.res || b.res) return; const d = b.hc - a.hc; if (d > 0) { const t = target(i); if (t) for (let k = 0; k < Math.min(d, 4); k++) flyCard(null, clampR(rectOf($('#pile-holz'))), t, step(), 'assets/karten/rueckseite_rohstoff.png'); } });
  // Entwicklungskarte gezogen
  if (snap.deck < prev.deck) s.players.forEach((p, i) => { if (snap.p[i].dc > prev.p[i].dc) { const t = target(i, 'dev'); if (t) flyCard(null, clampR(rectOf($('#pile-dev'))), t, step(), 'assets/karten/rueckseite_entwicklung.png'); } });
}

// Geraubte Karte wird umgedreht
function stealFlip(st) {
  const s = app.state; const mine = localSeats();
  if ($('#handover')) return; // nicht über dem Sichtschutz zeigen
  // Eigenes Gerät: Räuber und Opfer sehen die Karte. Gemeinsames Gerät: nur wenn gerade der Räuber das Gerät hat (seine Hand ist aufgedeckt)
  const known = st.res && (mine.length <= 1 ? (mine.includes(st.thief) || mine.includes(st.victim)) : mine.includes(st.thief) && (!app.lobby.opts?.privacy || app.ui.revealed === st.thief));
  document.querySelector('.flipwrap')?.remove();
  const who = `${esc(s.players[st.thief].name)} raubt ${esc(s.players[st.victim].name)}`;
  document.body.insertAdjacentHTML('beforeend', `<div class="flipwrap"><div class="flip ${known ? '' : 'hidden'}"><div class="fb" style="--c:${colorHex(s.players[st.victim].color)}"></div><div class="ff" style="background-image:url(${known ? CARD_RES(st.res) : ''})"></div></div><div class="fliptxt">${who}${known ? ' 1 ' + E.RES_NAME[st.res] : ' eine Karte'}</div></div>`);
  const w = document.querySelector('.flipwrap'); const f = w.querySelector('.flip');
  // Die gezogene Karte fliegt von ihrem Platz ruhig in die Mitte und dreht sich dann einmal um (ohne Wackeln)
  const from = app.ui.stealFrom; app.ui.stealFrom = null;
  if (from && Date.now() - from.t < 3000) { const c = f.getBoundingClientRect(); const sc = from.r.width / c.width; f.style.transition = 'none'; f.style.transform = `translate(${from.r.left + from.r.width / 2 - (c.left + c.width / 2)}px, ${from.r.top + from.r.height / 2 - (c.top + c.height / 2)}px) scale(${sc})`; }
  requestAnimationFrame(() => setTimeout(() => { f.style.transition = ''; f.style.transform = ''; w.classList.add('go'); }, 40));
  if (known) setTimeout(() => w.classList.add('turn'), 560);
  setTimeout(() => w.classList.add('out'), 2600); setTimeout(() => w.remove(), 3000);
}

// Welche Zahlen seit dem letzten eigenen Wurf gefallen sind (für das gemeinsame Gerät)
// Helle Spielerfarben (z. B. Weiß) brauchen dunkle Schrift
function isLight(hex) { const m = /^#?([0-9a-f]{6})$/i.exec(hex || ''); if (!m) return false; const v = parseInt(m[1], 16); return (0.299 * (v >> 16) + 0.587 * ((v >> 8) & 255) + 0.114 * (v & 255)) > 170; }
function rollsSince(viewer) {
  const s = app.state; const out = [];
  for (let k = s.log.length - 1; k >= 0; k--) {
    const e = s.log[k]; const m = /würfelt (\d+)\./.exec(e.t); if (!m) continue;
    if (e.p === viewer) break; out.unshift({ n: +m[1], p: e.p });
  }
  if (!out.length) return '';
  return `<div class="rolls"><div class="muted">Seit deinem letzten Wurf gewürfelt</div>${out.slice(-10).map((r) => { const c = colorHex(s.players[r.p]?.color); return `<span class="rollchip ${r.n === 7 ? 'seven' : ''} ${isLight(c) ? 'light' : ''}" style="--pc:${c}" title="${esc(s.players[r.p]?.name || '')}"><span class="dot" style="background:${c}"></span>${r.n}</span>`; }).join('')}</div>`;
}
// Würfelzahl ansagen (Sprachausgabe des Geräts)
function sayRoll(n) {
  try {
    if (!LS.get('svh-voice', true) || !('speechSynthesis' in window)) return;
    const u = new SpeechSynthesisUtterance(n === 7 ? 'Sieben! Die Schatzkiste wandert.' : String(n)); u.lang = 'de-DE'; u.rate = 1;
    speechSynthesis.cancel(); speechSynthesis.speak(u);
  } catch (_) {}
}

// Gerät weitergeben (mehrere Personen an einem Gerät)
function handover(viewer) {
  const s = app.state; const mine = localSeats();
  const ov = $('#handover');
  const need = app.lobby.opts?.privacy && mine.length > 1 && viewer != null && !['startroll', 'setup', 'gameover'].includes(s.phase) && app.ui.revealed !== viewer;
  if (!need) { if (ov) ov.remove(); return; }
  if (ov && ov.dataset.seat === String(viewer)) return;
  if (ov) ov.remove();
  // Fenster der vorigen Person (Neuigkeiten, neue Karten) gehören nicht über den Sichtschutz
  document.querySelectorAll('.news, .newcards').forEach((e) => e.remove());
  const P = s.players[viewer];
  const why = s.pending?.discard?.[viewer] ? 'muss Karten abgeben' : s.phase === 'sbp' ? 'darf in der Sonderbauphase bauen' : 'ist am Zug';
  const rolls = rollsSince(viewer);
  // Was seit dem letzten Zug dazukam: neue Rohstoffe (sind ohnehin öffentlich) und Neuigkeiten
  const prev = app.ui.seen?.[viewer]; const gain = {};
  if (prev && prev.key === gameKey(s) && P.res) for (const r of E.RES) if (P.res[r] > prev.res[r]) gain[r] = P.res[r] - prev.res[r];
  const ev = newsEvents(viewer, false).slice(-5);
  const news = Object.keys(gain).length || ev.length ? `<div class="ho-news"><div class="muted">Seit deinem letzten Zug</div>${Object.keys(gain).length ? `<div class="ho-nw ho-gain"><span>Neu für dich:</span> ${resChips(gain)}</div>` : ''}${ev.map((e) => newsItem(e, viewer, false)).join('')}</div>` : '';
  // Sichtschutz im Stil des Spiels: Pergament-Karte auf Holz, Wappen in Spielerfarbe, gewürfelte Zahlen als Würfel
  const kind = s.pending?.discard?.[viewer] ? 'Karten abgeben' : s.phase === 'sbp' ? 'Sonderbauphase' : 'Dein Zug';
  document.body.insertAdjacentHTML('beforeend', `<div class="handover" id="handover" data-seat="${viewer}"><div class="ho-card" style="--pc:${colorHex(P.color)}">
    <img class="ho-logo" src="assets/logo.png" alt="">
    <div class="ho-label">Gerät weitergeben an</div>
    <div class="ho-crest"><img src="assets/icons/b_settlement.png" alt=""></div>
    <h1>${esc(P.name)}</h1>
    <div class="ho-why">${why[0].toUpperCase() + why.slice(1)}.</div>
    ${rolls}
    ${news}
    <button class="btn primary ho-btn">${ICON('karten')}Meine Karten zeigen</button>
    <div class="ho-hint">${kind} · Die anderen schauen bitte kurz weg.</div>
  </div></div>`);
  $('#handover .ho-btn').onclick = () => {
    // alles Gezeigte gilt als gesehen: danach kommt kein weiteres Fenster mit neuen Karten oder Neuigkeiten
    newsEvents(viewer, true); app.ui.seen = app.ui.seen || {};
    if (P.res) app.ui.seen[viewer] = { key: gameKey(s), res: { ...P.res }, dev: (P.dev || []).length }; app.ui.lastShownViewer = viewer;
    app.ui.revealed = viewer; app.ui.handTap = app.ui.overlayTap = Date.now(); $('#handover').remove(); renderGame();
  };
}

// ---------- Dialoge ----------
export function modal(html, opts = {}) {
  try { document.activeElement?.blur?.(); } catch (_) {}
  const root = $('#modal-root');
  root.innerHTML = `<div class="modal-bg"><div class="modal ${opts.wide ? 'wide' : ''}">${opts.noClose ? '' : '<div class="xbar"><button class="btn ghost x" data-close aria-label="Schließen">✕</button></div>'}${html}</div></div>`;
  root.dataset.kind = opts.kind || '';
  root.querySelectorAll('[data-close]').forEach((b) => (b.onclick = closeModal));
  if (!opts.noClose) $('.modal-bg', root).onclick = (e) => { if (e.target.classList.contains('modal-bg')) closeModal(); };
  return $('.modal', root);
}
export function closeModal() { const r = $('#modal-root'); r.innerHTML = ''; r.dataset.kind = ''; }

function stepperPicker(el, max, onChange, init = {}, limitMsg) {
  const val = Object.fromEntries(E.RES.map((r) => [r, init[r] || 0]));
  el.innerHTML = `<div class="picker">${E.RES.map((r) => `<div class="pick ${max && max[r] === 0 ? 'off' : ''}"><div class="tcard" style="background-image:url(${CARD_RES(r)})">${max && max[r] != null && !limitMsg ? `<span class="n">${max[r]}</span>` : ''}</div>
    <div class="stepper"><button data-m="${r}">−</button><b data-v="${r}">0</b><button data-p="${r}">+</button></div></div>`).join('')}</div>`;
  // Kartenzahl über der Karte zeigt live, was nach der Auswahl noch übrig bleibt
  const upd = () => { E.RES.forEach((r) => { el.querySelector(`[data-v="${r}"]`).textContent = val[r]; const n = el.querySelector(`.pick:nth-child(${E.RES.indexOf(r) + 1}) .n`); if (n) { n.textContent = max[r] - val[r]; n.closest('.tcard').classList.toggle('leer', max[r] - val[r] <= 0); } }); onChange(val); };
  el.querySelectorAll('[data-m]').forEach((b) => (b.onclick = () => { const r = b.dataset.m; if (val[r] > 0) val[r]--; upd(); }));
  const more = (r) => { if (!max || val[r] < (max[r] ?? 99)) { val[r]++; upd(); } else toast(limitMsg ? limitMsg(r) : max[r] === 0 ? `Du hast kein ${E.RES_NAME[r]}.` : `Du hast nur ${max[r]} ${E.RES_NAME[r]}.`, true); };
  el.querySelectorAll('[data-p]').forEach((b) => (b.onclick = () => more(b.dataset.p)));
  el.querySelectorAll('.pick').forEach((pk, k) => { const c = pk.querySelector('.tcard'); c.onclick = () => more(E.RES[k]); });
  upd();
  return val;
}

function pendingDialogs(viewer) {
  const s = app.state; const mine = localSeats(); const kind = $('#modal-root').dataset.kind;
  // Karten abgeben
  const need = viewer != null ? s.pending?.discard?.[viewer] : null;
  if (need && (app.ui.revealed === viewer || !(app.lobby.opts?.privacy && mine.length > 1))) {
    if (kind === 'discard-' + viewer) return;
    const P = s.players[viewer];
    const m = modal(`<h2>${esc(P.name)}: ${need} Karten abgeben</h2><p>Eine 7 wurde gewürfelt und du hast mehr als ${E.HANDLIMIT} Karten. Wähle ${need} Karten, die du zurücklegst.</p><div id="pk"></div>
      <div class="foot"><span class="muted" id="cnt"></span><button class="btn primary" id="ok" disabled>Abgeben</button></div>`, { noClose: true, kind: 'discard-' + viewer });
    const val = stepperPicker($('#pk', m), P.res, (v) => { const n = sumR(v); $('#cnt').textContent = n + ' / ' + need; $('#ok').disabled = n !== need; });
    $('#ok').onclick = () => { closeModal(); act(viewer, { type: 'discard', res: { ...val } }); };
    return;
  }
  if (kind && kind.startsWith('discard-') && !need) closeModal();
  // Opfer wählen
  if (s.pending?.steal && mine.includes(s.current)) {
    if (kind === 'steal') return;
    stealDialog(s.pending.steal.length === 1 ? s.pending.steal[0] : null);
    return;
  }
  if (kind === 'steal') closeModal();
  // Sieg
  if (s.phase === 'gameover' && kind !== 'win') {
    const w = s.players[s.winner];
    modal(`<h2>${ICON('pokal')}${esc(w.name)} gewinnt!</h2>
      <table class="rules endtab" style="width:100%">${(() => { const hidOf = (p) => (p.dev ? p.dev.filter((d) => d.type === 'sieg').length : (p.devSieg || 0)); const pts = (p) => (p.dev ? E.vpTotal(s, p.i) : E.vpPublic(s, p.i) + hidOf(p));
        const rows = s.players.map((p) => ({ p, v: pts(p), hid: hidOf(p) })).sort((a, b) => (b.p.i === s.winner) - (a.p.i === s.winner) || b.v - a.v);
        let place = 0, last = null; return rows.map((r, k) => { if (k === 0 || r.v !== last) { place = k + 1; last = k === 0 ? null : r.v; } const p = r.p; const hid = r.hid;
          return `<tr class="${p.i === s.winner ? 'winrow' : ''}"><td class="place">${place}.</td><td><span class="swatch" style="display:inline-block;width:16px;height:16px;background:${colorHex(p.color)}"></span> ${esc(p.name)}${hid ? `<div class="vpnote"><i class="mini ek"></i><span class="vpicon"></span> davon ${hid} Siegpunkt${hid > 1 ? 'e' : ''} aus Entwicklungskarten</div>` : ''}</td><td class="pts">${r.v} SP</td></tr>`; }).join(''); })()}</table>
      <div class="foot"><button class="btn" data-close>Brett ansehen</button><button class="btn primary" id="again">Neues Spiel</button></div>`, { kind: 'win' });
    $('#again').onclick = () => { closeModal(); if (app.mode === 'host') { app.state = null; LS.set('svh-host', { lobby: app.lobby, state: null }); syncAll(); } else leave(); };
  }
}

// Verdeckte Karten des Opfers – eine antippen
function stealDialog(victim) {
  const s = app.state; const cnt = (i) => (s.players[i].res ? E.handSize(s.players[i]) : s.players[i].handCount);
  if (victim == null) {
    const m = modal(`<h2>Wen beraubst du?</h2><div class="menu-list">${s.pending.steal.map((i) => `<button class="btn" data-v="${i}"><span class="swatch" style="background:${colorHex(s.players[i].color)};width:22px;height:22px"></span> ${esc(s.players[i].name)} (${cnt(i)} Karten)</button>`).join('')}</div>`, { noClose: true, kind: 'steal' });
    m.querySelectorAll('[data-v]').forEach((b) => (b.onclick = () => stealDialog(+b.dataset.v)));
    return;
  }
  const n = cnt(victim); const P = s.players[victim];
  const m = modal(`<h2>Karte von ${esc(P.name)} ziehen</h2><p>Die Karten liegen verdeckt und gemischt. Tippe eine an.</p>
    <div class="backs">${Array.from({ length: n }, (_, k) => `<button class="cardback" data-k="${k}" style="--c:${colorHex(P.color)}"></button>`).join('')}</div>
    ${s.pending.steal.length > 1 ? '<div class="foot"><button class="btn" id="other">Anderen Spieler wählen</button></div>' : ''}`, { noClose: true, kind: 'steal' });
  m.querySelectorAll('[data-k]').forEach((b) => (b.onclick = () => { if (b.closest('.backs').classList.contains('chosen')) return; b.closest('.backs').classList.add('chosen'); b.classList.add('picked'); setTimeout(() => { app.ui.stealFrom = { r: b.getBoundingClientRect(), t: Date.now() }; closeModal(); act(s.current, { type: 'steal', victim, pick: +b.dataset.k }); }, 380); }));
  if ($('#other', m)) $('#other', m).onclick = () => stealDialog(null);
}

function tradeDialog(seat) {
  const m = modal(`<h2>Handeln</h2><div class="tabs"><button class="btn on" data-tab="bank">Vorrat ${E.VORRAT_TAUSCH}:1</button><button class="btn" data-tab="p">Mitspieler</button></div><div id="tb"></div>`, { kind: 'trade' });
  const show = (tab) => {
    const s = app.state; const P = s.players[seat]; // immer den aktuellen Stand lesen (nach einem Tausch neu)
    m.querySelectorAll('[data-tab]').forEach((b) => b.classList.toggle('on', b.dataset.tab === tab));
    const tb = $('#tb', m);
    if (tab === 'bank') {
      let give = null, get = null;
      tb.innerHTML = `<p>Gib ${E.VORRAT_TAUSCH} gleiche Karten ab und nimm dir 1 Karte deiner Wahl.</p><h3>Ich gebe ${E.VORRAT_TAUSCH}×</h3><div class="picker" id="g">${E.RES.map((r) => `<button class="tcard ${P.res[r] >= E.VORRAT_TAUSCH ? '' : 'off'}" data-r="${r}" style="background-image:url(${CARD_RES(r)})"><span class="n">${P.res[r]}</span></button>`).join('')}</div>
        <h3 style="margin-top:10px">Ich bekomme 1×</h3><div class="picker" id="r">${E.RES.map((r) => `<button class="tcard ${s.bank[r] ? '' : 'off'}" data-r="${r}" style="background-image:url(${CARD_RES(r)})"></button>`).join('')}</div>
        <div class="foot"><button class="btn primary" id="go" disabled>Tauschen</button></div>`;
      const upd = () => { tb.querySelectorAll('#g [data-r]').forEach((b) => { b.style.outline = b.dataset.r === give ? '4px solid #c8963e' : ''; const n = b.querySelector('.n'); if (n) n.textContent = P.res[b.dataset.r] - (b.dataset.r === give ? E.VORRAT_TAUSCH : 0) + (b.dataset.r === get ? 1 : 0); }); tb.querySelectorAll('#r [data-r]').forEach((b) => (b.style.outline = b.dataset.r === get ? '4px solid #c8963e' : '')); $('#go', tb).disabled = !give || !get || give === get; };
      if (!E.RES.some((r) => P.res[r] >= E.VORRAT_TAUSCH)) tb.insertAdjacentHTML('afterbegin', `<p class="muted">Du hast von keinem Rohstoff ${E.VORRAT_TAUSCH} Karten.</p>`);
      tb.querySelectorAll('#g [data-r]').forEach((b) => (b.onclick = () => { const r = b.dataset.r; if (P.res[r] < E.VORRAT_TAUSCH) return toast(`Für den Tausch mit dem Vorrat brauchst du ${E.VORRAT_TAUSCH} ${E.RES_NAME[r]}, du hast ${P.res[r] || 'keins'}.`, true); give = r; upd(); }));
      tb.querySelectorAll('#r [data-r]').forEach((b) => (b.onclick = () => { const r = b.dataset.r; if (!s.bank[r]) return toast(`Im Vorrat ist kein ${E.RES_NAME[r]} mehr.`, true); if (r === give) return toast('Du kannst nicht denselben Rohstoff zurücktauschen.', true); get = r; upd(); }));
      $('#go', tb).onclick = () => { const sig = () => JSON.stringify([app.state.players[seat].res, app.state.bank]); let last = sig(); tradeRefresh = null; act(seat, { type: 'bank', give, get }); tradeRefresh = () => { if (sig() !== last) { last = sig(); show('bank'); } }; setTimeout(() => tradeRefresh?.(), 150); };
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
  tradeRefresh = null;
  show('bank');
}
// Nach einem Vorrat-Tausch zeigt das offene Handelsfenster die neuen Kartenzahlen, auch wenn der Stand erst über das Netz kommt.
let tradeRefresh = null;

function devDialog(seat, type, neu) {
  const s = app.state; const isCur = seat === s.current;
  const can = isCur && !neu && type !== 'sieg' && !s.devPlayed && !s.pending && !s.freeRoads && (s.phase === 'main' || s.phase === 'roll') && !(type === 'strassenbau' && s.phase !== 'main');
  let why = '';
  if (type === 'sieg') why = 'Siegpunktkarten zählen automatisch und bleiben geheim.';
  else if (!isCur) why = 'Nur im eigenen Zug spielbar.';
  else if (neu) why = 'Diese Karte hast du in diesem Zug gekauft, du kannst sie ab dem nächsten Zug spielen.';
  else if (s.devPlayed) why = 'Du hast in diesem Zug schon eine Entwicklungskarte gespielt.';
  else if (type === 'strassenbau' && s.phase !== 'main') why = 'Erst würfeln, dann Straßen bauen.';
  const m = modal(`<h2>${DEV_ICON[type]} ${E.DEV_NAME[type]}</h2><div class="devinfo">${cardWithInfo(CARD_DEV(type, seat), infoKey(type, seat), 'bigcard')}<div><p>${E.DEV_TEXT[type]}</p>${why ? `<p class="muted">${why}</p>` : ''}</div></div><div id="dx"></div>
    <div class="foot"><button class="btn" data-close>Schließen</button>${can ? '<button class="btn primary" id="play">Ausspielen</button>' : ''}</div>`, { kind: 'dev' });
  if (!can) return;
  let val = null, mono = null;
  if (type === 'erfindung') { val = stepperPicker($('#dx', m), Object.fromEntries(E.RES.map((r) => [r, 2])), (v) => ($('#play').disabled = sumR(v) !== 2), {}, () => 'Du darfst dir insgesamt zwei Karten nehmen.'); }
  if (type === 'monopol') {
    $('#dx', m).innerHTML = `<p class="muted" style="margin:10px 0 0">Welchen Rohstoff willst du haben?</p><div class="mc-row mono">${E.RES.map((r) => `<button class="tcard" data-r="${r}" title="${E.RES_NAME[r]}" style="background-image:url(${CARD_RES(r)})"></button>`).join('')}</div>`;
    $('#play').disabled = true;
    m.querySelectorAll('[data-r]').forEach((b) => (b.onclick = () => { mono = b.dataset.r; m.querySelectorAll('[data-r]').forEach((x) => x.classList.toggle('sel', x === b)); $('#play').disabled = false; }));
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

function neighborText(s, vid) {
  const I = E.idx(s);
  return I.vHexes[vid].map((h) => { const H = I.H[h]; return `<span class="nb">${H.type !== 'wueste' ? `<span class="rchip" style="background-image:url(${RES_IMG(H.type)})"></span>` : `<span class="rchip" style="background-image:url(${RES_IMG('wueste')})"></span>`} ${E.HEX_NAME[H.type]}${H.number ? ' ' + H.number : ''}</span>`; }).join(' ');
}
function infoDialog(vid) {
  const s = app.state; const v0 = E.idx(s).V[vid];
  // Bildtitel immer aus dem aktuellen Brett nehmen (ältere Spielstände haben noch alte Titel gespeichert)
  const bv = BOARD.vertices[vid]; const v = bv && bv.kind === v0.kind ? { ...v0, bild: bv.bild, img: bv.img } : v0;
  if (v.kind === 'settle') {
    const b = s.buildings[vid];
    modal(`<h2>${esc(v.name)}</h2><div class="place-info"><span class="icard pl"><img src="${v.img}" alt="">${infoDot('pl:' + v.name)}</span><div><p style="font-size:20px"><b>${esc(v.bild)}</b></p>
      <p>${b ? `${b.type === 'city' ? 'Stadt' : 'Siedlung'} von <b>${esc(s.players[b.owner].name)}</b>` : 'Noch frei.'}</p>
      <p>Angrenzende Felder:</p><p>${neighborText(s, vid)}</p></div></div>`, { kind: 'info' });
  } else {
    const L = E.LANDMARKS[v.landmark]; const built = s.landmarks[vid];
    const rw = L.reward.res ? E.RES.filter((r) => L.reward.res[r]).map((r) => E.RES_NAME[r]).join(' + ') : L.reward.road ? 'eine kostenlose Straße' : L.reward.dev > 1 ? L.reward.dev + ' Entwicklungskarten' : 'eine Entwicklungskarte';
    const m = modal(`<h2>${esc(L.name)} ${infoDot('lm:' + v.landmark).replace('class="idot"', 'class="idot inline"')}</h2><div class="place-info"><div class="view3d" id="v3d"><img src="assets/figuren/${v.landmark}.png" alt=""><span class="v3hint">Wird geladen…</span></div><div>
      <p class="iconrow"><span>Kosten</span>${resChips(E.COST.landmark)}</p><p class="iconrow"><span>Belohnung</span>${rewardIcons(L)}</p>
      <p>${built != null ? `Errichtet von <b>${esc(s.players[built].name)}</b>. Alle dürfen jetzt darüber hinweg bauen.` : 'Noch nicht gebaut. Straßen enden hier, bis das Wahrzeichen steht.'}</p>
      <span class="icard pl lmimg"><img src="${v.img}" alt=""></span></div></div>`, { kind: 'info', wide: true });
    view3d($('#v3d', m), v.landmark);
  }
}

function hexDialog(hid) {
  const s = app.state; const I = E.idx(s); const H = I.H[hid];
  const rob = s.robber === hid;
  const towns = H.verts.map((v) => I.V[v]).filter((v) => v.kind !== 'cross');
  const tl = towns.map((v) => { const b = s.buildings[v.id]; const nm = v.kind === 'settle' ? v.name : E.LANDMARKS[v.landmark]?.name; return `<li>${esc(nm)}${b ? ` – ${b.type === 'city' ? 'Stadt' : 'Siedlung'} von <b>${esc(s.players[b.owner].name)}</b>` : ''}</li>`; }).join('');
  const robTxt = rob ? '<p>' + CHEST + ' <b>Die Schatzkiste steht auf der Zahl.</b> Solange sie hier steht, bringt dieses Feld keinen Ertrag.</p>' : '';
  if (H.type === 'wueste') {
    modal(`<h2><img class="hicon hex" src="${RES_IMG('wueste')}" alt="">Boberger Dünen</h2><p>Die Boberger Dünen sind das einzige Feld ohne Zahl. Sie bringen nie Rohstoffe.</p><p>Zu Spielbeginn steht hier die <b>Schatzkiste</b>. Wird eine 7 gewürfelt oder ein Pirat ausgespielt, wird sie auf die Zahl eines anderen Feldes gestellt. Solange sie die Zahl verdeckt, bringt das Feld keinen Ertrag, und wer sie versetzt, nimmt einer Person mit Gebäude an diesem Feld eine Rohstoffkarte weg.</p><p>Wer die Schatzkiste von einem Rohstofffeld <b>zurück auf die Dünen</b> stellt, bekommt 1 Rohstoff dieses Feldes aus dem Vorrat. Auf den Dünen selbst wird nicht geraubt.</p>${robTxt}${tl ? `<p>Angrenzend:</p><ul>${tl}</ul>` : ''}`, { kind: 'info' });
    return;
  }
  const p = PIPS(H.number);
  modal(`<h2><img class="hicon hex" src="${RES_IMG(H.type)}" alt="">${E.RES_NAME[H.type]} · ${H.number}</h2>
    <p>Wird eine <b>${H.number}</b> gewürfelt, erhält jede Siedlung an diesem Feld 1 ${E.RES_NAME[H.type]}, jede Stadt 2.</p>
    <p class="muted">Wahrscheinlichkeit pro Wurf: ${p} von 36 (${Math.round(p / 36 * 100)} %) ${'●'.repeat(p)}</p>${robTxt}
    ${tl ? `<p>Stadtteile und Wahrzeichen an diesem Feld:</p><ul>${tl}</ul>` : ''}`, { kind: 'info' });
}

for (const [k, v] of Object.entries(PLACE_INFO)) CARD_INFO['pl:' + k] = v;
for (const [k, v] of Object.entries(LANDMARK_INFO)) CARD_INFO['lm:' + k] = v;
function infoKey(type, k) { return type === 'sieg' ? 'sieg' + (1 + (k % 5)) : type; }
function infoDot(key) { return CARD_INFO[key] ? `<button class="idot" data-info="${esc(key)}" title="Wissenswertes" aria-label="Wissenswertes">i</button>` : ''; }
function cardWithInfo(src, key, cls = '') { return `<span class="icard ${cls} ${key === 'longest' || key === 'army' ? 'tf' : ''}"><img src="${src}" alt="" loading="lazy">${infoDot(key)}</span>`; }
function infoPop(key) {
  const I = CARD_INFO[key]; if (!I) return;
  document.querySelector('.infopop')?.remove();
  document.body.insertAdjacentHTML('beforeend', `<div class="infopop"><div class="ipbox"><h3><span class="idot static">i</span>${esc(I.t)}</h3>${I.x.split(/\n\n/).map((q) => `<p>${esc(q)}</p>`).join('')}<button class="btn primary">OK</button></div></div>`);
  const w = document.querySelector('.infopop');
  w.querySelector('button').onclick = () => w.remove(); w.onclick = (e) => { if (e.target === w) w.remove(); };
}
document.addEventListener('click', (e) => { const b = e.target.closest?.('.idot[data-info]'); if (b) { e.preventDefault(); e.stopPropagation(); infoPop(b.dataset.info); } }, true);

// Alle Kartenmotive und die beiden Sondertafeln
function cardsDialog() {
  const img = (src, t, key) => `<figure class="cg">${key ? cardWithInfo(src, key) : `<img src="${src}" alt="" loading="lazy">`}<figcaption>${t}</figcaption></figure>`;
  modal(`<h2>${ICON('karten', 'h')}Karten</h2>
    <h3>Rohstoffkarten</h3><div class="cgrid">${E.RES.map((r) => img(CARD_RES(r), E.RES_NAME[r])).join('')}</div>
    <h3>Entwicklungskarten</h3><div class="cgrid">${['ritter', 'monopol', 'erfindung', 'strassenbau'].map((t) => img(CARD_DEV(t), E.DEV_NAME[t], t)).join('')}${[0, 1, 2, 3, 4].map((k) => img(CARD_DEV('sieg', k), 'Siegpunkt', infoKey('sieg', k))).join('')}</div>
    <h3>Sondertafeln</h3><div class="cgrid tafeln">${img(TAFEL.longest, 'Längste Handelsstraße', 'longest')}${img(TAFEL.army, 'Größte Piratenmacht', 'army')}</div>
    <h3>Rückseiten</h3><div class="cgrid">${img('assets/karten/rueckseite_rohstoff.png', 'Rohstoff')}${img('assets/karten/rueckseite_entwicklung.png', 'Entwicklung')}</div>`, { wide: true, kind: 'cards' });
}
function tafelDialog(k) { modal(`<div style="text-align:center">${cardWithInfo(TAFEL[k], k, 'bigtafel')}</div><p class="muted" style="text-align:center">Tippe auf das <span class="idot static">i</span>, um mehr über das Bild zu erfahren.</p>`, { kind: 'tafel' }); }

// ---------- Versionsverlauf ----------
function changelogDialog() {
  const fmt = (d) => { const [day, t] = d.split(' '); const [y, mo, da] = day.split('-'); return `${+da}.${+mo}.${y}, ${t} Uhr`; };
  modal(`<h2>Versionsverlauf</h2><p class="muted">Du nutzt Version ${VERSION}. Zeiten in deutscher Zeit.</p><div class="changelog">${CHANGELOG.map((c) => `<div class="cl ${c.v === VERSION ? 'cur' : ''}"><div class="clh"><b>Version ${c.v}</b><span>${fmt(c.d)}</span></div><ul>${c.items.map((i) => `<li>${esc(i)}</li>`).join('')}</ul><div class="try" data-v="${c.v}"></div></div>`).join('')}</div><p class="muted">Die Versionen vor 1.0.7 hatten noch keine Nummer und sind nachträglich durchnummeriert.</p>`, { kind: 'changelog' });
  // Nur im Entwicklermodus: ältere Versionen ausprobieren (beim Veröffentlichen in v/<Version>/ abgelegt, eigener Speicher)
  if (LS.get('svh-entw', false)) fetch('v/versionen.json', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : [])).then((vs) => {
    for (const v of vs) { const el = document.querySelector(`.changelog .try[data-v="${v}"]`); if (el) el.innerHTML = `<a class="btn small" href="v/${v}/">${ICON('entw')}Diese Version ausprobieren</a>`; }
  }).catch(() => {});
}

function istApp() { return !!(window.matchMedia?.('(display-mode: standalone)').matches || navigator.standalone); }
function rulesDialog() { modal(`<h2>Spielregeln</h2><div class="rules">${rulesWithVP(rulesWithCards(rulesWithSymbols(RULES_HTML)))}${ALS_APP_HTML}</div>`, { wide: true, kind: 'rules' }); }
// 1.0.40: Anleitung „Als App speichern“ (Text in rules.js), Knopf auf der Startseite nur im Browser
function alsAppDialog() { modal(`<h2>${ICON('homeplus')}Als App speichern</h2><div class="rules">${ALS_APP_HTML.replace(/<h3[^]*?<\/h3>/, '')}</div>`, { wide: true, kind: 'rules' }); }

export function menuDialog() {
  const isHost = app.mode === 'host';
  const m = modal(`<h2>Menü</h2><div class="menu-list">
    <button class="btn" id="m-rules">${ICON('regeln')}Spielregeln</button>
    <button class="btn" id="m-tut">${ICON('einfuehrung')}Kurz-Einführung</button>
    <button class="btn" id="m-log">${ICON('verlauf')}Spielverlauf</button>
    <button class="btn" id="m-dev">${ICON('geraete')}Geräte &amp; Einladung</button>
    <button class="btn" id="m-cards">${ICON('karten')}Karten ansehen</button>
    <button class="btn" id="m-voice">${LS.get('svh-voice', true) ? ICON('ton') + 'Würfelansage ausschalten' : ICON('tonaus') + 'Würfelansage einschalten'}</button>
    <button class="btn" id="m-fb">${ICON('feedback')}Feedback geben</button>
    ${LS.get('svh-entw', false) ? '<button class="btn" id="m-entw">' + ICON('entw') + 'Entwicklermodus</button>' : ''}
    <button class="btn" id="m-leave">${ICON('start')}Zum Startbildschirm${isHost ? ' (Spiel bleibt gespeichert)' : ''}</button>
  </div><div class="version">Version ${VERSION} <button class="vinfo" id="m-vinfo" title="Versionsverlauf" aria-label="Versionsverlauf">i</button></div>`, { kind: 'menu' });
  $('#m-vinfo', m).onclick = changelogDialog;
  $('.version', m).onclick = entwTap;
  if ($('#m-entw', m)) $('#m-entw', m).onclick = entwDialog;
  $('#m-rules', m).onclick = rulesDialog;
  $('#m-tut', m).onclick = () => { closeModal(); app.ui.tutorial = 0; renderTutorial(); };
  $('#m-log', m).onclick = () => modal(`<h2>Spielverlauf</h2><div class="rules">${app.state.log.slice().reverse().map((l) => `<div style="border-bottom:1px dotted #d8bf8c;padding:3px 0">${logHTML(l.t, rollColor(l))}</div>`).join('')}</div>`, { wide: true });
  $('#m-dev', m).onclick = devicesDialog;
  $('#m-fb', m).onclick = feedbackDialog;
  $('#m-voice', m).onclick = () => { const on = !LS.get('svh-voice', true); LS.set('svh-voice', on); closeModal(); toast(on ? 'Die gewürfelte Zahl wird angesagt.' : 'Würfelansage ist aus.'); if (on) sayRoll(8); };
  $('#m-cards', m).onclick = cardsDialog;
  $('#m-leave', m).onclick = () => leave();
}

function devicesDialog() {
  const L = app.lobby; const isHost = app.mode === 'host';
  const url = location.origin + location.pathname + '?join=' + L.code;
  const m = modal(`<h2>Geräte</h2>
    ${isHost ? (app.host ? `<div class="room"><div><div class="muted">Raumcode</div><div class="code">${L.code}</div><div class="muted"><span class="net ${app.net}"></span> ${app.net === 'on' ? 'bereit' : 'verbindet…'}</div></div><div class="qr" id="qr"></div></div>` : `<p>Andere Geräte sind noch nicht eingeladen.</p><button class="btn" id="neton">${ICON('einladen')}Andere Geräte einladen</button>`) : `<p><span class="net ${app.net}"></span> Verbunden mit Raum <b>${esc(L.code)}</b>.</p>`}
    <h3 style="margin-top:12px">Wer spielt wo?</h3>
    <div class="lobby-players">${L.players.map((p, i) => `<div class="lp-row" style="grid-template-columns:34px 1fr auto"><span class="swatch" style="background:${colorHex(p.color)}"></span><b>${esc(p.name)}</b>
      ${isHost ? `<select data-seat="${i}">${Object.entries({ ...L.devices, bot: { name: 'Computer übernimmt' } }).map(([d, info]) => `<option value="${d}" ${d === p.device ? 'selected' : ''}>${d === DEV ? 'Dieses Gerät' : esc(info.name)}${info.online === false ? ' (offline)' : ''}</option>`).join('')}</select>` : `<span class="devtag">${p.device === DEV ? 'dieses Gerät' : esc(L.devices[p.device]?.name || '')}</span>`}</div>`).join('')}</div>
    ${isHost ? '<p class="muted">Fällt ein Gerät aus, kannst du den Spieler hier einem anderen Gerät zuordnen.</p>' : ''}`, { kind: 'devices' });
  if ($('#qr', m)) drawQR($('#qr', m), url);
  if ($('#neton', m)) $('#neton', m).onclick = async () => { await startHostNet(); devicesDialog(); };
  m.querySelectorAll('[data-seat]').forEach((sel) => (sel.onchange = () => {
    const i = +sel.dataset.seat; L.players[i].device = sel.value; delete L.players[i].awayFrom;
    if (app.state) app.state.players[i].device = sel.value;
    syncAll();
  }));
}

function renderTutorial() {
  document.querySelector('.tut')?.remove();
  const k = app.ui.tutorial; if (k < 0 || k >= TUTORIAL.length) { app.ui.tutorial = -1; LS.set('svh-tut-done', true); return; }
  const T = TUTORIAL[k];
  document.body.insertAdjacentHTML('beforeend', `<div class="tut"><h3>${esc(T.t)}</h3><p>${logHTML(T.x)}</p><div class="row"><span class="steps">${k + 1} / ${TUTORIAL.length}</span><span>
    <button class="btn small ghost" id="t-skip">Überspringen</button>${k > 0 ? '<button class="btn small" id="t-back">Zurück</button>' : ''}<button class="btn small primary" id="t-next">${k === TUTORIAL.length - 1 ? 'Los geht’s!' : 'Weiter'}</button></span></div></div>`);
  $('#t-skip').onclick = () => { app.ui.tutorial = -1; renderTutorial(); };
  $('#t-next').onclick = () => { app.ui.tutorial++; renderTutorial(); };
  if ($('#t-back')) $('#t-back').onclick = () => { app.ui.tutorial--; renderTutorial(); };
}

// ---------- Start ----------
window.addEventListener('resize', () => { if (app.state && $('#svg')) { /* viewBox bleibt, SVG skaliert selbst */ } });
// Neue Versionen: beim Start, beim Zurückkehren in die App und alle 15 Minuten nachsehen.
// Ist eine neue Version installiert, lädt die Seite einmal neu (der Spielstand ist gespeichert).
if ('serviceWorker' in navigator && location.protocol === 'https:') {
  const hadCtrl = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then((reg) => {
    const check = () => reg.update().catch(() => {});
    document.addEventListener('visibilitychange', () => { if (!document.hidden) check(); });
    addEventListener('focus', check); setInterval(check, 15 * 60 * 1000); check();
  }).catch(() => {});
  let reloaded = false;
  const doReload = () => { if (reloaded) return; reloaded = true; try { toast('Neue Version wird geladen …'); } catch (_) {} setTimeout(() => location.reload(), 800); };
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadCtrl || reloaded) return;
    // Während eines Spiels nicht mitten im Zug neu laden: erst wenn die App im Hintergrund war
    // oder das Spiel vorbei ist. Danach geht es automatisch ins laufende Spiel zurück.
    const busy = () => app.state && app.state.phase !== 'gameover' && !document.hidden;
    if (!busy()) return doReload();
    app.updatePending = true;
    try { toast('Neue Version bereit, sie wird beim nächsten Öffnen der App geladen.'); } catch (_) {}
    document.addEventListener('visibilitychange', () => { if (document.hidden) doReload(); });
    setInterval(() => { if (!busy()) doReload(); }, 5000);
  });
}
render();
window.__app = app; app.__testAct = (seat, a) => act(seat, a); app.__render = () => render(); app.__info = (v) => infoDialog(v); // für Tests

// 1.0.17: iPhone/iPad als App vom Home-Bildschirm: falls der Browser eine zu kleine Höhe meldet,
// die volle Bildschirmhöhe nehmen, damit unten kein leerer Streifen bleibt.
function fitStandalone() {
  if (!navigator.standalone) return;
  const portrait = matchMedia('(orientation: portrait)').matches;
  const full = portrait ? Math.max(screen.width, screen.height) : Math.min(screen.width, screen.height);
  const b = document.body;
  b.style.height = window.innerHeight < full ? full + 'px' : '';
  if (window.innerHeight < full) { b.style.bottom = 'auto'; document.documentElement.style.height = full + 'px'; }
}
fitStandalone(); addEventListener('resize', fitStandalone); addEventListener('orientationchange', () => setTimeout(fitStandalone, 300));
