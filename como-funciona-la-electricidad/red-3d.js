/* =========================================================================
   Vesta Energia: mapa 3D de la red eléctrica de España (prototipo, proyecto en desarrollo)
   De la central a la fábrica y a la vivienda, con la generación real por hora de un día medio de noviembre
   (ENTSO-E, 1 a 18 de noviembre). Esquema ilustrativo: los emplazamientos son agrupaciones aproximadas y las
   líneas no siguen el trazado real. Sin assets externos: la geometría se construye por código.
   Uso: initRed3D(contenedor, cfg)   cfg = { lang, mix: {anio: {tecnologia: [24 valores MW]}}, t: {textos} }
   ========================================================================= */
import * as THREE from 'three';

const COLOR = { solar: 0xffd43b, eolica: 0xe9ecef, hidraulica: 0x4dabf7, bombeo: 0x228be6, nuclear: 0xb197fc, gas: 0xff922b };
const TECH = ['solar', 'eolica', 'hidraulica', 'nuclear', 'gas'];          // las que se dibujan como plantas
const hex = n => '#' + n.toString(16).padStart(6, '0');

/* ---------- geografía simplificada (lon, lat): contorno de la península, esquema no a escala ---------- */
const OUTLINE = [
  [-9.28, 42.92], [-9.05, 43.20], [-8.80, 43.32], [-8.40, 43.37], [-8.25, 43.48], [-7.68, 43.79], [-7.04, 43.54], [-5.85, 43.66],
  [-4.75, 43.42], [-3.80, 43.46], [-3.05, 43.40], [-1.79, 43.37], [-1.35, 43.05], [-0.75, 42.95], [-0.30, 42.85], [0.15, 42.80],
  [0.70, 42.85], [1.05, 42.78], [1.45, 42.60], [1.75, 42.50], [2.20, 42.42], [2.65, 42.35], [3.15, 42.43], [3.32, 42.30],
  [3.13, 41.85], [2.80, 41.67], [2.17, 41.38], [1.60, 41.20], [1.25, 41.10], [0.85, 40.72], [0.47, 40.47], [-0.03, 39.98],
  [-0.30, 39.47], [-0.25, 39.17], [0.23, 38.73], [-0.48, 38.34], [-0.55, 38.20], [-0.98, 37.60], [-1.80, 36.95], [-2.19, 36.72],
  [-2.45, 36.83], [-3.52, 36.72], [-4.42, 36.72], [-4.88, 36.50], [-5.35, 36.13], [-5.60, 36.00], [-6.30, 36.53], [-6.35, 36.78],
  [-6.95, 37.25], [-7.40, 37.18], [-7.45, 37.35], [-7.30, 37.95], [-6.97, 38.88], [-7.20, 39.30], [-7.50, 39.65], [-7.05, 40.00],
  [-6.90, 40.55], [-6.85, 40.90], [-6.45, 41.35], [-6.55, 41.75], [-7.15, 41.93], [-7.45, 41.85], [-8.15, 41.82], [-8.65, 41.92],
  [-8.88, 41.90], [-8.80, 42.15], [-8.95, 42.40], [-9.05, 42.78]
];
const LON0 = -3.4, LAT0 = 40.0, KX = 0.78;
const proj = (lon, lat) => [(lon - LON0) * KX, (lat - LAT0)];           // x este, y norte (en unidades de grado)

/* subestaciones de la red de transporte (nudos del esquema) y enlaces de alta tensión */
const HUBS = {
  gal: [-8.0, 42.6], bil: [-2.9, 43.25], cle: [-4.7, 41.6], zar: [-0.9, 41.65], bcn: [2.0, 41.5], tar: [1.1, 41.15], val: [-0.4, 39.6],
  mad: [-3.7, 40.4], ext: [-6.2, 39.2], clm: [-3.0, 39.0], mur: [-1.2, 37.9], sev: [-5.95, 37.4], gra: [-3.6, 37.2], mal: [-4.4, 36.9], cad: [-5.9, 36.4]
};
const LINKS = [['gal', 'cle'], ['cle', 'bil'], ['cle', 'mad'], ['cle', 'zar'], ['bil', 'zar'], ['zar', 'bcn'], ['zar', 'mad'], ['zar', 'tar'], ['bcn', 'tar'],
  ['tar', 'val'], ['val', 'mad'], ['val', 'mur'], ['mad', 'clm'], ['mad', 'ext'], ['clm', 'ext'], ['clm', 'val'], ['clm', 'sev'], ['ext', 'sev'], ['sev', 'cad'],
  ['sev', 'gra'], ['gra', 'mal'], ['gra', 'mur'], ['mal', 'cad'], ['clm', 'mur']];

/* plantas (agrupaciones ilustrativas): tecnología, posición, subestación a la que se conectan y peso dentro del total de su tecnología */
const PLANTS = [
  ['solar', [-6.2, 38.9], 'ext', .20], ['solar', [-4.5, 37.6], 'sev', .25], ['solar', [-3.2, 38.9], 'clm', .25], ['solar', [-1.3, 38.0], 'mur', .10], ['solar', [-0.7, 41.3], 'zar', .10], ['solar', [-4.8, 41.2], 'cle', .10],
  ['eolica', [-8.0, 43.0], 'gal', .25], ['eolica', [-4.6, 42.0], 'cle', .25], ['eolica', [-0.9, 41.5], 'zar', .20], ['eolica', [-1.7, 42.5], 'bil', .10], ['eolica', [-3.0, 39.4], 'clm', .10], ['eolica', [-5.7, 36.2], 'cad', .10],
  ['hidraulica', [-6.3, 41.2], 'cle', .30], ['hidraulica', [-6.8, 39.7], 'ext', .15], ['hidraulica', [-7.5, 42.4], 'gal', .20], ['hidraulica', [0.5, 42.2], 'zar', .15], ['hidraulica', [-5.0, 43.0], 'cle', .10], ['hidraulica', [-1.0, 39.5], 'val', .10],
  ['nuclear', [-5.70, 39.81], 'ext', .27, 'Almaraz'], ['nuclear', [0.57, 41.20], 'tar', .27, 'Ascó y Vandellòs'], ['nuclear', [0.87, 40.95], 'tar', .15], ['nuclear', [-1.05, 39.22], 'val', .16, 'Cofrentes'], ['nuclear', [-2.62, 40.70], 'mad', .15, 'Trillo'],
  ['gas', [-5.4, 36.15], 'cad', .20], ['gas', [-6.9, 37.2], 'sev', .15], ['gas', [0.0, 39.95], 'val', .15], ['gas', [-0.25, 39.65], 'val', .10], ['gas', [1.2, 41.1], 'tar', .15], ['gas', [2.2, 41.4], 'bcn', .10], ['gas', [-3.0, 43.3], 'bil', .10], ['gas', [-1.0, 37.6], 'mur', .05]
];

/* ciudades (consumo): nombre, posición, subestación, peso de la demanda (ilustrativo) y número de fábricas */
const CITIES = [
  ['Madrid', [-3.70, 40.42], 'mad', .22, 2], ['Barcelona', [2.17, 41.39], 'bcn', .20, 3], ['Valencia', [-0.38, 39.47], 'val', .10, 2], ['Sevilla', [-5.98, 37.39], 'sev', .08, 1],
  ['Bilbao', [-2.93, 43.26], 'bil', .08, 3], ['Zaragoza', [-0.88, 41.65], 'zar', .06, 2], ['Málaga', [-4.42, 36.72], 'mal', .05, 1], ['Murcia', [-1.13, 37.99], 'mur', .05, 1],
  ['Vigo', [-8.72, 42.24], 'gal', .04, 2], ['Tarragona', [1.25, 41.12], 'tar', .05, 3], ['Valladolid', [-4.72, 41.65], 'cle', .04, 2], ['Granada', [-3.60, 37.18], 'gra', .03, 1]
];

export function initRed3D(root, cfg) {
  const T = cfg.t;
  const canvas = root.querySelector('canvas');
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  } catch (e) {
    root.classList.add('no-gl'); root.querySelector('.map3d-nogl').hidden = false; return;
  }
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(36, 1, .1, 100);
  const g = { slab: new THREE.Group(), gen: new THREE.Group(), trans: new THREE.Group(), dist: new THREE.Group(), cons: new THREE.Group() };
  Object.values(g).forEach(x => scene.add(x));
  scene.add(new THREE.AmbientLight(0xffffff, .85));
  const sun = new THREE.DirectionalLight(0xffffff, .9); sun.position.set(-4, 9, 6); scene.add(sun);

  const P = (lon, lat) => { const [x, y] = proj(lon, lat); return new THREE.Vector3(x, 0, -y); };

  /* ---------- tierra ---------- */
  const shape = new THREE.Shape(OUTLINE.map(([lo, la]) => new THREE.Vector2(...proj(lo, la))));
  const slabGeo = new THREE.ExtrudeGeometry(shape, { depth: .16, bevelEnabled: false });
  const slab = new THREE.Mesh(slabGeo, new THREE.MeshLambertMaterial({ color: 0x1c2d40 }));
  slab.rotation.x = -Math.PI / 2; slab.position.y = -.16; g.slab.add(slab);
  const edge = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(OUTLINE.map(([lo, la]) => P(lo, la))), new THREE.LineBasicMaterial({ color: 0x3f6286 }));
  g.slab.add(edge);

  /* ---------- plantas ---------- */
  const mats = {};
  const mat = (c, e = 0) => mats[c + ':' + e] || (mats[c + ':' + e] = new THREE.MeshLambertMaterial({ color: c, emissive: e }));
  const rotors = [];
  const plantObj = [];       // para resaltar por tecnología
  function makePlant(tech, v) {
    const grp = new THREE.Group(); grp.position.copy(v); grp.userData.tech = tech;
    if (tech === 'solar') {
      for (let i = 0; i < 3; i++) { const m = new THREE.Mesh(new THREE.BoxGeometry(.3, .025, .17), mat(COLOR.solar, 0x3a2f00)); m.position.set((i - 1) * .2, .05, (i % 2) * .08); m.rotation.x = -.35; grp.add(m); }
    } else if (tech === 'eolica') {
      for (let i = 0; i < 2; i++) {
        const tw = new THREE.Group(); tw.position.set(i * .22 - .11, 0, i * .1);
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(.012, .02, .3, 6), mat(0xdee2e6)); pole.position.y = .15; tw.add(pole);
        const rot = new THREE.Group(); rot.position.set(0, .31, .02);
        for (let k = 0; k < 3; k++) { const b = new THREE.Mesh(new THREE.BoxGeometry(.012, .17, .004), mat(0xf8f9fa)); b.position.y = .085; const w = new THREE.Group(); w.rotation.z = k * 2.094; w.add(b); rot.add(w); }
        tw.add(rot); rotors.push(rot); grp.add(tw);
      }
    } else if (tech === 'hidraulica') {
      const dam = new THREE.Mesh(new THREE.BoxGeometry(.34, .16, .07), mat(0xced4da)); dam.position.y = .08; grp.add(dam);
      const lake = new THREE.Mesh(new THREE.CylinderGeometry(.15, .15, .02, 14), mat(COLOR.hidraulica, 0x0b2a4a)); lake.position.set(0, .01, .17); grp.add(lake);
    } else if (tech === 'nuclear') {
      for (let i = 0; i < 2; i++) { const t = new THREE.Mesh(new THREE.CylinderGeometry(.075, .115, .34, 14, 1, true), new THREE.MeshLambertMaterial({ color: COLOR.nuclear, side: THREE.DoubleSide })); t.position.set(i * .2 - .1, .17, 0); grp.add(t); }
      const hall = new THREE.Mesh(new THREE.BoxGeometry(.2, .1, .12), mat(0x9775fa)); hall.position.set(0, .05, .18); grp.add(hall);
    } else if (tech === 'gas') {
      const b = new THREE.Mesh(new THREE.BoxGeometry(.3, .09, .14), mat(0xadb5bd)); b.position.y = .045; grp.add(b);
      for (let i = 0; i < 2; i++) { const s = new THREE.Mesh(new THREE.CylinderGeometry(.02, .025, .26, 8), mat(COLOR.gas, 0x3b1a00)); s.position.set(i * .12 - .06, .22, -.02); grp.add(s); }
    }
    g.gen.add(grp); plantObj.push(grp); return grp;
  }
  const plants = PLANTS.map(([tech, [lo, la], hub, w, name]) => ({ tech, hub, w, name, v: P(lo, la), obj: makePlant(tech, P(lo, la)) }));

  /* ---------- red de transporte: subestaciones, líneas de alta tensión y torres ---------- */
  const hv = {}; for (const k in HUBS) hv[k] = P(...HUBS[k]);
  const lineMat = new THREE.LineBasicMaterial({ color: 0xffa94d, transparent: true, opacity: .9 });
  const spurMat = new THREE.LineBasicMaterial({ color: 0xffa94d, transparent: true, opacity: .45 });
  const pts = [];
  for (const [a, b] of LINKS) { pts.push(hv[a].clone().setY(.03), hv[b].clone().setY(.03)); }
  g.trans.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts), lineMat));
  const spurs = []; plants.forEach(p => spurs.push(p.v.clone().setY(.03), hv[p.hub].clone().setY(.03)));
  g.trans.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(spurs), spurMat));
  for (const k in hv) { const s = new THREE.Mesh(new THREE.BoxGeometry(.11, .07, .11), mat(0x74c0fc, 0x0a2a44)); s.position.copy(hv[k]).setY(.035); g.trans.add(s); }
  for (const [a, b] of LINKS) {                          // torres a lo largo de cada enlace
    const A = hv[a], B = hv[b], n = Math.max(2, Math.round(A.distanceTo(B) / .55));
    for (let i = 1; i < n; i++) { const t = i / n, m = new THREE.Mesh(new THREE.CylinderGeometry(.006, .012, .12, 5), mat(0xffd8a8)); m.position.lerpVectors(A, B, t).setY(.06); g.trans.add(m); }
  }

  /* ---------- distribución y consumo: de la subestación de la ciudad a viviendas y fábricas ---------- */
  const rng = (() => { let s = 7; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
  const distPts = [], houseLoc = [];
  const cityObjs = CITIES.map(([name, [lo, la], hub, w, nf]) => {
    const c = P(lo, la); const o = { name, c, hub, w, targets: [] };
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(.16, .16, .015, 20), mat(0x2b4660, 0x10263a)); pad.position.copy(c).setY(.008); g.cons.add(pad);
    const nh = 7;
    for (let i = 0; i < nh; i++) {
      const ang = rng() * 6.283, r = .12 + rng() * .14; const q = c.clone().add(new THREE.Vector3(Math.cos(ang) * r, 0, Math.sin(ang) * r));
      const h = new THREE.Mesh(new THREE.BoxGeometry(.045, .04 + rng() * .05, .045), mat(0xe6dccb, 0x2a2418)); h.position.copy(q).setY(.03); g.cons.add(h);
      distPts.push(c.clone().setY(.03), q.clone().setY(.03)); o.targets.push(q);
    }
    for (let i = 0; i < nf; i++) {
      const ang = (i + rng()) * (6.283 / nf) + .6, r = .22 + rng() * .08; const q = c.clone().add(new THREE.Vector3(Math.cos(ang) * r, 0, Math.sin(ang) * r));
      const f = new THREE.Group(); f.position.copy(q);
      const body = new THREE.Mesh(new THREE.BoxGeometry(.13, .06, .08), mat(0x8b97a3)); body.position.y = .03; f.add(body);
      const ch = new THREE.Mesh(new THREE.CylinderGeometry(.012, .014, .1, 6), mat(0x6c7783)); ch.position.set(.04, .1, 0); f.add(ch);
      g.cons.add(f); distPts.push(c.clone().setY(.03), q.clone().setY(.03)); o.targets.push(q); o.targets.push(q);
    }
    return o;
  });
  g.dist.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(distPts), new THREE.LineBasicMaterial({ color: 0x69db7c, transparent: true, opacity: .8 })));
  const cityHub = cityObjs.map(o => o.hub);

  /* ---------- caminos: de cada planta a cada ciudad por la red de transporte (camino más corto) ---------- */
  const adj = {}; for (const [a, b] of LINKS) { (adj[a] = adj[a] || []).push([b, hv[a].distanceTo(hv[b])]); (adj[b] = adj[b] || []).push([a, hv[a].distanceTo(hv[b])]); }
  function dijkstra(src) {
    const dist = {}, prev = {}, todo = new Set(Object.keys(HUBS)); for (const k of todo) dist[k] = Infinity; dist[src] = 0;
    while (todo.size) { let u = null; for (const k of todo) if (u === null || dist[k] < dist[u]) u = k; todo.delete(u); for (const [v, w] of adj[u] || []) if (dist[u] + w < dist[v]) { dist[v] = dist[u] + w; prev[v] = u; } }
    return { dist, prev };
  }
  const SP = {}; for (const k in HUBS) SP[k] = dijkstra(k);
  const hubPath = (a, b) => { const out = [b]; let u = b; while (u !== a) { u = SP[a].prev[u]; out.unshift(u); } return out; };
  function buildPath(plant, city) {
    const hubs = hubPath(plant.hub, city.hub);
    const pts3 = [plant.v.clone().setY(.05), ...hubs.map(h => hv[h].clone().setY(.05))];
    pts3.push(city.c.clone().setY(.05));
    const tgt = city.targets[Math.floor(rng() * city.targets.length)]; pts3.push(tgt.clone().setY(.05));
    const seg = [0]; for (let i = 1; i < pts3.length; i++) seg.push(seg[i - 1] + pts3[i].distanceTo(pts3[i - 1]));
    return { pts: pts3, seg, total: seg[seg.length - 1] };
  }
  const cityW = cityObjs.map(c => c.w), cityWSum = cityW.reduce((a, b) => a + b, 0);
  const pickCity = () => { let r = rng() * cityWSum; for (let i = 0; i < cityW.length; i++) { r -= cityW[i]; if (r <= 0) return cityObjs[i]; } return cityObjs[0]; };

  /* ---------- partículas: cada punto es una porción de energía que viaja de una planta a un consumo ---------- */
  const MAXP = 1800, SPEED = 1.5;
  const pos = new Float32Array(MAXP * 3), col = new Float32Array(MAXP * 3);
  const parts = [];                                               // { path, s, c(color), tech }
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); pg.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const spr = (() => { const c = document.createElement('canvas'); c.width = c.height = 32; const x = c.getContext('2d'); const gr = x.createRadialGradient(16, 16, 0, 16, 16, 16); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.5, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gr; x.fillRect(0, 0, 32, 32); return new THREE.CanvasTexture(c); })();
  const points = new THREE.Points(pg, new THREE.PointsMaterial({ size: .17, map: spr, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  points.frustumCulled = false; scene.add(points);

  /* ---------- estado y datos ---------- */
  const st = { hour: 13, year: '2026', tech: null, layers: { gen: true, trans: true, dist: true, cons: true }, play: !matchMedia('(prefers-reduced-motion: reduce)').matches, acc: {}, flow: true };
  const mixAt = (h, y = st.year) => { const m = cfg.mix[y], o = {}; for (const k in m) o[k] = m[k][h]; return o; };
  let maxMW = 1; for (const y in cfg.mix) for (const k of TECH) maxMW = Math.max(maxMW, ...cfg.mix[y][k]);
  const MWPERPARTICLE = 80;                                      // un punto = unos 120 MW de la generación media de esa hora, por segundo de viaje
  const q = s => root.querySelector(s) || document.createElement('div'), qa = s => [...root.querySelectorAll(s)];
  const ui = { hour: q('#r3-hour'), hv: q('#r3-hv'), play: q('#r3-play'), year: q('#r3-year'), read: q('#r3-read'), bars: q('#r3-bars'), msg: q('#r3-msg') };

  function readout() {
    const m = mixAt(st.hour), hyd = (m.hidraulica || 0) + (m.bombeo || 0);
    const tot = TECH.reduce((a, k) => a + (k === 'hidraulica' ? hyd : m[k]), 0) + (m.carbon || 0) + (m.otras || 0);
    const rows = [['solar', m.solar], ['eolica', m.eolica], ['nuclear', m.nuclear], ['gas', m.gas], ['hidraulica', hyd]];
    ui.hv.textContent = String(st.hour).padStart(2, '0') + ':00';
    ui.bars.innerHTML = rows.map(([k, v]) => `<div class="r3b"><span class="r3n"><i style="background:${hex(COLOR[k])}"></i>${T.tech[k]}</span><span class="r3t"><b style="width:${Math.max(1, v / maxMW * 100).toFixed(1)}%;background:${hex(COLOR[k])}"></b></span><span class="r3v">${Math.round(v).toLocaleString(cfg.lang === 'ca' ? 'ca-ES' : 'es-ES')} MW</span></div>`).join('');
    const sh = m.solar / tot, gs = m.gas / tot;
    ui.msg.textContent = sh > .3 ? T.msgSol : (gs > .2 ? T.msgGas : T.msgBase);
    if (cfg.onHour) cfg.onHour(st.hour, m, tot);
  }

  function applyLayers() { for (const k in st.layers) g[k].visible = st.layers[k]; }
  function applyTech() {
    plantObj.forEach(o => o.traverse(c => { if (c.isMesh) { c.material.transparent = true; c.material.opacity = (!st.tech || o.userData.tech === st.tech) ? 1 : .18; } }));
  }

  /* ---------- emisión ---------- */
  function spawn(dt) {
    const m = mixAt(st.hour);
    for (const p of plants) {
      if (st.tech && p.tech !== st.tech) continue;
      const tot = p.tech === 'hidraulica' ? (m.hidraulica || 0) + (m.bombeo || 0) : (m[p.tech] || 0);
      const mw = tot * p.w;                                       // MW de esta planta en esta hora (reparto ilustrativo)
      st.acc[p.tech + p.v.x + p.v.z] = (st.acc[p.tech + p.v.x + p.v.z] || 0) + dt * mw / MWPERPARTICLE * .9;
      let n = Math.floor(st.acc[p.tech + p.v.x + p.v.z]); st.acc[p.tech + p.v.x + p.v.z] -= n;
      while (n-- > 0 && parts.length < MAXP) { const city = pickCity(); parts.push({ path: buildPath(p, city), s: 0, tech: p.tech }); }
    }
  }
  const colTmp = {}; for (const k in COLOR) colTmp[k] = new THREE.Color(COLOR[k]);
  function stepParticles(dt) {
    let n = 0;
    for (let i = parts.length - 1; i >= 0; i--) { const p = parts[i]; p.s += SPEED * dt; if (p.s >= p.path.total) { parts[i] = parts[parts.length - 1]; parts.pop(); } }
    for (const p of parts) {
      const { pts, seg } = p.path; let k = 1; while (k < seg.length - 1 && seg[k] < p.s) k++;
      const t = (p.s - seg[k - 1]) / Math.max(1e-6, seg[k] - seg[k - 1]);
      const a = pts[k - 1], b = pts[k]; pos[n * 3] = a.x + (b.x - a.x) * t; pos[n * 3 + 1] = a.y + (b.y - a.y) * t + .02; pos[n * 3 + 2] = a.z + (b.z - a.z) * t;
      const c = colTmp[p.tech]; col[n * 3] = c.r; col[n * 3 + 1] = c.g; col[n * 3 + 2] = c.b; n++;
    }
    pg.setDrawRange(0, n); pg.attributes.position.needsUpdate = true; pg.attributes.color.needsUpdate = true;
  }

  /* ---------- cámara: objetivo (tgt) y posición real (cam) que lo persigue con suavidad; arrastrar para girar ---------- */
  const HOME = { az: 0, el: .95, z: 1, x: 0, y: .15 };
  const tgt = { ...HOME }, cam = { az: 0, el: .95, d: 11, tx: 0, tz: .15 };
  let base = { d: 11, sx: 0, sz: 0 };
  const lerpCam = k => {
    cam.az += (tgt.az - cam.az) * k; cam.el += (tgt.el - cam.el) * k;
    cam.d += (base.d * tgt.z - cam.d) * k; cam.tx += (base.sx * tgt.z + tgt.x - cam.tx) * k; cam.tz += (base.sz * tgt.z + tgt.y - cam.tz) * k;
  };
  function placeCam(dt) { lerpCam(dt == null ? 1 : 1 - Math.exp(-dt * 3.2)); const r = cam.d; camera.position.set(cam.tx + Math.sin(cam.az) * Math.cos(cam.el) * r, Math.sin(cam.el) * r, cam.tz + Math.cos(cam.az) * Math.cos(cam.el) * r); camera.lookAt(cam.tx, 0, cam.tz); }
  let drag = null;
  canvas.addEventListener('pointerdown', e => { drag = { x: e.clientX, y: e.clientY, az: tgt.az, el: tgt.el, id: e.pointerId }; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', e => { if (!drag) return; tgt.az = Math.max(-.9, Math.min(.9, drag.az - (e.clientX - drag.x) * .006)); tgt.el = Math.max(.55, Math.min(1.35, drag.el + (e.clientY - drag.y) * .005)); });
  const endDrag = () => { drag = null; }; canvas.addEventListener('pointerup', endDrag); canvas.addEventListener('pointercancel', endDrag);
  q('#r3-reset').addEventListener('click', () => Object.assign(tgt, HOME));

  /* ---------- etiquetas de ciudades y centrales ---------- */
  const labelsEl = q('.map3d-labels');
  const labs = [];
  for (const c of cityObjs) { const s = document.createElement('span'); s.className = 'r3l city'; s.textContent = c.name; labelsEl.appendChild(s); labs.push({ s, v: c.c.clone().setY(.2), kind: 'city' }); }
  for (const p of plants) if (p.name) { const s = document.createElement('span'); s.className = 'r3l nuc'; s.textContent = p.name; labelsEl.appendChild(s); labs.push({ s, v: p.v.clone().setY(.42), kind: 'nuc', tech: 'nuclear' }); }
  const tmpV = new THREE.Vector3();
  function placeLabels(w, h) {
    for (const l of labs) {
      const hide = (l.kind === 'city' && !(st.layers.cons || st.layers.dist)) || (l.kind === 'nuc' && (!st.layers.gen || (st.tech && st.tech !== 'nuclear')));
      tmpV.copy(l.v).project(camera);
      const vis = !hide && tmpV.z < 1; l.s.style.display = vis ? '' : 'none';
      if (vis) l.s.style.transform = `translate(${((tmpV.x + 1) / 2 * w).toFixed(1)}px,${((1 - tmpV.y) / 2 * h).toFixed(1)}px) translate(-50%,-100%)`;
    }
  }

  /* ---------- controles ---------- */
  ui.hour.addEventListener('input', () => { st.hour = +ui.hour.value; readout(); });
  ui.play.addEventListener('click', () => { st.play = !st.play; ui.play.textContent = st.play ? T.pause : T.play; ui.play.setAttribute('aria-pressed', String(st.play)); });
  ui.year.addEventListener('change', () => { st.year = ui.year.value; readout(); });
  qa('.r3-layer').forEach(b => b.addEventListener('click', () => { const k = b.dataset.layer; st.layers[k] = !st.layers[k]; b.setAttribute('aria-pressed', String(st.layers[k])); applyLayers(); }));
  qa('.r3-tech').forEach(b => b.addEventListener('click', () => { const k = b.dataset.tech; st.tech = st.tech === k ? null : k; qa('.r3-tech').forEach(x => x.setAttribute('aria-pressed', String(x.dataset.tech === st.tech))); applyTech(); }));
  ui.play.textContent = st.play ? T.pause : T.play; ui.play.setAttribute('aria-pressed', String(st.play));

  /* ---------- bucle ---------- */
  let last = performance.now(), visible = true, clock = 0, hourT = 0;
  new IntersectionObserver(es => { visible = es[0].isIntersecting; }, { rootMargin: '120px' }).observe(root);
  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return false;
    if (canvas.width !== Math.round(w * renderer.getPixelRatio()) || canvas.height !== Math.round(h * renderer.getPixelRatio())) { renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
    base = cfg.layout ? cfg.layout(w, h) : { d: w < 520 ? 18 : (w < 800 ? 14 : 11), sx: w < 800 ? .5 : 0, sz: 0 }; return true;
  }
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(.05, (now - last) / 1000); last = now;
    if (!visible || document.hidden || !resize()) return;
    clock += dt;
    if (st.play) { hourT += dt; if (hourT > 1.6) { hourT = 0; st.hour = (st.hour + 1) % 24; ui.hour.value = st.hour; readout(); } }
    spawn(dt); stepParticles(dt);
    for (const r of rotors) r.rotation.z += dt * 1.6;
    points.visible = st.flow; placeCam(dt); renderer.render(scene, camera); placeLabels(canvas.clientWidth, canvas.clientHeight);
  }
  readout(); applyLayers(); resize(); lerpCam(1); placeCam();
  for (let i = 0; i < 90; i++) { spawn(1 / 30); stepParticles(1 / 30); }       // arranca con la red ya en marcha
  requestAnimationFrame(frame);
  /* ---------- API para manejar el mapa desde el texto de la página ---------- */
  const setPlayBtn = () => { ui.play.textContent = st.play ? T.pause : T.play; ui.play.setAttribute('aria-pressed', String(st.play)); };
  const api = {
    setHour(h) { st.hour = ((h % 24) + 24) % 24; ui.hour.value = st.hour; hourT = 0; readout(); },
    setPlay(b) { st.play = b && !matchMedia('(prefers-reduced-motion: reduce)').matches; setPlayBtn(); },
    setLayers(o) { Object.assign(st.layers, o); qa('.r3-layer').forEach(b => b.setAttribute('aria-pressed', String(st.layers[b.dataset.layer]))); applyLayers(); },
    setTech(k) { st.tech = k || null; qa('.r3-tech').forEach(x => x.setAttribute('aria-pressed', String(x.dataset.tech === st.tech))); applyTech(); },
    setFlow(b) { st.flow = b; },
    goTo(v) { Object.assign(tgt, HOME, v || {}); },
    state: st
  };
  root.__red3d = { st, renderer, scene, camera, api };
}
