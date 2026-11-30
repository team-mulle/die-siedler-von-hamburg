// Computer-Gegner: einfache, aber vernünftige Heuristik. Läuft nur beim Gastgeber.
// botAct(s, i) liefert die nächste Aktion für Sitz i oder null.
import * as E from './engine.js';

const pips = (n) => (n ? 6 - Math.abs(7 - n) : 0);
const sumR = (r) => E.RES.reduce((a, k) => a + (r[k] || 0), 0);

function vertexScore(s, vid, i) {
  const I = E.idx(s); const P = s.players[i];
  let sc = 0; const types = new Set();
  for (const h of I.vHexes[vid]) {
    const H = I.H[h]; if (H.type === 'wueste') continue;
    let p = pips(H.number); if (h === s.robber) p *= 0.4;
    sc += p; types.add(H.type);
  }
  // Rohstoffe, die man noch nicht hat, sind mehr wert
  const have = new Set();
  for (const [v, b] of Object.entries(s.buildings)) if (b.owner === i) for (const h of I.vHexes[v]) have.add(I.H[h].type);
  for (const t of types) if (!have.has(t)) sc += 1.5;
  sc += types.size * 0.5;
  if (P && types.has('holz') && types.has('lehm')) sc += 0.5;
  return sc;
}

function passable(s, v, i) {
  const vx = E.idx(s).V[v]; const b = s.buildings[v];
  if (b) return b.owner === i;
  if (vx.kind === 'settle') return false;
  if (vx.kind === 'landmark') return s.landmarks[v] != null;
  return true;
}

// Abstand (in Straßen) von w zum nächsten Ziel, Bewertung = Wert/(1+Abstand)
function roadValue(s, w, i, targets) {
  const I = E.idx(s);
  const seen = new Map([[w, 0]]); const q = [w]; let best = 0;
  while (q.length) {
    const u = q.shift(); const d = seen.get(u);
    if (targets.has(u)) best = Math.max(best, targets.get(u) / (1 + d));
    if (d >= 4) continue;
    if (u !== w && !passable(s, u, i)) continue;
    if (u === w && !passable(s, u, i) && !(s.buildings[u]?.owner === i)) continue;
    for (const e of I.vEdges[u]) {
      const o = s.roads[e]; if (o != null && o !== i) continue;
      const E2 = I.E[e]; const x = E2.a === u ? E2.b : E2.a;
      if (!seen.has(x)) { seen.set(x, d + 1); q.push(x); }
    }
  }
  return best;
}

function roadTargets(s, i) {
  const t = new Map();
  for (const v of s.board.vertices) {
    if (v.kind === 'settle' && !s.buildings[v.id] && s.players[i].left.settlement > 0) t.set(v.id, vertexScore(s, v.id, i));
    if (v.kind === 'landmark' && s.landmarks[v.id] == null) t.set(v.id, 4);
  }
  return t;
}

function bestRoad(s, i, edges) {
  const I = E.idx(s); const T = roadTargets(s, i);
  let best = null, bv = -1;
  for (const eid of edges) {
    const e = I.E[eid];
    const v = Math.max(roadValue(s, e.a, i, T), roadValue(s, e.b, i, T)) + Math.random() * 0.01;
    if (v > bv) { bv = v; best = eid; }
  }
  return { id: best, value: bv };
}

function goals(s, i) {
  const P = s.players[i]; const L = E.legal({ ...s, pending: null, freeRoads: 0 }, i);
  const g = [];
  const ownSett = Object.values(s.buildings).some((b) => b.owner === i && b.type === 'settlement');
  if (ownSett && P.left.city > 0) g.push('city');
  const spots = s.board.vertices.some((v) => E.canSettlement(s, i, v.id));
  if (spots && P.left.settlement > 0) g.push('settlement');
  if (s.board.vertices.some((v) => E.canLandmark(s, i, v.id))) g.push('landmark');
  if (!spots && P.left.road > 0) g.push('road');
  if (s.deck.length) g.push('dev');
  return g;
}

function tradeFor(P, cost) {
  const need = E.RES.filter((k) => (P.res[k] || 0) < (cost[k] || 0));
  if (!need.length) return null;
  const missing = need.reduce((a, k) => a + cost[k] - P.res[k], 0);
  const spare = E.RES.map((k) => [k, Math.floor(Math.max(0, P.res[k] - (cost[k] || 0)) / E.VORRAT_TAUSCH)]);
  if (spare.reduce((a, [, n]) => a + n, 0) < missing) return null;
  spare.sort((a, b) => P.res[b[0]] - P.res[a[0]]);
  const give = spare.find(([, n]) => n > 0)[0];
  return { type: 'bank', give, get: need[0] };
}

function discardChoice(P, n) {
  const r = { ...P.res }; const out = Object.fromEntries(E.RES.map((k) => [k, 0]));
  for (let k = 0; k < n; k++) { const top = E.RES.slice().sort((a, b) => r[b] - r[a])[0]; r[top]--; out[top]++; }
  return out;
}

function robberHex(s, i) {
  const I = E.idx(s); let best = null, bv = -1e9;
  for (const h of s.board.hexes) {
    if (h.id === s.robber) continue;
    let v = 0;
    for (const vid of h.verts) {
      const b = s.buildings[vid]; if (!b) continue;
      const w = (b.type === 'city' ? 2 : 1) * (pips(h.number) + 0.5);
      if (b.owner === i) v -= w * 3; else v += w * (1 + E.vpPublic(s, b.owner) / 4) + (E.handSize(s.players[b.owner]) > 0 ? 1 : 0);
    }
    v += Math.random() * 0.1;
    if (v > bv) { bv = v; best = h.id; }
  }
  return best;
}

function wantedRes(s, i) {
  const P = s.players[i];
  for (const g of goals(s, i)) {
    const c = E.COST[g]; if (!c) continue;
    const need = E.RES.filter((k) => (P.res[k] || 0) < (c[k] || 0));
    if (need.length) return { goal: g, cost: c, need };
  }
  return null;
}

// Antwort auf ein Tauschangebot eines Mitspielers
function tradeAnswer(s, i) {
  const t = s.trade; const P = s.players[i];
  if (!E.canAfford(P, t.get)) return { type: 'decline' };
  const w = wantedRes(s, i);
  if (!w) return { type: 'decline' };
  const gains = E.RES.filter((k) => t.give[k] && w.need.includes(k)).length;
  const loses = E.RES.some((k) => t.get[k] && P.res[k] - t.get[k] < (w.cost[k] || 0));
  const fair = sumR(t.give) >= sumR(t.get);
  const leaderClose = E.vpPublic(s, t.from) >= s.target - 2;
  return gains && !loses && fair && !leaderClose ? { type: 'accept' } : { type: 'decline' };
}

export function botAct(s, i) {
  const P = s.players[i];
  if (!P || s.phase === 'gameover') return null;
  if (s.pending?.discard?.[i]) return { type: 'discard', res: discardChoice(P, s.pending.discard[i]) };
  if (s.trade && s.trade.from !== i && (s.trade.to == null || s.trade.to === i) && !s.trade.declined.includes(i) && !(s.trade.accepted || []).includes(i) && !s.trade.counters?.[i]) return tradeAnswer(s, i);
  if (s.current !== i) return null;
  if (s.trade && s.trade.from === i) {
    // eigenes Angebot: mit der ersten Zusage tauschen; sonst warten, bis alle abgelehnt haben (der Gastgeber zieht es nach einer Weile zurück)
    const acc = (s.trade.accepted || []).find((x) => E.canAfford(s.players[x], s.trade.get));
    if (acc != null && E.canAfford(P, s.trade.give)) return { type: 'confirm', with: acc };
    const others = s.players.filter((p) => p.i !== i && (s.trade.to == null || s.trade.to === p.i));
    if (others.every((p) => s.trade.declined.includes(p.i))) return { type: 'decline' };
    return null;
  }
  if (s.phase === 'startroll') return { type: 'startroll' };
  if (s.phase === 'setup') {
    const L = E.legal(s, i);
    if (s.setup.step === 'settlement') {
      const best = L.settlements.map((v) => [v, vertexScore(s, v, i) + Math.random() * 0.3]).sort((a, b) => b[1] - a[1])[0];
      return { type: 'place', kind: 'settlement', id: best[0] };
    }
    return { type: 'place', kind: 'road', id: bestRoad(s, i, L.roads).id };
  }
  if (s.pending?.discard) return null; // warten, bis alle abgegeben haben
  if (s.pending?.robber) return { type: 'robber', hex: robberHex(s, i) };
  if (s.pending?.steal) {
    const v = s.pending.steal.slice().sort((a, b) => E.vpPublic(s, b) - E.vpPublic(s, a))[0];
    return { type: 'steal', victim: v, pick: Math.floor(Math.random() * Math.max(1, E.handSize(s.players[v]))) };
  }
  const playable = (t) => !s.devPlayed && P.dev.some((d) => d.type === t && d.turn !== s.turn);
  if (s.phase === 'roll') {
    const I = E.idx(s);
    const blocked = I.H[s.robber].verts.some((v) => s.buildings[v]?.owner === i);
    if (blocked && playable('ritter')) return { type: 'playdev', card: 'ritter' };
    return { type: 'roll' };
  }
  const easy = P.level === 'leicht';
  if (s.phase === 'sbp') {
    // Sonderbauphase: nur bauen oder Entwicklung kaufen
    const L = E.legal(s, i);
    if (!easy || Math.random() < 0.5) {
      if (L.cities.length) return { type: 'place', kind: 'city', id: +L.cities.map((v) => [v, vertexScore(s, +v, i)]).sort((a, b) => b[1] - a[1])[0][0] };
      if (L.settlements.length) return { type: 'place', kind: 'settlement', id: L.settlements.map((v) => [v, vertexScore(s, v, i)]).sort((a, b) => b[1] - a[1])[0][0] };
      if (L.landmarks.length) return { type: 'place', kind: 'landmark', id: L.landmarks[0] };
    }
    return { type: 'sbpdone' };
  }
  if (s.phase !== 'main') return null;
  const L = E.legal(s, i);
  // leicht: baut seltener und spielt einfacher
  if (easy && !s.freeRoads && Math.random() < 0.35) return { type: 'endturn' };
  if (s.freeRoads > 0) {
    if (!L.roads.length) return { type: 'skipfree' };
    return { type: 'place', kind: 'road', id: bestRoad(s, i, L.roads).id };
  }
  // Entwicklungskarten
  if (playable('ritter') && P.knights + 1 >= E.PIRATENMACHT_MIN && (s.army == null || (s.army !== i && P.knights + 1 > s.players[s.army].knights))) return { type: 'playdev', card: 'ritter' };
  const w = wantedRes(s, i);
  if (playable('erfindung') && w) {
    const res = Object.fromEntries(E.RES.map((k) => [k, 0]));
    const need = []; for (const k of w.need) for (let n = P.res[k]; n < w.cost[k]; n++) need.push(k);
    while (need.length < 2) need.push(w.need[0]);
    res[need[0]]++; res[need[1]]++;
    if (E.RES.every((k) => s.bank[k] >= res[k])) return { type: 'playdev', card: 'erfindung', res };
  }
  if (playable('monopol') && w) return { type: 'playdev', card: 'monopol', res: w.need[0] };
  if (playable('strassenbau') && P.left.road >= 2 && L.roads.length && !s.board.vertices.some((v) => E.canSettlement(s, i, v.id))) return { type: 'playdev', card: 'strassenbau' };
  // Bauen (beste zuerst)
  if (L.cities.length) {
    const best = L.cities.map((v) => [v, vertexScore(s, +v, i)]).sort((a, b) => b[1] - a[1])[0];
    return { type: 'place', kind: 'city', id: +best[0] };
  }
  if (L.settlements.length) {
    const best = L.settlements.map((v) => [v, vertexScore(s, v, i)]).sort((a, b) => b[1] - a[1])[0];
    return { type: 'place', kind: 'settlement', id: best[0] };
  }
  if (L.landmarks.length) return { type: 'place', kind: 'landmark', id: L.landmarks[0] };
  // Tauschangebot an die Mitspieler (höchstens eins pro Runde für alle Computer zusammen): 1 überzählige Karte gegen 1 fehlende
  if (!s.hasBuilt && !s.trade && s.botOfferTurn !== s.turn + ':' + i && !easy && (s.lastBotOffer == null || s.turn - s.lastBotOffer >= s.players.length)) {
    const w2 = wantedRes(s, i);
    if (w2 && w2.need.length) {
      const need = w2.need.find((k) => (w2.cost[k] || 0) - P.res[k] === 1) || w2.need[0];
      const spare = E.RES.filter((k) => k !== need && P.res[k] - (w2.cost[k] || 0) >= 2).sort((a, b) => P.res[b] - P.res[a])[0];
      if (spare && s.players.some((p) => p.i !== i && p.device !== 'bot')) {
        const z = Object.fromEntries(E.RES.map((k) => [k, 0]));
        return { type: 'offer', give: { ...z, [spare]: 1 }, get: { ...z, [need]: 1 }, to: null, bot: true };
      }
    }
  }
  // Tauschen mit dem Vorrat, um ein Ziel zu erreichen
  if (!s.hasBuilt) for (const g of goals(s, i)) {
    const tr = tradeFor(P, E.COST[g]);
    if (tr && s.bank[tr.get] > 0) return tr;
  }
  // Straße Richtung nächster Bauplatz
  const wantSettle = P.left.settlement > 0 && !s.board.vertices.some((v) => E.canSettlement(s, i, v.id));
  if (L.roads.length && (wantSettle || s.board.vertices.some((v) => v.kind === 'landmark' && s.landmarks[v.id] == null)) ) {
    const r = bestRoad(s, i, L.roads);
    const keepForSettle = E.canAfford(P, E.COST.settlement) && !wantSettle;
    if (r.value > 0.5 && !keepForSettle) return { type: 'place', kind: 'road', id: r.id };
  }
  if (E.canAfford(P, E.COST.dev) && s.deck.length) {
    // Entwicklung nur, wenn keine Stadt in Reichweite ist
    const nearCity = P.res.stahl >= 2 && P.res.getreide >= 1 && goals(s, i)[0] === 'city';
    if (!nearCity) return { type: 'buydev' };
  }
  return { type: 'endturn' };
}

// Notfall: falls eine Aktion abgelehnt wurde
export function botFallback(s, i) {
  const P = s.players[i];
  if (s.pending?.discard?.[i]) return { type: 'discard', res: discardChoice(P, s.pending.discard[i]) };
  if (s.trade && s.trade.from !== i) return { type: 'decline' };
  if (s.current !== i) return null;
  if (s.freeRoads) return { type: 'skipfree' };
  if (s.trade && s.trade.from === i) return { type: 'decline' };
  if (s.phase === 'main' && !s.pending) return { type: 'endturn' };
  if (s.phase === 'sbp' && !s.pending) return { type: 'sbpdone' };
  if (s.phase === 'roll' && !s.pending) return { type: 'roll' };
  if (s.pending?.robber) { const h = s.board.hexes.find((x) => x.id !== s.robber); return { type: 'robber', hex: h.id }; }
  if (s.pending?.steal) return { type: 'steal', victim: s.pending.steal[0], pick: 0 };
  return null;
}
