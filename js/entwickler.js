import * as E from './engine.js';
import { ICON } from './icons.js';
import { app, closeModal, DEV, kompakt, menuDialog, modal, render, saveHost, scheduleBots, syncAll, VERSION, vollstaendig } from './main.js';
import { $, esc, LS, toast } from './hilfen.js';

// ---------- Entwicklermodus ----------
// Zum Testen: 5-mal schnell auf "Version ..." tippen schaltet ihn ein oder aus.
// Danach gibt es im Menü (☰) und auf dem Startbildschirm den Knopf "Entwicklermodus".
let entwTaps = [];
export function entwTap(e) {
  if (e.target.closest('.vinfo')) return;
  const t = Date.now(); entwTaps = entwTaps.filter((x) => t - x < 3000); entwTaps.push(t);
  if (entwTaps.length < 5) return;
  entwTaps = []; const on = !LS.get('svh-entw', false); LS.set('svh-entw', on);
  toast(on ? 'Entwicklermodus ist an. Du findest ihn im Menü (☰).' : 'Entwicklermodus ist aus.');
  if ($('#modal-root').dataset.kind === 'menu') menuDialog(); else if (!app.state) render();
}
function entwChange(text, fn) {
  const s = JSON.parse(JSON.stringify(app.state)); fn(s);
  s.logN = (s.logN || s.log.length) + 1; s.log.push({ t: 'Entwicklermodus: ' + text, p: null, n: s.logN });
  app.state = s; app.undo = null; syncAll(); toast(text);
}
export function entwDialog() {
  const s = app.state; const isHost = app.mode === 'host' && !!s;
  const opt = (v, t, sel) => `<option value="${esc(v)}" ${sel ? 'selected' : ''}>${esc(t)}</option>`;
  const m = modal(`<h2>${ICON('entw')}Entwicklermodus</h2>
    <p class="muted">Nur zum Testen. Version ${VERSION}${s ? `, Zug ${s.turn}, Phase „${esc(s.phase)}“` : ''}. Änderungen am Spiel stehen im Spielverlauf.</p>
    ${isHost ? `<h3>Spiel verändern</h3><div class="menu-list">
      <div class="row">Für <select id="e-p">${s.players.map((p) => opt(p.i, p.name, p.i === s.current)).join('')}</select></div>
      <button class="btn" id="e-res">+5 von jedem Rohstoff</button>
      <div class="row"><select id="e-dk">${Object.keys(E.DEV_NAME).map((k) => opt(k, E.DEV_NAME[k])).join('')}</select><button class="btn" id="e-dev">Entwicklungskarte geben</button></div>
      <div class="row"><select id="e-w">${[2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((n) => opt(n, n, n === 7)).join('')}</select><button class="btn" id="e-roll">Nächsten Wurf festlegen</button></div>
    </div>` : app.mode === 'client' ? '<p class="muted">Das Spiel verändern geht nur am Gerät des Gastgebers.</p>' : ''}
    <h3>Spielstand</h3><div class="menu-list">
      ${s ? '<button class="btn" id="e-copy">Spielstand kopieren</button>' : ''}
      <textarea id="e-txt" rows="3" placeholder="Kopierten Spielstand hier einfügen"></textarea>
      <button class="btn" id="e-load">Spielstand laden (alle Plätze an diesem Gerät)</button>
    </div>
    <h3>Technik</h3><p class="muted" style="margin-top:0">Hilft, wenn die App eine alte Version zeigt oder hängt.</p><div class="menu-list">
      <button class="btn" id="e-cache">Offline-Speicher leeren und neu laden</button>
      <button class="btn" id="e-off">Entwicklermodus ausschalten</button>
    </div>`, { kind: 'entw', wide: true });
  const who = () => +$('#e-p', m).value;
  if (isHost) {
    $('#e-res', m).onclick = () => { const i = who(); entwChange(s.players[i].name + ' bekommt +5 von jedem Rohstoff.', (n) => { for (const r of E.RES) { const k = Math.min(5, n.bank[r]); n.players[i].res[r] += k; n.bank[r] -= k; } }); };
    $('#e-dev', m).onclick = () => {
      const i = who(); const t = $('#e-dk', m).value;
      if (!s.deck.includes(t)) return toast('Diese Karte liegt nicht mehr im Stapel.', true);
      entwChange(s.players[i].name + ' bekommt die Karte ' + E.DEV_NAME[t] + '.', (n) => { n.deck.splice(n.deck.indexOf(t), 1); n.players[i].dev.push({ type: t, turn: -1 }); });
    };
    $('#e-roll', m).onclick = () => { app.entwWurf = +$('#e-w', m).value; closeModal(); toast('Der nächste Wurf ist eine ' + app.entwWurf + '.'); };
  }
  if ($('#e-copy', m)) $('#e-copy', m).onclick = () => {
    const txt = kompakt();
    const show = () => { $('#e-txt', m).value = txt; $('#e-txt', m).select(); toast('Spielstand steht im Feld, bitte selbst kopieren.'); };
    try { navigator.clipboard.writeText(txt).then(() => toast('Spielstand kopiert.'), show); } catch (_) { show(); }
  };
  $('#e-load', m).onclick = () => {
    let d; try { d = JSON.parse($('#e-txt', m).value); } catch (_) { return toast('Das ist kein gültiger Spielstand.', true); }
    if (!d?.state?.players || !d.lobby?.players) return toast('Das ist kein gültiger Spielstand.', true);
    if (app.client) return toast('Bitte zuerst zum Startbildschirm und dann laden.', true);
    const lobby = d.lobby; lobby.devices = { [DEV]: { name: 'Gastgeber', online: true } }; lobby.netOn = false;
    for (const p of lobby.players) if (p.device !== 'bot') p.device = DEV;
    for (const p of d.state.players) if (p.device !== 'bot') p.device = DEV;
    app.mode = 'host'; app.lobby = lobby; app.state = vollstaendig(d.state); app.undo = null;
    closeModal(); saveHost(); render(); scheduleBots(); toast('Spielstand geladen.');
  };
  $('#e-cache', m).onclick = async () => {
    try { for (const r of (await navigator.serviceWorker?.getRegistrations?.()) || []) await r.unregister(); for (const k of await caches.keys()) await caches.delete(k); } catch (_) {}
    location.reload();
  };
  $('#e-off', m).onclick = () => { LS.set('svh-entw', false); closeModal(); toast('Entwicklermodus ist aus.'); if (!app.state) render(); };
}
