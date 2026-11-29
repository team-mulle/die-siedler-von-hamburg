// Rauchtest: startet die App in einem Browser und klickt die wichtigsten Wege durch.
// Läuft automatisch auf GitHub (siehe .github/workflows/pruefung.yml).
// Von Hand:  python3 -m http.server 8080   und in einem zweiten Fenster   node tools/rauchtest.cjs
// Bei einem Fehler endet das Skript mit "FEHLER" und Exit-Code 1.
const { chromium } = require('playwright');
const URL = process.env.APP_URL || 'http://localhost:8080/';
const fehler = [];
const pruefe = (ok, text) => { console.log((ok ? 'ok     ' : 'FEHLER ') + text); if (!ok) fehler.push(text); };

(async () => {
  const b = await chromium.launch();
  for (const vp of [{ name: 'iPhone', width: 390, height: 844 }, { name: 'iPad', width: 1024, height: 1366 }]) {
    console.log('--- ' + vp.name);
    const p = await b.newPage({ viewport: { width: vp.width, height: vp.height } });
    p.setDefaultTimeout(15000);
    const js = [];
    p.on('pageerror', (e) => js.push(e.message));
    p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|net::ERR/.test(m.text())) js.push(m.text()); });
    await p.goto(URL);
    await p.evaluate(() => { localStorage.clear(); localStorage.setItem('svh-tut-done', 'true'); });
    await p.reload(); await p.waitForSelector('#new');
    const v = await p.evaluate(async () => { const m = await import('./js/changelog.js'); return { start: document.querySelector('.version')?.innerText || '', cl: m.CHANGELOG[0].v }; });
    pruefe(v.start.includes(v.cl), 'Versionsnummer auf dem Startbildschirm passt zum Versionsverlauf (' + v.cl + ')');

    // Regeln zeigen die Werte aus einstellungen.js
    await p.click('#rules'); await p.waitForSelector('.rules');
    const regeln = await p.evaluate(async () => { const E = await import('./js/einstellungen.js'); const t = document.querySelector('.rules').innerText; return { t, n: E.LIMITS.road, ziel: E.ZIEL.punkteViele }; });
    pruefe(regeln.t.includes(regeln.n + ' Straßen') && regeln.t.includes(regeln.ziel + ' Siegpunkte'), 'Regeln enthalten die Zahlen aus einstellungen.js');
    await p.evaluate(() => { document.querySelector('#modal-root').innerHTML = ''; });

    // Entwicklermodus einschalten (5-mal auf die Version tippen)
    for (let i = 0; i < 5; i++) await p.click('.version', { position: { x: 5, y: 5 } });
    await p.waitForTimeout(200);
    pruefe(!!(await p.$('#entw')), 'Entwicklermodus lässt sich einschalten');

    // Neues Spiel mit einem Computer-Gegner
    await p.click('#new'); await p.click('#addbot'); await p.click('#start'); await p.waitForSelector('#game');
    pruefe(true, 'Neues Spiel startet');
    // Startaufstellung und ein paar Runden automatisch spielen lassen
    const lauf = await p.evaluate(async () => {
      const { botAct } = await import('./js/bot.js'); const a = window.__app;
      for (let k = 0; k < 4000 && a.state.turn < 6 && a.state.phase !== 'gameover'; k++) {
        const s = a.state; let moved = false;
        for (let i = 0; i < s.players.length && !moved; i++) { const x = botAct(s, i); if (x) { a.__testAct(i, x); moved = a.state !== s; } }
        if (!moved) return { ok: false, phase: s.phase };
      }
      return { ok: true, turn: a.state.turn };
    });
    pruefe(lauf.ok, 'Mehrere Züge laufen ohne Stillstand (' + JSON.stringify(lauf) + ')');
    // Den Weitergeben-Schirm ausblenden, damit die Knöpfe darunter erreichbar sind
    await p.addStyleTag({ content: '#handover { display: none !important; }' });
    await p.evaluate(() => { document.querySelector('#modal-root').innerHTML = ''; });

    // Menü und Entwicklermodus
    await p.click('#menu'); await p.waitForSelector('#m-entw');
    await p.click('#m-entw'); await p.waitForSelector('#e-res');
    const wer = await p.evaluate(() => +document.querySelector('#e-p').value);
    const summe = (i) => p.evaluate((i) => Object.values(window.__app.state.players[i].res).reduce((x, y) => x + y, 0), i);
    const vorher = await summe(wer);
    await p.click('#e-res');
    const nachher = await summe(wer);
    pruefe(nachher > vorher, 'Entwicklermodus: Rohstoffe geben');
    await p.evaluate(() => { document.querySelector('#modal-root').innerHTML = ''; });
    await p.click('#menu'); await p.click('#m-rules'); await p.waitForSelector('.rules');
    pruefe(true, 'Regeln im Menü öffnen');
    await p.evaluate(() => { document.querySelector('#modal-root').innerHTML = ''; });
    await p.click('#menu'); await p.click('#m-cards'); await p.waitForTimeout(300);
    pruefe(!!(await p.$('.modal')), 'Karten ansehen öffnet sich');

    pruefe(js.length === 0, 'Keine JavaScript-Fehler' + (js.length ? ': ' + js.slice(0, 3).join(' | ') : ''));
    await p.close();
  }
  await b.close();
  if (fehler.length) { console.log('\n' + fehler.length + ' FEHLER'); process.exit(1); }
  console.log('\nAlles in Ordnung.');
})().catch((e) => { console.log('FEHLER ' + e.message); process.exit(1); });
