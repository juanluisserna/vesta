/* Vesta Energia: guia "Como funciona la electricidad". Interacciones: relato con mapa 3D, explorador de tecnologias,
   "quita una pieza", y laboratorios con deslizadores (alta tension, equilibrio, sol, bateria). Sin dependencias salvo three (solo el mapa). */
const NS = 'http://www.w3.org/2000/svg';
const cfg = JSON.parse(document.getElementById('g-cfg').textContent);
const T = cfg.t, LANG = cfg.lang, MIX = cfg.mix;
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const fmt = n => Math.round(n).toLocaleString(LANG === 'ca' ? 'ca-ES' : 'es-ES');
const fmt1 = n => n.toLocaleString(LANG === 'ca' ? 'ca-ES' : 'es-ES', { maximumFractionDigits: 1, minimumFractionDigits: 1 });
const tpl = (s, o) => s.replace(/\{(\w+)\}/g, (_, k) => o[k]);
const hh = h => String(h).padStart(2, '0') + ':00';
const COL = { solar: '#ffd43b', eolica: '#ced4da', hidra: '#4dabf7', nuclear: '#b197fc', gas: '#ff922b', bat: '#38d9a9', otras: '#6b7c8f' };
const M = MIX['2026'];
const add = (a, b) => a.map((v, i) => v + b[i]);
const S = { solar: M.solar, eolica: M.eolica, nuclear: M.nuclear, gas: M.gas, hidra: add(M.hidraulica, M.bombeo), otras: add(M.otras, M.carbon) };
const TOTAL = Array.from({ length: 24 }, (_, h) => Object.values(S).reduce((a, s) => a + s[h], 0));
const el = (tag, attrs = {}, parent) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (parent) parent.appendChild(e); return e; };
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- comun: barra de progreso ---------- */
const prog = $('.gprog');
if (prog) addEventListener('scroll', () => { const h = document.documentElement; prog.style.width = (scrollY / Math.max(1, h.scrollHeight - innerHeight) * 100) + '%'; }, { passive: true });

/* ---------- el relato (portada) ---------- */
const VIEWS = {
  hero: { az: -.22, el: 1.0, z: 1.12 }, gen: { az: -.12, el: 1.0, z: .96 }, trans: { az: 0, el: .86, z: .9 },
  sub: { az: .08, el: .8, z: .5, x: -.23, y: -.4 }, dist: { az: .18, el: .76, z: .34, x: 4.34, y: -1.39 }, cons: { az: -.18, el: .7, z: .26, x: 4.34, y: -1.39 },
  bal: { az: 0, el: 1.0, z: 1.02 }, free: { az: 0, el: .95, z: 1 }
};
function countUp() {
  const n = $('#bs-n'); if (!n) return; const v = +n.dataset.v; if (reduce || !v) return;
  const t0 = performance.now(), D = 2200; const f = t => { const k = Math.min(1, (t - t0) / D), e = 1 - Math.pow(1 - k, 3); n.textContent = fmt(v * e); if (k < 1) requestAnimationFrame(f); }; requestAnimationFrame(f);
}
function initStory() {
  const root = $('#story'); if (!root) return; countUp();
  /* el mapa 3D (three.js, unos 700 KB) se carga cuando la pagina ya esta lista y el navegador esta libre: no compite con el texto */
  const go = () => startStory(root), idle = () => (window.requestIdleCallback ? requestIdleCallback(go, { timeout: 2500 }) : setTimeout(go, 600));
  if (document.readyState === 'complete') idle(); else addEventListener('load', idle, { once: true });
}
async function startStory(root) {
  const mod = window.__initRed3D ? { initRed3D: window.__initRed3D } : await import('./red-3d.js');
  const hud = $('.hud-hour');
  const hd = $('#hud-dem');
  mod.initRed3D(root, {
    lang: LANG, mix: MIX, dem: cfg.dem, t: T.map, onHour: (h, m, tot, dem) => { if (hud) hud.textContent = hh(h); if (hd && dem) hd.textContent = fmt(dem) + ' MW'; },
    layout: (w, h) => w < 800 ? { d: 17.5, sx: .45, sz: 2.4 } : { d: 11.6, sx: -2.35, sz: 0 }
  });
  const api = root.__red3d && root.__red3d.api; if (!api) return;
  const steps = $$('.step', root);
  const apply = s => {
    api.setLayers(Object.assign({ gen: true, trans: true, dist: true, cons: true }, s.layers || {}));
    api.setTech(s.tech || null); if (s.hour != null) api.setHour(s.hour);
    api.setPlay(s.play !== false); api.setFlow(s.flow !== false); api.goTo(VIEWS[s.view] || VIEWS.hero);
    $$('.ch[data-tech]', root).forEach(c => c.setAttribute('aria-pressed', String(c.dataset.tech === (s.tech || ''))));
    $$('.ch[data-hour]', root).forEach(c => c.setAttribute('aria-pressed', String(s.hour != null && +c.dataset.hour === s.hour && s.play === false)));
  };
  /* rail de capitulos */
  const rail = $('.rail');
  if (rail) steps.forEach((st, i) => { if (!st.dataset.label) return; const b = document.createElement('button'); b.innerHTML = `<span>${st.dataset.label}</span>`; b.setAttribute('aria-label', st.dataset.label); b.onclick = () => st.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'center' }); b.dataset.i = i; rail.appendChild(b); });
  let cur = -1;
  const io = new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting) return; const i = steps.indexOf(e.target); if (i === cur) return; cur = i;
    apply(JSON.parse(e.target.dataset.s || '{}'));
    $$('.rail button').forEach(b => b.setAttribute('aria-current', String(+b.dataset.i === i)));
  }), { rootMargin: '-45% 0px -45% 0px' });
  steps.forEach(s => io.observe(s));
  new IntersectionObserver(es => { if (rail) rail.classList.toggle('on', es[0].isIntersecting && es[0].intersectionRatio > .2); }, { threshold: [0, .2] }).observe(root);
  /* chips de texto: pulsar cambia el mapa */
  root.addEventListener('click', e => {
    const c = e.target.closest('.ch'); if (!c) return;
    if (c.dataset.tech !== undefined) { const now = c.getAttribute('aria-pressed') === 'true'; api.setTech(now ? null : c.dataset.tech); $$('.ch[data-tech]', c.closest('.card')).forEach(x => x.setAttribute('aria-pressed', String(!now && x === c))); }
    if (c.dataset.hour !== undefined) { api.setPlay(false); api.setHour(+c.dataset.hour); $$('.ch[data-hour]', c.closest('.card')).forEach(x => x.setAttribute('aria-pressed', String(x === c))); const pb = $('#r3-play'); if (pb) pb.setAttribute('aria-pressed', 'false'); }
  });
}

/* ---------- explorador de tecnologias ---------- */
function profileSVG(host, key, color, onHour) {
  host.innerHTML = '';
  const W = 560, H = 250, ml = 44, mr = 12, mt = 14, mb = 30;
  const svg = el('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img' }, host);
  const s = S[key];
  if (!s) return null;
  const max = Math.max(...s), ymax = Math.ceil(max / 2000) * 2000 || 2000;
  const X = h => ml + h / 23 * (W - ml - mr), Y = v => mt + (H - mt - mb) * (1 - v / ymax);
  for (let g = 0; g <= ymax; g += ymax / 4) { el('line', { x1: ml, x2: W - mr, y1: Y(g), y2: Y(g), class: 'gl' }, svg); const t = el('text', { x: ml - 8, y: Y(g) + 4, 'text-anchor': 'end', class: 'ax' }, svg); t.textContent = fmt(g / 1000) + ' GW'; }
  for (let h = 0; h < 24; h += 3) { const t = el('text', { x: X(h), y: H - 8, 'text-anchor': 'middle', class: 'ax' }, svg); t.textContent = hh(h); }
  const pts = s.map((v, h) => `${X(h).toFixed(1)},${Y(v).toFixed(1)}`);
  el('polygon', { points: `${X(0)},${Y(0)} ${pts.join(' ')} ${X(23)},${Y(0)}`, fill: color, opacity: .16 }, svg);
  el('polyline', { points: pts.join(' '), class: 'curve', stroke: color }, svg);
  const mk = el('circle', { r: 7, fill: '#fff', stroke: color, 'stroke-width': 3 }, svg), vl = el('line', { y1: mt, y2: H - mb, stroke: color, 'stroke-width': 1.5, 'stroke-dasharray': '4 4', opacity: .7 }, svg);
  const set = h => { mk.setAttribute('cx', X(h)); mk.setAttribute('cy', Y(s[h])); vl.setAttribute('x1', X(h)); vl.setAttribute('x2', X(h)); onHour(h, s[h]); };
  const hit = el('rect', { x: ml, y: mt, width: W - ml - mr, height: H - mt - mb, fill: 'transparent', style: 'cursor:ew-resize;touch-action:pan-y' }, svg);
  const fromEv = e => { const r = svg.getBoundingClientRect(); const x = (e.clientX - r.left) / r.width * W; return Math.max(0, Math.min(23, Math.round((x - ml) / (W - ml - mr) * 23))); };
  let down = false; hit.addEventListener('pointerdown', e => { down = true; hit.setPointerCapture(e.pointerId); set(fromEv(e)); }); hit.addEventListener('pointermove', e => { if (down || e.pointerType === 'mouse') set(fromEv(e)); }); hit.addEventListener('pointerup', () => down = false);
  return set;
}
function initTech() {
  const host = $('#tx'); if (!host) return;
  const tabs = $('#tx-tabs'), panel = $('#tx-panel');
  const D = cfg.techs; let cur = 0, hour = 13, setH = null;
  const build = () => {
    const d = D[cur]; tabs.querySelectorAll('button').forEach((b, i) => b.setAttribute('aria-selected', String(i === cur)));
    panel.style.setProperty('--c', d.color);
    panel.innerHTML = `<div><h3 style="color:${d.color}">${d.name}</h3><p class="one">${d.one}</p>
      <div class="pm"><div class="y"><b>+</b><span>${d.ok}</span></div><div class="n"><b>–</b><span>${d.ko}</span></div></div>
      <div class="meta">${d.tags.map(t => `<span class="tag on">${t}</span>`).join('')}</div>
      <p class="src">${d.share}</p>
      ${d.href ? `<a class="go" href="${d.href}" data-go="${d.page}">${d.more || T.more} →</a>` : `<span class="go soon">${T.soon}</span>`}</div>
      <div class="prof"><div class="cap">${d.series ? T.prof : T.bat.cap}</div><div id="prof-svg"></div><div class="read" id="prof-read" aria-live="polite"></div></div>`;
    const ps = $('#prof-svg', panel);
    if (d.series) {
      setH = profileSVG(ps, d.series, d.color, (h, v) => { hour = h; $('#prof-read').textContent = `${hh(h)} · ${fmt(v)} MW · ${fmt(v / TOTAL[h] * 100)} % ${T.ofgen}`; });
      setH(hour);
    } else {
      ps.innerHTML = `<svg viewBox="0 0 560 250" role="img"><title>${T.bat.alt}</title>${[[96, T.bat.y25, 60], [306, T.bat.n26, 180]].map(([v, l, x], i) => { const hgt = v / 306 * 170; return `<rect x="${x + 40}" y="${200 - hgt}" width="130" height="${hgt}" rx="10" fill="${d.color}" opacity="${i ? 1 : .45}"/><text x="${x + 105}" y="${192 - hgt}" text-anchor="middle" class="ax" style="font-size:15px;fill:#e9eff6">${v} MW</text><text x="${x + 105}" y="228" text-anchor="middle" class="ax">${l}</text>`; }).join('')}</svg>`;
      $('#prof-read').textContent = T.bat.read;
    }
  };
  D.forEach((d, i) => { const b = document.createElement('button'); b.setAttribute('role', 'tab'); b.style.setProperty('--c', d.color); b.innerHTML = `<i style="background:${d.color}"></i>${d.name}`; b.onclick = () => { cur = i; build(); }; tabs.appendChild(b); });
  build();
}

/* ---------- "quita una pieza" ---------- */
function initGap() {
  const host = $('#gap'); if (!host) return;
  const ORDER = ['nuclear', 'otras', 'hidra', 'eolica', 'solar', 'gas'];
  const on = { nuclear: true, hidra: true, eolica: true, solar: true, gas: true, otras: true };
  const NAME = T.gapnames;
  const W = 640, H = 360, ml = 46, mr = 12, mt = 14, mb = 34, ymax = 40000;
  const X = h => ml + h / 23 * (W - ml - mr), Y = v => mt + (H - mt - mb) * (1 - v / ymax);
  const svg = el('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': T.gapalt }, $('#gap-chart'));
  const tg = $('#gap-tgl'), read = $('#gap-read');
  ['nuclear', 'eolica', 'solar', 'hidra', 'gas'].forEach(k => {
    const l = document.createElement('label'); l.style.setProperty('--c', COL[k]);
    l.innerHTML = `<input type="checkbox" checked data-k="${k}"><span>${NAME[k]}</span><i></i>`; tg.appendChild(l);
    l.querySelector('input').onchange = e => { on[k] = e.target.checked; draw(); };
  });
  function draw() {
    svg.innerHTML = '';
    for (let g = 0; g <= ymax; g += 10000) { el('line', { x1: ml, x2: W - mr, y1: Y(g), y2: Y(g), class: 'gl' }, svg); const t = el('text', { x: ml - 8, y: Y(g) + 4, 'text-anchor': 'end', class: 'ax' }, svg); t.textContent = g / 1000; }
    for (let h = 0; h < 24; h += 3) { const t = el('text', { x: X(h), y: H - 10, 'text-anchor': 'middle', class: 'ax' }, svg); t.textContent = hh(h); }
    const base = new Array(24).fill(0), tops = {};
    ORDER.forEach(k => {
      if (!on[k]) return;
      const top = base.map((b, h) => b + S[k][h]);
      el('polygon', { points: [...top.map((v, h) => `${X(h).toFixed(1)},${Y(v).toFixed(1)}`), ...base.map((v, h) => `${X(h).toFixed(1)},${Y(v).toFixed(1)}`).reverse()].join(' '), fill: COL[k], opacity: .92, stroke: '#060c13', 'stroke-width': 1 }, svg);
      for (let h = 0; h < 24; h++) base[h] = top[h];
    });
    /* hueco: entre lo que queda y lo que habia */
    el('polygon', { points: [...TOTAL.map((v, h) => `${X(h).toFixed(1)},${Y(v).toFixed(1)}`), ...base.map((v, h) => `${X(h).toFixed(1)},${Y(v).toFixed(1)}`).reverse()].join(' '), class: 'none' }, svg);
    el('polyline', { points: TOTAL.map((v, h) => `${X(h).toFixed(1)},${Y(v).toFixed(1)}`).join(' '), fill: 'none', stroke: '#fff', 'stroke-width': 2, 'stroke-dasharray': '2 5', 'stroke-linecap': 'round' }, svg);
    const lt = el('text', { x: X(13), y: Y(TOTAL[13]) - 10, 'text-anchor': 'middle', class: 'ax', style: 'fill:#fff;font-size:12px' }, svg); lt.textContent = T.gapline;
    const gaps = TOTAL.map((v, h) => Math.max(0, v - base[h])), mx = Math.max(...gaps), hmx = gaps.indexOf(mx), pct = gaps.reduce((a, b) => a + b, 0) / TOTAL.reduce((a, b) => a + b, 0) * 100;
    const off = Object.keys(on).filter(k => !on[k] && k !== 'otras').map(k => NAME[k]);
    if (!off.length) read.innerHTML = T.gap0;
    else read.innerHTML = tpl(T.gap1, { off: off.join(', '), gw: fmt1(mx / 1000), h: hh(hmx), pct: fmt(pct) });
  }
  draw();
}

/* ---------- laboratorio: por que alta tension ---------- */
function initVolt() {
  const host = $('#volt'); if (!host) return;
  const r = $('#v-in'), out = $('#v-out'), bi = $('#v-i'), bl = $('#v-l'), oi = $('#v-oi'), ol = $('#v-ol'), say = $('#v-say'), pipe = $('#v-pipe');
  const upd = () => {
    const m = +r.value, I = 100 / m, L = 100 / (m * m);
    out.textContent = '×' + m; bi.style.width = I + '%'; bl.style.width = Math.max(.6, L) + '%'; oi.textContent = fmt1(I) + ' %'; ol.textContent = (L < 1 ? L.toFixed(2) : fmt1(L)).toString().replace('.', LANG === 'ca' ? ',' : ',') + ' %';
    pipe.setAttribute('stroke-width', 5 + 34 * I / 100); pipe.setAttribute('opacity', .35 + .65 * I / 100);
    say.innerHTML = m === 1 ? T.v.s1 : tpl(T.v.sN, { m, i: fmt1(I), l: L < 1 ? L.toFixed(2).replace('.', ',') : fmt1(L) });
  };
  r.oninput = upd; upd();
}

/* ---------- laboratorio: la balanza (frecuencia) ---------- */
function initBal() {
  const host = $('#bal'); if (!host) return;
  const r = $('#b-in'), out = $('#b-out'), needle = $('#b-needle'), say = $('#b-say'), val = $('#b-val');
  const upd = () => {
    const d = +r.value; out.textContent = (d > 0 ? '+' : '') + d + ' %';
    const ang = Math.max(-80, Math.min(80, d * 9)); needle.setAttribute('transform', `rotate(${ang} 200 190)`);
    const k = Math.abs(d) <= 1 ? 'ok' : d < 0 ? 'low' : 'high';
    val.textContent = k === 'ok' ? '50 Hz' : (k === 'low' ? T.bal.lowv : T.bal.highv);
    val.style.fill = k === 'ok' ? '#51cf66' : '#ff8787';
    say.innerHTML = T.bal[k];
  };
  r.oninput = upd; upd();
}

/* ---------- laboratorio: un dia de sol ---------- */
function initSolar() {
  const host = $('#sol'); if (!host) return;
  const r = $('#s-in'), out = $('#s-out'), say = $('#s-say'), mw = $('#s-mw'), cv = $('#s-curve'), pn = $('#s-panel');
  const max = Math.max(...S.solar);
  const set = profileSVG(cv, 'solar', COL.solar, () => { });
  /* electrones animados sobre el cable del panel */
  const wire = $('#s-wire'), dots = [];
  for (let i = 0; i < 8; i++) { const c = el('circle', { r: 5, fill: '#ffd43b' }, pn); const a = el('animateMotion', { dur: '2.2s', repeatCount: 'indefinite', begin: (i * .27) + 's', path: wire.getAttribute('d') }, c); dots.push(c); }
  const upd = () => {
    const h = +r.value, v = S.solar[h], f = v / max;
    out.textContent = hh(h); if (set) set(h);
    mw.innerHTML = `<b>${fmt(v)} MW</b> · ${fmt(v / TOTAL[h] * 100)} % ${T.ofgen}`;
    $('#s-cell').setAttribute('fill-opacity', .12 + .88 * f); $('#s-ray').setAttribute('opacity', Math.min(1, f * 1.2 + .05));
    dots.forEach((c, i) => c.setAttribute('opacity', reduce ? (i < f * 8 ? 1 : 0) : (i < Math.round(f * 8) ? 1 : 0)));
    say.innerHTML = f < .02 ? T.sol.night : f < .5 ? T.sol.mid : T.sol.noon;
  };
  r.oninput = upd; r.value = 13; upd();
}

/* ---------- laboratorio: recortar el pico con una bateria ---------- */
function initBat() {
  const host = $('#bat'); if (!host) return;
  const LOAD = [300, 300, 300, 300, 300, 320, 500, 700, 850, 950, 1000, 980, 900, 800, 850, 900, 950, 1000, 700, 550, 400, 350, 320, 300];
  const rp = $('#bt-p'), re = $('#bt-e'), op = $('#bt-po'), oe = $('#bt-eo'), say = $('#bt-say'), chart = $('#bt-chart');
  const W = 640, H = 330, ml = 52, mr = 12, mt = 16, mb = 32, ymax = 1200;
  const X = h => ml + h / 23 * (W - ml - mr), Y = v => mt + (H - mt - mb) * (1 - v / ymax);
  const svg = el('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': T.bat.chartalt }, chart);
  const EFF = .9;
  function sim(P, E, C, soc0) {
    let soc = soc0; const grid = [], socs = [];
    for (let h = 0; h < 24; h++) {
      const l = LOAD[h]; let g = l;
      if (l > C) { const need = l - C, dis = Math.min(need, P, soc); if (dis + 1e-9 < need) return null; soc -= dis; g = l - dis; }
      else { const ch = Math.min(C - l, P, (E - soc) / EFF); soc += ch * EFF; g = l + ch; }
      grid.push(g); socs.push(soc);
    }
    return { grid, socs };
  }
  function solve(P, E) {
    const mx = Math.max(...LOAD);
    if (P <= 0 || E <= 0) return { grid: LOAD.slice(), socs: LOAD.map(() => 0), cap: mx };
    for (let C = 300; C <= mx; C += 5) { let a = sim(P, E, C, 0), b = a && sim(P, E, C, a.socs[23]); if (b) { const c = sim(P, E, C, b.socs[23]); if (c) return { ...c, cap: C }; } }
    return { grid: LOAD.slice(), socs: LOAD.map(() => 0), cap: mx };
  }
  function draw() {
    const P = +rp.value, E = +re.value; op.textContent = fmt(P) + ' kW'; oe.textContent = fmt(E) + ' kWh';
    const s = solve(P, E); svg.innerHTML = '';
    for (let g = 0; g <= ymax; g += 300) { el('line', { x1: ml, x2: W - mr, y1: Y(g), y2: Y(g), class: 'gl' }, svg); const t = el('text', { x: ml - 8, y: Y(g) + 4, 'text-anchor': 'end', class: 'ax' }, svg); t.textContent = fmt(g); }
    for (let h = 0; h < 24; h += 3) { const t = el('text', { x: X(h), y: H - 10, 'text-anchor': 'middle', class: 'ax' }, svg); t.textContent = hh(h); }
    const line = a => a.map((v, h) => `${X(h).toFixed(1)},${Y(v).toFixed(1)}`).join(' ');
    el('polygon', { points: `${X(0)},${Y(0)} ${line(LOAD)} ${X(23)},${Y(0)}`, fill: '#fff', opacity: .06 }, svg);
    el('polyline', { points: line(LOAD), fill: 'none', stroke: '#93a4b7', 'stroke-width': 2, 'stroke-dasharray': '5 5' }, svg);
    const peak0 = Math.max(...LOAD), peak1 = Math.max(...s.grid);
    el('line', { x1: ml, x2: W - mr, y1: Y(peak1), y2: Y(peak1), stroke: '#38d9a9', 'stroke-width': 1.2, 'stroke-dasharray': '2 4', opacity: .8 }, svg);
    el('polyline', { points: line(s.grid), fill: 'none', stroke: '#ffb52e', 'stroke-width': 3.2, 'stroke-linejoin': 'round' }, svg);
    const t1 = el('text', { x: X(.2), y: Y(LOAD[1]) - 8, class: 'ax', style: 'fill:#93a4b7;font-size:12px' }, svg); t1.textContent = T.bat.l0;
    const t2 = el('text', { x: X(.2), y: Y(s.grid[0]) + 18, class: 'ax', style: 'fill:#ffb52e;font-size:12px' }, svg); t2.textContent = T.bat.l1;
    const red = (peak0 - peak1) / peak0 * 100;
    say.innerHTML = red < 1 ? T.bat.none : tpl(T.bat.res, { p0: fmt(peak0), p1: fmt(peak1), r: fmt(red) });
  }
  rp.oninput = draw; re.oninput = draw; draw();
}

/* ---------- esquemas clicables (bateria) ---------- */
function initBlocks() {
  $$('[data-blk]').forEach(root => {
    const items = $$('[data-hl]', root);
    const set = n => items.forEach(i => i.classList.toggle('on', i.dataset.hl === n));
    items.forEach(i => { i.addEventListener('mouseenter', () => set(i.dataset.hl)); i.addEventListener('click', () => set(i.dataset.hl)); i.addEventListener('focus', () => set(i.dataset.hl)); });
  });
}


/* ---------- subpagina "alta tension y futuro" ---------- */
const fkv = v => fmt(v) + ' kV';
function initTrf() {
  const host = $('#trf'); if (!host) return; const TT = cfg.mas.trf, VIN = 20;
  const r = $('#t-in'), c1 = $('#t-c1'), c2 = $('#t-c2'), w1 = $('#t-w1'), w2 = $('#t-w2'); let mode = 'ac', k = 20, t = 0, vis = true;
  const coils = (g, n, x0, col) => { g.innerHTML = ''; const y0 = 28, y1 = 192, st = (y1 - y0) / n; for (let i = 0; i < n; i++) el('rect', { x: x0, y: (y0 + i * st + st * .18).toFixed(1), width: 74, height: Math.max(1.8, st * .5).toFixed(1), rx: 1.6, fill: col }, g); };
  const wave = (path, x0, w, amp, cy, ph, dc, flatTop) => { let d = ''; for (let i = 0; i <= 60; i++) { const x = x0 + i / 60 * w, y = dc ? (flatTop ? cy - amp : cy) : cy - amp * Math.sin((i / 60 * 3 + ph) * 6.283); d += (i ? 'L' : 'M') + x.toFixed(1) + ' ' + y.toFixed(1); } path.setAttribute('d', d); };
  const draw = () => { const a2 = 22 + 22 * Math.log(k) / Math.log(20); wave(w1, 40, 160, 22, 265, t, mode === 'dc', true); wave(w2, 280, 160, a2, 265, t, mode === 'dc', false); };
  const upd = () => {
    k = +r.value; const V = VIN * k; $('#t-out').textContent = '×' + k; coils(c1, 2, 108, '#ffb52e'); coils(c2, Math.min(40, 2 * k), 298, '#4dabf7');
    const ac = mode === 'ac'; $('#t-ov').textContent = ac ? fkv(V) : T.mas0 || '0 V'; $('#t-vl').textContent = ac ? fkv(V) : '0 V';
    $('#t-oi').textContent = ac ? fmt1(100 / k) + ' %' : '0 %'; $('#t-bi').style.width = (ac ? 100 / k : 0) + '%';
    $('#t-ol').textContent = ac ? (V >= 220 ? TT.lvl[2] : V >= 30 ? TT.lvl[1] : TT.lvl[0]) : TT.none;
    $('#t-say').innerHTML = !ac ? TT.dc : (k === 1 ? TT.ac : TT.ac + ' ' + tpl(TT.loss, { k, k2: k * k, l: (100 / (k * k)).toFixed(2).replace('.', ',') }));
    draw();
  };
  r.oninput = upd; $$('.seg button', host).forEach(b => b.onclick = () => { mode = b.dataset.m; $$('.seg button', host).forEach(x => x.setAttribute('aria-pressed', String(x === b))); upd(); });
  new IntersectionObserver(es => { vis = es[0].isIntersecting; }, { rootMargin: '80px' }).observe(host);
  let last = performance.now(); const loop = now => { requestAnimationFrame(loop); const dt = Math.min(.05, (now - last) / 1000); last = now; if (!vis || reduce || mode === 'dc') return; t -= dt * .35; draw(); };
  upd(); requestAnimationFrame(loop);
}
function initLadder() {
  const host = $('#ladder'); if (!host) return; const D = cfg.mas.ladder, list = $('#lad-list'), det = $('#lad-det'); let cur = 1;
  const show = i => { cur = i; $$('button', list).forEach((b, j) => b.setAttribute('aria-selected', String(j === i))); const d = D[i];
    det.style.setProperty('--c', d.color); det.innerHTML = `<div class="ld-v" style="color:${d.color}">${d.v}</div><h3>${d.name}</h3><p>${d.what}</p><div class="ld-row"><b>${T.mas.who}</b><span>${d.who}</span></div><div class="ld-row"><b>${T.mas.why}</b><span>${d.why}</span></div>`; };
  D.forEach((d, i) => { const b = document.createElement('button'); b.type = 'button'; b.setAttribute('role', 'tab'); b.style.setProperty('--c', d.color);
    const pct = Math.max(8, Math.log10(d.vk * 1000) / Math.log10(400000) * 100); b.innerHTML = `<span class="ln"><i style="background:${d.color}"></i>${d.name}</span><span class="lv">${d.v}</span><span class="lb"><b style="width:${pct}%;background:${d.color}"></b></span>`; b.onclick = () => show(i); list.appendChild(b); });
  show(cur);
}
function initHood() {
  const host = $('#hood'); if (!host) return; const H = cfg.mas.hood, N = 200, PV = 1.8;
  const shape = [.25, .22, .2, .2, .2, .25, .4, .6, .55, .4, .35, .35, .45, .5, .4, .35, .4, .6, .9, 1, .95, .8, .55, .35], ss = shape.reduce((a, b) => a + b, 0);
  const load = shape.map(v => v * 8.8 / ss * N), smax = Math.max(...S.solar), pvh = S.solar.map(v => PV * N * v / smax);
  const rp = $('#h-p'), rb = $('#h-b'), chart = $('#h-chart'), W = 640, Hh = 340, ml = 52, mr = 12;
  const svg = el('svg', { viewBox: `0 0 ${W} ${Hh}`, role: 'img', 'aria-label': H.alt }, chart); const X = h => ml + h / 23 * (W - ml - mr);
  const draw = () => {
    const p = +rp.value / 100, B = +rb.value, Pm = B / 2; $('#h-po').textContent = `${rp.value} % (${Math.round(N * p)})`; $('#h-bo').textContent = B + ' kWh';
    const prod = pvh.map(v => v * p), grid = []; let soc = 0;
    for (let d = 0; d < 2; d++) for (let h = 0; h < 24; h++) { const bal = prod[h] - load[h]; let g; if (bal >= 0) { const ch = Math.min(bal, Pm, (B - soc) / .9); soc += ch * .9; g = -(bal - ch); } else { const dis = Math.min(-bal, Pm, soc); soc -= dis; g = -bal - dis; } if (d) grid[h] = g; }
    const ex = Math.max(0, -Math.min(...grid)), im = Math.max(0, Math.max(...grid)), sp = prod.reduce((a, b) => a + b, 0), sx = grid.reduce((a, g) => a + Math.max(0, -g), 0), auto = sp > 0 ? 100 * (1 - sx / sp) : 0;
    svg.innerHTML = '';
    const topMax = Math.ceil(Math.max(...load, ...prod, 100) / 100) * 100, y0 = 14, y1 = 178, Yt = v => y1 - (y1 - y0) * v / topMax;
    for (let g = 0; g <= topMax; g += 100) { el('line', { x1: ml, x2: W - mr, y1: Yt(g), y2: Yt(g), class: 'gl' }, svg); const tx = el('text', { x: ml - 8, y: Yt(g) + 4, 'text-anchor': 'end', class: 'ax' }, svg); tx.textContent = g; }
    el('polygon', { points: `${X(0)},${Yt(0)} ${prod.map((v, h) => X(h).toFixed(1) + ',' + Yt(v).toFixed(1)).join(' ')} ${X(23)},${Yt(0)}`, fill: '#ffd43b', opacity: .55 }, svg);
    el('polyline', { points: load.map((v, h) => X(h).toFixed(1) + ',' + Yt(v).toFixed(1)).join(' '), fill: 'none', stroke: '#e9eff6', 'stroke-width': 2.6, 'stroke-linejoin': 'round' }, svg);
    const gm = Math.max(100, Math.ceil(Math.max(ex, im) / 100) * 100), yz = 262, ys = 52 / gm * 1; const Yg = v => yz - v * 60 / gm;
    el('line', { x1: ml, x2: W - mr, y1: yz, y2: yz, stroke: 'rgba(255,255,255,.3)' }, svg);
    const bw = (W - ml - mr) / 24 * .62; grid.forEach((g, h) => { const y = Yg(g); el('rect', { x: (X(h) - bw / 2).toFixed(1), y: Math.min(y, yz).toFixed(1), width: bw.toFixed(1), height: Math.max(.5, Math.abs(yz - y)).toFixed(1), fill: g > 0 ? '#ff922b' : '#51cf66' }, svg); });
    for (let h = 0; h < 24; h += 3) { const tx = el('text', { x: X(h), y: Hh - 8, 'text-anchor': 'middle', class: 'ax' }, svg); tx.textContent = hh(h); }
    const lt = el('text', { x: ml, y: 204, class: 'ax', style: 'fill:#93a4b7' }, svg); lt.textContent = H.imp + ' (+) / ' + H.exp + ' (-), kW';
    $('#h-say').innerHTML = (ex < 1 && p * 100 <= 10) ? H.low : tpl(H.msg, { ex: fmt(ex), im: fmt(im), auto: fmt(auto) });
  };
  rp.oninput = draw; rb.oninput = draw; draw();
}
function initSofc() {
  const host = $('#sofc'); if (!host) return; const S5 = cfg.mas.sofc; let step = 1, fuel = 'gas'; const svgEl = $('#sf-svg');
  const render = () => {
    const st = S5.steps[step - 1]; $('#sf-say').innerHTML = `<b>${st[0]}</b><br>${st[1] || S5[fuel]}`; $('#sf-n').textContent = `${S5.step} ${step} ${S5.of} 5`;
    $$('[data-from]', svgEl).forEach(g => { g.style.opacity = step >= +g.dataset.from ? 1 : .07; });
    svgEl.classList.toggle('move', step >= 3); $('#sf-bulb').setAttribute('class', step >= 5 ? 'on' : '');
    $('#sf-fuel').textContent = fuel === 'gas' ? S5.fuel_gas : S5.fuel_h2; $('#sf-prod').textContent = fuel === 'gas' ? S5.prod_gas : S5.prod_h2;
    $('#sf-prev').disabled = step === 1; $('#sf-next').disabled = step === 5;
  };
  $('#sf-prev').onclick = () => { step = Math.max(1, step - 1); render(); }; $('#sf-next').onclick = () => { step = Math.min(5, step + 1); render(); };
  $$('.seg button', host).forEach(b => b.onclick = () => { fuel = b.dataset.f; $$('.seg button', host).forEach(x => x.setAttribute('aria-pressed', String(x === b))); render(); });
  render();
}
function initSmr() {
  const host = $('#smr-lab'); if (!host) return; const SM = cfg.mas.smr, ALM = 1011, LOM = 64, rs = $('#sm-s'), rn = $('#sm-n'), ch = $('#sm-chart');
  const draw = () => {
    const s = +rs.value, n = +rn.value, tot = s * n, mx = Math.max(ALM, tot, LOM) * 1.04; $('#sm-so').textContent = s + ' MW'; $('#sm-no').textContent = n;
    const row = (label, inner, val) => `<div class="smr-row"><div class="t"><span>${label}</span><output>${fmt(val)} MW</output></div><div class="smr-bar">${inner}</div></div>`;
    ch.innerHTML = `<div role="img" aria-label="${SM.alt}">` + row(SM.alm, `<b style="width:${ALM / mx * 100}%;background:#868e96"></b>`, ALM) +
      row(SM.mods, Array.from({ length: n }, () => `<b style="width:${s / mx * 100}%;background:#b197fc"></b>`).join(''), tot) + row(SM.lom, `<b style="width:${LOM / mx * 100}%;background:#868e96"></b>`, LOM) + '</div>';
    $('#sm-say').innerHTML = tpl(SM.res, { n, s, t: fmt(tot), need: Math.ceil(ALM / s) });
  };
  rs.oninput = draw; rn.oninput = draw; draw();
}

initStory(); initTech(); initGap(); initVolt(); initBal(); initSolar(); initBat(); initBlocks(); initTrf(); initLadder(); initHood(); initSofc(); initSmr();
