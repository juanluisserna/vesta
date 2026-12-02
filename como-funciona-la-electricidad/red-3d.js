/* =========================================================================
   Vesta Energia: mapa 3D de la red eléctrica de España (prototipo, proyecto en desarrollo)
   De la central a la fábrica y a la vivienda, con la generación real por hora de un día medio de noviembre
   (ENTSO-E, 1 a 18 de noviembre). Esquema ilustrativo: los emplazamientos son agrupaciones aproximadas, las
   líneas no siguen el trazado real y las maquetas de las ciudades son simbólicas. Sin assets externos: toda la
   geometría se construye por código.
   Uso: initRed3D(contenedor, cfg)   cfg = { lang, mix, dem, t, layout, onHour }
   ========================================================================= */
import * as THREE from 'three';

const COLOR = { solar: 0xffd43b, eolica: 0xe9ecef, hidraulica: 0x4dabf7, bombeo: 0x228be6, nuclear: 0xb197fc, gas: 0xff922b };
const TECH = ['solar', 'eolica', 'hidraulica', 'nuclear', 'gas'];          // las que se dibujan como plantas
const hex = n => '#' + n.toString(16).padStart(6, '0');

/* ---------- geografía simplificada (lon, lat): península, Portugal (apagado) y Baleares; esquema no a escala ---------- */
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
const PORTUGAL = [[-8.88, 41.90], [-8.65, 41.92], [-8.15, 41.82], [-7.45, 41.85], [-7.15, 41.93], [-6.55, 41.75], [-6.45, 41.35], [-6.85, 40.90], [-6.90, 40.55], [-7.05, 40.00], [-7.50, 39.65], [-7.20, 39.30], [-6.97, 38.88], [-7.30, 37.95], [-7.45, 37.35], [-7.40, 37.18], [-8.00, 37.02], [-8.90, 37.02], [-8.80, 38.45], [-9.50, 38.70], [-9.30, 39.60], [-8.90, 40.60], [-8.75, 41.50]];
const ISLANDS = [
  [[2.35, 39.55], [2.70, 39.85], [3.15, 39.95], [3.45, 39.75], [3.20, 39.35], [2.95, 39.30], [2.60, 39.45]],           // Mallorca
  [[3.80, 39.95], [4.30, 40.05], [4.25, 39.85], [3.85, 39.82]],                                                       // Menorca
  [[1.20, 38.90], [1.55, 39.10], [1.60, 38.95], [1.40, 38.85]]                                                        // Ibiza
];
const FRANCE = [[-1.79, 43.37], [-1.35, 43.05], [-0.75, 42.95], [-0.30, 42.85], [0.15, 42.80], [0.70, 42.85], [1.05, 42.78], [1.45, 42.60], [1.75, 42.50], [2.20, 42.42], [2.65, 42.35], [3.15, 42.43], [3.60, 43.40], [1.0, 44.2], [-1.2, 44.2]];
const LON0 = -3.4, LAT0 = 40.0, KX = 0.78;
const proj = (lon, lat) => [(lon - LON0) * KX, (lat - LAT0)];           // x este, y norte (en unidades de grado)

/* cordilleras (relieve simbólico): línea de cumbres (lon, lat), nº de picos, altura máxima */
const RIDGES = [
  [[-1.7, 42.75], [-0.2, 42.7], [1.4, 42.55], [2.4, 42.4], 22, .15], [[-7.0, 43.0], [-5.0, 43.1], [-3.8, 43.05], 14, .11],
  [[-6.2, 40.4], [-5.0, 40.35], [-3.8, 40.75], 12, .1], [[-2.9, 41.8], [-2.2, 41.0], [-1.5, 40.3], 12, .09],
  [[-5.4, 37.0], [-3.7, 37.05], [-2.4, 37.1], 14, .12], [[-6.5, 38.1], [-4.5, 38.2], [-3.0, 38.4], 10, .06]
];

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

/* ciudades (consumo): nombre, posición, subestación, peso de la demanda (ilustrativo), nº de fábricas, radio de la maqueta y modelo */
const CITIES = [
  ['Madrid', [-3.70, 40.42], 'mad', .22, 2, .31, 'mad'], ['Barcelona', [2.17, 41.39], 'bcn', .20, 3, .30, 'bcn'], ['Valencia', [-0.38, 39.47], 'val', .10, 2, .25, 'val'], ['Sevilla', [-5.98, 37.39], 'sev', .08, 1, .23, 'sev'],
  ['Bilbao', [-2.93, 43.26], 'bil', .08, 3, .21, 'bil'], ['Zaragoza', [-0.88, 41.65], 'zar', .06, 2, .21, 'zar'], ['Málaga', [-4.42, 36.72], 'mal', .05, 1, .17, 'gen'], ['Murcia', [-1.13, 37.99], 'mur', .05, 1, .16, 'gen'],
  ['Vigo', [-8.72, 42.24], 'gal', .04, 2, .15, 'gen'], ['Tarragona', [1.25, 41.12], 'tar', .05, 3, .15, 'gen'], ['Valladolid', [-4.72, 41.65], 'cle', .04, 2, .15, 'gen'], ['Granada', [-3.60, 37.18], 'gra', .03, 1, .14, 'gen']
];

const mulberry = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

export function initRed3D(root, cfg) {
  const T = cfg.t;
  const canvas = root.querySelector('canvas');
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  } catch (e) {
    root.classList.add('no-gl'); const ng = root.querySelector('.map3d-nogl'); if (ng) ng.hidden = false; return;
  }
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(36, 1, .1, 100);
  const g = { slab: new THREE.Group(), gen: new THREE.Group(), trans: new THREE.Group(), dist: new THREE.Group(), cons: new THREE.Group() };
  Object.values(g).forEach(x => scene.add(x));
  scene.add(new THREE.HemisphereLight(0xcfe3ff, 0x1a2638, .95));
  const sun = new THREE.DirectionalLight(0xfff3dd, .85); sun.position.set(-5, 9, 6); scene.add(sun);
  const rim = new THREE.DirectionalLight(0x6fa8ff, .25); rim.position.set(6, 4, -6); scene.add(rim);

  const P = (lon, lat) => { const [x, y] = proj(lon, lat); return new THREE.Vector3(x, 0, -y); };
  const L2 = pts => pts.map(([lo, la]) => new THREE.Vector2(...proj(lo, la)));
  const rngG = mulberry(7);

  /* ---------- texturas generadas ---------- */
  const mkCanvas = (w, h, fn) => { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); return c; };
  const spr = new THREE.CanvasTexture(mkCanvas(64, 64, (x, w) => { const gr = x.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.35, 'rgba(255,255,255,.6)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gr; x.fillRect(0, 0, w, w); }));
  const puff = new THREE.CanvasTexture(mkCanvas(64, 64, (x, w) => { const gr = x.createRadialGradient(32, 32, 0, 32, 32, 30); gr.addColorStop(0, 'rgba(255,255,255,.9)'); gr.addColorStop(.6, 'rgba(255,255,255,.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gr; x.fillRect(0, 0, w, w); }));
  const facade = new THREE.CanvasTexture(mkCanvas(64, 64, (x, w) => {
    x.fillStyle = '#ffffff'; x.fillRect(0, 0, w, w);
    x.fillStyle = '#7d8a99'; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) if (!(i === 3 && j === 3)) x.fillRect(i * 16 + 4, j * 16 + 4, 8, 9);
  }));
  const winEm = new THREE.CanvasTexture(mkCanvas(64, 64, (x, w) => {
    x.fillStyle = '#000'; x.fillRect(0, 0, w, w); const r = mulberry(3);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) if (!(i === 3 && j === 3)) { x.fillStyle = r() > .3 ? '#ffd9a0' : '#3a2e1a'; x.fillRect(i * 16 + 4, j * 16 + 4, 8, 9); }
  }));
  [facade, winEm].forEach(t => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; });
  const streetTex = new THREE.CanvasTexture(mkCanvas(64, 64, (x, w) => { x.fillStyle = '#10202f'; x.fillRect(0, 0, w, w); x.fillStyle = '#243d55'; x.fillRect(0, 0, w, 6); x.fillRect(0, 0, 6, w); }));
  streetTex.wrapS = streetTex.wrapT = THREE.RepeatWrapping;
  const gridTex = new THREE.CanvasTexture(mkCanvas(128, 128, (x, w) => { x.clearRect(0, 0, w, w); x.strokeStyle = 'rgba(120,170,220,.55)'; x.lineWidth = 2; x.strokeRect(0, 0, w, w); }));
  gridTex.wrapS = gridTex.wrapT = THREE.RepeatWrapping;

  /* ---------- materiales ---------- */
  const matCache = {};
  const M = (c, e = 0, o = {}) => { const k = c + ':' + e + ':' + JSON.stringify(o); return matCache[k] || (matCache[k] = new THREE.MeshLambertMaterial({ color: c, emissive: e, ...o })); };

  /* ---------- tierra: península con espesor, Portugal y Francia apagados, Baleares, rejilla y relieve ---------- */
  const slabMat = new THREE.MeshLambertMaterial({ color: 0x1f3550 }), dimMat = new THREE.MeshLambertMaterial({ color: 0x142234 });
  const slabOf = (pts, depth, mat) => { const m = new THREE.Mesh(new THREE.ExtrudeGeometry(new THREE.Shape(L2(pts)), { depth, bevelEnabled: false }), mat); m.rotation.x = -Math.PI / 2; m.position.y = -depth; g.slab.add(m); return m; };
  slabOf(OUTLINE, .16, slabMat);
  slabOf(PORTUGAL, .12, dimMat); slabOf(FRANCE, .12, dimMat); ISLANDS.forEach(i => slabOf(i, .12, slabMat));
  const edgeOf = (pts, c, o = 1) => { const l = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(pts.map(([lo, la]) => P(lo, la).setY(.002))), new THREE.LineBasicMaterial({ color: c, transparent: true, opacity: o })); g.slab.add(l); };
  edgeOf(OUTLINE, 0x5f93c4); ISLANDS.forEach(i => edgeOf(i, 0x5f93c4)); edgeOf(PORTUGAL, 0x2a4560, .8); edgeOf(FRANCE, 0x2a4560, .8);
  const grid = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), new THREE.MeshBasicMaterial({ map: gridTex, transparent: true, opacity: .1, depthWrite: false }));
  gridTex.repeat.set(30, 30); grid.rotation.x = -Math.PI / 2; grid.position.y = -.17; g.slab.add(grid);
  { // relieve: picos poligonales a lo largo de las cordilleras
    const rr = mulberry(11), coneGeo = new THREE.ConeGeometry(1, 1, 5), mounts = [];
    for (const r of RIDGES) {
      const n = r[r.length - 2], hmax = r[r.length - 1], pts = r.slice(0, -2);
      for (let i = 0; i < n; i++) {
        const t = (i + rr() * .6) / n * (pts.length - 1), k = Math.min(pts.length - 2, Math.floor(t)), f = t - k;
        const lo = pts[k][0] + (pts[k + 1][0] - pts[k][0]) * f + (rr() - .5) * .3, la = pts[k][1] + (pts[k + 1][1] - pts[k][1]) * f + (rr() - .5) * .22;
        mounts.push([lo, la, hmax * (.45 + rr() * .55), .08 + rr() * .1]);
      }
    }
    const im = new THREE.InstancedMesh(coneGeo, new THREE.MeshLambertMaterial({ color: 0x25425f, flatShading: true }), mounts.length), d = new THREE.Object3D();
    mounts.forEach(([lo, la, h, w], i) => { const p = P(lo, la); d.position.set(p.x, h / 2, p.z); d.scale.set(w, h, w); d.rotation.y = rr() * 3; d.updateMatrix(); im.setMatrixAt(i, d.matrix); });
    g.slab.add(im);
  }

  /* ---------- utilidades de geometría ---------- */
  const clonePlant = grp => grp.traverse(o => { if (o.isMesh && !o.userData.shared) { o.material = o.material.clone(); } });
  const mesh = (geo, mat, x = 0, y = 0, z = 0, parent) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); if (parent) parent.add(m); return m; };
  const BOX = (w, h, d) => new THREE.BoxGeometry(w, h, d), CYL = (rt, rb, h, s = 10) => new THREE.CylinderGeometry(rt, rb, h, s);
  const act = { solar: 0, eolica: 0, hidraulica: 0, nuclear: 0, gas: 0, cons: .6 };       // actividad 0..1 (suavizada) de cada tecnología
  const rotors = [], plumes = [], panelMats = [], lakes = [], rings = [];

  function plume(parent, x, y, z, color, n, rise, size) {
    const grp = new THREE.Group(); grp.position.set(x, y, z); parent.add(grp);
    const sp = []; for (let i = 0; i < n; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puff, color, transparent: true, depthWrite: false, opacity: 0 })); grp.add(s); sp.push(s); }
    plumes.push({ sp, rise, size, tech: parent.userData.tech, owner: parent, drift: (rngG() - .5) * .06, ph: rngG() });
  }

  /* ---------- plantas ---------- */
  const plantObj = [];       // para resaltar por tecnología
  function makePlant(tech, v, w) {
    const grp = new THREE.Group(); grp.position.copy(v); grp.userData.tech = tech; grp.userData.dim = 1; grp.userData.cur = 1;
    const col = COLOR[tech];
    const pad = mesh(CYL(.27, .3, .02, 28), M(0x1a2c42, 0x0a1624), 0, .01, 0, grp);
    const ring = mesh(new THREE.RingGeometry(.285, .31, 40), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: .4, side: THREE.DoubleSide }), 0, .023, 0, grp); ring.rotation.x = -Math.PI / 2; rings.push({ ring, tech, owner: grp });
    if (tech === 'solar') {
      mesh(BOX(.5, .012, .36), M(0xb8960f, 0x2d2200), 0, .026, 0, grp);
      const panelMat = new THREE.MeshLambertMaterial({ color: 0x15396b, emissive: 0x6a5a00, emissiveIntensity: 0 }); panelMats.push(panelMat);
      for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) {
        const p = new THREE.Group(); p.position.set(-.18 + c * .12, .065, -.11 + r * .11); p.rotation.x = -.55;
        mesh(BOX(.105, .006, .075), panelMat, 0, 0, 0, p).userData.shared = true;
        mesh(BOX(.11, .004, .008), M(0xdfe6ee), 0, .004, 0, p); mesh(BOX(.11, .004, .008), M(0xdfe6ee), 0, .004, .03, p); mesh(BOX(.11, .004, .008), M(0xdfe6ee), 0, .004, -.03, p);
        mesh(CYL(.004, .004, .045, 5), M(0xaab4bf), 0, -.02, .012, p); grp.add(p);
      }
      mesh(BOX(.07, .05, .05), M(0xe9ecef), .2, .05, .18, grp); mesh(BOX(.075, .008, .055), M(0x868e96), .2, .077, .18, grp);
    } else if (tech === 'eolica') {
      const pos = [[-.12, -.1], [.1, -.04], [-.02, .13]];
      pos.forEach(([x, z], i) => {
        const tw = new THREE.Group(); tw.position.set(x, 0, z);
        mesh(CYL(.01, .022, .36, 10), M(0xf1f3f5), 0, .2, 0, tw);
        mesh(CYL(.026, .026, .008, 10), M(0x868e96), 0, .026, 0, tw);
        const nac = mesh(BOX(.04, .026, .075), M(0xf8f9fa), 0, .385, .0, tw); mesh(new THREE.SphereGeometry(.014, 8, 6), M(0xf8f9fa), 0, .385, .04, tw);
        mesh(new THREE.SphereGeometry(.005, 6, 4), M(0xff6b6b, 0x802020), 0, .402, -.01, tw);
        const rot = new THREE.Group(); rot.position.set(0, .385, .05);
        for (let k = 0; k < 3; k++) { const wgrp = new THREE.Group(); wgrp.rotation.z = k * 2.0944; const b = mesh(BOX(.016, .2, .004), M(0xffffff), 0, .105, 0, wgrp); b.scale.set(1, 1, 1); b.geometry = new THREE.BoxGeometry(.016, .2, .004); rot.add(wgrp); }
        tw.add(rot); rotors.push({ rot, ph: i * .7 }); grp.add(tw);
      });
    } else if (tech === 'hidraulica') {
      const sh = new THREE.Shape(); sh.moveTo(-.2, 0); sh.lineTo(.2, 0); sh.lineTo(.18, .17); sh.lineTo(-.18, .17); sh.closePath();
      const dam = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: .05, bevelEnabled: false }), M(0xd0d6dc)); dam.position.set(0, 0, -.02); grp.add(dam);
      for (let i = 0; i < 5; i++) mesh(BOX(.02, .035, .056), M(0x9aa5b1), -.14 + i * .07, .15, -.02 + .025, grp);
      const lake = mesh(new THREE.CylinderGeometry(.2, .22, .02, 24), new THREE.MeshLambertMaterial({ color: 0x2f8de0, emissive: 0x0b2a4a, transparent: true, opacity: .92 }), 0, .165, -.21, grp); lake.scale.set(1.05, 1, .8); lakes.push(lake);
      mesh(BOX(.035, .15, .004), new THREE.MeshLambertMaterial({ color: 0xa5d8ff, emissive: 0x174a7a, transparent: true, opacity: .6 }), 0, .09, .045, grp);
      mesh(BOX(.2, .06, .09), M(0xe9ecef), .06, .035, .17, grp); mesh(BOX(.215, .014, .1), M(0xc92a2a), .06, .075, .17, grp);
      mesh(CYL(.012, .012, .18, 8), M(0x868e96), .04, .09, .08, grp).rotation.x = .75; mesh(CYL(.012, .012, .18, 8), M(0x868e96), .1, .09, .08, grp).rotation.x = .75;
    } else if (tech === 'nuclear') {
      const prof = []; for (let i = 0; i <= 12; i++) { const y = i / 12 * .36, r = .062 * Math.sqrt(1 + Math.pow((y - .2) / .19, 2)); prof.push(new THREE.Vector2(r, y)); }
      const tow = new THREE.LatheGeometry(prof, 24); const tm = new THREE.MeshLambertMaterial({ color: 0xcfc6f3, emissive: 0x20184a, side: THREE.DoubleSide });
      [[-.1, -.1], [.12, -.06]].forEach(([x, z]) => { const t = new THREE.Mesh(tow, tm); t.position.set(x, .02, z); grp.add(t); mesh(new THREE.CylinderGeometry(.05, .05, .006, 20), new THREE.MeshLambertMaterial({ color: 0xe9ecef, emissive: 0x555a66 }), x, .385, z, grp); plume(grp, x, .39, z, 0xf1f3f5, 7, .34, .13); });
      const cont = new THREE.Group(); cont.position.set(-.12, 0, .13);
      mesh(CYL(.06, .06, .12, 20), M(0xe9ecef), 0, .08, 0, cont); mesh(new THREE.SphereGeometry(.06, 20, 10, 0, 6.283, 0, 1.5708), M(0xe9ecef), 0, .14, 0, cont); grp.add(cont);
      mesh(BOX(.2, .07, .09), M(0x9b87e8), .08, .055, .15, grp); mesh(BOX(.07, .05, .07), M(0xb197fc), .2, .045, .08, grp);
      mesh(CYL(.008, .01, .18, 8), M(0xe9ecef), .2, .1, .16, grp);
    } else if (tech === 'gas') {
      mesh(BOX(.3, .075, .1), M(0x9aa5b1), -.02, .05, .1, grp); mesh(BOX(.31, .01, .11), M(0xff922b, 0x3a1a00), -.02, .092, .1, grp);
      [.05, .15].forEach((x, i) => { mesh(BOX(.07, .13, .1), M(0xced4da), x, .09, -.07, grp); mesh(BOX(.075, .01, .105), M(0xff922b, 0x3a1a00), x, .16, -.07, grp);
        mesh(CYL(.017, .022, .3, 12), M(0xe9ecef), x, .25, -.07, grp); mesh(CYL(.0185, .0185, .018, 12), M(0xff6b35, 0x401200), x, .335, -.07, grp); mesh(CYL(.0185, .0185, .018, 12), M(0xff6b35, 0x401200), x, .29, -.07, grp);
        plume(grp, x, .345, -.07, 0xd6dbe0, 5, .3, .08); });
      mesh(BOX(.11, .05, .09), M(0x868e96), -.2, .035, -.07, grp); [-.22, -.18].forEach(x => mesh(CYL(.016, .016, .014, 10), M(0x343a40), x, .063, -.07, grp));
      mesh(CYL(.02, .02, .1, 8), M(0xf1f3f5), .21, .07, .1, grp);
    }
    clonePlant(grp); grp.scale.setScalar(.78);
    g.gen.add(grp); plantObj.push(grp); return grp;
  }
  const plants = PLANTS.map(([tech, [lo, la], hub, w, name]) => ({ tech, hub, w, name, v: P(lo, la), obj: makePlant(tech, P(lo, la), w) }));

  /* ---------- red de transporte: subestaciones con detalle, líneas con flecha y torres de celosía ---------- */
  const hv = {}; for (const k in HUBS) hv[k] = P(...HUBS[k]);
  const lineMat = new THREE.LineBasicMaterial({ color: 0xffa94d, transparent: true, opacity: .8 });
  const spurMat = new THREE.LineBasicMaterial({ color: 0xffa94d, transparent: true, opacity: .5 });
  const sagged = (A, B, h, dz = 0, steps = 10, sag = .018) => { const out = []; let prev = null; for (let i = 0; i <= steps; i++) { const t = i / steps, p = new THREE.Vector3().lerpVectors(A, B, t); p.y = h - sag * 4 * t * (1 - t); p.x += dz * (B.z - A.z) / (A.distanceTo(B) || 1); p.z -= dz * (B.x - A.x) / (A.distanceTo(B) || 1); if (prev) out.push(prev, p); prev = p; } return out; };
  const tpts = [];
  for (const [a, b] of LINKS) for (const o of [-.009, 0, .009]) tpts.push(...sagged(hv[a], hv[b], .13, o, 14, .03));
  g.trans.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(tpts), lineMat));
  const spurs = []; plants.forEach(p => spurs.push(...sagged(p.v, hv[p.hub], .09, 0, 8, .02)));
  g.trans.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(spurs), spurMat));
  const towerGeo = new THREE.ConeGeometry(.014, .14, 4); towerGeo.rotateY(Math.PI / 4); towerGeo.translate(0, .07, 0);
  const armGeo = new THREE.BoxGeometry(.05, .004, .004); armGeo.translate(0, .125, 0);
  const towerMat = new THREE.MeshLambertMaterial({ color: 0xffd8a8, emissive: 0x4a2c10 });
  const nT = LINKS.reduce((a, [x, y]) => a + Math.max(2, Math.round(hv[x].distanceTo(hv[y]) / .5)) - 1, 0);
  const towers = new THREE.InstancedMesh(towerGeo, towerMat, nT), arms = new THREE.InstancedMesh(armGeo, towerMat, nT); { const d = new THREE.Object3D(); let k = 0;
    for (const [a, b] of LINKS) { const A = hv[a], B = hv[b], n = Math.max(2, Math.round(A.distanceTo(B) / .5)); for (let i = 1; i < n; i++) { const t = i / n; d.position.lerpVectors(A, B, t); d.position.y = 0; d.rotation.y = -Math.atan2(B.z - A.z, B.x - A.x); d.updateMatrix(); towers.setMatrixAt(k, d.matrix); arms.setMatrixAt(k, d.matrix); k++; } } }
  g.trans.add(towers, arms);
  for (const k in hv) {
    const s = new THREE.Group(); s.position.copy(hv[k]); g.trans.add(s);
    mesh(BOX(.17, .012, .13), M(0x24405c, 0x0b1c2e), 0, .006, 0, s);
    mesh(BOX(.045, .045, .04), M(0x74c0fc, 0x0a2a44), -.04, .035, -.02, s); mesh(BOX(.045, .045, .04), M(0x74c0fc, 0x0a2a44), .03, .035, -.02, s);
    for (const x of [-.06, 0, .06]) { mesh(BOX(.006, .06, .006), M(0xdfe6ee), x, .042, .04, s); mesh(BOX(.006, .06, .006), M(0xdfe6ee), x + .02, .042, .04, s); mesh(BOX(.03, .004, .004), M(0xdfe6ee), x + .01, .07, .04, s); }
    mesh(CYL(.007, .007, .03, 6), M(0xf1f3f5), .07, .03, -.04, s);
  }

  /* ---------- ciudades: maquetas isométricas con puntos de referencia ---------- */
  const rng = mulberry(5);
  function newAcc() { return { pos: [], nor: [], uv: [], col: [], idx: [], n: 0 }; }
  function addBox(acc, cx, cz, w, d, h, color, y0 = 0, rotY = 0, roofCol = null) {
    const geo = new THREE.BoxGeometry(w, h, d), T0 = .06, uv = geo.attributes.uv, nor = geo.attributes.normal;
    for (let i = 0; i < uv.count; i++) { const ny = nor.getY(i), nx = Math.abs(nor.getX(i)); if (ny > .5) uv.setXY(i, .985, .985); else if (ny < -.5) uv.setXY(i, .985, .985); else uv.setXY(i, uv.getX(i) * (nx > .5 ? d : w) / T0, uv.getY(i) * h / T0); }
    geo.rotateY(rotY); geo.translate(cx, y0 + h / 2, cz);
    const c = new THREE.Color(color), p = geo.attributes.position, nn = geo.attributes.normal;
    for (let i = 0; i < p.count; i++) { acc.pos.push(p.getX(i), p.getY(i), p.getZ(i)); acc.nor.push(nn.getX(i), nn.getY(i), nn.getZ(i)); acc.uv.push(uv.getX(i), uv.getY(i)); const rc = roofCol && nn.getY(i) > .5 ? new THREE.Color(roofCol) : c; acc.col.push(rc.r, rc.g, rc.b); }
    for (const i of geo.index.array) acc.idx.push(i + acc.n); acc.n += p.count;
  }
  const accMesh = (acc, mat) => { const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(acc.pos, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(acc.nor, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(acc.uv, 2)); geo.setAttribute('color', new THREE.Float32BufferAttribute(acc.col, 3)); geo.setIndex(acc.idx); return new THREE.Mesh(geo, mat); };
  const cityMat = new THREE.MeshLambertMaterial({ map: facade, emissiveMap: winEm, emissive: 0xffd2a0, emissiveIntensity: .4, vertexColors: true });
  const glass = [0x7fa4c9, 0x8fb4d6, 0x9db7d0], stone = [0xd9cbb2, 0xcdbfa6, 0xe3d9c6, 0xb9c3cd, 0xc2b4a0], dark = [0x9aa5b1, 0xb0b8c2];
  const pick = a => a[Math.floor(rng() * a.length)];
  const cityEmit = [];                         // para encender las ciudades según la demanda

  /* puntos de referencia, cada uno en su propio grupo; todo en coordenadas locales de la maqueta */
  const LM = {
    mad(grp) {          // Cuatro Torres, Puerta de Europa (torres inclinadas) y el Retiro
      const m = M(0x9fc1e0, 0x1b3350), w = new THREE.Group(); grp.add(w);
      [[-.05, -.2, .56, .045], [.0, -.17, .52, .04], [.045, -.21, .5, .042], [.09, -.18, .47, .04]].forEach(([x, z, h, s]) => { mesh(BOX(s, h, s), m, x, h / 2, z, w); mesh(BOX(s * .6, .03, s * .6), M(0xffffff, 0x555555), x, h + .015, z, w); });
      [[-1, 1], [1, -1]].forEach(([s]) => { const t = mesh(BOX(.05, .3, .05), M(0xb8c5d4, 0x142030), .17 * 1 + s * .035, .15, .18, w); t.rotation.z = -s * .12; });
      mesh(BOX(.05, .02, .12), M(0x8fa3b8), .17, .31, .18, w);
      mesh(BOX(.11, .006, .1), M(0x2f6b3a, 0x0e2412), .13, .01, .02, w);
      mesh(CYL(.012, .012, .13, 8), M(0xe9ecef), -.15, .07, .05, w); mesh(new THREE.ConeGeometry(.02, .04, 8), M(0xdfe6ee), -.15, .15, .05, w);
    },
    bcn(grp) {          // Sagrada Família, Torre Glòries y las torres del Port Olímpic
      const w = new THREE.Group(); grp.add(w); const st = M(0xe6c98a, 0x2a2010);
      mesh(BOX(.16, .05, .06), st, -.05, .025, .04, w);
      [[-.1, .0, .2], [-.075, .0, .24], [-.05, .0, .22], [-.025, .0, .26], [0, .0, .22], [.025, 0, .24], [-.13, .04, .18], [.0, .04, .18]].forEach(([x, z, h], i) => { const sp = mesh(new THREE.ConeGeometry(.012, h, 6), st, x, h / 2 + .03, z + .04, w); });
      const big = mesh(new THREE.ConeGeometry(.02, .36, 8), M(0xf2dfae, 0x2a2010), -.05, .21, .04, w); mesh(new THREE.SphereGeometry(.016, 8, 6), M(0xffd43b, 0x4a3a00), -.05, .395, .04, w);
      const gl = new THREE.Group(); gl.position.set(.14, 0, -.1); mesh(CYL(.04, .04, .3, 16), M(0xd6453b, 0x33100c), 0, .15, 0, gl); mesh(new THREE.SphereGeometry(.04, 16, 8, 0, 6.283, 0, 1.5708), M(0xd6453b, 0x33100c), 0, .3, 0, gl); mesh(CYL(.041, .041, .2, 16), M(0x4a90d9, 0x102640), 0, .22, 0, gl).scale.set(1, 1, 1); w.add(gl);
      [[.26, .12], [.3, .08]].forEach(([x, z]) => mesh(BOX(.045, .3, .045), M(0x9fc1e0, 0x1b3350), x, .15, z, w));
    },
    val(grp) {          // L'Hemisfèric, el Palau de les Arts y el pont de l'Assut
      const w = new THREE.Group(); grp.add(w);
      mesh(BOX(.28, .006, .12), M(0x2f8de0, 0x0b2a4a), .0, .005, .1, w);
      const dome = mesh(new THREE.SphereGeometry(.07, 18, 10, 0, 6.283, 0, 1.5708), M(0xf1f3f5, 0x333a44), -.06, .015, .1, w); dome.scale.set(1.5, .8, 1);
      mesh(new THREE.TorusGeometry(.09, .008, 6, 20, Math.PI), M(0xffffff, 0x333a44), .12, .02, .1, w).rotation.y = .5;
      const pa = mesh(new THREE.SphereGeometry(.08, 16, 8, 0, 6.283, 0, 1.2), M(0xe6edf3, 0x222a33), .05, .02, -.08, w); pa.scale.set(1.6, 1.0, .6);
      const pl = mesh(BOX(.01, .36, .01), M(0xffffff, 0x333a44), -.2, .18, -.08, w); pl.rotation.z = -.16;
      mesh(BOX(.4, .008, .02), M(0xcdd4da), -.02, .03, -.08, w).rotation.y = .1;
    },
    sev(grp) {          // la Giralda, la Torre Sevilla y el Metropol Parasol
      const w = new THREE.Group(); grp.add(w);
      mesh(BOX(.17, .05, .11), M(0xd8c8a3, 0x2a2314), .02, .025, .03, w);
      mesh(BOX(.04, .26, .04), M(0xc9b48a, 0x2a2314), -.05, .18, .03, w); mesh(BOX(.03, .03, .03), M(0xe8d5a6, 0x3a3018), -.05, .325, .03, w); mesh(new THREE.ConeGeometry(.012, .04, 8), M(0xe8d5a6, 0x3a3018), -.05, .36, .03, w);
      mesh(BOX(.05, .46, .05), M(0x9fc1e0, 0x1b3350), .17, .23, -.12, w);
      const mp = new THREE.Group(); mp.position.set(.1, 0, .17);
      [[-.03, -.02], [.03, .0], [0, .035]].forEach(([x, z]) => { mesh(CYL(.01, .008, .1, 6), M(0xd2b48c), x, .05, z, mp); const c = mesh(new THREE.SphereGeometry(.05, 14, 6, 0, 6.283, 0, 1.2), M(0xe3c79a, 0x2a2010), x, .1, z, mp); c.scale.set(1, .5, 1); }); w.add(mp);
      mesh(BOX(.5, .004, .045), M(0x2f8de0, 0x0b2a4a), 0, .004, .27, w).rotation.y = -.08;
    },
    bil(grp) {          // el Guggenheim y la Torre Iberdrola
      const w = new THREE.Group(); grp.add(w);
      const ti = M(0xc6ced6, 0x1a222a);
      [[0, 0, .1, .045], [.06, .03, .08, .04], [-.06, .03, .07, .04], [.03, -.05, .06, .035]].forEach(([x, z, h, r], i) => { const b = mesh(new THREE.SphereGeometry(r, 12, 8), ti, x, h / 2 + .01, z + .1, w); b.scale.set(1.5, h / r / 1.4, 1.1); b.rotation.y = i * .8; });
      mesh(BOX(.5, .004, .035), M(0x2f8de0, 0x0b2a4a), 0, .004, .19, w);
      const tw = mesh(BOX(.05, .45, .05), M(0x8fb4d6, 0x1b3350), .13, .225, -.1, w); mesh(new THREE.ConeGeometry(.035, .06, 4), M(0xcfd8e2, 0x222a33), .13, .48, -.1, w).rotation.y = Math.PI / 4;
    },
    zar(grp) {          // la Basílica del Pilar y la Torre del Agua
      const w = new THREE.Group(); grp.add(w);
      mesh(BOX(.2, .05, .1), M(0xd9a35f, 0x2a1c0c), .0, .025, .0, w);
      [-.07, -.035, 0, .035, .07].forEach((x, i) => { const d = mesh(new THREE.SphereGeometry(.022, 10, 6, 0, 6.283, 0, 1.5708), M(i % 2 ? 0x4aa3d9 : 0xf2d16b, 0x2a2410), x, .05, i % 2 ? .03 : -.03, w); });
      [[-.1, -.05], [.1, -.05], [-.1, .05], [.1, .05]].forEach(([x, z]) => { mesh(BOX(.025, .18, .025), M(0xc9854a, 0x2a1a0c), x, .09, z, w); mesh(new THREE.ConeGeometry(.02, .035, 4), M(0xf2d16b, 0x2a2410), x, .195, z, w); });
      mesh(BOX(.4, .004, .03), M(0x2f8de0, 0x0b2a4a), 0, .004, .16, w);
      mesh(new THREE.SphereGeometry(.035, 12, 10), M(0xd6e4f0, 0x1b2f45), .17, .28, -.13, w).scale.set(1, 3, 1);
    },
    gen(grp, R) {       // maqueta genérica: casco antiguo, bloques medios y una torre
      const w = new THREE.Group(); grp.add(w);
      mesh(BOX(.05, .2, .05), M(0x9fc1e0, 0x1b3350), R * .35, .1, -R * .3, w); mesh(BOX(.03, .09, .03), M(0xc9b48a, 0x2a2314), -R * .3, .045, R * .1, w);
      mesh(new THREE.ConeGeometry(.02, .04, 6), M(0xe8d5a6, 0x3a3018), -R * .3, .11, R * .1, w);
    }
  };

  function factory(parent, x, z, rot) {
    const f = new THREE.Group(); f.position.set(x, 0, z); f.rotation.y = rot; f.userData.tech = 'cons'; parent.add(f);
    mesh(BOX(.14, .012, .1), M(0x24384c), 0, .006, 0, f);
    const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.lineTo(.04, 0); sh.lineTo(.04, .03); sh.lineTo(0, 0);
    for (let i = 0; i < 3; i++) { const roof = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: .09, bevelEnabled: false }), M(0xc4cbd3)); roof.position.set(-.06 + i * .04, .05, -.045); f.add(roof); }
    mesh(BOX(.12, .05, .09), M(0xa7b1bc), 0, .037, 0, f).scale.set(1, 1, 1);
    mesh(CYL(.009, .012, .13, 8), M(0xb94a3a), .05, .09, -.03, f); mesh(CYL(.01, .01, .01, 8), M(0x343a40), .05, .157, -.03, f);
    mesh(CYL(.022, .022, .05, 12), M(0xdfe6ee), -.05, .037, .065, f); mesh(CYL(.015, .015, .04, 12), M(0xdfe6ee), -.01, .032, .07, f);
    plume(f, .05, .162, -.03, 0xcfd6dd, 3, .12, .045);
  }

  const distPts = [];
  const cityObjs = CITIES.map(([name, [lo, la], hub, w, nf, R, model]) => {
    const c = P(lo, la); const o = { name, c, hub, w, targets: [], R };
    const grp = new THREE.Group(); grp.position.copy(c); g.cons.add(grp);
    // base: baldosa octogonal con borde luminoso
    const base = mesh(CYL(R + .03, R + .05, .04, 8), M(0x182b40, 0x0b1826), 0, .018, 0, grp); base.rotation.y = Math.PI / 8;
    const lip = mesh(new THREE.TorusGeometry(R + .045, .006, 4, 8), new THREE.MeshBasicMaterial({ color: 0x69b3ff, transparent: true, opacity: .75 }), 0, .04, 0, grp); lip.rotation.set(Math.PI / 2, 0, Math.PI / 8);
    const cell = .078, n = Math.floor(R / cell); const acc = newAcc();
    const stl = mesh(new THREE.PlaneGeometry((2 * n + 1) * cell, (2 * n + 1) * cell), new THREE.MeshLambertMaterial({ map: streetTex.clone() }), 0, .041, 0, grp); stl.rotation.x = -Math.PI / 2; stl.material.map.repeat.set(2 * n + 1, 2 * n + 1); stl.material.map.needsUpdate = true;
    const big = ['mad', 'bcn', 'val', 'sev', 'bil', 'zar'].includes(model);
    for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) {
      const d = Math.hypot(i, j) * cell; if (d > R - .02) continue;
      const core = Math.pow(Math.max(0, 1 - d / R), 2);
      if (rng() < .1 && d > cell) continue;
      const h = (.035 + rng() * .05) * (big ? 1.2 : 1) + core * (big ? .22 : .12) * rng();
      const s = cell * (.62 + rng() * .14), ft = rng() < .4 ? 1 : 0;
      const colr = core > .35 && rng() < .55 ? pick(glass) : (rng() < .15 ? pick(dark) : pick(stone));
      addBox(acc, i * cell, j * cell, s, s * (.85 + rng() * .3), h, colr, .04, model === 'bcn' ? .55 : (model === 'mad' ? .25 : 0), '#aeb7c1');
      if (core > .5 && rng() < .35) addBox(acc, i * cell, j * cell, s * .55, s * .55, h * .5, colr, .04 + h, 0);
    }
    const bm = accMesh(acc, cityMat); grp.add(bm);
    (LM[model] || LM.gen)(grp, R); grp.children.forEach(ch => { if (ch.isGroup && ch !== grp) ch.position.y += .04; });
    // consumo: viviendas en la periferia (destino de los puntos) y fábricas en el borde
    const spokes = []; const nh = 6;
    for (let i = 0; i < nh; i++) { const a = rng() * 6.283, r = R * (.55 + rng() * .3); const q = c.clone().add(new THREE.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r)); o.targets.push(q.clone().setY(.07)); spokes.push(c.clone().setY(.05), q.clone().setY(.05)); }
    for (let i = 0; i < nf; i++) {
      const a = (i + rng() * .5) * (6.283 / nf) + .9, r = R + .13; const q = c.clone().add(new THREE.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r));
      factory(grp, q.x - c.x, q.z - c.z, rng() * 3); o.targets.push(q.clone().setY(.07), q.clone().setY(.07)); spokes.push(c.clone().setY(.05), q.clone().setY(.05));
    }
    distPts.push(...spokes); o.mesh = bm; return o;
  });
  g.dist.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(distPts), new THREE.LineBasicMaterial({ color: 0x69db7c, transparent: true, opacity: .75 })));

  /* ---------- caminos: de cada planta a cada ciudad por la red de transporte (camino más corto) ---------- */
  const adj = {}; for (const [a, b] of LINKS) { (adj[a] = adj[a] || []).push([b, hv[a].distanceTo(hv[b])]); (adj[b] = adj[b] || []).push([a, hv[a].distanceTo(hv[b])]); }
  function dijkstra(src) {
    const dist = {}, prev = {}, todo = new Set(Object.keys(HUBS)); for (const k of todo) dist[k] = Infinity; dist[src] = 0;
    while (todo.size) { let u = null; for (const k of todo) if (u === null || dist[k] < dist[u]) u = k; todo.delete(u); for (const [v, w] of adj[u] || []) if (dist[u] + w < dist[v]) { dist[v] = dist[u] + w; prev[v] = u; } }
    return { dist, prev };
  }
  const SP = {}; for (const k in HUBS) SP[k] = dijkstra(k);
  const hubPath = (a, b) => { const out = [b]; let u = b; while (u !== a) { u = SP[a].prev[u]; out.unshift(u); } return out; };
  const FH = .1;                                                                 // altura de los puntos sobre el mapa
  function buildPath(plant, city) {
    const hubs = hubPath(plant.hub, city.hub);
    const pts3 = [plant.v.clone().setY(FH), ...hubs.map(h => hv[h].clone().setY(FH))];
    pts3.push(city.c.clone().setY(FH));
    const tgt = city.targets[Math.floor(rngG() * city.targets.length)]; pts3.push(tgt.clone().setY(FH));
    const seg = [0]; for (let i = 1; i < pts3.length; i++) seg.push(seg[i - 1] + pts3[i].distanceTo(pts3[i - 1]));
    return { pts: pts3, seg, total: seg[seg.length - 1] };
  }
  /* cada planta reparte sobre todo entre las ciudades cercanas: menos cruces y un movimiento más ordenado */
  plants.forEach(p => { const ws = cityObjs.map(c => c.w / (1 + Math.pow(p.v.distanceTo(c.c) / 2.2, 2.2))); const s = ws.reduce((a, b) => a + b, 0); p.cw = ws.map(x => x / s); });
  const pickCity = p => { let r = rngG(); for (let i = 0; i < p.cw.length; i++) { r -= p.cw[i]; if (r <= 0) return cityObjs[i]; } return cityObjs[0]; };

  /* ---------- partículas: cada punto es una porción de energía que viaja despacio de una planta a un consumo ---------- */
  const MAXP = 700, SPEED = .5, MWPERPARTICLE = 260, FADE = .45;
  const pos = new Float32Array(MAXP * 3), col = new Float32Array(MAXP * 3);
  const parts = [];                                               // { path, s, tech }
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); pg.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const points = new THREE.Points(pg, new THREE.PointsMaterial({ size: .17, map: spr, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  points.frustumCulled = false; scene.add(points);

  /* ---------- estado y datos ---------- */
  const st = { hour: 13, year: '2026', tech: null, layers: { gen: true, trans: true, dist: true, cons: true }, play: !matchMedia('(prefers-reduced-motion: reduce)').matches, acc: {}, flow: true };
  const mixAt = (h, y = st.year) => { const m = cfg.mix[y], o = {}; for (const k in m) o[k] = m[k][h]; return o; };
  let maxMW = 1; for (const y in cfg.mix) for (const k of TECH) maxMW = Math.max(maxMW, ...cfg.mix[y][k]);
  const q = s => root.querySelector(s) || document.createElement('div'), qa = s => [...root.querySelectorAll(s)];
  const ui = { hour: q('#r3-hour'), hv: q('#r3-hv'), play: q('#r3-play'), year: q('#r3-year'), read: q('#r3-read'), bars: q('#r3-bars'), msg: q('#r3-msg') };
  const techMW = (m, k) => k === 'hidraulica' ? (m.hidraulica || 0) + (m.bombeo || 0) : (m[k] || 0);
  let demMax = 1; if (cfg.dem) for (const y in cfg.dem) demMax = Math.max(demMax, ...cfg.dem[y].hora);

  function readout() {
    const m = mixAt(st.hour), hyd = techMW(m, 'hidraulica');
    const tot = TECH.reduce((a, k) => a + techMW(m, k), 0) + (m.carbon || 0) + (m.otras || 0);
    const rows = [['solar', m.solar], ['eolica', m.eolica], ['nuclear', m.nuclear], ['gas', m.gas], ['hidraulica', hyd]];
    ui.hv.textContent = String(st.hour).padStart(2, '0') + ':00';
    ui.bars.innerHTML = rows.map(([k, v]) => `<div class="r3b"><span class="r3n"><i style="background:${hex(COLOR[k])}"></i>${T.tech[k]}</span><span class="r3t"><b style="width:${Math.max(1, v / maxMW * 100).toFixed(1)}%;background:${hex(COLOR[k])}"></b></span><span class="r3v">${Math.round(v).toLocaleString(cfg.lang === 'ca' ? 'ca-ES' : 'es-ES')} MW</span></div>`).join('');
    const sh = m.solar / tot, gs = m.gas / tot;
    ui.msg.textContent = sh > .3 ? T.msgSol : (gs > .2 ? T.msgGas : T.msgBase);
    const dem = cfg.dem && cfg.dem[st.year] ? cfg.dem[st.year].hora[st.hour] : null;
    if (cfg.onHour) cfg.onHour(st.hour, m, tot, dem);
  }

  function applyLayers() { for (const k in st.layers) g[k].visible = st.layers[k]; }
  function applyTech() { plantObj.forEach(o => { o.userData.dim = (!st.tech || o.userData.tech === st.tech) ? 1 : .15; }); }
  const setOpacity = (obj, op) => obj.traverse(c => { if (c.isMesh && !c.userData.shared) { const m = c.material; if (!m.userData) m.userData = {}; if (m.userData.o0 === undefined) m.userData.o0 = m.opacity; m.transparent = op < .999 || m.userData.o0 < .999; m.opacity = m.userData.o0 * op; } else if (c.isMesh) { c.material.transparent = op < .999; c.material.opacity = op; } });

  /* ---------- emisión: más lenta y ordenada ---------- */
  function spawn(dt) {
    const m = mixAt(st.hour);
    for (const p of plants) {
      if (st.tech && p.tech !== st.tech) continue;
      const mw = techMW(m, p.tech) * p.w;
      const key = p.tech + p.v.x + p.v.z;
      st.acc[key] = (st.acc[key] || 0) + dt * mw / MWPERPARTICLE * .6;
      let n = Math.floor(st.acc[key]); st.acc[key] -= n;
      while (n-- > 0 && parts.length < MAXP) { const city = pickCity(p); parts.push({ path: buildPath(p, city), s: 0, tech: p.tech }); }
    }
  }
  const colTmp = {}; for (const k in COLOR) colTmp[k] = new THREE.Color(COLOR[k]);
  function stepParticles(dt) {
    let n = 0;
    for (let i = parts.length - 1; i >= 0; i--) { const p = parts[i]; p.s += SPEED * dt; if (p.s >= p.path.total) { parts[i] = parts[parts.length - 1]; parts.pop(); } }
    for (const p of parts) {
      const { pts, seg } = p.path; let k = 1; while (k < seg.length - 1 && seg[k] < p.s) k++;
      const t = (p.s - seg[k - 1]) / Math.max(1e-6, seg[k] - seg[k - 1]);
      const a = pts[k - 1], b = pts[k]; pos[n * 3] = a.x + (b.x - a.x) * t; pos[n * 3 + 1] = a.y + (b.y - a.y) * t; pos[n * 3 + 2] = a.z + (b.z - a.z) * t;
      const f = Math.min(1, p.s / FADE, (p.path.total - p.s) / FADE) * .9; const c = colTmp[p.tech];
      col[n * 3] = c.r * f; col[n * 3 + 1] = c.g * f; col[n * 3 + 2] = c.b * f; n++;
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
  function placeCam(dt) { lerpCam(dt == null ? 1 : 1 - Math.exp(-dt * 2.6)); const r = cam.d; camera.position.set(cam.tx + Math.sin(cam.az) * Math.cos(cam.el) * r, Math.sin(cam.el) * r, cam.tz + Math.cos(cam.az) * Math.cos(cam.el) * r); camera.lookAt(cam.tx, 0, cam.tz); }
  let drag = null;
  canvas.addEventListener('pointerdown', e => { drag = { x: e.clientX, y: e.clientY, az: tgt.az, el: tgt.el, id: e.pointerId }; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', e => { if (!drag) return; tgt.az = clamp(drag.az - (e.clientX - drag.x) * .006, -.9, .9); tgt.el = clamp(drag.el + (e.clientY - drag.y) * .005, .45, 1.35); });
  const endDrag = () => { drag = null; }; canvas.addEventListener('pointerup', endDrag); canvas.addEventListener('pointercancel', endDrag);
  q('#r3-reset').addEventListener('click', () => Object.assign(tgt, HOME));

  /* ---------- etiquetas de ciudades y centrales ---------- */
  const labelsEl = q('.map3d-labels');
  const labs = [];
  for (const c of cityObjs) { const s = document.createElement('span'); s.className = 'r3l city'; s.textContent = c.name; labelsEl.appendChild(s); labs.push({ s, v: c.c.clone().setY(.2 + c.R * .5), kind: 'city' }); }
  for (const p of plants) if (p.name) { const s = document.createElement('span'); s.className = 'r3l nuc'; s.textContent = p.name; labelsEl.appendChild(s); labs.push({ s, v: p.v.clone().setY(.5), kind: 'nuc', tech: 'nuclear' }); }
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
  ui.hour.addEventListener('input', () => { st.hour = +ui.hour.value; hourT = 0; readout(); });
  ui.play.addEventListener('click', () => { st.play = !st.play; ui.play.textContent = st.play ? T.pause : T.play; ui.play.setAttribute('aria-pressed', String(st.play)); });
  ui.year.addEventListener('change', () => { st.year = ui.year.value; readout(); });
  qa('.r3-layer').forEach(b => b.addEventListener('click', () => { const k = b.dataset.layer; st.layers[k] = !st.layers[k]; b.setAttribute('aria-pressed', String(st.layers[k])); applyLayers(); }));
  qa('.r3-tech').forEach(b => b.addEventListener('click', () => { const k = b.dataset.tech; st.tech = st.tech === k ? null : k; qa('.r3-tech').forEach(x => x.setAttribute('aria-pressed', String(x.dataset.tech === st.tech))); applyTech(); }));
  ui.play.textContent = st.play ? T.pause : T.play; ui.play.setAttribute('aria-pressed', String(st.play));

  /* ---------- bucle ---------- */
  let last = performance.now(), visible = true, clock = 0, hourT = 0;
  const HOURSEC = 3.6;                                                           // segundos reales por hora del día
  new IntersectionObserver(es => { visible = es[0].isIntersecting; }, { rootMargin: '120px' }).observe(root);
  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return false;
    if (canvas.width !== Math.round(w * renderer.getPixelRatio()) || canvas.height !== Math.round(h * renderer.getPixelRatio())) { renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
    base = cfg.layout ? cfg.layout(w, h) : { d: w < 520 ? 18 : (w < 800 ? 14 : 11), sx: w < 800 ? .5 : 0, sz: 0 }; return true;
  }
  const _w = new THREE.Vector3();
  function animate(dt) {
    const m = mixAt(st.hour), hi = Math.max(.001, maxMW);
    const tgtAct = { solar: m.solar / hi, eolica: m.eolica / hi, hidraulica: techMW(m, 'hidraulica') / hi, nuclear: m.nuclear / hi, gas: m.gas / hi };
    for (const k in act) act[k] += (tgtAct[k] - act[k]) * Math.min(1, dt * 1.4);
    panelMats.forEach(pm => { pm.emissiveIntensity = act.solar * 1.6; });
    rotors.forEach(r => { r.rot.rotation.z += dt * (.15 + act.eolica * 1.6); });
    rings.forEach(({ ring, tech, owner }) => { ring.material.opacity = (.22 + .78 * Math.min(1, act[tech] * (tech === 'nuclear' ? 1.4 : 1.8))) * owner.userData.cur; });
    lakes.forEach((l, i) => { l.material.opacity = .85 + .1 * Math.sin(clock * 1.2 + i); });
    plumes.forEach(p => {
      const a = act[p.tech] || 0, N = p.sp.length;
      p.sp.forEach((s, i) => { const t = ((clock * .16 + i / N + p.ph) % 1); s.position.set(p.drift * t * 3 + Math.sin(t * 6 + i) * .01, t * p.rise, 0); const sz = p.size * (.5 + t * 1.6); s.scale.set(sz, sz, 1); s.material.opacity = Math.min(1, a * 1.5) * (1 - t) * .55 * Math.min(1, t * 6) * (p.owner.userData.cur === undefined ? 1 : p.owner.userData.cur); });
    });
    const dem = cfg.dem && cfg.dem[st.year] ? cfg.dem[st.year].hora[st.hour] / demMax : .6;
    act.cons += (dem - act.cons) * Math.min(1, dt * 1.4);
    cityMat.emissiveIntensity += ((.12 + dem * .9) - cityMat.emissiveIntensity) * Math.min(1, dt * 1.2);
    plantObj.forEach(o => { const d = o.userData; if (Math.abs(d.cur - d.dim) > .005) { d.cur += (d.dim - d.cur) * Math.min(1, dt * 5); setOpacity(o, d.cur); } });
  }
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(.05, (now - last) / 1000); last = now;
    if (!visible || document.hidden || !resize()) return;
    clock += dt;
    if (st.play) { hourT += dt; if (hourT > HOURSEC) { hourT = 0; st.hour = (st.hour + 1) % 24; ui.hour.value = st.hour; readout(); } }
    animate(dt); spawn(dt); stepParticles(dt);
    points.visible = st.flow; placeCam(dt); renderer.render(scene, camera); placeLabels(canvas.clientWidth, canvas.clientHeight);
  }
  readout(); applyLayers(); resize(); lerpCam(1); placeCam();
  { const m0 = mixAt(st.hour), hi = Math.max(.001, maxMW); act.solar = m0.solar / hi; act.eolica = m0.eolica / hi; act.hidraulica = techMW(m0, 'hidraulica') / hi; act.nuclear = m0.nuclear / hi; act.gas = m0.gas / hi; }
  for (let i = 0; i < 400; i++) { spawn(1 / 20); stepParticles(1 / 20); }       // arranca con la red ya en marcha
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
