// 3D-Ansicht des Spielbretts (vorläufig, per Knopf „3D“ zuschaltbar; wird erst beim Einschalten geladen).
// Grundidee: Das Brett ist dasselbe Bild wie in 2D. Es liegt auf einer Geländefläche, deren Höhen aus
// assets/brett3d/hoehe.png kommen (Felder erhaben, Wege tiefer; erzeugt mit tools/brett3d_daten.py).
// Jeder Punkt bekommt seine Farbe aus dem Bild an derselben Stelle – von genau oben sieht es daher aus wie in 2D.
// Licht/Schatten der Hänge wird erst beim Neigen eingeblendet. Die Zahlen schweben als Plättchen über den Feldern.
// Figuren, Straßen und Ziele liest sync() aus den 2D-Ebenen (#l-roads, #l-pieces, #l-targets, #l-flash):
// so bleibt die Spiellogik an einer Stelle. Gezeichnet wird nur, wenn sich etwas ändert (schont den Akku).
import * as THREE from 'three';
import { BOARD } from './board.js';
import { CANVAS, BG } from './hilfen.js';

const S = CANVAS.size;
const FOV = 30;                       // enger Blickwinkel: von oben kaum Verzerrung
const MAX_TILT = 60 * Math.PI / 180;
const H = 70;                         // Höhe der Felder (wie im Werkzeug)
const CHIP_R = 132, CHIP_CROP = 136, CHIP_Z = H + 150, CHIP_D = 16;
const ATLAS = { cols: 7, rows: 6 };
const CH = 8, CW = Math.ceil(S / CH); // Geländestücke = Raster der Kacheln assets/t2 (8×8)
const CAP = { 1: 3, 2: 4 };           // höchstens so viele scharfe Kacheln gleichzeitig (Speicher)
const NS = 'http://www.w3.org/2000/svg';

export async function start(box, opt = {}) {
  // ---------- Grundgerüst ----------
  const wrap = document.createElement('div'); wrap.id = 'b3d'; box.appendChild(wrap);
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'default' });
  } catch (e) { wrap.remove(); throw e; }
  const DPR = Math.min(2, window.devicePixelRatio || 1);
  renderer.setPixelRatio(DPR);
  wrap.appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  const BGCOL = new THREE.Color(0xd9bd8c);
  scene.background = BGCOL; scene.fog = new THREE.Fog(BGCOL, 1e6, 2e6);
  const camera = new THREE.PerspectiveCamera(FOV, 1, 10, 1e5);
  const maxAniso = Math.min(4, renderer.capabilities.getMaxAnisotropy());
  const uTilt = { value: 0 };
  const disposables = [];
  let stopped = false;
  const track = (o) => (disposables.push(o), o);

  // Material: Bildfarbe, beim Neigen mit Licht/Schatten (Vertex-Farbe) gemischt
  const terrainMat = (map) => {
    const m = new THREE.MeshBasicMaterial({ map, vertexColors: true });
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uTilt = uTilt;
      sh.fragmentShader = 'uniform float uTilt;\n' + sh.fragmentShader.replace('#include <color_fragment>', '#ifdef USE_COLOR\n diffuseColor.rgb *= mix(vec3(1.0), vColor, uTilt);\n#endif');
    };
    m.customProgramCacheKey = () => 'svh-terrain';
    return track(m);
  };
  const loadImg = (src) => new Promise((ok, no) => { const im = new Image(); im.crossOrigin = 'anonymous'; im.decoding = 'async'; im.onload = () => (im.decode ? im.decode().catch(() => {}) : Promise.resolve()).then(() => ok(im)); im.onerror = no; im.src = src; });
  const texOf = (img) => { const t = track(new THREE.Texture(img)); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = maxAniso; t.needsUpdate = true; return t; };

  const [hmImg, baseImg, umgImg, atlasImg] = await Promise.all([loadImg('assets/brett3d/hoehe.png'), loadImg('assets/brett_klein.jpg'), loadImg('assets/umgebung.jpg'), loadImg('assets/brett3d/zahlen.jpg')]);

  // ---------- Höhenkarte ----------
  const HM = hmImg.naturalWidth; const hm = new Float32Array(HM * HM);
  { const c = document.createElement('canvas'); c.width = c.height = HM; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(hmImg, 0, 0); const d = g.getImageData(0, 0, HM, HM).data; for (let i = 0; i < hm.length; i++) hm[i] = d[i * 4]; }
  const heightAt = (bx, by) => {
    const fx = (bx - CANVAS.x) / S * HM - 0.5, fy = (by - CANVAS.y) / S * HM - 0.5;
    const x0 = Math.max(0, Math.min(HM - 2, Math.floor(fx))), y0 = Math.max(0, Math.min(HM - 2, Math.floor(fy)));
    const tx = Math.max(0, Math.min(1, fx - x0)), ty = Math.max(0, Math.min(1, fy - y0)); const i = y0 * HM + x0;
    return (hm[i] * (1 - tx) + hm[i + 1] * tx) * (1 - ty) + (hm[i + HM] * (1 - tx) + hm[i + HM + 1] * tx) * ty;
  };

  // ---------- Gelände in 8×8 Stücken ----------
  const baseTex = texOf(baseImg);
  const baseMat = terrainMat(baseTex);
  const L = new THREE.Vector3(-0.45, 0.55, 0.7).normalize();
  const CLIFF = [0.55, 0.42, 0.28];
  const chunks = [];
  for (let r = 0; r < CH; r++) for (let c = 0; c < CH; c++) {
    const x0 = c * CW, y0 = r * CW, w = Math.min(CW, S - x0), h = Math.min(CW, S - y0);
    // flach? (dann reichen zwei Dreiecke)
    let mx = 0; const p0x = Math.floor(x0 / S * HM) - 2, p1x = Math.ceil((x0 + w) / S * HM) + 2, p0y = Math.floor(y0 / S * HM) - 2, p1y = Math.ceil((y0 + h) / S * HM) + 2;
    for (let y = Math.max(0, p0y); y < Math.min(HM, p1y); y++) for (let x = Math.max(0, p0x); x < Math.min(HM, p1x); x++) mx = Math.max(mx, hm[y * HM + x]);
    const n = mx > 0 ? 36 : 1; const st = w / n, sth = h / n;
    const pos = new Float32Array((n + 1) * (n + 1) * 3), uv = new Float32Array((n + 1) * (n + 1) * 2), col = new Float32Array((n + 1) * (n + 1) * 3);
    let k = 0;
    for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) {
      const bx = CANVAS.x + x0 + i * st, by = CANVAS.y + y0 + j * sth;
      const z = n > 1 ? heightAt(bx, by) : 0;
      pos[k * 3] = bx; pos[k * 3 + 1] = -by; pos[k * 3 + 2] = z;
      uv[k * 2] = (bx - CANVAS.x) / S; uv[k * 2 + 1] = 1 - (by - CANVAS.y) / S;
      let sh = [1, 1, 1];
      if (n > 1) {
        const e = st; const dx = (heightAt(bx + e, by) - heightAt(bx - e, by)) / (2 * e), dy = -(heightAt(bx, by + e) - heightAt(bx, by - e)) / (2 * e);
        const nv = new THREE.Vector3(-dx, -dy, 1).normalize();
        const lit = (0.4 + 0.75 * Math.max(0, nv.dot(L))) / (0.4 + 0.75 * L.z);
        const steep = Math.min(1, (1 - nv.z) * 2.2);
        sh = [0, 1, 2].map((q) => lit * (1 - steep * (1 - CLIFF[q])));
      }
      col[k * 3] = sh[0]; col[k * 3 + 1] = sh[1]; col[k * 3 + 2] = sh[2]; k++;
    }
    const idx = [];
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + 1, d = a + n + 1, e2 = d + 1; idx.push(a, d, b, b, d, e2); }
    const g = track(new THREE.BufferGeometry());
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setIndex(idx); g.computeBoundingBox(); g.computeBoundingSphere();
    const m = new THREE.Mesh(g, baseMat); m.userData = { r, c, x0, y0, w, h }; scene.add(m); chunks.push(m);
  }
  // Umgebung (Pergament) unter und neben dem Brett, verkleinert (spart Speicher)
  {
    const cv = document.createElement('canvas'); cv.width = 1024; cv.height = Math.round(1024 * umgImg.naturalHeight / umgImg.naturalWidth);
    cv.getContext('2d').drawImage(umgImg, 0, 0, cv.width, cv.height);
    const t = track(new THREE.CanvasTexture(cv)); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = maxAniso;
    const g = track(new THREE.PlaneGeometry(BG.w, BG.h));
    const m = new THREE.Mesh(g, track(new THREE.MeshBasicMaterial({ map: t })));
    m.position.set(BG.x + BG.w / 2, -(BG.y + BG.h / 2), -3); scene.add(m);
  }

  // ---------- Schwebende Zahlen ----------
  const atlasTex = texOf(atlasImg);
  const chipTopMat = track(new THREE.MeshBasicMaterial({ map: atlasTex }));
  const chipSideMat = track(new THREE.MeshBasicMaterial({ vertexColors: true }));
  // Schatten unter dem schwebenden Chip: deckt den gedruckten Chip ab (Farbe = abgedunkelte Umgebung des Chips)
  const shadowTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, '#fff'); gr.addColorStop(0.8, '#fff'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); const t = track(new THREE.CanvasTexture(c)); return t; })();
  const shadowMat = track(new THREE.MeshBasicMaterial({ map: shadowTex, vertexColors: true, transparent: true, depthWrite: false, opacity: 0 }));
  const ringColor = (() => {
    // mittlere Farbe des Rings um jeden Chip aus dem kleinen Brettbild
    const c = document.createElement('canvas'); c.width = c.height = 24; const g = c.getContext('2d', { willReadFrequently: true }); const k = baseImg.naturalWidth / S; const out = {};
    for (const h of BOARD.hexes) {
      const R0 = 230; g.clearRect(0, 0, 24, 24); g.drawImage(baseImg, (h.x - CANVAS.x - R0) * k, (h.y - CANVAS.y - R0) * k, 2 * R0 * k, 2 * R0 * k, 0, 0, 24, 24);
      const d = g.getImageData(0, 0, 24, 24).data; let r = 0, gg = 0, b = 0, n = 0;
      for (let y = 0; y < 24; y++) for (let x = 0; x < 24; x++) { const q = Math.hypot(x - 11.5, y - 11.5) / 12 * R0; if (q < 150 || q > 225) continue; const i = (y * 24 + x) * 4; r += d[i]; gg += d[i + 1]; b += d[i + 2]; n++; }
      const col = new THREE.Color().setRGB(r / n / 255, gg / n / 255, b / n / 255, THREE.SRGBColorSpace).multiplyScalar(0.5); out[h.id] = col;
    }
    return out;
  })();
  const chipGroup = new THREE.Group(); scene.add(chipGroup);
  const buildChips = (hexes) => {
    chipGroup.clear();
    const SEG = 48; const top = { p: [], u: [], i: [] }, side = { p: [], c: [], i: [] }, shp = { p: [], u: [], i: [], c: [] };
    for (const h of hexes) {
      if (!h.number) continue;
      const col = h.id % ATLAS.cols, row = Math.floor(h.id / ATLAS.cols);
      const cu = (col + 0.5) / ATLAS.cols, cv = 1 - (row + 0.5) / ATLAS.rows, ru = 0.5 / ATLAS.cols * CHIP_R / CHIP_CROP, rv = 0.5 / ATLAS.rows * CHIP_R / CHIP_CROP;
      const X = h.x, Y = -h.y; const b = top.p.length / 3;
      top.p.push(X, Y, CHIP_Z); top.u.push(cu, cv);
      for (let s = 0; s < SEG; s++) { const a = s / SEG * Math.PI * 2; const ca = Math.cos(a), sa = Math.sin(a); top.p.push(X + ca * CHIP_R, Y + sa * CHIP_R, CHIP_Z); top.u.push(cu + ca * ru, cv + sa * rv); top.i.push(b, b + 1 + s, b + 1 + ((s + 1) % SEG)); }
      const sb = side.p.length / 3;
      for (let s = 0; s < SEG; s++) {
        const a = s / SEG * Math.PI * 2; const ca = Math.cos(a), sa = Math.sin(a);
        const lit = 0.55 + 0.45 * Math.max(0, ca * L.x + sa * L.y) / Math.hypot(L.x, L.y);
        side.p.push(X + ca * CHIP_R, Y + sa * CHIP_R, CHIP_Z, X + ca * CHIP_R, Y + sa * CHIP_R, CHIP_Z - CHIP_D);
        side.c.push(0.42 * lit, 0.27 * lit, 0.13 * lit, 0.3 * lit, 0.19 * lit, 0.09 * lit);
        const q = sb + s * 2, q2 = sb + ((s + 1) % SEG) * 2; side.i.push(q, q + 1, q2, q2, q + 1, q2 + 1);
      }
      const R2 = 172, z = heightAt(h.x, h.y) + 1.5, s0 = shp.p.length / 3;
      shp.p.push(X - R2, Y - R2, z, X + R2, Y - R2, z, X + R2, Y + R2, z, X - R2, Y + R2, z); shp.u.push(0, 0, 1, 0, 1, 1, 0, 1); const sc = ringColor[h.id]; for (let q = 0; q < 4; q++) shp.c.push(sc.r, sc.g, sc.b); shp.i.push(s0, s0 + 1, s0 + 2, s0, s0 + 2, s0 + 3);
    }
    const mk = (d, attr2, name2, n2) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(d.p, 3)); g.setAttribute(name2, new THREE.Float32BufferAttribute(attr2, n2)); g.setIndex(d.i); g.computeBoundingSphere(); return g; };
    chipGroup.children.forEach((o) => o.geometry?.dispose());
    const sg = mk(shp, shp.u, 'uv', 2); sg.setAttribute('color', new THREE.Float32BufferAttribute(shp.c, 3));
    const sm = new THREE.Mesh(sg, shadowMat); sm.renderOrder = 1; chipGroup.add(sm);
    chipGroup.add(new THREE.Mesh(mk(side, side.c, 'color', 3), chipSideMat));
    chipGroup.add(new THREE.Mesh(mk(top, top.u, 'uv', 2), chipTopMat));
  };
  buildChips(BOARD.hexes);
  // Zufallszahlen: eigene Plättchen zeichnen (im Stil der Chips aus main.js)
  let randomTex = null, chipKey = '';
  const drawRandomAtlas = (hexes) => {
    const Z = 128; const c = document.createElement('canvas'); c.width = ATLAS.cols * Z; c.height = ATLAS.rows * Z; const g = c.getContext('2d');
    for (const h of hexes) {
      if (!h.number) continue;
      const cx = (h.id % ATLAS.cols + 0.5) * Z, cy = (Math.floor(h.id / ATLAS.cols) + 0.5) * Z, R = Z / 2 * CHIP_R / CHIP_CROP;
      const red = h.number === 6 || h.number === 8; const pips = 6 - Math.abs(7 - h.number);
      g.fillStyle = '#3b2414'; g.beginPath(); g.arc(cx, cy, R, 0, 7); g.fill();
      g.fillStyle = '#f3e3bd'; g.beginPath(); g.arc(cx, cy, R * 0.9, 0, 7); g.fill();
      g.strokeStyle = '#b08a4e'; g.lineWidth = 2; g.beginPath(); g.arc(cx, cy, R * 0.78, 0, 7); g.stroke();
      g.fillStyle = red ? '#a3201a' : '#2a1a0c'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = `${pips >= 4 ? 66 : 56}px "IM Fell English SC", serif`; g.fillText(String(h.number), cx, cy - 4);
      for (let k = 0; k < pips; k++) { g.beginPath(); g.arc(cx + (k - (pips - 1) / 2) * 7, cy + R * 0.55, 2.4, 0, 7); g.fill(); }
    }
    if (randomTex) randomTex.dispose();
    randomTex = new THREE.CanvasTexture(c); randomTex.colorSpace = THREE.SRGBColorSpace; randomTex.anisotropy = maxAniso; return randomTex;
  };

  // ---------- Figuren, Straßen, Ziele ----------
  const pieces = new THREE.Group(), overlay = new THREE.Group(); scene.add(pieces, overlay);
  const texCache = new Map();
  const spriteTex = (href) => {
    let t = texCache.get(href);
    if (!t) { t = new THREE.TextureLoader().load(href, () => requestRender()); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = maxAniso; texCache.set(href, t); }
    return t;
  };
  const num = (el, a) => +el.getAttribute(a) || 0;
  let pulse = [];
  const flatQuad = (cx, cy, w, h, z, mat) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); m.position.set(cx, -cy, z); return m; };
  const ringMat = (color, op) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity: op, depthTest: false, depthWrite: false, side: THREE.DoubleSide });
  const hexOutline = (pts, width, z, mat) => {
    // Rahmen aus Rechtecken entlang der Kanten
    const g = new THREE.Group();
    for (let i = 0; i < pts.length; i++) {
      const [ax, ay] = pts[i], [bx, by] = pts[(i + 1) % pts.length]; const len = Math.hypot(bx - ax, by - ay);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(len + width, width), mat); m.position.set((ax + bx) / 2, -(ay + by) / 2, z); m.rotation.z = -Math.atan2(by - ay, bx - ax); g.add(m);
    }
    return g;
  };
  const clearGroup = (g) => { g.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material && o.material.userData.own) o.material.dispose(); }); g.clear(); };
  const own = (m) => (m.userData.own = true, m);
  const sprMats = new Map();
  const spriteMat = (href, op = 1) => {
    const k = href + '|' + op; let m = sprMats.get(k);
    if (!m) { m = new THREE.SpriteMaterial({ map: spriteTex(href), transparent: true, opacity: op, depthWrite: false }); sprMats.set(k, m); }
    return m;
  };
  const flatMats = new Map();
  const flatMat = (href, op = 1) => {
    const k = href + '|' + op; let m = flatMats.get(k);
    if (!m) { m = new THREE.MeshBasicMaterial({ map: spriteTex(href), transparent: true, opacity: op, depthWrite: false }); flatMats.set(k, m); }
    return m;
  };

  function sync(s) {
    if (!s) return;
    // Zufallszahlen
    const key = s.randomNumbers ? s.board.hexes.map((h) => h.number).join(',') : '';
    if (key !== chipKey) { chipKey = key; buildChips(s.board.hexes); chipTopMat.map = key ? drawRandomAtlas(s.board.hexes) : atlasTex; chipTopMat.needsUpdate = true; }
    clearGroup(pieces); clearGroup(overlay); pulse = [];
    const lay = (id) => document.getElementById(id);
    // Straßen: flach auf den Feldkanten
    for (const im of lay('l-roads')?.querySelectorAll('image') || []) {
      const x = num(im, 'x'), y = num(im, 'y'), w = num(im, 'width'), h = num(im, 'height');
      const m = flatQuad(x + w / 2, y + h / 2, w, h, H + 14, flatMat(im.getAttribute('href'))); m.renderOrder = 3; pieces.add(m);
    }
    // Gebäude, Wahrzeichen, Schatzkiste: stehende Figuren (von oben genau wie in 2D)
    for (const im of lay('l-pieces')?.querySelectorAll('image') || []) addFigure(im, 1);
    // Ziele
    for (const el of lay('l-targets')?.children || []) {
      const tag = el.tagName.toLowerCase();
      if (tag === 'circle') {
        const cx = num(el, 'cx'), cy = num(el, 'cy'), r = num(el, 'r'); const z = Math.max(heightAt(cx, cy), 0) + 16;
        const fill = own(ringMat(0xffe678, 0.45)); const ring = own(ringMat(0xfff2b0, 0.95));
        const d = new THREE.Mesh(new THREE.CircleGeometry(r, 40), fill); d.position.set(cx, -cy, z);
        const o = new THREE.Mesh(new THREE.RingGeometry(r - 16, r, 48), ring); o.position.set(cx, -cy, z + 1);
        d.userData.el = el; o.userData.el = el; d.renderOrder = o.renderOrder = 5; overlay.add(d, o); pulse.push([fill, 0.25, 0.55], [ring, 0.6, 1]);
      } else if (tag === 'line') {
        const x1 = num(el, 'x1'), y1 = num(el, 'y1'), x2 = num(el, 'x2'), y2 = num(el, 'y2'); const len = Math.hypot(x2 - x1, y2 - y1);
        const mat = own(ringMat(0xfff096, 0.85));
        const m = new THREE.Mesh(new THREE.PlaneGeometry(len, 70), mat); m.position.set((x1 + x2) / 2, -(y1 + y2) / 2, H + 18); m.rotation.z = -Math.atan2(y2 - y1, x2 - x1);
        m.userData.el = el; m.renderOrder = 5; overlay.add(m); pulse.push([mat, 0.45, 0.9]);
      } else if (tag === 'polygon') {
        const pts = el.getAttribute('points').trim().split(/\s+/).map((p) => p.split(',').map(Number));
        const fill = own(ringMat(0xffe678, 0.22)); const line = own(ringMat(0xfff2b0, 0.95));
        const shape = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, -y)));
        const f = new THREE.Mesh(new THREE.ShapeGeometry(shape), fill); f.position.z = H + 30; f.userData.el = el; f.renderOrder = 5;
        const o = hexOutline(pts, 22, H + 31, line); o.renderOrder = 5;
        overlay.add(f, o); pulse.push([fill, 0.1, 0.32], [line, 0.5, 1]);
      } else if (tag === 'image') addFigure(el, 0.55);
    }
    // zuletzt gewürfelte Felder
    for (const el of lay('l-flash')?.querySelectorAll('polygon.hexpulse') || []) {
      const pts = el.getAttribute('points').trim().split(/\s+/).map((p) => p.split(',').map(Number));
      const blocked = el.classList.contains('blocked'), weak = el.classList.contains('weak');
      const glow = own(ringMat(0xfff3d6, weak ? 0.3 : 0.5)); const line = own(ringMat(blocked ? 0xc0c4ca : 0xd01e16, 1));
      const g1 = hexOutline(pts, 60, H + 26, glow), g2 = hexOutline(pts, 34, H + 27, line);
      g1.renderOrder = g2.renderOrder = 4; overlay.add(g1, g2); pulse.push([line, 0.25, 1]);
    }
    requestRender();
  }
  function addFigure(im, op) {
    const href = im.getAttribute('href') || ''; const x = num(im, 'x'), y = num(im, 'y'), w = num(im, 'width'), h = num(im, 'height');
    if (href.includes('/road_')) { const m = flatQuad(x + w / 2, y + h / 2, w, h, H + 15, own(new THREE.MeshBasicMaterial({ map: spriteTex(href), transparent: true, opacity: op, depthWrite: false }))); pieces.add(m); return; }
    const fig = href.includes('assets/figuren/');
    const ay = fig ? 0.35 : 0.5; // Fußpunkt im Bild (von unten): Figuren-Bilder stehen auf dem unteren Drittel
    const fx = x + w / 2, fy = y + h * (1 - ay);
    const sp = new THREE.Sprite(spriteMat(href, op)); sp.center.set(0.5, ay); sp.scale.set(w, h, 1);
    const robber = href.includes('schatztruhe');
    sp.position.set(fx, -fy, robber ? CHIP_Z + 2 : Math.max(heightAt(fx, fy), 0) + 4);
    sp.userData.el = im.dataset.info != null ? im : null; sp.renderOrder = 6;
    pieces.add(sp);
  }

  // ---------- Kamera ----------
  const fit = (() => { const xs = BOARD.hexes.map((h) => h.x), ys = BOARD.hexes.map((h) => h.y); return { x0: Math.min(...xs) - 650, x1: Math.max(...xs) + 650, y0: Math.min(...ys) - 700, y1: Math.max(...ys) + 700 }; })();
  const tanH = Math.tan(FOV / 2 * Math.PI / 180);
  const cam = { x: (fit.x0 + fit.x1) / 2, y: (fit.y0 + fit.y1) / 2, d: 20000, tilt: 0, az: 0 };
  let W = 1, Hh = 1;
  const resize = () => { const r = box.getBoundingClientRect(); W = Math.max(1, r.width); Hh = Math.max(1, r.height); renderer.setSize(W, Hh, false); renderer.domElement.style.width = W + 'px'; renderer.domElement.style.height = Hh + 'px'; camera.aspect = W / Hh; requestRender(); };
  const dFor = (visH, visW) => Math.max(visH, visW * Hh / W) / 2 / tanH;
  const dMax = () => dFor(fit.y1 - fit.y0, fit.x1 - fit.x0) * 1.35;
  const clampCam = () => {
    cam.d = Math.min(Math.max(cam.d, 900), dMax()); cam.tilt = Math.min(Math.max(cam.tilt, 0), MAX_TILT);
    cam.x = Math.min(Math.max(cam.x, fit.x0), fit.x1); cam.y = Math.min(Math.max(cam.y, fit.y0), fit.y1);
  };
  const updateCamera = () => {
    clampCam();
    const n = new THREE.Vector3(-Math.sin(cam.az), Math.cos(cam.az), 0); // „oben“ auf dem Bildschirm
    const t = new THREE.Vector3(cam.x, -cam.y, 0);
    camera.position.copy(t).addScaledVector(n, -cam.d * Math.sin(cam.tilt)); camera.position.z = cam.d * Math.cos(cam.tilt);
    camera.up.copy(n); camera.lookAt(t);
    camera.near = Math.max(10, cam.d * Math.cos(cam.tilt) * 0.2); camera.far = cam.d * 8; camera.updateProjectionMatrix();
    scene.fog.near = cam.d * 1.7; scene.fog.far = cam.d * 5;
    const tf = Math.sin(cam.tilt) / Math.sin(MAX_TILT);
    uTilt.value = Math.min(1, tf * 1.4);
    shadowMat.opacity = Math.min(1, tf * 4);
  };
  // Bildschirmpunkt -> Brettpunkt (auf Höhe z)
  const ray = new THREE.Raycaster(); const ndc = new THREE.Vector2();
  const setRay = (px, py) => { const r = renderer.domElement.getBoundingClientRect(); ndc.set((px - r.left) / r.width * 2 - 1, -((py - r.top) / r.height) * 2 + 1); ray.setFromCamera(ndc, camera); };
  const ground = (px, py, z = 0) => {
    setRay(px, py); const o = ray.ray.origin, d = ray.ray.direction; if (Math.abs(d.z) < 1e-6) return null;
    const t = (z - o.z) / d.z; if (t < 0) return null; return { x: o.x + d.x * t, y: -(o.y + d.y * t) };
  };
  // Kamera so bewegen, dass der Brettpunkt unter (px,py) dort bleibt
  const keep = (px, py, change) => {
    updateCamera(); const a = ground(px, py); change(); updateCamera(); const b = ground(px, py);
    if (a && b) { cam.x += a.x - b.x; cam.y += a.y - b.y; }
  };

  // ---------- Zeichnen nur bei Bedarf ----------
  let raf = 0, anim = null, lastPulse = 0;
  function requestRender() { if (!raf && !stopped) raf = requestAnimationFrame(frame); }
  function frame(now) {
    raf = 0;
    if (anim) {
      const k = Math.min(1, (now - anim.t0) / anim.dur); const e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      for (const p in anim.to) cam[p] = anim.from[p] + (anim.to[p] - anim.from[p]) * e;
      if (k >= 1) anim = null;
    }
    updateCamera();
    if (pulse.length) { const v = 0.5 + 0.5 * Math.sin(now / 1200 * Math.PI * 2); for (const [m, a, b] of pulse) m.opacity = a + (b - a) * v; }
    renderer.render(scene, camera);
    scheduleLOD();
    if (anim) requestRender();
    else if (pulse.length) { // pulsieren mit höchstens ~30 Bildern pro Sekunde
      const wait = Math.max(0, 33 - (now - lastPulse)); lastPulse = now; setTimeout(requestRender, wait);
    }
  }
  const animateTo = (to, dur = 700) => { anim = { from: { ...cam }, to, t0: performance.now(), dur }; if (to.az != null) { let d = to.az - cam.az; d = ((d + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI; anim.to.az = cam.az + d; } requestRender(); };

  // ---------- Scharfe Kacheln (wie in 2D: nur nahe, sichtbare Stücke, begrenzte Anzahl) ----------
  const tiles = new Map(); // key -> {tex, mat, loading}
  let lodTimer = null;
  function scheduleLOD() { if (!lodTimer) lodTimer = setTimeout(() => { lodTimer = null; updateLOD(); }, 150); }
  const frustum = new THREE.Frustum(), pm = new THREE.Matrix4();
  function tileKey(lvl, r, c) { return lvl === 2 ? `t2/${r}${c}` : `t1/${r >> 1}${c >> 1}`; }
  function updateLOD() {
    if (stopped) return;
    pm.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); frustum.setFromProjectionMatrix(pm);
    const pxPerUnitAt = (dist) => (Hh * DPR) / (2 * dist * tanH);
    const wish = [];
    for (const m of chunks) {
      const bb = m.geometry.boundingBox; if (!frustum.intersectsBox(bb)) { m.userData.want = null; continue; }
      const dist = Math.max(1, bb.distanceToPoint(camera.position)); const p = pxPerUnitAt(dist);
      const lvl = p > 0.55 ? 2 : p > 0.22 ? 1 : 0; m.userData.want = lvl ? tileKey(lvl, m.userData.r, m.userData.c) : null; m.userData.dist = dist;
      if (lvl) wish.push([dist, m.userData.want, lvl]);
    }
    // nächste zuerst, höchstens CAP je Stufe
    wish.sort((a, b) => a[0] - b[0]); const want = new Set(); const cnt = { 1: 0, 2: 0 };
    for (const [, k, lvl] of wish) if (!want.has(k) && cnt[lvl] < CAP[lvl]) { want.add(k); cnt[lvl]++; }
    const keep = new Set(want);
    let changed = false;
    for (const m of chunks) {
      const u = m.userData; let k = u.want && want.has(u.want) ? u.want : null;
      if (u.want && !k && u.want.startsWith('t2')) { const k1 = tileKey(1, u.r, u.c); if (want.has(k1)) k = k1; }
      let mat = baseMat;
      if (k) { const t = tiles.get(k); if (t && t.mat) mat = t.mat; else if (k.startsWith('t2')) { const k1 = tileKey(1, u.r, u.c); const t1 = tiles.get(k1); if (t1 && t1.mat) { mat = t1.mat; keep.add(k1); } } }
      if (m.material !== mat) { m.material = mat; changed = true; }
    }
    for (const k of want) if (!tiles.has(k)) loadTile(k);
    for (const [k, t] of tiles) if (!keep.has(k) && t.mat && !chunks.some((m) => m.material === t.mat)) { t.tex.dispose(); t.mat.dispose(); tiles.delete(k); }
    if (changed) requestRender();
  }
  function loadTile(k) {
    const e = { loading: true }; tiles.set(k, e);
    loadImg(`assets/${k}.jpg`).then((img) => {
      if (stopped || tiles.get(k) !== e) return;
      const n = k[1] === '2' ? 8 : 4; const T = Math.ceil(S / n); const r = +k[3], c = +k[4];
      const x0 = c * T, y0 = r * T, w = Math.min(T, S - x0), h = Math.min(T, S - y0);
      const t = new THREE.Texture(img); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = maxAniso; t.needsUpdate = true;
      t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.repeat.set(S / w, S / h); t.offset.set(-x0 / w, (h - S + y0) / h);
      e.tex = t; e.mat = terrainMat(t); e.loading = false; disposables.splice(disposables.indexOf(e.mat), 1);
      updateLOD(); requestRender();
    }).catch(() => tiles.delete(k));
  }

  // ---------- Gesten ----------
  const el = renderer.domElement; el.style.touchAction = 'none';
  const ptr = new Map(); let g = null;
  el.addEventListener('contextmenu', (e) => e.preventDefault());
  el.addEventListener('pointerdown', (e) => {
    el.setPointerCapture(e.pointerId); ptr.set(e.pointerId, { x: e.clientX, y: e.clientY, b: e.button, mod: e.shiftKey || e.ctrlKey || e.altKey || e.metaKey });
    anim = null;
    const pts = [...ptr.values()];
    g = { start: pts.map((p) => ({ ...p })), prev: pts.map((p) => ({ ...p })), mode: null, moved: ptr.size > 1, t0: performance.now(), tap: ptr.size === 1 };
  });
  el.addEventListener('pointermove', (e) => {
    if (!ptr.has(e.pointerId) || !g) return;
    const p = ptr.get(e.pointerId); p.x = e.clientX; p.y = e.clientY;
    const pts = [...ptr.values()];
    if (pts.length === 1 && g.start.length === 1) {
      const s0 = g.start[0], q = g.prev[0];
      if (!g.moved && Math.hypot(p.x - s0.x, p.y - s0.y) > 10) g.moved = true;
      if (g.moved) {
        if (s0.b === 2 || s0.mod) { // Maus: rechte Taste oder mit Umschalt/Strg drehen und neigen
          cam.az += (p.x - q.x) * 0.006; cam.tilt -= (p.y - q.y) * 0.005;
        } else { updateCamera(); const a = ground(q.x, q.y), b = ground(p.x, p.y); if (a && b) { cam.x += a.x - b.x; cam.y += a.y - b.y; } }
        requestRender();
      }
      g.prev = [{ ...p, b: s0.b, mod: s0.mod }];
    } else if (pts.length >= 2 && g.start.length >= 2) {
      const [a0, b0] = g.start, [a1, b1] = pts, [ap, bp] = g.prev;
      if (!g.mode) {
        const dyA = a1.y - a0.y, dyB = b1.y - b0.y, dxA = a1.x - a0.x, dxB = b1.x - b0.x;
        const dd = Math.abs(Math.hypot(a1.x - b1.x, a1.y - b1.y) - Math.hypot(a0.x - b0.x, a0.y - b0.y));
        // Neigen = beide Finger gemeinsam hoch oder runter (wie bei Google Maps), sonst verschieben/zoomen/drehen
        if (Math.max(Math.hypot(dxA, dyA), Math.hypot(dxB, dyB)) > 20) {
          const tiltLike = Math.sign(dyA) === Math.sign(dyB) && Math.min(Math.abs(dyA), Math.abs(dyB)) > 5 && Math.abs(dxA) < Math.abs(dyA) && Math.abs(dxB) < Math.abs(dyB) && dd < 30 && Math.abs(a0.y - b0.y) < 200;
          g.mode = tiltLike ? 'tilt' : 'move';
        }
      }
      if (g.mode === 'tilt') { cam.tilt -= ((a1.y - ap.y) + (b1.y - bp.y)) / 2 * 0.006; }
      else if (g.mode === 'move') {
        const mx = (a1.x + b1.x) / 2, my = (a1.y + b1.y) / 2, mpx = (ap.x + bp.x) / 2, mpy = (ap.y + bp.y) / 2;
        // verschieben
        updateCamera(); const ga = ground(mpx, mpy), gb = ground(mx, my); if (ga && gb) { cam.x += ga.x - gb.x; cam.y += ga.y - gb.y; }
        // zoomen und drehen um die Fingermitte
        const dp = Math.hypot(ap.x - bp.x, ap.y - bp.y), dn = Math.hypot(a1.x - b1.x, a1.y - b1.y);
        const angP = Math.atan2(bp.y - ap.y, bp.x - ap.x), angN = Math.atan2(b1.y - a1.y, b1.x - a1.x);
        let da = angN - angP; if (da > Math.PI) da -= 2 * Math.PI; if (da < -Math.PI) da += 2 * Math.PI;
        const tot = Math.atan2(b1.y - a1.y, b1.x - a1.x) - Math.atan2(b0.y - a0.y, b0.x - a0.x);
        if (!g.rot && Math.abs(Math.atan2(Math.sin(tot), Math.cos(tot))) > 0.12) g.rot = true;
        keep(mx, my, () => { cam.d *= dp / Math.max(dn, 1); if (g.rot) cam.az -= da; });
      }
      g.prev = pts.slice(0, 2).map((q) => ({ ...q }));
      requestRender();
    }
  });
  const end = (e) => {
    if (!ptr.has(e.pointerId)) return;
    const p = ptr.get(e.pointerId); ptr.delete(e.pointerId);
    if (g && g.tap && !g.moved && ptr.size === 0 && performance.now() - g.t0 < 700 && (p.b || 0) === 0) tap(p.x, p.y);
    if (ptr.size) { const pts = [...ptr.values()]; g = { start: pts.map((q) => ({ ...q })), prev: pts.map((q) => ({ ...q })), mode: null, moved: true, t0: 0, tap: false }; } else g = null;
  };
  el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
  let wheelPanUntil = 0;
  el.addEventListener('wheel', (e) => {
    e.preventDefault(); e.stopPropagation(); anim = null;
    const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 400 : 1; const now = Date.now();
    if (!e.ctrlKey && (e.deltaX !== 0 || now < wheelPanUntil)) {
      wheelPanUntil = now + 250; updateCamera(); const r = el.getBoundingClientRect(); const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      const a = ground(cx, cy), b = ground(cx + e.deltaX * unit, cy + e.deltaY * unit); if (a && b) { cam.x += b.x - a.x; cam.y += b.y - a.y; }
    } else keep(e.clientX, e.clientY, () => { cam.d *= Math.exp(e.deltaY * unit * (e.ctrlKey ? 0.01 : 0.0015)); });
    requestRender();
  }, { passive: false });
  // Safari am Mac: Trackpad-Drehgeste
  let gsRot = 0;
  el.addEventListener('gesturestart', (e) => { e.preventDefault(); gsRot = e.rotation || 0; });
  el.addEventListener('gesturechange', (e) => { e.preventDefault(); if (ptr.size) return; const d = (e.rotation - gsRot) * Math.PI / 180; gsRot = e.rotation; cam.az -= d; requestRender(); });

  // Antippen: Ziele, Figuren, Stadtteile/Wahrzeichen, Felder – wie in 2D über onBoardTap
  function tap(px, py) {
    updateCamera(); setRay(px, py); ray.camera = camera;
    const hitT = ray.intersectObjects(overlay.children, true).find((h) => h.object.userData.el);
    if (hitT) return opt.onTap?.(hitT.object.userData.el);
    const hitP = ray.intersectObjects(pieces.children, false).find((h) => h.object.userData.el);
    if (hitP) return opt.onTap?.(hitP.object.userData.el);
    const hitG = ray.intersectObjects(chunks, false)[0]; if (!hitG) return;
    const bx = hitG.point.x, by = -hitG.point.y;
    let best = null, bd = Infinity;
    for (const c of document.querySelectorAll('#l-spots circle')) { const d = Math.hypot(num(c, 'cx') - bx, num(c, 'cy') - by); if (d <= num(c, 'r') && d < bd) { bd = d; best = c; } }
    if (best) return opt.onTap?.(best);
    const hx = BOARD.hexes.find((h) => Math.hypot(h.x - bx, h.y - by) < 470 * 0.92);
    if (hx) { const pg = document.querySelector(`#l-hexhit [data-hinfo="${hx.id}"]`); if (pg) opt.onTap?.(pg); }
  }

  // ---------- Start ----------
  const ro = window.ResizeObserver ? new ResizeObserver(() => resize()) : null; ro?.observe(box);
  resize();
  if (opt.view && opt.view.w) { const v = opt.view; cam.x = v.x + v.w / 2; cam.y = v.y + v.h / 2; cam.d = dFor(v.h, v.w); }
  else cam.d = dMax() / 1.35;
  updateCamera();
  renderer.domElement.addEventListener('webglcontextlost', (e) => { e.preventDefault(); opt.onLost?.(); });
  // Einmal sanft schräg stellen, damit man sieht, dass es 3D ist
  if (opt.intro !== false) setTimeout(() => animateTo({ tilt: 42 * Math.PI / 180 }, 1100), 250);
  requestRender();

  return {
    sync,
    zoom(f) { const r = el.getBoundingClientRect(); keep(r.left + r.width / 2, r.top + r.height / 2, () => (cam.d *= f)); requestRender(); },
    // ⤢: erst von oben auf das ganze Brett (wie 2D), nochmal: wieder schräg
    top() { const flat = cam.tilt < 0.02 && Math.abs(cam.az) < 0.02; if (flat) animateTo({ tilt: 42 * Math.PI / 180 }); else animateTo({ tilt: 0, az: 0, d: dMax() / 1.35, x: (fit.x0 + fit.x1) / 2, y: (fit.y0 + fit.y1) / 2 }); },
    stop() {
      stopped = true; cancelAnimationFrame(raf); clearTimeout(lodTimer); ro?.disconnect();
      const visH = 2 * cam.d * tanH, view = { x: cam.x - visH * W / Hh / 2, y: cam.y - visH / 2, w: visH * W / Hh, h: visH };
      clearGroup(pieces); clearGroup(overlay); chipGroup.traverse((o) => o.geometry?.dispose());
      for (const m of chunks) m.geometry.dispose();
      for (const t of tiles.values()) { t.tex?.dispose(); t.mat?.dispose(); }
      for (const t of texCache.values()) t.dispose(); for (const m of sprMats.values()) m.dispose(); for (const m of flatMats.values()) m.dispose();
      randomTex?.dispose(); disposables.forEach((o) => o.dispose?.());
      renderer.dispose(); renderer.forceContextLoss(); wrap.remove();
      return view;
    },
    // für Tests
    _cam: cam, _render: requestRender, _info: () => renderer.info,
    _screen(bx, by, z = 0) { updateCamera(); const v = new THREE.Vector3(bx, -by, z).project(camera); const r = el.getBoundingClientRect(); return { x: r.left + (v.x + 1) / 2 * r.width, y: r.top + (1 - v.y) / 2 * r.height }; },
  };
}
