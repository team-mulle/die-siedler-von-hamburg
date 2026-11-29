import { ICON } from './icons.js';
import { app, closeModal, geraetInfo, kompakt, modal, VERSION } from './main.js';
import { $, esc, LS, toast } from './hilfen.js';

// ---------- Feedback ----------
// Feedback per E-Mail an Johannes: über einen Formular-Dienst (Formspree). Die Formular-ID verrät keine Adresse.
const FEEDBACK_URL = 'https://formspree.io/f/xeagwbvr';
async function mailFeedback(fb) {
  if (!FEEDBACK_URL) return false;
  try {
    const r = await fetch(FEEDBACK_URL, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify({ _subject: 'Feedback Siedler von Hamburg' + (fb.name ? ' von ' + fb.name : ''), Name: fb.name || '(ohne Namen)', Feedback: fb.text, Version: VERSION, Spielstand: fb.state ? fb.state.phase + ', Zug ' + fb.state.turn : 'kein Spiel', ...geraetInfo(), ...(fb.voll ? { 'Spielstand zum Laden (Entwicklermodus)': fb.voll } : {}) }) });
    return r.ok;
  } catch (_) { return false; }
}
export function storeFeedback(fb) {
  const list = LS.get('svh-feedback', []);
  list.push({ ...fb, at: new Date().toISOString() });
  LS.set('svh-feedback', list.slice(-300));
}
function feedbackText(list) {
  return list.map((f) => `[${new Date(f.at).toLocaleString('de-DE')}]${f.name ? ' von ' + f.name : ''}${f.device ? ' (' + f.device + ')' : ''}\n${f.text}`).join('\n\n');
}
export function feedbackDialog() {
  const cl = LS.get('svh-client');
  const m = modal(`<h2>${ICON('feedback')}Feedback</h2><p>Was gefällt dir, was stört, was fehlt? Jede Idee hilft, das Spiel besser zu machen.</p>
    <textarea id="ft" rows="6" placeholder="Zum Beispiel: Beim Handeln wäre es praktisch, wenn …" style="width:100%;margin-top:8px"></textarea>
    <input id="fn" placeholder="Dein Name (freiwillig)" value="${esc(LS.get('svh-fbname', ''))}" style="width:100%;margin-top:8px">
    ${app.state ? '<label class="row" style="margin-top:8px;gap:8px;align-items:center"><input type="checkbox" id="fst"> Spielstand mitschicken (hilft, einen Fehler nachzustellen)</label>' : ''}
    <p class="muted">Mitgeschickt werden außerdem Version, Gerätetyp, Bildschirmgröße und die letzten Fehlermeldungen der App.</p>
    <p class="muted">${app.mode === 'client' ? 'Dein Feedback geht per E-Mail an den Entwickler und an das Gerät des Gastgebers.' : 'Dein Feedback geht per E-Mail an den Entwickler und bleibt außerdem auf diesem Gerät unter „Gesammeltes Feedback“ gespeichert.'}</p>
    <div class="foot"><button class="btn" id="fl">Gesammeltes Feedback</button><button class="btn primary" id="fs">Absenden</button></div>`, { kind: 'feedback' });
  $('#fs', m).onclick = () => {
    const text = $('#ft', m).value.trim(); if (text.length < 3) return toast('Bitte schreib kurz, worum es geht.', true);
    const name = $('#fn', m).value.trim().slice(0, 40); LS.set('svh-fbname', name);
    const fb = { text: text.slice(0, 4000), name, state: app.state ? { phase: app.state.phase, turn: app.state.turn } : null };
    mailFeedback({ ...fb, voll: $('#fst', m)?.checked ? kompakt() : null }).then((ok) => toast(ok ? 'Danke! Dein Feedback ist per E-Mail unterwegs.' : 'Danke! Die E-Mail klappte gerade nicht, das Feedback ist aber gespeichert.'));
    if (app.mode === 'client' && app.client) { if (!app.client.send({ t: 'feedback', fb })) { storeFeedback(fb); if (!FEEDBACK_URL) toast('Keine Verbindung – auf diesem Gerät gespeichert.'); } }
    else { storeFeedback({ ...fb, device: 'dieses Gerät' }); if (!FEEDBACK_URL) toast('Danke für dein Feedback!'); }
    closeModal();
  };
  $('#fl', m).onclick = feedbackList;
}
function feedbackList() {
  const list = LS.get('svh-feedback', []);
  const m = modal(`<h2>Gesammeltes Feedback (${list.length})</h2><p class="muted" style="margin-top:-4px">Hier steht alles Feedback, das auf diesem Gerät abgegeben oder im Online-Spiel von Mitspielern an dieses Gerät geschickt wurde. Es wird nirgendwo hochgeladen.</p>
    <div class="rules" style="max-height:50vh">${list.length ? list.slice().reverse().map((f) => `<div class="fbitem"><div class="muted">${esc(new Date(f.at).toLocaleString('de-DE'))}${f.name ? ' · ' + esc(f.name) : ''}${f.device ? ' · ' + esc(f.device) : ''}</div><div>${esc(f.text).replace(/\n/g, '<br>')}</div></div>`).join('') : '<p class="muted">Noch kein Feedback auf diesem Gerät.</p>'}</div>
    <div class="foot">${list.length ? '<button class="btn ghost" id="fdel">Alle löschen</button><button class="btn primary" id="fcopy">Kopieren</button>' : ''}<button class="btn" data-close>Schließen</button></div>`, { kind: 'feedback', wide: true });
  const txt = 'Feedback zu „Die Siedler von Hamburg“\n\n' + feedbackText(list);
  if ($('#fcopy', m)) $('#fcopy', m).onclick = async () => { try { await navigator.clipboard.writeText(txt); toast('In die Zwischenablage kopiert.'); } catch (_) { toast('Kopieren nicht möglich.', true); } };

  if ($('#fdel', m)) $('#fdel', m).onclick = (e) => {
    if (e.target.dataset.sure) { LS.set('svh-feedback', []); feedbackList(); toast('Feedback gelöscht.'); }
    else { e.target.dataset.sure = 1; e.target.textContent = 'Wirklich löschen?'; }
  };
}
