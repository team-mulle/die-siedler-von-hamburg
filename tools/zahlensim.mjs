// Zahlenverteilung prüfen: 5 Computer-Spieler, Rohstoff-Ertrag über N Züge
import { newGame, apply, RES } from '../js/engine.js';
import { BOARD } from '../js/board.js';
import { botAct, botFallback } from '../js/bot.js';
const SWAP = process.argv[3] === 'tausch';
const B2 = SWAP ? { ...BOARD, hexes: BOARD.hexes.map((h) => ({ ...h, number: { 8: 2, 4: 9, 14: 3, 2: 8 }[h.id] ?? h.number })) } : BOARD;
const TURNS = +(process.argv[2] || 1000), RND = process.argv[3] === 'zufall';
const got = Object.fromEntries(RES.map((r) => [r, 0])), gave = Object.fromEntries(RES.map((r) => [r, 0])), recv = Object.fromEntries(RES.map((r) => [r, 0]));
let turns = 0, games = 0, rolls = {}; const blocked = { n: 0 };
while (turns < TURNS) {
  let s = newGame(B2, Array.from({ length: 5 }, (_, i) => ({ name: 'B' + i, color: 'c' + i, device: 'bot' })), { randomNumbers: RND });
  games++; let steps = 0, lastTurn = s.turn;
  while (s.phase !== 'gameover' && steps < 30000 && turns < TURNS) {
    steps++; let moved = false;
    for (let i = 0; i < 5 && !moved; i++) {
      let a = botAct(s, i); if (!a) continue;
      const before = s.players.map((p) => ({ ...p.res }));
      try { s = apply(s, i, a); } catch { a = botFallback(s, i); if (!a) continue; s = apply(s, i, a); }
      moved = true;
      if (a.type === 'roll' && s.dice) { const r = s.dice[0] + s.dice[1]; rolls[r] = (rolls[r] || 0) + 1; for (const p of s.players) for (const k of RES) got[k] += p.res[k] - before[p.i][k]; }
      if (a.type === 'bank') { gave[a.give] += before[i][a.give] - s.players[i].res[a.give]; recv[a.get] += 1; }
    }
    if (!moved) break;
    if (s.turn !== lastTurn && s.phase === 'roll') { turns++; lastTurn = s.turn; }
  }
}
const tot = RES.reduce((a, r) => a + got[r], 0);
console.log(`${turns} Züge in ${games} Spielen (${RND ? 'Zufallszahlen' : 'feste Zahlen'})`);
for (const r of RES) console.log(r.padEnd(9), 'Ertrag', String(got[r]).padStart(5), (100 * got[r] / tot).toFixed(1).padStart(5) + '%', ' an Bank abgegeben', String(gave[r]).padStart(4), ' von Bank geholt', String(recv[r]).padStart(4));
console.log('Würfe', JSON.stringify(rolls));
