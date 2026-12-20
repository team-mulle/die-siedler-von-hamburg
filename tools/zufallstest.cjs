// Zufallstest (1.0.45): spielt ganze Spiele, indem er wild auf Knöpfe, Fenster und das Brett tippt (Menschen am Gerät + Computer).
// Meldet JavaScript-Fehler und Stillstand (60 s ohne Fortschritt, mit den letzten Klicks und einem Bild).
// Start: python3 -m http.server 8080, dann  node tools/zufallstest.cjs <Startzahl> <Anzahl Spiele>   (KLEIN=1: nur kleine iPhones)
// Hinweis: Ein Stillstand kann auch am Test liegen (z. B. lange zufällig falsche Karten gewählt) – Bild ansehen.
const { chromium } = require('playwright');
const VPS = process.env.KLEIN ? [[375,553,true],[320,460,true],[375,635,true],[667,375,true]] : [[390,844,true],[667,375,true],[1180,820,true],[1366,768,false],[375,553,true],[820,1180,true]];
const seed = +process.argv[2] || 1; const games = +process.argv[3] || 3;
let r = seed; const rnd = () => { r = (r * 1103515245 + 12345) % 2147483648; return r / 2147483648; };
const pick = (a) => a[Math.floor(rnd() * a.length)];
(async () => {
  const b = await chromium.launch();
  for (let g = 0; g < games; g++) {
    const [w, h, touch] = pick(VPS);
    const ctx = await b.newContext({ viewport: { width: w, height: h }, hasTouch: touch, isMobile: touch && w < 900 });
    const p = await ctx.newPage(); p.setDefaultTimeout(5000);
    const errs = []; p.on('pageerror', (e) => errs.push('pageerror ' + e.message + ' ' + (e.stack||'').split('\n').slice(0,3).join(' | ')));
    p.on('console', (m) => { if (m.type() === 'error' || (m.type()==='warning' && /fehlgeschlagen/.test(m.text()))) errs.push(m.type()+' '+m.text().slice(0, 300)); });
    await p.goto('http://localhost:8080/'); await p.evaluate(() => { localStorage.clear(); localStorage.setItem('svh-tut-done', 'true'); localStorage.setItem('svh-voice', 'false'); }); await p.reload();
    await p.click('#new');
    const humans = 1 + Math.floor(rnd() * 3), bots = Math.floor(rnd() * 4) + (humans === 1 ? 1 : 0);
    // Lobby: vorhandene Personen löschen bis auf eine? einfach hinzufügen
    for (let k = 0; k < humans - 1; k++) { await p.fill('#np', 'Mensch' + k).catch(()=>{}); await p.click('#addp').catch(()=>{}); }
    for (let k = 0; k < bots; k++) await p.click('#addbot').catch(()=>{});
    const opts = {};
    for (const o of ['#opt-sbp', '#opt-priv', '#opt-rnd', '#opt-dice']) if (rnd() < 0.4 && await p.$(o)) { await p.click(o).catch(()=>{}); opts[o]=1; }
    const n = await p.evaluate(() => window.__app.lobby.players.map(x=>x.device).join(','));
    await p.click('#start'); await p.waitForSelector('#game');
    const desc = `Spiel ${g} seed ${seed} ${w}x${h} [${n}] ${Object.keys(opts).join(' ')}`;
    const hist = []; let last = '', still = 0, steps = 0, lastChange = Date.now();
    while (steps < 6000) {
      steps++;
      const st = await p.evaluate(() => { const s = window.__app.state; return s ? { ph: s.phase, cur: s.current, seq: s.seq, log: s.log.length, turn: s.turn, win: s.winner } : null; }).catch(() => null);
      if (!st) break; // Spiel vorbei und schon „Neues Spiel“ angetippt
      if (st.ph === 'gameover') break;
      const key = JSON.stringify(st);
      if (key !== last) { last = key; lastChange = Date.now(); }
      if (Date.now() - lastChange > 60000) { errs.push('STILLSTAND letzte Klicks: ' + hist.join(' ; ') + ' ' + key + ' ' + await p.evaluate(() => (document.querySelector('#hint')?.innerText||'') + ' || ' + (document.querySelector('#hand')?.innerText||'').replace(/\s+/g,' ').slice(0,200) + ' || modal:' + (document.querySelector('#modal-root')?.innerText||'').replace(/\s+/g,' ').slice(0,200) + ' pending:' + JSON.stringify(window.__app.state.pending) + ' trade:' + JSON.stringify(window.__app.state.trade))); await p.screenshot({ path: `stillstand_${seed}_${g}.png` }); break; }
      // Ziel wählen
      const t = await p.evaluate((x) => {
        const vis = (el) => { if (el.closest('.modal, #handover, .ipbox')) el.scrollIntoView({block:'center'}); const r = el.getBoundingClientRect(); if (r.width < 2 || r.height < 2) return null; const cx = r.left + r.width/2, cy = r.top + r.height/2; if (cx < 0 || cy < 0 || cx >= innerWidth || cy >= innerHeight) return null; return [cx, cy]; };
        const pickOne = (els) => { els = els.map((e) => [e, vis(e)]).filter((q) => q[1]); if (!els.length) return null; const q = els[Math.floor(x * els.length)]; const hh = document.elementFromPoint(q[1][0], q[1][1]); return { xy: q[1], hit: hh ? (hh.id || hh.className?.baseVal || hh.className || hh.tagName) + (hh.dataset?.info ? ' info'+hh.dataset.info : '') : '-', what: (q[0].id || q[0].dataset.a || q[0].dataset.b || q[0].className?.baseVal || q[0].className || q[0].tagName) + ' ' + (q[0].innerText||'').trim().slice(0,20) }; };
        const m = document.querySelector('#modal-root .modal');
        const ho = document.querySelector('.infopop button, #handover button, .news button, .newcards:not(.out)');
        if (ho) return pickOne([ho]);
        const cnt = document.querySelector('#modal-root #cnt'); if (cnt && /\//.test(cnt.textContent)) { const [a, b2] = cnt.textContent.split('/').map((z) => parseInt(z)); if (a < b2) return pickOne([...document.querySelectorAll('#modal-root .pick:not(.off) .tcard:not(.leer)')]); if (a > b2) return pickOne([...document.querySelectorAll('#modal-root [data-m]')]); } const okb = document.querySelector('#modal-root #ok:not([disabled])'); if (okb && x < 0.5) return pickOne([okb]);
        if (m) {
          let els = [...m.querySelectorAll('button:not([disabled]), .rcard, [data-thief], [data-pick], input[type=checkbox]')];
          // Fenster mit Info/Regeln/Feedback/Menü-Unterpunkten eher schließen
          return pickOne(els);
        }
        const board = [...document.querySelectorAll('[data-tv], [data-te], [data-th]')];
        if (board.length && x < 0.7) return pickOne(board);
        const hand = [...document.querySelectorAll('#hand button, #hand .dcard')].filter((e) => !e.classList.contains('off') || Math.random() < 0.05);
        if (x < 0.97 && hand.length) return pickOne(hand);
        return pickOne([...document.querySelectorAll('button:not([disabled])')].filter(e=>!/fb|feedback|menu/.test(e.id)));
      }, rnd()).catch((e) => null);
      if (t) hist.push(t.what + ' -> ' + t.hit); if (hist.length > 40) hist.shift();
      if (t) { await p.mouse.click(t.xy[0], t.xy[1]).catch(() => {}); }
      await p.waitForTimeout(t ? 120 : 400);
      // verirrte Seiten (Menü -> Startseite) zurück
      if (await p.$('#resume')) await p.click('#resume').catch(()=>{});
    }
    const fin = await p.evaluate(() => { const s = window.__app.state; return s ? `${s.phase} Zug ${s.turn} Sieger ${s.winner}` : '-'; }).catch(()=> '?');
    const fehler = await p.evaluate(() => localStorage.getItem('svh-fehler')).catch(()=>null);
    console.log(desc, '=>', fin, 'Schritte', steps, errs.length ? '\n  FEHLER: ' + [...new Set(errs)].slice(0,8).join('\n  ') : 'ok', fehler && fehler !== '[]' ? '\n  svh-fehler: ' + fehler.slice(0, 600) : '');
    await ctx.close();
  }
  await b.close();
})();
