// Spiellogik "Die Siedler von Hamburg" – reine Funktionen, kein DOM.
// Der Host wendet Aktionen an und verteilt den Zustand an alle Geräte.

export const RES = ['holz', 'lehm', 'wolle', 'getreide', 'stahl'];
export const RES_NAME = { holz: 'Holz', lehm: 'Lehm', wolle: 'Wolle', getreide: 'Getreide', stahl: 'Stahl' };
export const HEX_NAME = { holz: 'Holz', lehm: 'Lehm', wolle: 'Wolle', getreide: 'Getreide', stahl: 'Stahl', wueste: 'Boberger Dünen' };

export const COST = {
  road: { holz: 1, lehm: 1 },
  settlement: { holz: 1, lehm: 1, wolle: 1, getreide: 1 },
  city: { stahl: 3, getreide: 2 },
  dev: { getreide: 1, wolle: 1, stahl: 1 },
  landmark: { stahl: 2, getreide: 1 },
};
export const COST_NAME = { road: 'Straße', settlement: 'Siedlung', city: 'Stadt', dev: 'Entwicklungskarte', landmark: 'Wahrzeichen' };

export const DEV_NAME = { ritter: 'Pirat', sieg: 'Siegpunkt', erfindung: 'Erfindung', monopol: 'Monopol', strassenbau: 'Straßenbau' };
export const DEV_TEXT = {
  ritter: 'Versetze die Schatzkiste. Danach nimmst du einer Person, die an diesem Feld eine Siedlung oder Stadt hat, eine Rohstoffkarte weg.',
  sieg: 'Zählt 1 Siegpunkt. Bleibt geheim, bis du gewinnst.',
  erfindung: 'Nimm dir 2 Rohstoffkarten deiner Wahl aus dem Vorrat.',
  monopol: 'Bestimme einen Rohstoff. Alle Mitspieler geben dir alle Karten dieses Rohstoffs.',
  strassenbau: 'Baue sofort 2 Straßen kostenlos.',
};

// Belohnungen der Wahrzeichen laut Spielregel. "Erz" in der Regel = Stahl.
export const LANDMARKS = {
  flughafen: { name: 'Flughafen', reward: { res: { wolle: 1, lehm: 1 } }, img: 'flugzeug' },
  planetarium: { name: 'Planetarium', reward: { res: { stahl: 1, lehm: 1 } }, img: 'planetarium' },
  museumsdorf: { name: 'Museumsdorf Volksdorf', reward: { dev: 1 }, img: 'museumsdorf' },
  volksparkstadion: { name: 'Volksparkstadion', reward: { res: { holz: 1, getreide: 1 } }, img: 'volksparkstadion' },
  leuchtturm: { name: 'Leuchtturm Wittenbergen', reward: { res: { lehm: 1, getreide: 1 } }, img: 'leuchtturm' },
  fischmarkt: { name: 'Fischmarkt', reward: { road: 1 }, img: 'fischauktionshalle' },
  galopprennbahn: { name: 'Galopprennbahn', reward: { res: { holz: 1, wolle: 1 } }, img: 'hufeisen' },
  elbphilharmonie: { name: 'Elbphilharmonie', reward: { road: 1 }, img: 'elbphilharmonie' },
  hafen: { name: 'Hamburger Hafen', reward: { res: { holz: 1, getreide: 1 } }, img: 'containerschiff' },
  doveelbe: { name: 'Dove-Elbe', reward: { road: 1 }, img: 'kanu' },
  moorguertel: { name: 'Moorgürtel', reward: { dev: 1 }, img: 'baumstumpf' },
  kirchwerder: { name: 'Kirchwerder Wiesen', reward: { dev: 2 }, img: 'vogelnest' },
};

export const COLORS = [
  { id: 'rot', name: 'Rot', hex: '#b3261e' },
  { id: 'blau', name: 'Blau', hex: '#1f4e9c' },
  { id: 'weiss', name: 'Weiß', hex: '#f2efe6' },
  { id: 'orange', name: 'Orange', hex: '#e07a12' },
  { id: 'gruen', name: 'Grün', hex: '#2e7d32' },
  { id: 'braun', name: 'Braun', hex: '#6d4c2f' },
  { id: 'lila', name: 'Lila', hex: '#6a3d9a' },
  { id: 'tuerkis', name: 'Türkis', hex: '#138d90' },
];
export const MAX_PLAYERS = 8;
// Sonderbauphase: nach jedem Zug dürfen alle anderen der Reihe nach bauen (ab so vielen Personen)
export const SBP_FROM = 6;

export const LIMITS = { road: 15, settlement: 5, city: 4 };
export const BANK_PER_RES = 24;

// ---------- Hilfen ----------
const clone = (o) => JSON.parse(JSON.stringify(o));
const sum = (r) => RES.reduce((a, k) => a + (r[k] || 0), 0);
const emptyRes = () => ({ holz: 0, lehm: 0, wolle: 0, getreide: 0, stahl: 0 });
export const handSize = (p) => sum(p.res);
export function canAfford(p, cost) { return RES.every((k) => (p.res[k] || 0) >= (cost[k] || 0)); }
function pay(s, p, cost) { for (const k of RES) { p.res[k] -= cost[k] || 0; s.bank[k] += cost[k] || 0; } }
function gain(s, p, res) { for (const k of RES) { const n = Math.min(res[k] || 0, s.bank[k]); p.res[k] += n; s.bank[k] -= n; } }

function shuffle(a, rnd) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
const d6 = () => 1 + Math.floor(Math.random() * 6);

export function targetVP(n) { return n <= 3 ? 12 : 10; }

// ---------- Brett-Index ----------
// board: { hexes:[{id,type,number,verts:[vid*6]}], vertices:[{id,x,y,kind:'cross'|'settle'|'landmark',name?,image?,landmark?}], edges:[{id,a,b}] }
export function indexBoard(board) {
  const vEdges = {}; const vHexes = {}; const vNeighbors = {};
  for (const v of board.vertices) { vEdges[v.id] = []; vHexes[v.id] = []; vNeighbors[v.id] = []; }
  for (const e of board.edges) { vEdges[e.a].push(e.id); vEdges[e.b].push(e.id); vNeighbors[e.a].push(e.b); vNeighbors[e.b].push(e.a); }
  for (const h of board.hexes) for (const vid of h.verts) if (vHexes[vid]) vHexes[vid].push(h.id);
  const V = Object.fromEntries(board.vertices.map((v) => [v.id, v]));
  const E = Object.fromEntries(board.edges.map((e) => [e.id, e]));
  const H = Object.fromEntries(board.hexes.map((h) => [h.id, h]));
  return { V, E, H, vEdges, vHexes, vNeighbors };
}
let _idxCache = new WeakMap();
export function idx(s) { let i = _idxCache.get(s.board); if (!i) { i = indexBoard(s.board); _idxCache.set(s.board, i); } return i; }

// ---------- Neues Spiel ----------
export function newGame(board, players, opts = {}) {
  const rnd = Math.random;
  const deck = [];
  for (let i = 0; i < 20; i++) deck.push('ritter');
  for (let i = 0; i < 5; i++) deck.push('sieg');
  for (let i = 0; i < 3; i++) deck.push('erfindung', 'monopol', 'strassenbau');
  shuffle(deck, rnd);
  if (opts.randomNumbers) board = shuffleNumbers(board, rnd);
  const desert = board.hexes.find((h) => h.type === 'wueste');
  const s = {
    v: 1,
    gameId: Date.now().toString(36) + Math.random().toString(36).slice(2, 7),
    board,
    players: players.map((p, i) => ({
      i, name: p.name, color: p.color, device: p.device || 'local', ...(p.level ? { level: p.level } : {}),
      res: emptyRes(), dev: [], knights: 0, landmarks: 0,
      left: { road: LIMITS.road, settlement: LIMITS.settlement, city: LIMITS.city },
    })),
    bank: Object.fromEntries(RES.map((k) => [k, BANK_PER_RES])),
    deck,
    buildings: {}, // vid -> {owner, type}
    landmarks: {}, // vid -> builder
    roads: {}, // eid -> owner
    robber: desert ? desert.id : board.hexes[0].id,
    turn: 0, // Zähler für "in diesem Zug gekauft"
    current: 0,
    phase: 'startroll',
    startRolls: [], // [{i, roll}]
    setup: null, // {order:[...], pos, step:'settlement'|'road', lastVertex}
    dice: null,
    hasBuilt: false,
    devPlayed: false,
    freeRoads: 0,
    pending: null, // {discard:{i:n}} | {robber:true, then:'main'|'roll'} | {steal:[...]}
    trade: null,
    longest: null, longestLen: 0,
    army: null,
    target: opts.target || targetVP(players.length),
    realDice: !!opts.realDice,
    randomNumbers: !!opts.randomNumbers,
    sbp: opts.sbp ?? players.length >= SBP_FROM,
    lastYield: null,
    startRound: null,
    winner: null,
    log: [],
    seq: 0,
  };
  log(s, 'Neues Spiel. Ziel: ' + s.target + ' Siegpunkte.');
  return s;
}

// Zufallsmodus: dieselben Zahlen, anders auf die Felder verteilt (Wüste bleibt).
// 6 und 8 sollen möglichst nicht nebeneinander liegen.
export function shuffleNumbers(board, rnd = Math.random) {
  const hexes = board.hexes.map((h) => ({ ...h }));
  const numbered = hexes.filter((h) => h.number);
  const nums = numbered.map((h) => h.number);
  const nb = {};
  for (const a of hexes) nb[a.id] = hexes.filter((b) => b !== a && b.verts.filter((v) => a.verts.includes(v)).length >= 2).map((b) => b.id);
  let best = null, bestBad = 1e9;
  for (let t = 0; t < 300 && bestBad > 0; t++) {
    const pool = shuffle(nums.slice(), rnd);
    const m = {}; numbered.forEach((h, k) => (m[h.id] = pool[k]));
    let bad = 0;
    for (const h of numbered) if (m[h.id] === 6 || m[h.id] === 8) bad += nb[h.id].filter((o) => m[o] === 6 || m[o] === 8).length;
    if (bad < bestBad) { bestBad = bad; best = m; }
  }
  for (const h of numbered) h.number = best[h.id];
  return { ...board, hexes };
}

function log(s, text, who, ev) { s.logN = (s.logN || s.log.length) + 1; const e = { t: text, p: who ?? null, n: s.logN }; if (ev) e.ev = ev; s.log.push(e); if (s.log.length > 300) s.log.splice(0, s.log.length - 300); }
const pn = (s, i) => s.players[i].name;

// ---------- Siegpunkte ----------
export function vpPublic(s, i) {
  let vp = 0;
  for (const b of Object.values(s.buildings)) if (b.owner === i) vp += b.type === 'city' ? 2 : 1;
  vp += s.players[i].landmarks;
  if (s.longest === i) vp += 2;
  if (s.army === i) vp += 2;
  return vp;
}
export function vpTotal(s, i) { return vpPublic(s, i) + s.players[i].dev.filter((d) => d.type === 'sieg').length; }

function checkWin(s) {
  const i = s.current;
  if (s.winner == null && vpTotal(s, i) >= s.target) {
    s.winner = i; s.phase = 'gameover';
    log(s, pn(s, i) + ' gewinnt mit ' + vpTotal(s, i) + ' Siegpunkten!', i);
  }
}

// ---------- Bau-Regeln ----------
// Kann Spieler i über die Kreuzung v hinweg weiterbauen?
function passable(s, v, i) {
  const vx = idx(s).V[v];
  const b = s.buildings[v];
  if (b) return b.owner === i; // eigene Siedlung/Stadt ja, fremde nein
  if (vx.kind === 'settle') return false; // freier Siedlungsplatz: erst bauen
  if (vx.kind === 'landmark') return s.landmarks[v] != null; // Wahrzeichen erst nach Bau
  return true;
}
function touchesOwn(s, v, i) {
  const b = s.buildings[v];
  if (b && b.owner === i) return true;
  if (!passable(s, v, i)) return false;
  return idx(s).vEdges[v].some((e) => s.roads[e] === i);
}
export function canRoad(s, i, eid, mustTouchVertex) {
  if (s.roads[eid] != null) return false;
  const e = idx(s).E[eid]; if (!e) return false;
  if (mustTouchVertex != null) return e.a === mustTouchVertex || e.b === mustTouchVertex;
  return touchesOwn(s, e.a, i) || touchesOwn(s, e.b, i);
}
function ownRoadAt(s, v, i) { return idx(s).vEdges[v].some((e) => s.roads[e] === i); }
export function canSettlement(s, i, vid, setup) {
  const v = idx(s).V[vid];
  if (!v || v.kind !== 'settle' || s.buildings[vid]) return false;
  if (setup) return true;
  return ownRoadAt(s, vid, i);
}
export function canCity(s, i, vid) { const b = s.buildings[vid]; return !!b && b.owner === i && b.type === 'settlement'; }
export function canLandmark(s, i, vid) {
  const v = idx(s).V[vid];
  if (!v || v.kind !== 'landmark' || s.landmarks[vid] != null) return false;
  return ownRoadAt(s, vid, i);
}

export function legal(s, i) {
  // Liefert die aktuell anklickbaren Ziele für Spieler i
  const out = { roads: [], settlements: [], cities: [], landmarks: [], hexes: [] };
  const P = s.players[i];
  if (s.phase === 'setup' && s.current === i) {
    if (s.setup.step === 'settlement') out.settlements = s.board.vertices.filter((v) => canSettlement(s, i, v.id, true)).map((v) => v.id);
    else out.roads = s.board.edges.filter((e) => canRoad(s, i, e.id, s.setup.lastVertex)).map((e) => e.id);
    return out;
  }
  if (s.pending?.robber && s.current === i) { out.hexes = s.board.hexes.filter((h) => h.id !== s.robber).map((h) => h.id); return out; }
  if ((s.phase !== 'main' && s.phase !== 'sbp') || s.current !== i || s.pending) return out;
  const roadOk = s.freeRoads > 0 || canAfford(P, COST.road);
  if (roadOk && P.left.road > 0) out.roads = s.board.edges.filter((e) => canRoad(s, i, e.id)).map((e) => e.id);
  if (s.freeRoads > 0) return out;
  if (canAfford(P, COST.settlement) && P.left.settlement > 0) out.settlements = s.board.vertices.filter((v) => canSettlement(s, i, v.id)).map((v) => v.id);
  if (canAfford(P, COST.city) && P.left.city > 0) out.cities = Object.keys(s.buildings).filter((v) => canCity(s, i, v));
  if (canAfford(P, COST.landmark)) out.landmarks = s.board.vertices.filter((v) => canLandmark(s, i, v.id)).map((v) => v.id);
  return out;
}

// ---------- Handelsstraße (längste Straße) ----------
export function longestRoad(s, i) {
  const I = idx(s);
  const mine = Object.keys(s.roads).filter((e) => s.roads[e] === i);
  if (!mine.length) return 0;
  const blocked = (v) => { const b = s.buildings[v]; return b && b.owner !== i; };
  let best = 0;
  const used = new Set();
  const dfs = (v, len) => {
    if (len > best) best = len;
    if (len > 0 && blocked(v)) return;
    for (const e of I.vEdges[v]) {
      if (s.roads[e] !== i || used.has(e)) continue;
      used.add(e);
      const E = I.E[e];
      dfs(E.a === v ? E.b : E.a, len + 1);
      used.delete(e);
    }
  };
  const starts = new Set(); for (const e of mine) { starts.add(I.E[e].a); starts.add(I.E[e].b); }
  for (const v of starts) dfs(v, 0);
  return best;
}
function updateLongest(s) {
  const lens = s.players.map((p) => longestRoad(s, p.i));
  const holder = s.longest;
  const holderLen = holder != null ? lens[holder] : 0;
  let max = Math.max(...lens);
  if (max < 5) { if (holder != null) log(s, pn(s, holder) + ' verliert die Längste Handelsstraße.'); s.longest = null; s.longestLen = 0; return; }
  if (holder != null && holderLen === max) { s.longestLen = max; return; }
  const cands = lens.map((l, k) => (l === max ? k : -1)).filter((k) => k >= 0);
  if (cands.length === 1) {
    if (holder !== cands[0]) log(s, pn(s, cands[0]) + ' erhält die Längste Handelsstraße (' + max + ').', cands[0]);
    s.longest = cands[0]; s.longestLen = max;
  } else { // Gleichstand nach Unterbrechung: niemand
    s.longest = null; s.longestLen = max;
  }
}
function updateArmy(s, i) {
  const k = s.players[i].knights;
  if (k < 3) return;
  if (s.army == null || (s.army !== i && k > s.players[s.army].knights)) {
    s.army = i; log(s, pn(s, i) + ' hat jetzt die Größte Piratenmacht.', i);
  }
}

// ---------- Ertrag ----------
function produce(s, roll) {
  const I = idx(s);
  const want = s.players.map(() => emptyRes());
  for (const h of s.board.hexes) {
    if (h.number !== roll || h.id === s.robber || h.type === 'wueste') continue;
    for (const v of h.verts) { const b = s.buildings[v]; if (b) want[b.owner][h.type] += b.type === 'city' ? 2 : 1; }
  }
  for (const k of RES) {
    const total = want.reduce((a, w) => a + w[k], 0);
    if (!total) continue;
    const receivers = want.filter((w) => w[k] > 0).length;
    if (total > s.bank[k] && receivers > 1) { log(s, 'Nicht genug ' + RES_NAME[k] + ' im Vorrat – niemand erhält ' + RES_NAME[k] + '.'); continue; }
    want.forEach((w, pi) => { if (w[k]) { const n = Math.min(w[k], s.bank[k]); s.players[pi].res[k] += n; s.bank[k] -= n; } });
  }
  const parts = want.map((w, pi) => { const t = RES.filter((k) => w[k]).map((k) => w[k] + ' ' + RES_NAME[k]).join(', '); return t ? pn(s, pi) + ': ' + t : null; }).filter(Boolean);
  s.lastYield = { roll, seq: ++s.seq, hexes: s.board.hexes.filter((h) => h.number === roll && h.type !== 'wueste').map((h) => h.id), robbed: s.robber, want, turn: s.turn };
  if (parts.length) log(s, 'Ertrag – ' + parts.join(' · '));
  else log(s, 'Kein Ertrag.');
  return want;
}

// ---------- Aktionen ----------
// action: {type, ...}; actor = Spielerindex, der die Aktion auslöst
export function apply(state, actor, a) {
  const s = clone(state);
  const err = (m) => { throw new Error(m); };
  const me = s.players[actor];
  if (!me) err('Unbekannter Spieler');
  if (s.phase === 'gameover' && a.type !== 'noop') err('Das Spiel ist vorbei.');
  const isCur = actor === s.current;
  const I = idx(s);

  switch (a.type) {
    case 'startroll': {
      if (s.phase !== 'startroll' || !isCur) err('Nicht dran');
      const r = (s.realDice && process_ok(a.dice)) ? a.dice : [d6(), d6()];
      const R = s.startRound || (s.startRound = { contenders: s.players.map((p) => p.i), rolls: {} });
      R.rolls[actor] = r; s.dice = r;
      s.startRolls.push({ i: actor, roll: r });
      log(s, pn(s, actor) + ' würfelt ' + (r[0] + r[1]) + ' für die Startreihenfolge.', actor);
      const next = R.contenders.find((c) => !R.rolls[c]);
      if (next != null) { s.current = next; break; }
      const tot = (c) => R.rolls[c][0] + R.rolls[c][1];
      const max = Math.max(...R.contenders.map(tot));
      const best = R.contenders.filter((c) => tot(c) === max);
      if (best.length > 1) {
        s.startRound = { contenders: best, rolls: {} }; s.current = best[0];
        log(s, 'Gleichstand – ' + best.map((b) => pn(s, b)).join(', ') + ' würfeln noch einmal.');
        break;
      }
      const first = best[0];
      const n = s.players.length;
      const order = []; for (let k = 0; k < n; k++) order.push((first + k) % n);
      s.setup = { order: [...order, ...order.slice().reverse()], pos: 0, step: 'settlement', lastVertex: null };
      s.phase = 'setup'; s.current = first; s.startOrder = order; s.startRound = null;
      log(s, pn(s, first) + ' beginnt und setzt die erste Siedlung.', first);
      break;
    }
    case 'place': {
      if (s.phase === 'setup') {
        if (!isCur) err('Nicht dran');
        const st = s.setup;
        if (st.step === 'settlement') {
          if (a.kind !== 'settlement' || !canSettlement(s, actor, a.id, true)) err('Hier kann keine Siedlung stehen.');
          s.buildings[a.id] = { owner: actor, type: 'settlement' }; me.left.settlement--;
          st.lastVertex = a.id; st.step = 'road';
          const second = st.pos >= s.players.length;
          if (second) {
            const got = emptyRes();
            for (const h of I.vHexes[a.id]) { const H = I.H[h]; if (H.type !== 'wueste') got[H.type]++; }
            gain(s, me, got);
            const t = RES.filter((k) => got[k]).map((k) => got[k] + ' ' + RES_NAME[k]).join(', ');
            log(s, pn(s, actor) + ' setzt die zweite Siedlung in ' + (I.V[a.id].name || 'eine Kreuzung') + (t ? ' und erhält ' + t : '') + '.', actor);
          } else log(s, pn(s, actor) + ' setzt eine Siedlung in ' + (I.V[a.id].name || '?') + '.', actor);
        } else {
          if (a.kind !== 'road' || !canRoad(s, actor, a.id, st.lastVertex)) err('Die Straße muss an die neue Siedlung grenzen.');
          s.roads[a.id] = actor; me.left.road--;
          st.pos++; st.step = 'settlement'; st.lastVertex = null;
          if (st.pos >= st.order.length) {
            s.phase = 'roll'; s.current = s.startOrder[0]; s.turn++; s.dice = null;
            log(s, 'Aufbau fertig. ' + pn(s, s.current) + ' beginnt.', s.current);
          } else s.current = st.order[st.pos];
        }
        break;
      }
      if ((s.phase !== 'main' && s.phase !== 'sbp') || !isCur || s.pending) err('Gerade nicht möglich.');
      if (a.kind === 'road') {
        if (!canRoad(s, actor, a.id)) err('Hier darf keine Straße gebaut werden.');
        if (me.left.road <= 0) err('Keine Straßen mehr übrig.');
        if (s.freeRoads > 0) s.freeRoads--; else { if (!canAfford(me, COST.road)) err('Zu wenig Rohstoffe.'); pay(s, me, COST.road); }
        s.roads[a.id] = actor; me.left.road--; s.hasBuilt = true;
        log(s, pn(s, actor) + ' baut eine Straße.', actor);
        if (s.freeRoads > 0 && !s.board.edges.some((e) => canRoad(s, actor, e.id))) s.freeRoads = 0;
        if (me.left.road <= 0) s.freeRoads = 0;
        updateLongest(s);
      } else if (a.kind === 'settlement') {
        if (s.freeRoads) err('Erst die freien Straßen bauen.');
        if (!canSettlement(s, actor, a.id)) err('Hier darf keine Siedlung gebaut werden.');
        if (me.left.settlement <= 0) err('Keine Siedlungen mehr übrig.');
        if (!canAfford(me, COST.settlement)) err('Zu wenig Rohstoffe.');
        pay(s, me, COST.settlement); s.buildings[a.id] = { owner: actor, type: 'settlement' }; me.left.settlement--; s.hasBuilt = true;
        log(s, pn(s, actor) + ' gründet eine Siedlung in ' + (I.V[a.id].name || '?') + '.', actor);
        updateLongest(s);
      } else if (a.kind === 'city') {
        if (s.freeRoads) err('Erst die freien Straßen bauen.');
        if (!canCity(s, actor, a.id)) err('Nur auf eigene Siedlungen.');
        if (me.left.city <= 0) err('Keine Städte mehr übrig.');
        if (!canAfford(me, COST.city)) err('Zu wenig Rohstoffe.');
        pay(s, me, COST.city); s.buildings[a.id].type = 'city'; me.left.city--; me.left.settlement++; s.hasBuilt = true;
        log(s, pn(s, actor) + ' baut ' + (I.V[a.id].name || '?') + ' zur Stadt aus.', actor);
      } else if (a.kind === 'landmark') {
        if (s.freeRoads) err('Erst die freien Straßen bauen.');
        if (!canLandmark(s, actor, a.id)) err('Hier kann kein Wahrzeichen gebaut werden.');
        if (!canAfford(me, COST.landmark)) err('Zu wenig Rohstoffe.');
        pay(s, me, COST.landmark); s.landmarks[a.id] = actor; me.landmarks++; s.hasBuilt = true;
        const L = LANDMARKS[I.V[a.id].landmark] || { name: 'Wahrzeichen', reward: {} };
        let rw = '';
        if (L.reward.res) { gain(s, me, L.reward.res); rw = RES.filter((k) => L.reward.res[k]).map((k) => RES_NAME[k]).join(' + '); }
        if (L.reward.road) { if (me.left.road > 0) { s.freeRoads += L.reward.road; rw = 'eine kostenlose Straße'; } else rw = 'keine Straße (alle verbaut)'; }
        if (L.reward.dev) { let n = 0; for (; n < L.reward.dev && s.deck.length; n++) me.dev.push({ type: s.deck.pop(), turn: s.turn }); rw = n ? (n > 1 ? n + ' Entwicklungskarten' : 'eine Entwicklungskarte') : 'nichts (Stapel leer)'; }
        log(s, pn(s, actor) + ' errichtet ' + L.name + ' und erhält ' + rw + '.', actor);
        updateLongest(s);
      } else err('Unbekannt');
      if (s.phase !== 'sbp') checkWin(s);
      break;
    }
    case 'roll': {
      if (s.phase !== 'roll' || !isCur || s.pending) err('Gerade nicht möglich.');
      const r = (s.realDice && process_ok(a.dice)) ? a.dice : [d6(), d6()];
      s.dice = r; const t = r[0] + r[1];
      log(s, pn(s, actor) + ' würfelt ' + t + '.', actor);
      s.phase = 'main'; s.hasBuilt = false;
      if (t === 7) {
        s.lastYield = { roll: 7, seq: ++s.seq, hexes: [], want: null, turn: s.turn };
        const dis = {};
        for (const p of s.players) { const n = handSize(p); if (n > 7) dis[p.i] = Math.floor(n / 2); }
        s.pending = { robber: true };
        if (Object.keys(dis).length) { s.pending.discard = dis; log(s, 'Eine 7! ' + Object.keys(dis).map((k) => pn(s, +k) + ' gibt ' + dis[k] + ' ab').join(', ') + '.'); }
        else log(s, 'Eine 7! Versetze die Schatzkiste.');
      } else produce(s, t);
      break;
    }
    case 'discard': {
      const need = s.pending?.discard?.[actor];
      if (!need) err('Du musst nichts abgeben.');
      const n = sum(a.res);
      if (n !== need) err('Bitte genau ' + need + ' Karten wählen.');
      if (!canAfford(me, a.res)) err('So viele Karten hast du nicht.');
      pay(s, me, a.res);
      delete s.pending.discard[actor];
      if (!Object.keys(s.pending.discard).length) delete s.pending.discard;
      log(s, pn(s, actor) + ' gibt ' + n + ' Karten ab.', actor);
      break;
    }
    case 'robber': {
      if (!s.pending?.robber || !isCur) err('Gerade nicht möglich.');
      if (s.pending.discard) err('Erst müssen alle Karten abgeben.');
      if (a.hex === s.robber || !I.H[a.hex]) err('Die Schatzkiste muss auf ein anderes Feld.');
      const old = I.H[s.robber];
      s.robber = a.hex;
      if (I.H[a.hex].type === 'wueste' && old && old.type !== 'wueste' && RES.includes(old.type)) {
        if (s.bank[old.type] > 0) { s.bank[old.type]--; me.res[old.type]++; log(s, pn(s, actor) + ' stellt die Schatzkiste zurück auf die Boberger Dünen und erhält 1 ' + RES_NAME[old.type] + ' aus dem Vorrat.', actor, { dunes: true, p: actor, res: old.type }); }
      }
      // Auf den Boberger Dünen wird nicht geraubt
      const victims = I.H[a.hex].type === 'wueste' ? [] : [...new Set(I.H[a.hex].verts.map((v) => s.buildings[v]?.owner).filter((o) => o != null && o !== actor && handSize(s.players[o]) > 0))];
      log(s, pn(s, actor) + ' versetzt die Schatzkiste.', actor);
      delete s.pending.robber;
      if (victims.length) s.pending.steal = victims;
      if (!s.pending.steal) s.pending = null;
      break;
    }
    case 'steal': {
      if (!s.pending?.steal || !isCur || !s.pending.steal.includes(a.victim)) err('Gerade nicht möglich.');
      steal(s, actor, a.victim, a.pick); s.pending = null; break;
    }
    case 'bank': {
      if (s.phase !== 'main' || !isCur || s.pending) err('Gerade nicht möglich.');
      if (s.hasBuilt) err('Nach dem Bauen darf nicht mehr gehandelt werden.');
      if (!RES.includes(a.give) || !RES.includes(a.get) || a.give === a.get) err('Ungültig');
      if (me.res[a.give] < 3) err('Du brauchst 3 gleiche Karten.');
      if (s.bank[a.get] < 1) err('Vorrat leer.');
      me.res[a.give] -= 3; s.bank[a.give] += 3; me.res[a.get]++; s.bank[a.get]--;
      log(s, pn(s, actor) + ' tauscht 3 ' + RES_NAME[a.give] + ' gegen 1 ' + RES_NAME[a.get] + ' (Vorrat).', actor);
      break;
    }
    case 'offer': { // nur der aktive Spieler bietet an
      if (s.phase !== 'main' || !isCur || s.pending) err('Gerade nicht möglich.');
      if (s.hasBuilt) err('Nach dem Bauen darf nicht mehr gehandelt werden.');
      if (!canAfford(me, a.give)) err('Das hast du nicht.');
      if (!sum(a.give) || !sum(a.get)) err('Beide Seiten brauchen Karten.');
      s.trade = { id: ++s.seq, from: actor, give: a.give, get: a.get, to: a.to ?? null, declined: [], accepted: [], counters: {} };
      if (a.bot) s.botOfferTurn = s.turn + ':' + actor;
      log(s, pn(s, actor) + ' bietet einen Tausch an.', actor);
      break;
    }
    case 'accept': { // Zusage: der Anbieter wählt danach aus, mit wem er tauscht
      const t = s.trade; if (!t || actor === t.from) err('Kein Angebot.');
      if (t.to != null && t.to !== actor) err('Das Angebot gilt nicht für dich.');
      if (!canAfford(me, t.get)) err('Du hast nicht genug Karten.');
      t.accepted = t.accepted || []; t.declined = t.declined.filter((x) => x !== actor);
      if (!t.accepted.includes(actor)) t.accepted.push(actor);
      if (t.counters) delete t.counters[actor];
      log(s, pn(s, actor) + ' würde tauschen.', actor);
      break;
    }
    case 'counter': { // Gegenangebot eines Mitspielers
      const t = s.trade; if (!t || actor === t.from) err('Kein Angebot.');
      if (!sum(a.give || {}) || !sum(a.get || {})) err('Beide Seiten brauchen Karten.');
      if (!canAfford(me, a.give)) err('Das hast du nicht.');
      t.counters = t.counters || {}; t.counters[actor] = { give: a.give, get: a.get };
      t.accepted = (t.accepted || []).filter((x) => x !== actor); t.declined = t.declined.filter((x) => x !== actor);
      log(s, pn(s, actor) + ' macht ein Gegenangebot.', actor);
      break;
    }
    case 'confirm': { // Anbieter tauscht mit einer Person, die zugesagt oder ein Gegenangebot gemacht hat
      const t = s.trade; if (!t || actor !== t.from) err('Kein Angebot.');
      const other = s.players[a.with]; if (!other) err('Unbekannt');
      let give, get; // aus Sicht des Anbieters
      if (a.counter) { const c = t.counters?.[a.with]; if (!c) err('Kein Gegenangebot.'); give = c.get; get = c.give; }
      else { if (!(t.accepted || []).includes(a.with)) err('Diese Person hat nicht zugesagt.'); give = t.give; get = t.get; }
      if (!canAfford(me, give)) err('Du hast die Karten nicht mehr.');
      if (!canAfford(other, get)) err(pn(s, a.with) + ' hat die Karten nicht mehr.');
      for (const k of RES) { me.res[k] += (get[k] || 0) - (give[k] || 0); other.res[k] += (give[k] || 0) - (get[k] || 0); }
      log(s, pn(s, actor) + ' tauscht mit ' + pn(s, a.with) + '.', actor, { trade: true, p: actor, w: a.with, give, get });
      s.trade = null; break;
    }
    case 'decline': { const t = s.trade; if (!t) break; if (actor === t.from) { s.trade = null; log(s, 'Angebot zurückgezogen.'); } else { if (!t.declined.includes(actor)) t.declined.push(actor); t.accepted = (t.accepted || []).filter((x) => x !== actor); if (t.counters) delete t.counters[actor]; } break; }
    case 'buydev': {
      if ((s.phase !== 'main' && s.phase !== 'sbp') || !isCur || s.pending || s.freeRoads) err('Gerade nicht möglich.');
      if (!s.deck.length) err('Keine Entwicklungskarten mehr.');
      if (!canAfford(me, COST.dev)) err('Zu wenig Rohstoffe.');
      pay(s, me, COST.dev); const c = s.deck.pop(); me.dev.push({ type: c, turn: s.turn }); s.hasBuilt = true;
      log(s, pn(s, actor) + ' kauft eine Entwicklungskarte.', actor);
      if (s.phase !== 'sbp') checkWin(s);
      break;
    }
    case 'playdev': {
      if (!isCur || (s.phase !== 'main' && s.phase !== 'roll') || s.pending || s.freeRoads) err('Gerade nicht möglich.');
      if (s.devPlayed) err('Pro Zug nur eine Entwicklungskarte.');
      const k = me.dev.findIndex((d) => d.type === a.card && d.turn !== s.turn);
      if (k < 0) err('Diese Karte kannst du jetzt nicht spielen.');
      if (a.card === 'sieg') err('Siegpunktkarten werden nicht ausgespielt.');
      me.dev.splice(k, 1); s.devPlayed = true;
      if (a.card === 'ritter') {
        me.knights++; updateArmy(s, actor);
        s.pending = { robber: true, back: s.phase };
        log(s, pn(s, actor) + ' spielt einen Piraten aus.', actor, { dev: 'ritter', p: actor });
      } else if (a.card === 'erfindung') {
        if (!a.res || sum(a.res) !== 2) err('Wähle 2 Rohstoffe.');
        gain(s, me, a.res); log(s, pn(s, actor) + ' spielt Erfindung und nimmt sich ' + RES.filter((k) => a.res[k]).map((k) => a.res[k] + ' ' + RES_NAME[k]).join(' und ') + '.', actor, { dev: 'erfindung', p: actor, res: { ...a.res } });
      } else if (a.card === 'monopol') {
        if (!RES.includes(a.res)) err('Wähle einen Rohstoff.');
        let n = 0; const from = {}; for (const p of s.players) if (p.i !== actor) { n += p.res[a.res]; from[p.i] = p.res[a.res]; me.res[a.res] += p.res[a.res]; p.res[a.res] = 0; }
        log(s, pn(s, actor) + ' spielt Monopol auf ' + RES_NAME[a.res] + ' und erhält ' + n + '.', actor, { dev: 'monopol', p: actor, r: a.res, n, from });
      } else if (a.card === 'strassenbau') {
        if (s.phase !== 'main') err('Erst würfeln.');
        s.freeRoads += Math.min(2, me.left.road); log(s, pn(s, actor) + ' spielt Straßenbau.', actor, { dev: 'strassenbau', p: actor });
      }
      checkWin(s);
      break;
    }
    case 'endturn': {
      if (s.phase !== 'main' || !isCur || s.pending) err('Gerade nicht möglich.');
      s.freeRoads = 0; s.trade = null;
      if (s.sbp && s.players.length > 1) {
        // Sonderbauphase: alle anderen dürfen der Reihe nach bauen oder eine Entwicklung kaufen (kein Handel)
        const n = s.players.length; const q = []; for (let k = 1; k < n; k++) q.push((actor + k) % n);
        s.sbpState = { owner: actor, queue: q }; s.phase = 'sbp'; s.current = q[0]; s.hasBuilt = false;
        log(s, 'Sonderbauphase: ' + pn(s, s.current) + ' darf bauen.', s.current);
        break;
      }
      nextTurn(s, actor);
      break;
    }
    case 'sbpdone': {
      if (s.phase !== 'sbp' || !isCur || s.pending) err('Gerade nicht möglich.');
      s.freeRoads = 0;
      const q = s.sbpState.queue; q.shift();
      if (q.length) { s.current = q[0]; break; }
      const owner = s.sbpState.owner; s.sbpState = null; nextTurn(s, owner);
      break;
    }
    case 'skipfree': { if (!isCur) err('Nicht dran'); s.freeRoads = 0; break; }
    default: err('Unbekannte Aktion ' + a.type);
  }
  // nach Ritter vor dem Würfeln: zurück in Würfelphase
  if (s.pending === null && state.pending?.back === 'roll' && a.type !== 'roll') s.phase = 'roll';
  if (s.pending && !Object.keys(s.pending).filter((k) => k !== 'back').length) s.pending = null;
  return s;
}
function nextTurn(s, from) {
  s.current = (from + 1) % s.players.length; s.turn++;
  s.phase = 'roll'; s.hasBuilt = false; s.devPlayed = false; s.dice = null;
  log(s, pn(s, s.current) + ' ist am Zug.', s.current);
  checkWin(s);
}
function process_ok(d) { return Array.isArray(d) && d.length === 2 && d.every((x) => Number.isInteger(x) && x >= 1 && x <= 6); }

// Die Karten des Opfers liegen verdeckt und gemischt; der Räuber tippt eine an (pick).
function steal(s, thief, victim, pick) {
  const v = s.players[victim]; const pool = [];
  for (const k of RES) for (let n = 0; n < v.res[k]; n++) pool.push(k);
  if (!pool.length) return;
  shuffle(pool, Math.random);
  const k = pool[Number.isInteger(pick) && pick >= 0 && pick < pool.length ? pick : Math.floor(Math.random() * pool.length)];
  v.res[k]--; s.players[thief].res[k]++;
  s.lastSteal = { thief, victim, res: k, seq: ++s.seq };
  log(s, pn(s, thief) + ' raubt ' + pn(s, victim) + ' eine Karte.', thief, { steal: true, p: thief, v: victim, res: k });
}

// Für Mitspieler auf anderen Geräten: geheime Infos ausblenden
export function redact(s, visibleSeats) {
  const r = clone(s);
  r.deck = r.deck.map(() => 0);
  for (const p of r.players) if (!visibleSeats.includes(p.i)) {
    p.handCount = handSize(p); p.res = null;
    p.devCount = p.dev.length; if (s.phase === 'gameover') p.devSieg = p.dev.filter((d) => d.type === 'sieg').length; p.dev = null;
  }
  for (const e of r.log) if (e.ev?.steal && !visibleSeats.includes(e.ev.p) && !visibleSeats.includes(e.ev.v)) e.ev = { ...e.ev, res: null };
  if (r.lastSteal && !visibleSeats.includes(r.lastSteal.thief) && !visibleSeats.includes(r.lastSteal.victim)) r.lastSteal.res = null;
  return r;
}
