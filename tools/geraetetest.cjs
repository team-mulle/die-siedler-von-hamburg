// Gerätetest: alle Playwright-Geräteprofile (Handys, Tablets) hoch und quer plus Desktop-Größen.
// Prüft Startseite, Wartehalle, Spiel mit 6 Personen und die wichtigsten Fenster auf JS-Fehler und Layout (ragt raus, verdeckt, Brett zu klein).
// Start: python3 -m http.server 8080, dann  node tools/geraetetest.cjs  (oder nur einige: node tools/geraetetest.cjs "iPhone SE")
// Optionen: SHOTS=1 (Bildschirmfotos), LONG=1 (lange Namen). Ergebnis in geraetetest-ergebnis/. Hinweis: alles läuft in Chromium, Safari/Firefox nur nachgeahmt (Größe, Touch, Kennung).
const { chromium, devices } = require('playwright');
const fs = require('fs');
const URL = process.env.APP_URL || 'http://localhost:8080/';
const OUT = process.env.OUT || 'geraetetest-ergebnis'; fs.mkdirSync(OUT, { recursive: true });
const only = process.argv[2] ? new RegExp(process.argv[2]) : null;
const shots = process.env.SHOTS === '1';
const list = [];
for (const [name, d] of Object.entries(devices)) { if (/landscape/.test(name)) continue; if (only && !only.test(name)) continue; list.push([name, d]); }
const extra = [['Safari iPhone SE 1 sichtbar', 320, 460], ['Safari iPhone SE 2/3 sichtbar', 375, 553], ['Safari iPhone mini sichtbar', 375, 635]];
for (const [n, w, h] of extra) { if (only && !only.test(n)) continue; list.push([n, { viewport: { width: w, height: h }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: devices['iPhone SE'].userAgent }]); }
const desk = [[1024,768],[1280,720],[1280,800],[1366,768],[1440,900],[1536,864],[1600,900],[1920,1080],[1920,1200],[2560,1440],[3840,2160],[800,600],[1280,1024]];
for (const [w,h] of desk) { const n = `Desktop ${w}x${h}`; if (only && !only.test(n)) continue; list.push([n, { viewport: { width: w, height: h }, deviceScaleFactor: 1, userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36' }]); }

async function layoutCheck(p, where, root) {
  return p.evaluate(([where, root]) => {
    const iw = innerWidth, ih = innerHeight; const out = [];
    const se = document.scrollingElement; if (se.scrollWidth > iw + 1) out.push(`${where}: Seite breiter als Bildschirm (${se.scrollWidth} > ${iw})`);
    const vis = (el) => { const cs = getComputedStyle(el); return cs.display !== 'none' && cs.visibility !== 'hidden' && el.getClientRects().length; };
    // Elemente, die über den Rand ragen (nur interaktive), und Verdeckungen
    const els = [...(root ? document.querySelector(root) : document).querySelectorAll('button, input, select, a, .rcard, .dcard')].filter(vis);
    let off = 0, occ = []; let small = [];
    for (const el of els) {
      const r = el.getBoundingClientRect(); if (r.width < 2 || r.height < 2) continue;
      // in scrollbarem Container? dann nur horizontale Prüfung
      let sc = el.parentElement, scroll = false; while (sc && sc !== document.body) { const cs = getComputedStyle(sc); if (/(auto|scroll)/.test(cs.overflowY + cs.overflowX)) { scroll = true; break; } sc = sc.parentElement; }
      if (r.right > iw + 1 || r.left < -1) { off++; out.push(`${where}: ragt seitlich raus: ${el.id || el.className || el.tagName} "${(el.innerText || '').trim().slice(0, 25)}" [${Math.round(r.left)}..${Math.round(r.right)} / ${iw}]`); continue; }
      if (!scroll && (r.bottom > ih + 1 || r.top < -1) && document.scrollingElement.scrollHeight <= ih + 1) out.push(`${where}: unerreichbar unten/oben: ${el.id || el.className} "${(el.innerText || '').trim().slice(0, 25)}" [${Math.round(r.top)}..${Math.round(r.bottom)} / ${ih}]`);
      if (r.bottom <= 0 || r.top >= ih) continue;
      const cx = Math.min(Math.max(r.left + r.width / 2, 0), iw - 1), cy = Math.min(Math.max(r.top + r.height / 2, 0), ih - 1);
      const hit = document.elementFromPoint(cx, cy);
      if (hit && !el.contains(hit) && !hit.contains(el) && !(scroll && !sc.contains(hit)) && !hit.closest('.idot') && el.tagName === 'BUTTON' && !el.closest('.zoom-ctl, svg')) occ.push(`${el.id || (el.dataset.a || el.dataset.b) || el.className} "${(el.innerText || '').trim().slice(0, 20)}" unter ${hit.id || hit.className?.baseVal || hit.className || hit.tagName}`);
      if (el.tagName === 'BUTTON' && (r.height < 24 || r.width < 24) && !el.closest('.colors, .pickrow') && !el.matches('.vinfo, .idot')) small.push(`${el.id || el.dataset.a || el.className} ${Math.round(r.width)}x${Math.round(r.height)}`);
    }
    for (const o of occ.slice(0, 6)) out.push(`${where}: verdeckt: ${o}`);
    if (small.length) out.push(`${where}: sehr kleine Knöpfe: ${small.slice(0, 4).join(', ')}`);
    return out;
  }, [where, root]);
}

(async () => {
  const b = await chromium.launch();
  const res = {};
  for (const [name, d] of list) {
    for (const orient of ['hoch', 'quer']) {
      let desc = { ...d };
      delete desc.defaultBrowserType;
      if (orient === 'quer') { if (!d.isMobile) continue; desc = { ...desc, viewport: { width: d.viewport.height, height: d.viewport.width } }; if (desc.screen) desc.screen = { width: d.screen.height, height: d.screen.width }; }
      const key = `${name} ${orient}`; const R = res[key] = { vp: desc.viewport, errors: [], issues: [] };
      const ctx = await b.newContext(desc); const p = await ctx.newPage(); p.setDefaultTimeout(12000);
      p.on('pageerror', (e) => R.errors.push('pageerror ' + e.message));
      p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|net::ERR/.test(m.text())) R.errors.push(m.text().slice(0, 200)); });
      try {
        await p.goto(URL); await p.evaluate(() => { localStorage.clear(); localStorage.setItem('svh-tut-done', 'true'); localStorage.setItem('svh-voice', 'false'); });
        await p.reload(); await p.waitForSelector('#new'); await p.waitForTimeout(300);
        R.issues.push(...await layoutCheck(p, 'Startseite'));
        if (shots) await p.screenshot({ path: `${OUT}/${key.replace(/[^\w]+/g, '_')}_start.png` });
        await p.click('#new');
        for (const n of (process.env.LONG ? ['Maximilian-Alexand', 'Wwwwwwwwwwwwwwwwww', 'Annemarie Kowalski', 'Bartholomäus Brmm'] : ['Cem', 'Dila', 'Emil', 'Frida'])) { await p.fill('#np', n); await p.click('#addp'); }
        R.issues.push(...await layoutCheck(p, 'Wartehalle'));
        await p.click('#start'); await p.waitForSelector('#game');
        const lauf = await p.evaluate(async () => {
          const { botAct } = await import('./js/bot.js'); const a = window.__app;
          for (let k = 0; k < 3000; k++) {
            const s = a.state; if (s.turn >= 4 && s.phase === 'main' && !s.pending && !s.trade) return { ok: true, turn: s.turn };
            let moved = false;
            for (let i = 0; i < s.players.length && !moved; i++) { const x = botAct(s, i); if (x) { a.__testAct(i, x); moved = a.state !== s; } }
            if (!moved) return { ok: false, phase: s.phase };
          }
          return { ok: false, phase: 'limit' };
        });
        if (!lauf.ok) R.issues.push('Spiel blieb hängen: ' + JSON.stringify(lauf));
        await p.waitForTimeout(400);
        // Weitergeben-Schirm
        if (await p.$('#handover')) { R.issues.push(...(await layoutCheck(p, 'Weitergeben')).filter((x) => !/verdeckt/.test(x))); if (shots) await p.screenshot({ path: `${OUT}/${key.replace(/[^\w]+/g, '_')}_handover.png` }); await p.click('#handover .ho-btn'); }
        await p.evaluate(() => { document.querySelector('#modal-root').innerHTML = ''; });
        await p.waitForTimeout(700);
        R.issues.push(...await layoutCheck(p, 'Spiel'));
        const geo = await p.evaluate(() => { const r = (s) => { const e = document.querySelector(s); if (!e) return null; const b = e.getBoundingClientRect(); return [Math.round(b.left), Math.round(b.top), Math.round(b.width), Math.round(b.height)]; }; return { board: r('#board'), hand: r('#hand'), players: r('#players'), top: r('#topbar'), costs: r('#costs') }; });
        R.geo = geo;
        if (geo.board && (geo.board[3] < 150 || geo.board[2] < 200)) R.issues.push(`Spiel: Spielbrett sehr klein (${geo.board[2]}x${geo.board[3]})`);
        if (shots) await p.screenshot({ path: `${OUT}/${key.replace(/[^\w]+/g, '_')}_spiel.png` });
        // Dialoge
        for (const [label, fn] of [['Menü', async () => { await p.click('#menu'); }], ['Handeln', async () => { await p.click('[data-a="trade"]'); }], ['Regeln', async () => { await p.click('#menu'); await p.click('text=Spielregeln'); }]]) {
          try {
            await p.evaluate(() => { document.querySelector('#modal-root').innerHTML = ''; });
            await fn(); await p.waitForSelector('#modal-root .modal', { timeout: 3000 }); await p.waitForTimeout(250);
            const m = await p.evaluate(() => { const e = document.querySelector('#modal-root .modal'); const b = e.getBoundingClientRect(); const cs = getComputedStyle(e); return { t: Math.round(b.top), bt: Math.round(b.bottom), l: Math.round(b.left), r: Math.round(b.right), scrollable: e.scrollHeight > e.clientHeight + 2 && /(auto|scroll)/.test(cs.overflowY), sh: e.scrollHeight, ch: e.clientHeight }; });
            if (m.l < -1 || m.r > desc.viewport.width + 1) R.issues.push(`${label}: Fenster seitlich abgeschnitten (${m.l}..${m.r})`);
            if ((m.t < -1 || m.bt > desc.viewport.height + 1) && !m.scrollable) R.issues.push(`${label}: Fenster oben/unten abgeschnitten (${m.t}..${m.bt}), nicht scrollbar`);
            R.issues.push(...await layoutCheck(p, label, '#modal-root'));
            if (shots && label !== 'Menü') await p.screenshot({ path: `${OUT}/${key.replace(/[^\w]+/g, '_')}_${label}.png` });
          } catch (e) { R.issues.push(`${label}: ließ sich nicht öffnen (${e.message.split('\n')[0]})`); }
        }
      } catch (e) { R.issues.push('Abbruch: ' + e.message.split('\n')[0]); }
      await ctx.close();
      const n = R.errors.length + R.issues.length; console.log((n ? 'X ' : 'ok') + ' ' + key + ' ' + desc.viewport.width + 'x' + desc.viewport.height + (n ? ' — ' + [...R.errors, ...R.issues].slice(0, 3).join(' | ') : ''));
    }
  }
  fs.writeFileSync(OUT + '/matrix' + (process.env.TAG || '') + '.json', JSON.stringify(res, null, 1));
  await b.close();
})();
