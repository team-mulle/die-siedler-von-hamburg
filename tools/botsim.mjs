// Nur Computer-Gegner: prüft, dass Bots Spiele zu Ende bringen und Rohstoffe erhalten bleiben
import { newGame, apply, RES, vpTotal, BANK_PER_RES } from '../js/engine.js';
import { BOARD } from '../js/board.js';
import { botAct, botFallback } from '../js/bot.js';
const N = +(process.argv[2] || 40); let done = 0, turns = 0, errs = 0, fall = 0; const winners = {};
for (let g = 0; g < N; g++) {
  const n = 2 + (g % 7);
  let s = newGame(BOARD, Array.from({ length: n }, (_, i) => ({ name: 'B' + i, color: 'c' + i, device: g % 3 === 0 && i === 0 ? 'local' : 'bot', level: g % 4 === 1 && i % 2 ? 'leicht' : undefined })), { randomNumbers: g % 2 === 0 });
  let steps = 0;
  while (s.phase !== 'gameover' && steps < 30000) {
    steps++;
    let moved = false;
    for (let i = 0; i < n && !moved; i++) {
      const a = botAct(s, i); if (!a) continue;
      try { s = apply(s, i, a); moved = true; }
      catch (e) { errs++; if (errs < 8) console.log('Fehler', JSON.stringify(a), e.message, s.phase, JSON.stringify(s.pending)); const f = botFallback(s, i); if (f) { try { s = apply(s, i, f); fall++; moved = true; } catch (e2) { console.log('Fallback-Fehler', e2.message); } } }
    }
    if (!moved) { console.log('Stillstand', s.phase, JSON.stringify(s.pending), s.current); break; }
    for (const k of RES) { const tot = s.bank[k] + s.players.reduce((a, p) => a + p.res[k], 0); if (tot !== BANK_PER_RES) throw new Error('Rohstoffe verloren ' + k); }
  }
  if (s.phase === 'gameover') { done++; turns += s.turn; winners[n] = (winners[n] || 0) + 1; }
  else console.log('Spiel', g, 'nicht fertig, Zug', s.turn, s.players.map((p, i) => vpTotal(s, i)));
}
const sbp = 0; console.log(`${done}/${N} Spiele beendet, Ø ${Math.round(turns / Math.max(done, 1))} Züge, Fehler ${errs}, Fallbacks ${fall}`);
