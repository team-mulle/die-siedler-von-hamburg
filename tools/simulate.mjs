import { newGame, apply, legal, COST, canAfford, RES, vpTotal, handSize } from '../js/engine.js';
import { BOARD } from '../js/board.js';
let games = 0, wins = 0, turnsTotal = 0;
for (let g = 0; g < 50; g++) {
  const n = 2 + (g % 5);
  let s = newGame(BOARD, Array.from({ length: n }, (_, i) => ({ name: 'P' + i, color: 'c' + i })));
  let steps = 0;
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  while (s.phase !== 'gameover' && steps < 20000) {
    steps++;
    const c = s.current;
    try {
      if (s.pending?.discard) { const i = +Object.keys(s.pending.discard)[0]; const need = s.pending.discard[i]; const res = { holz: 0, lehm: 0, wolle: 0, getreide: 0, stahl: 0 }; let k = need; const P = s.players[i]; for (const r of RES) { const t = Math.min(k, P.res[r]); res[r] = t; k -= t; } s = apply(s, i, { type: 'discard', res }); continue; }
      if (s.phase === 'startroll') { s = apply(s, c, { type: 'startroll' }); continue; }
      const L = legal(s, c);
      if (s.pending?.robber) { s = apply(s, c, { type: 'robber', hex: pick(L.hexes) }); continue; }
      if (s.pending?.steal) { s = apply(s, c, { type: 'steal', victim: pick(s.pending.steal) }); continue; }
      if (s.phase === 'setup') { if (L.settlements.length) s = apply(s, c, { type: 'place', kind: 'settlement', id: pick(L.settlements) }); else s = apply(s, c, { type: 'place', kind: 'road', id: pick(L.roads) }); continue; }
      if (s.phase === 'roll') { const P = s.players[c]; const k = P.dev.find((d) => d.type === 'ritter' && d.turn !== s.turn); if (k && Math.random() < 0.3) { s = apply(s, c, { type: 'playdev', card: 'ritter' }); continue; } s = apply(s, c, { type: 'roll' }); continue; }
      // main
      const P = s.players[c];
      const opts = [];
      if (L.cities.length) opts.push(() => apply(s, c, { type: 'place', kind: 'city', id: pick(L.cities) }));
      if (L.settlements.length) opts.push(() => apply(s, c, { type: 'place', kind: 'settlement', id: pick(L.settlements) }));
      if (L.landmarks.length) opts.push(() => apply(s, c, { type: 'place', kind: 'landmark', id: pick(L.landmarks) }));
      if (L.roads.length && (s.freeRoads || Math.random() < 0.6)) opts.push(() => apply(s, c, { type: 'place', kind: 'road', id: pick(L.roads) }));
      if (!s.freeRoads && canAfford(P, COST.dev) && s.deck.length && Math.random() < 0.5) opts.push(() => apply(s, c, { type: 'buydev' }));
      const playable = P.dev.filter((d) => d.turn !== s.turn && d.type !== 'sieg');
      if (!s.devPlayed && !s.freeRoads && playable.length && Math.random() < 0.3) { const d = pick(playable); opts.push(() => apply(s, c, { type: 'playdev', card: d.type, res: d.type === 'monopol' ? pick(RES) : { holz: 1, lehm: 1 } })); }
      if (!s.hasBuilt && !s.freeRoads) { const give = RES.find((r) => P.res[r] >= 4); if (give) opts.push(() => apply(s, c, { type: 'bank', give, get: pick(RES.filter((r) => r !== give)) })); }
      if (s.freeRoads && !L.roads.length) opts.push(() => apply(s, c, { type: 'skipfree' }));
      if (opts.length) { s = pick(opts)(); } else { s = apply(s, c, { type: 'endturn' }); turnsTotal++; }
    } catch (e) { console.log('ERR', e.message, s.phase, JSON.stringify(s.pending), s.freeRoads); break; }
  }
  games++; if (s.winner != null) wins++;
  // Konsistenz: Kartenzahl
  const tot = RES.map((r) => s.bank[r] + s.players.reduce((a, p) => a + p.res[r], 0));
  if (tot.some((t) => t !== 18)) console.log('Kartenzahl falsch', tot);
  if (g < 5) console.log('n=' + n, 'winner', s.winner, 'VP', s.players.map((p) => vpTotal(s, p.i)), 'steps', steps, 'longest', s.longest, s.longestLen, 'army', s.army, 'lm', Object.keys(s.landmarks).length);
}
console.log('games', games, 'wins', wins, 'avg turns', (turnsTotal / games).toFixed(1));
