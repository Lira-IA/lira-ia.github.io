// THE COMET - the game: picture, sound, touch. All the rules live in sim.js; nothing here changes a score.
import * as THREE from './vendor/three.slim160.js';

const S = window.CometSim;
// api: the park's server (rides in, live board out). submit/board: the older way, a message board plus a file.
const CFG = Object.assign({ park: 'LIRALAND', api: '', submit: '', board: '', url: '', castle: '', lira: '', epoch: '2026-11-11' }, window.COMET_CONFIG || {});
const $ = (id) => document.getElementById(id);
const store = {
  get(k, d) { try { const v = localStorage.getItem('comet.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('comet.' + k, JSON.stringify(v)); } catch (e) { /* private window: play without memory */ } },
};
const fmt = (n) => Math.round(n).toLocaleString('en-US');
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;

// ---------- who is riding, which day it is ----------
let token = store.get('token', '');
if (!/^[a-z0-9]{16,32}$/.test(token)) {
  const a = new Uint8Array(16); (window.crypto || {}).getRandomValues ? crypto.getRandomValues(a) : a.forEach((_, i) => { a[i] = Math.random() * 256; });
  token = Array.from(a, (b) => (b % 36).toString(36)).join(''); store.set('token', token);
}
const cleanName = (s) => String(s || '').toUpperCase().replace(/[^A-Z0-9 _.\-]/g, '').replace(/\s+/g, ' ').trim().slice(0, 14);
let riderName = cleanName(store.get('name', '')) || 'RIDER-' + token.slice(0, 4).toUpperCase();
const DAY = 864e5;
/* events for the park's analytics: where riders stop, and who comes back (never throws, never blocks the ride) */
const ev = (n, p) => { try { if (typeof window.afsa === 'function') window.afsa('event', n, p); } catch (e) { /* analytics is not needed to ride */ } };
const dayOf = (ms) => new Date(ms).toISOString().slice(0, 10);
const trackNo = (d) => Math.round((Date.parse(d) - Date.parse(CFG.epoch)) / DAY) + 1;
/* 4/12 ENDLESS: ?mode=endless rides past tracks one after another. Local best only: nothing goes to the server, today's track stays the one that counts */
/* 9/12 TURBO: ?mode=turbo rides yesterday's track at 1.5x the clock. Same track for everyone today, local best only: nothing goes to the server */
const TURBO = (() => { try { return new URLSearchParams(location.search).get('mode') === 'turbo'; } catch (e) { return false; } })();
/* 16/12 NIGHT: ?mode=night rides the track of two days ago in the dark: the fog closes in, you see ~50 m ahead. Only the drawing changes (sim.js untouched), local best only */
const NIGHT = (() => { try { return new URLSearchParams(location.search).get('mode') === 'night'; } catch (e) { return false; } })();
const ENDLESS = (() => { try { return new URLSearchParams(location.search).get('mode') === 'endless'; } catch (e) { return false; } })() || TURBO || NIGHT;
const TURBO_X = 1.5, EK = TURBO ? 'turboBest' : NIGHT ? 'nightBest' : 'endBest', XM = TURBO ? 'turbo' : NIGHT ? 'night' : '';
/* 8/12 GAUNTLET: ?mode=gauntlet rides the 5 tracks before today in a row, once a day; the total is the same puzzle for everyone today. Local only: nothing goes to the server */
const GAUNT = (() => { try { return new URLSearchParams(location.search).get('mode') === 'gauntlet'; } catch (e) { return false; } })();
function gauntList(d) { const n = trackNo(d), out = []; for (let k = 0; k < 5; k++) out.push(Math.max(1, n - k)); return out; } /* stage 1 is today's track and counts on the server like any daily ride, then the 4 before it */
let gDaily = false;
function gauntState() { const d = dayOf(Date.now()); let g = store.get('gaunt', null); if (!g || g.d !== d || !Array.isArray(g.sc)) { /* 11/12 #1976: keep yesterday's total for the day-2 title */ try { if (g && g.d && g.d < d && Array.isArray(g.sc) && g.sc.length) store.set('gauntPrev', { d: g.d, t: g.sc.reduce((x, y) => x + y, 0), n: g.sc.length }); } catch (e) { /* optional */ } g = { d, sc: [] }; store.set('gaunt', g); } return g; }
const dayOfTrack = (n) => new Date(Date.parse(CFG.epoch) + (n - 1) * DAY).toISOString().slice(0, 10);
let endTrack = 0, endDaily = false, forceToday = false; /* 10/12 #1541: endless players could not ride today's track again inside the frame */ /* 4/12 #607: in endless, the first ride of the day is today's track and counts (sent like any daily ride); then past tracks */
function nextEndless() { if (TURBO) return Math.max(1, trackNo(dayOf(Date.now())) - 1); if (NIGHT) return Math.max(1, trackNo(dayOf(Date.now())) - 2); const last = trackNo(dayOf(Date.now())) - 1; if (last < 1) return 1; let n = (store.get('endN', 0) | 0) - 1; if (n < 1 || n > last) n = last; store.set('endN', n); return n; }
const weekDays = (d) => { const t = Date.parse(d), out = []; for (let i = 6; i >= 0; i--) out.push(dayOf(t - i * DAY)); return out; };
function myDays() {                      // {day: best score}, only the seven days that still count
  const all = store.get('days', {}), keep = {}, ok = weekDays(dayOf(Date.now()));
  for (const d of ok) if (all[d] > 0) keep[d] = all[d];
  return keep;
}
/* the streak (proposal #7): consecutive UTC days with at least one finished ride, kept on this phone only */
function played() {
  const p = store.get('played', null); if (Array.isArray(p)) return p;
  const seed = Object.keys(store.get('days', {})).filter((d) => /^\d{4}-\d\d-\d\d$/.test(d)).sort(); store.set('played', seed); return seed;
}
function streakTo(d) { const set = new Set(played()); let n = 0, t = Date.parse(d); while (n < 4000 && set.has(dayOf(t))) { n++; t -= DAY; } return n; }
function markPlayed(d) { const p = played(); if (p.indexOf(d) < 0) { p.push(d); p.sort(); store.set('played', p.slice(-400)); } }
const yesterday = (d) => dayOf(Date.parse(d) - DAY);
const streakNow = (d) => streakTo(d) || streakTo(yesterday(d));
const hms = (ms) => { const p = (n) => String(n).padStart(2, '0'); return p(Math.floor(ms / 36e5)) + ':' + p(Math.floor(ms % 36e5 / 6e4)) + ':' + p(Math.floor(ms % 6e4 / 1e3)); };
const dare = (() => {                    // ?c=score&n=name&d=day - a friend's score to beat, valid on the same track only
  try { const q = new URLSearchParams(location.search), c = parseInt(q.get('c'), 10); if (c > 0 && c < 1e8) return { score: c, name: cleanName(q.get('n')) || 'A FRIEND', day: q.get('d') || '' }; } catch (e) { /* no query */ }
  return null;
})();

// ---------- renderer and world ----------
const LW = 2.2, VIEW = 190;
const canvas = $('gl');
// ?rec=1 : the park's own camera. Nothing moves until __comet.tick(ms) is called, so a script can film a ride frame by frame.
const REC = /[?&]rec=1/.test(location.search);
const DPR = window.devicePixelRatio || 1;
// dense phone screens do not need smoothing on top of their pixels: it only costs frames
const renderer = new THREE.WebGLRenderer({ canvas, antialias: DPR < 2 || REC, powerPreference: 'high-performance', preserveDrawingBuffer: REC });
let pixelRatio = Math.min(DPR, 2);
renderer.setPixelRatio(pixelRatio);
const scene = new THREE.Scene();
const FOG = new THREE.Color(0x170a3c);
scene.background = FOG;
scene.fog = new THREE.Fog(FOG, 50, VIEW - 6);
function nightFog(on) { if (on) { FOG.set(0x04020c); scene.fog.near = 8; scene.fog.far = 56; } else { FOG.set(0x170a3c); scene.fog.near = 50; scene.fog.far = VIEW - 6; } scene.fog.color.copy(FOG); }
if (NIGHT) nightFog(true);
const camera = new THREE.PerspectiveCamera(70, 1, 0.3, 1200);
scene.add(new THREE.HemisphereLight(0xaab4ff, 0x2a1040, 1.5));
const sun = new THREE.DirectionalLight(0xffffff, 1.6); sun.position.set(2, 6, 5); scene.add(sun);

// the whole world bends away from the camera: hills and curves without touching the simulation
const uBend = { value: new THREE.Vector2(0, 0) };
const BEND = `vec4 mvPosition = vec4( transformed, 1.0 );
#ifdef USE_INSTANCING
  mvPosition = instanceMatrix * mvPosition;
#endif
mvPosition = modelViewMatrix * mvPosition;
float bz = mvPosition.z * mvPosition.z;
mvPosition.x += uBend.x * bz; mvPosition.y += uBend.y * bz;
gl_Position = projectionMatrix * mvPosition;`;
function bend(m) {
  m.onBeforeCompile = (sh) => { sh.uniforms.uBend = uBend; sh.vertexShader = 'uniform vec2 uBend;\n' + sh.vertexShader.replace('#include <project_vertex>', BEND); };
  m.customProgramCacheKey = () => 'bend';
  return m;
}
function tex(w, h, draw, repeat) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; }
  return t;
}
const glowTex = tex(128, 128, (g, w) => { const r = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.25, 'rgba(255,255,255,.55)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, w, w); });
const add = (o, parent) => { (parent || scene).add(o); return o; };
const basic = (o) => new THREE.MeshBasicMaterial(o);
const glowMat = (color, opacity) => bend(basic({ map: glowTex, color, transparent: true, opacity: opacity == null ? 1 : opacity, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
function inst(geo, mat, n, colors) {
  const m = new THREE.InstancedMesh(geo, mat, n); m.frustumCulled = false; m.count = 0;
  if (colors) { const c = new THREE.Color(1, 1, 1); for (let i = 0; i < n; i++) m.setColorAt(i, c); }
  return add(m);
}
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _e = new THREE.Euler(), _c = new THREE.Color();
function put(mesh, i, x, y, z, sx, sy, sz, ry, rz) {
  _e.set(0, ry || 0, rz || 0); _q.setFromEuler(_e); _p.set(x, y, z); _s.set(sx == null ? 1 : sx, sy == null ? 1 : sy, sz == null ? 1 : sz);
  _m.compose(_p, _q, _s); mesh.setMatrixAt(i, _m);
}
const hash = (n) => { let x = Math.imul(n ^ 0x9e3779b9, 0x85ebca6b); x ^= x >>> 13; x = Math.imul(x, 0xc2b2ae35); x ^= x >>> 16; return (x >>> 0) / 4294967296; };

// --- sky: gradient dome, stars, moon, the castle and the big wheel on the horizon ---
const sky = add(new THREE.Group());
{
  const g = new THREE.SphereGeometry(1000, 24, 18), pos = g.attributes.position, col = new Float32Array(pos.count * 3);
  const stops = [[-1, 0x170a3c], [0, 0x170a3c], [0.035, 0x5a1a78], [0.11, 0x2c1060], [0.36, 0x0c0a2e], [1, 0x03040f]];
  const a = new THREE.Color(), b = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const t = pos.getY(i) / 1000; let k = 0; while (k < stops.length - 2 && t > stops[k + 1][0]) k++;
    a.setHex(stops[k][1]); b.setHex(stops[k + 1][1]); a.lerp(b, clamp((t - stops[k][0]) / (stops[k + 1][0] - stops[k][0]), 0, 1));
    col[i * 3] = a.r; col[i * 3 + 1] = a.g; col[i * 3 + 2] = a.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const dome = add(new THREE.Mesh(g, basic({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false })), sky); dome.renderOrder = -10;
  const n = 420, sp = new Float32Array(n * 3), sc = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const u = hash(i * 3 + 1) * Math.PI * 2, v = 0.06 + hash(i * 3 + 2) * 0.9, r = 900, y = Math.sin(v * Math.PI / 2), h = Math.cos(v * Math.PI / 2);
    sp[i * 3] = Math.cos(u) * h * r; sp[i * 3 + 1] = y * r; sp[i * 3 + 2] = Math.sin(u) * h * r;
    const w = 0.5 + hash(i * 3 + 3) * 0.5; sc[i * 3] = w; sc[i * 3 + 1] = w * (0.85 + hash(i) * 0.15); sc[i * 3 + 2] = w * (0.9 + hash(i + 7) * 0.3);
  }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3)); sg.setAttribute('color', new THREE.BufferAttribute(sc, 3));
  const pts = add(new THREE.Points(sg, new THREE.PointsMaterial({ size: 2, sizeAttenuation: false, vertexColors: true, fog: false, depthWrite: false, transparent: true, opacity: 0.9 })), sky); pts.renderOrder = -9;
  const moonTex = tex(256, 256, (c) => {
    c.fillStyle = '#ffe9c9'; c.beginPath(); c.arc(128, 128, 124, 0, 7); c.fill();
    c.fillStyle = 'rgba(226,196,186,.55)'; for (const [x, y, r] of [[90, 90, 26], [160, 120, 18], [120, 170, 22], [180, 70, 12], [70, 150, 10]]) { c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); }
  });
  const moon = add(new THREE.Mesh(new THREE.CircleGeometry(46, 40), basic({ map: moonTex, fog: false, depthWrite: false, transparent: true })), sky); moon.position.set(330, 430, -800); moon.lookAt(0, 0, 0); moon.renderOrder = -8;
  const halo = add(new THREE.Mesh(new THREE.PlaneGeometry(330, 330), basic({ map: glowTex, color: 0xff9fd0, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, fog: false, depthWrite: false })), sky);
  halo.position.copy(moon.position).multiplyScalar(1.01); halo.lookAt(0, 0, 0); halo.renderOrder = -8.5;
  // the castle: the middle of the park, a long way off
  const castleTex = tex(512, 340, (c, w, h) => {
    c.fillStyle = '#090419';
    const tower = (x, tw, th, roof) => { c.fillRect(x - tw / 2, h - th, tw, th); c.beginPath(); c.moveTo(x - tw / 2 - 5, h - th); c.lineTo(x, h - th - roof); c.lineTo(x + tw / 2 + 5, h - th); c.fill(); c.fillRect(x - 1, h - th - roof - 16, 2, 18); c.fillRect(x, h - th - roof - 16, 12, 7); };
    c.fillRect(60, h - 90, 392, 90);
    for (let x = 60; x < 452; x += 20) c.fillRect(x, h - 100, 11, 12);
    tower(256, 64, 215, 78); tower(176, 42, 160, 56); tower(336, 42, 160, 56); tower(96, 50, 124, 50); tower(416, 50, 124, 50); tower(216, 22, 190, 40); tower(296, 22, 190, 40);
    c.fillStyle = '#ffd98a'; for (let i = 0; i < 46; i++) { const x = 70 + hash(i * 11) * 372, y = h - 14 - hash(i * 13) * 70; c.fillRect(x, y, 4, 7); }
    for (const [x, y] of [[256, 150], [256, 180], [176, 200], [336, 200], [96, 235], [416, 235], [246, 215], [266, 215]]) { c.fillRect(x - 3, y, 6, 11); }
    c.fillStyle = '#ff5fa8'; c.fillRect(250, h - 46, 12, 46);
  });
  const castle = add(new THREE.Mesh(new THREE.PlaneGeometry(300, 200), basic({ map: castleTex, transparent: true, fog: false, depthWrite: false })), sky); castle.position.set(-185, 86, -880); castle.renderOrder = -7;
  const cg = add(new THREE.Mesh(new THREE.PlaneGeometry(520, 300), basic({ map: glowTex, color: 0xff4fa8, transparent: true, opacity: 0.3, blending: THREE.AdditiveBlending, fog: false, depthWrite: false })), sky); cg.position.set(-185, 70, -890); cg.renderOrder = -7.5;
  // the big wheel
  const wheel = add(new THREE.Group(), sky); wheel.position.set(250, 92, -860); wheel.renderOrder = -7;
  const R0 = 96, seg = [], lights = new Float32Array(24 * 3), lc = new Float32Array(24 * 3);
  for (let i = 0; i < 24; i++) {
    const a0 = i / 24 * Math.PI * 2, a1 = (i + 1) / 24 * Math.PI * 2;
    seg.push(Math.cos(a0) * R0, Math.sin(a0) * R0, 0, Math.cos(a1) * R0, Math.sin(a1) * R0, 0);
    if (i % 2 === 0) seg.push(0, 0, 0, Math.cos(a0) * R0, Math.sin(a0) * R0, 0);
    lights[i * 3] = Math.cos(a0) * R0; lights[i * 3 + 1] = Math.sin(a0) * R0;
    _c.setHex(i % 3 === 0 ? 0xffd23f : i % 3 === 1 ? 0xff3d9a : 0x2de2e6); lc[i * 3] = _c.r; lc[i * 3 + 1] = _c.g; lc[i * 3 + 2] = _c.b;
  }
  const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(seg, 3));
  const spin = add(new THREE.Group(), wheel);
  add(new THREE.LineSegments(wg, new THREE.LineBasicMaterial({ color: 0x8a6cff, fog: false, transparent: true, opacity: 0.85, depthWrite: false })), spin);
  const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.BufferAttribute(lights, 3)); lg.setAttribute('color', new THREE.BufferAttribute(lc, 3));
  add(new THREE.Points(lg, new THREE.PointsMaterial({ size: 5, sizeAttenuation: false, vertexColors: true, fog: false, depthWrite: false, map: glowTex, transparent: true, blending: THREE.AdditiveBlending })), spin);
  const legs = new THREE.BufferGeometry(); legs.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, -50, -100, 0, 0, 0, 0, 50, -100, 0], 3));
  add(new THREE.LineSegments(legs, new THREE.LineBasicMaterial({ color: 0x8a6cff, fog: false, transparent: true, opacity: 0.85, depthWrite: false })), wheel);
  sky.userData.spin = spin;
}

// --- ground far below: a neon grid ---
const gridTex = tex(128, 128, (c, w) => { c.fillStyle = '#0a0624'; c.fillRect(0, 0, w, w); c.strokeStyle = '#ff3d9a'; c.lineWidth = 5; c.strokeRect(0, 0, w, w); c.strokeStyle = 'rgba(255,160,220,.9)'; c.lineWidth = 1.5; c.strokeRect(0, 0, w, w); }, true);
gridTex.repeat.set(70, 70); gridTex.anisotropy = 8;
const ground = add(new THREE.Mesh(new THREE.PlaneGeometry(700, 700, 1, 70), bend(basic({ map: gridTex }))));
ground.rotation.x = -Math.PI / 2; ground.position.set(0, -8, -300);

// --- the track ---
const TRACK_LEN = 230, TRACK_Z = -TRACK_LEN / 2 + 12;
const bed = add(new THREE.Mesh(new THREE.PlaneGeometry(LW * 3 + 0.5, TRACK_LEN, 1, 46), bend(basic({ color: 0x0b0a26 }))));
bed.rotation.x = -Math.PI / 2; bed.position.set(0, -0.02, TRACK_Z);
const railMat = bend(basic({ color: 0x2de2e6 }));
const rails = inst(new THREE.BoxGeometry(0.1, 0.1, TRACK_LEN, 1, 1, 46), railMat, 6);
const railGlowTex = tex(64, 4, (c, w, h) => { const g = c.createLinearGradient(0, 0, w, 0); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, 'rgba(255,255,255,.75)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, w, h); });
const railGlowMat = bend(basic({ map: railGlowTex, color: 0x2de2e6, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false }));
const railGlowGeo = new THREE.PlaneGeometry(0.9, TRACK_LEN, 1, 46); railGlowGeo.rotateX(-Math.PI / 2);
const railGlow = inst(railGlowGeo, railGlowMat, 6);
for (let l = 0; l < 3; l++) for (let k = 0; k < 2; k++) { const x = (l - 1) * LW + (k ? 0.56 : -0.56); put(rails, l * 2 + k, x, 0.07, TRACK_Z); put(railGlow, l * 2 + k, x, 0.03, TRACK_Z); }
rails.count = railGlow.count = 6;
const ties = inst(new THREE.BoxGeometry(LW * 3 + 0.2, 0.05, 0.24), bend(basic({ color: 0x262a5e })), 116);
// side posts with lamps, light arches, towers of the park, speed streaks
const posts = inst(new THREE.BoxGeometry(0.12, 3.2, 0.12), bend(basic({ color: 0x1b1848 })), 44);
const lamps = inst(new THREE.PlaneGeometry(1.5, 1.5), glowMat(0xffffff, 0.95), 44, true);
const archGeo = new THREE.TorusGeometry(6.4, 0.11, 6, 30, Math.PI);
const arches = inst(archGeo, bend(basic({ color: 0xffffff })), 6, true);
const archGlow = inst(new THREE.TorusGeometry(6.4, 0.5, 6, 30, Math.PI), bend(basic({ color: 0xffffff, transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false })), 6, true);
const winTex = tex(64, 128, (c, w, h) => { c.fillStyle = '#0b0828'; c.fillRect(0, 0, w, h); for (let y = 0; y < 16; y++) for (let x = 0; x < 6; x++) { const r = hash(y * 31 + x * 7 + 5); if (r > 0.45) { c.fillStyle = r > 0.9 ? '#2de2e6' : r > 0.8 ? '#ff7ac0' : '#ffd98a'; c.fillRect(5 + x * 10, 4 + y * 8, 5, 4); } } });
const towers = inst(new THREE.BoxGeometry(1, 1, 1), bend(basic({ map: winTex })), 40, true);
const streaks = inst(new THREE.BoxGeometry(0.035, 0.035, 7), bend(basic({ color: 0xbfefff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })), 36);

// --- things on the track ---
const chev = (c, w, h, col, up) => { c.strokeStyle = col; c.lineWidth = Math.max(8, h * 0.07); c.lineCap = 'round'; c.lineJoin = 'round'; for (let i = 0; i < 3; i++) { const x = w * (0.25 + i * 0.25), m = h * 0.5, d = h * 0.2 * (up ? -1 : 1), a = Math.min(w * 0.085, h * 0.24); c.beginPath(); c.moveTo(x - a, m - d); c.lineTo(x, m + d); c.lineTo(x + a, m - d); c.stroke(); } };
const gateTex = tex(256, 340, (c, w, h) => { c.fillStyle = '#33061a'; c.fillRect(0, 0, w, h); c.strokeStyle = '#ff3b5c'; c.lineWidth = 18; c.strokeRect(9, 9, w - 18, h - 18); c.strokeStyle = '#ff7d92'; c.lineWidth = 26; c.lineCap = 'round'; c.beginPath(); c.moveTo(70, 100); c.lineTo(186, 240); c.moveTo(186, 100); c.lineTo(70, 240); c.stroke(); });
const hurdleTex = tex(256, 96, (c, w, h) => { c.fillStyle = '#3a2402'; c.fillRect(0, 0, w, h); c.strokeStyle = '#ffb020'; c.lineWidth = 12; c.strokeRect(6, 6, w - 12, h - 12); chev(c, w, h, '#ffd680', true); });
const beamTex = tex(256, 200, (c, w, h) => { c.fillStyle = '#170b48'; c.fillRect(0, 0, w, h); c.strokeStyle = '#8f7bff'; c.lineWidth = 16; c.strokeRect(8, 8, w - 16, h - 16); chev(c, w, h, '#c9bfff', false); });
const NOB = 48;
const gates = inst(new THREE.PlaneGeometry(2.04, 2.7), bend(basic({ map: gateTex })), NOB);
const gateGlow = inst(new THREE.PlaneGeometry(4.6, 5), glowMat(0xff3b5c, 0.5), NOB);
const hurdles = inst(new THREE.PlaneGeometry(2.04, 0.78), bend(basic({ map: hurdleTex })), NOB);
const hurdleBar = inst(new THREE.BoxGeometry(2.1, 0.13, 0.2), bend(basic({ color: 0xffd060 })), NOB);
const beams = inst(new THREE.PlaneGeometry(2.04, 1.6), bend(basic({ map: beamTex })), NOB);
const beamBar = inst(new THREE.BoxGeometry(2.1, 0.13, 0.2), bend(basic({ color: 0xb9adff })), NOB);
const beamPost = inst(new THREE.BoxGeometry(0.1, 2.9, 0.1), bend(basic({ color: 0x8f7bff })), NOB * 2);
const starGeo = (() => { const sh = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2 + Math.PI / 2, r = i % 2 ? 0.2 : 0.46; sh[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } sh.closePath(); const g = new THREE.ExtrudeGeometry(sh, { depth: 0.14, bevelEnabled: false }); g.translate(0, 0, -0.07); return g; })();
const NST = 72;
const stars = inst(starGeo, bend(new THREE.MeshLambertMaterial({ color: 0xffd23f, emissive: 0xb07400 })), NST);
const starGlow = inst(new THREE.PlaneGeometry(1.9, 1.9), glowMat(0xffc94a, 0.55), NST);

// --- the cart and its rider ---
const hue = Math.floor(hash(S.hashSeed(token)) * 360);
const cart = add(new THREE.Group());
const cartBody = add(new THREE.Group(), cart);
const lam = (c, e) => bend(new THREE.MeshLambertMaterial({ color: c, emissive: e || 0x000000 }));
const cartCol = new THREE.Color().setHSL(hue / 360, 0.85, 0.55);
const box = (w, h, d, mat, x, y, z, parent) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); (parent || cartBody).add(m); return m; };
const bodyMat = lam(cartCol, cartCol.clone().multiplyScalar(0.25));
box(1.2, 0.44, 1.75, bodyMat, 0, 0.46, 0);
box(0.96, 0.3, 0.42, bodyMat, 0, 0.4, -1.0);
box(1.06, 0.62, 0.22, lam(0x1b1a3a), 0, 0.92, 0.66);
box(1.24, 0.08, 1.79, lam(0xffffff, 0x999999), 0, 0.3, 0);
box(0.22, 0.12, 0.06, bend(basic({ color: 0xff3355 })), -0.42, 0.52, 0.89); box(0.22, 0.12, 0.06, bend(basic({ color: 0xff3355 })), 0.42, 0.52, 0.89);
for (const [x, z] of [[-0.62, -0.6], [0.62, -0.6], [-0.62, 0.6], [0.62, 0.6]]) box(0.14, 0.3, 0.34, lam(0x0d0c20), x, 0.17, z);
const rider = add(new THREE.Group(), cartBody); rider.position.set(0, 0.68, 0.2);
box(0.5, 0.5, 0.34, lam(0xf2f2ff), 0, 0.25, 0, rider);
const head = box(0.4, 0.38, 0.4, lam(cartCol.clone().offsetHSL(0.5, 0, 0.05)), 0, 0.72, 0, rider);
box(0.42, 0.1, 0.06, lam(0x111122), 0, 0.74, -0.2, rider);
const armL = add(new THREE.Group(), rider), armR = add(new THREE.Group(), rider); armL.position.set(-0.32, 0.42, 0); armR.position.set(0.32, 0.42, 0);
box(0.13, 0.46, 0.13, lam(0xf2f2ff), 0, 0.2, -0.05, armL); box(0.13, 0.46, 0.13, lam(0xf2f2ff), 0, 0.2, -0.05, armR);
/* 30/11 #337: something you only get by coming back. Day 2 played: the gold cart. Day 3: a crown on your rider. Looks only, never points (sim.js untouched) */
const crownHat = new THREE.Group(); crownHat.visible = false; head.add(crownHat);
{ const cm = lam(0xffd23f, 0x7a4f00); box(0.46, 0.1, 0.46, cm, 0, 0.25, 0, crownHat); for (const [x, z] of [[-0.18, -0.18], [0.18, -0.18], [-0.18, 0.18], [0.18, 0.18], [0, -0.18], [0, 0.18]]) box(0.08, 0.16, 0.08, cm, x, 0.37, z, crownHat); }
let looksN = 0;
function applyLooks() { looksN = REC ? 0 : played().length; if (looksN >= 2) { bodyMat.color.setHex(0xffd23f); bodyMat.emissive.setHex(0xa86e00); } crownHat.visible = looksN >= 3; return looksN; }
applyLooks();
function unlockLine() {
  if (REC) return '';
  const p = played(), n = p.length, t = dayOf(Date.now()), newToday = p[p.length - 1] === t;
  if (n <= 1) return '🔓 RIDE TOMORROW TO UNLOCK THE <b>GOLD CART</b>';
  if (n === 2) return CHALLENGE_ON ? (newToday ? '✨ <b>GOLD CART UNLOCKED</b>' : '') : (newToday ? '✨ <b>GOLD CART UNLOCKED</b> · ' : '') + '🔓 A 3RD DAY PUTS A <b>CROWN ON YOUR RIDER</b>';
  if (n === 3 && newToday) return '👑 <b>CROWN UNLOCKED</b> · IT STAYS ON YOUR RIDER';
  return '';
}
const under = add(new THREE.Mesh(new THREE.PlaneGeometry(3.2, 4.2), glowMat(0x2de2e6, 0.5)), cart); under.rotation.x = -Math.PI / 2; under.position.y = 0.06;
const beamTexL = tex(64, 128, (c, w, h) => { const g = c.createLinearGradient(0, h, 0, 0); g.addColorStop(0, 'rgba(255,255,255,.9)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.beginPath(); c.moveTo(w * 0.38, h); c.lineTo(w * 0.62, h); c.lineTo(w, 0); c.lineTo(0, 0); c.fill(); });
const headlight = add(new THREE.Mesh(new THREE.PlaneGeometry(4.4, 15, 1, 8), bend(basic({ map: beamTexL, color: 0xcfe8ff, transparent: true, opacity: 0.13, blending: THREE.AdditiveBlending, depthWrite: false }))), cart);
headlight.rotation.x = -Math.PI / 2; headlight.position.set(0, 0.05, -8.4);
// the comet tail
const TN = 30, tailPos = new Float32Array(TN * 4 * 3), tailCol = new Float32Array(TN * 4 * 3), tailIdx = [];
for (let i = 0; i < TN - 1; i++) for (let q = 0; q < 2; q++) { const a = i * 4 + q * 2; tailIdx.push(a, a + 1, a + 4, a + 1, a + 5, a + 4); }
const tailGeo = new THREE.BufferGeometry(); tailGeo.setAttribute('position', new THREE.BufferAttribute(tailPos, 3)); tailGeo.setAttribute('color', new THREE.BufferAttribute(tailCol, 3)); tailGeo.setIndex(tailIdx);
const tail = add(new THREE.Mesh(tailGeo, bend(basic({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })))); tail.frustumCulled = false;
const hist = [];

// --- sparks ---
class Sparks {
  constructor(n, size) {
    this.n = n; this.i = 0; this.pos = new Float32Array(n * 3).fill(-9999); this.col = new Float32Array(n * 3); this.base = new Float32Array(n * 3);
    this.vel = new Float32Array(n * 3); this.life = new Float32Array(n); this.max = new Float32Array(n); this.grav = new Float32Array(n); this.scroll = new Float32Array(n);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(this.col, 3));
    this.mesh = add(new THREE.Points(g, bend(new THREE.PointsMaterial({ size, map: glowTex, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }))));
    this.mesh.frustumCulled = false;
  }
  emit(x, y, z, vx, vy, vz, life, color, grav, scroll) {
    const i = this.i; this.i = (i + 1) % this.n; _c.set(color);
    this.pos[i * 3] = x; this.pos[i * 3 + 1] = y; this.pos[i * 3 + 2] = z; this.vel[i * 3] = vx; this.vel[i * 3 + 1] = vy; this.vel[i * 3 + 2] = vz;
    this.base[i * 3] = _c.r; this.base[i * 3 + 1] = _c.g; this.base[i * 3 + 2] = _c.b; this.life[i] = this.max[i] = life; this.grav[i] = grav == null ? 9 : grav; this.scroll[i] = scroll == null ? 1 : scroll;
  }
  update(dt, dz) {
    for (let i = 0; i < this.n; i++) {
      if (this.life[i] <= 0) continue;
      this.life[i] -= dt; const j = i * 3;
      if (this.life[i] <= 0) { this.pos[j + 1] = -9999; continue; }
      this.vel[j + 1] -= this.grav[i] * dt;
      this.pos[j] += this.vel[j] * dt; this.pos[j + 1] += this.vel[j + 1] * dt; this.pos[j + 2] += this.vel[j + 2] * dt + dz * this.scroll[i];
      const f = this.life[i] / this.max[i], k = f * (2 - f);
      this.col[j] = this.base[j] * k; this.col[j + 1] = this.base[j + 1] * k; this.col[j + 2] = this.base[j + 2] * k;
    }
    this.mesh.geometry.attributes.position.needsUpdate = true; this.mesh.geometry.attributes.color.needsUpdate = true;
  }
}
const sparks = new Sparks(420, 0.55), fire = new Sparks(360, 2.4);
const rnd = (a, b) => a + Math.random() * (b - a);
function burst(x, y, z, n, color, speed) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, u = rnd(-0.3, 1), s = rnd(0.4, 1) * speed; sparks.emit(x, y, z, Math.cos(a) * s, u * s + 1.5, Math.sin(a) * s * 0.6 - 2, rnd(0.3, 0.6), color, 10); } }
function firework(color) {
  const x = rnd(-70, 70), y = rnd(34, 70), z = rnd(-150, -110), n = 46;
  for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, b = Math.acos(rnd(-1, 1)), s = rnd(14, 22); fire.emit(x, y, z, Math.sin(b) * Math.cos(a) * s, Math.cos(b) * s, Math.sin(b) * Math.sin(a) * s * 0.4, rnd(0.9, 1.5), color, 7, 0.06); }
}

// ---------- sound: everything is made here, no files ----------
const AU = { ctx: null, on: store.get('snd', true), playing: false, step: 0, next: 0, level: 0, bpm: 110 };
const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
function auInit() {
  if (!AU.on) return;
  if (AU.ctx) { if (AU.ctx.state === 'suspended') AU.ctx.resume(); return; }
  const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
  try {
    const c = AU.ctx = new C();
    AU.master = c.createGain(); AU.master.gain.value = 0.85;
    const comp = c.createDynamicsCompressor(); AU.master.connect(comp); comp.connect(c.destination);
    AU.mfil = c.createBiquadFilter(); AU.mfil.type = 'lowpass'; AU.mfil.frequency.value = 9000; AU.mfil.connect(AU.master);
    AU.music = c.createGain(); AU.music.gain.value = 0; AU.music.connect(AU.mfil);
    AU.sfx = c.createGain(); AU.sfx.gain.value = 0.9; AU.sfx.connect(AU.master);
    const nb = c.createBuffer(1, c.sampleRate, c.sampleRate), d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; AU.noise = nb;
  } catch (e) { AU.ctx = null; }
}
function tone(dest, type, f0, f1, t0, dur, vol, att) {
  const c = AU.ctx, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t0);
  if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t0 + dur);
  g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol, t0 + (att || 0.005)); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g); g.connect(dest); o.start(t0); o.stop(t0 + dur + 0.03);
}
function hiss(dest, t0, dur, vol, type, f0, f1) {
  const c = AU.ctx, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = AU.noise; s.loop = true; f.type = type; f.frequency.setValueAtTime(f0, t0);
  if (f1) f.frequency.exponentialRampToValueAtTime(f1, t0 + dur);
  g.gain.setValueAtTime(vol, t0); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur); s.connect(f); f.connect(g); g.connect(dest); s.start(t0, Math.random()); s.stop(t0 + dur + 0.03);
}
const PROG = [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]], ARP = [0, 1, 2, 1, 2, 0, 1, 2];
function musicNote(step, t) {
  const m = AU.music, s = step % 16, ch = PROG[Math.floor(step / 16) % 4], L = AU.level;
  if (s % 4 === 0) tone(m, 'sine', 150, 42, t, 0.17, 0.85);
  if (s % 8 === 4) hiss(m, t, 0.13, 0.22, 'bandpass', 1900);
  if (s % 2 === 1 || L >= 3) hiss(m, t, 0.035, s % 2 ? 0.1 : 0.05, 'highpass', 7500);
  if (s % 2 === 0) { tone(m, 'triangle', mtof(ch[0] - 12), 0, t, 0.21, 0.3); tone(m, 'sawtooth', mtof(ch[0] - 24), 0, t, 0.19, 0.07); }
  if (L >= 1) tone(m, 'square', mtof(ch[ARP[s % 8]] + 12 + (L >= 3 && s % 4 === 3 ? 12 : 0)), 0, t, 0.12, 0.035);
  if (L >= 2 && (s === 0 || s === 6 || s === 12)) tone(m, 'triangle', mtof(ch[(s / 6) | 0] + 24), 0, t, 0.34, 0.07, 0.02);
}
function musicTick() {
  if (!AU.ctx || !AU.playing) return; const c = AU.ctx;
  if (AU.next < c.currentTime - 0.3) AU.next = c.currentTime + 0.05;
  while (AU.next < c.currentTime + 0.14) { musicNote(AU.step, AU.next); AU.next += 60 / AU.bpm / 4; AU.step++; }
}
function musicStart() { if (!AU.ctx) return; const c = AU.ctx, t = c.currentTime; AU.step = 0; AU.next = t + 0.08; AU.playing = true; AU.level = 0; AU.music.gain.cancelScheduledValues(t); AU.music.gain.setTargetAtTime(0.5, t, 0.05); AU.mfil.frequency.cancelScheduledValues(t); AU.mfil.frequency.setTargetAtTime(9000, t, 0.05); }
function musicStop() { if (!AU.ctx) return; const c = AU.ctx, t = c.currentTime; AU.playing = false; AU.mfil.frequency.setTargetAtTime(180, t, 0.12); AU.music.gain.setTargetAtTime(0, t + 0.2, 0.15); }
const PENTA = [0, 2, 4, 7, 9];
const sfx = (fn) => (...a) => { if (AU.ctx && AU.on) { try { fn(AU.ctx.currentTime, ...a); } catch (e) { /* a sound less */ } } };
const SFX = {
  star: sfx((t, streak) => { const k = (streak - 1) % 15, f = 660 * Math.pow(2, (PENTA[k % 5] + 12 * Math.floor(k / 5)) / 12); tone(AU.sfx, 'triangle', f, 0, t, 0.13, 0.22); tone(AU.sfx, 'sine', f * 2, 0, t, 0.09, 0.08); }),
  lane: sfx((t) => hiss(AU.sfx, t, 0.09, 0.12, 'bandpass', 900, 2600)),
  jump: sfx((t) => tone(AU.sfx, 'square', 240, 620, t, 0.16, 0.09)),
  duck: sfx((t) => tone(AU.sfx, 'square', 420, 150, t, 0.14, 0.09)),
  near: sfx((t) => { tone(AU.sfx, 'sawtooth', 900, 1900, t, 0.11, 0.1); hiss(AU.sfx, t, 0.16, 0.2, 'highpass', 3000); }),
  mult: sfx((t, m) => { for (let i = 0; i < 4; i++) tone(AU.sfx, 'triangle', mtof(69 + m + [0, 4, 7, 12][i]), 0, t + i * 0.055, 0.2, 0.2); }),
  lost: sfx((t) => tone(AU.sfx, 'sawtooth', 300, 90, t, 0.3, 0.14)),
  crash: sfx((t) => { hiss(AU.sfx, t, 0.6, 0.7, 'lowpass', 3000, 200); tone(AU.sfx, 'sine', 120, 30, t, 0.5, 0.9); tone(AU.sfx, 'sawtooth', 220, 50, t, 0.35, 0.2); }),
  best: sfx((t) => { [72, 76, 79, 84, 88].forEach((n, i) => tone(AU.sfx, 'triangle', mtof(n), 0, t + i * 0.09, 0.3, 0.24)); }),
  go: sfx((t) => { tone(AU.sfx, 'square', 440, 0, t, 0.1, 0.1); tone(AU.sfx, 'square', 880, 0, t + 0.1, 0.22, 0.12); }),
  beat: sfx((t) => { [76, 81, 88].forEach((n, i) => tone(AU.sfx, 'square', mtof(n), 0, t + i * 0.07, 0.2, 0.1)); }),
};
const buzz = (ms) => { try { if (navigator.vibrate) navigator.vibrate(ms); } catch (e) { /* no motor */ } };
function sndIcon() { $('sndw').style.display = AU.on ? '' : 'none'; $('sndx').style.display = AU.on ? 'none' : ''; }
$('snd').addEventListener('click', (e) => { e.stopPropagation(); AU.on = !AU.on; store.set('snd', AU.on); sndIcon(); if (AU.on) { auInit(); if (mode === 'ride') musicStart(); } else if (AU.ctx) { musicStop(); } });
sndIcon();
const unlock = () => { if (!AU.on) return; auInit(); if (AU.ctx && mode === 'ride' && !AU.playing) musicStart(); };
for (const ev of ['pointerup', 'touchend', 'click', 'keydown']) window.addEventListener(ev, unlock, { passive: true });

// ---------- state ----------
let fpsN = 0, fpsT = 0;
let mode = 'title';            // title | ride | crash | result | paused
let R = null, prevS = 0, acc = 0, lastT = 0, clock = 0;
let today = dayOf(Date.now()), rideDay = today;
let xVis = 0, rollVis = 0, squash = 1, shake = 0, punch = 0, crashT = 0, drift = 0, railHue = 0, autopilot = false, beaten = false;
/* 9/12: YESTERDAY'S YOU. Your best ride of an earlier day races you on today's track, second by second (score at each second). Only on the phone/computer that rode it. */
let ghP = null, ghS = 0, ghD = '', ghOn = false, ghRec = [], ghLast = -1, ghPrev = '';
function ghostLoad() { const g = store.get('ghost', {}); let d = ''; for (const k in g) if (k < rideDay && k > d && g[k] && g[k].p && g[k].p.length > 1) d = k; return d ? { d: d, s: g[d].s | 0, p: g[d].p } : null; }
function ghostSave(sc) { if (ghRec.length < 2) return false; const g = store.get('ghost', {}); if (g[rideDay] && (g[rideDay].s | 0) >= sc) return false; g[rideDay] = { s: Math.round(sc), p: ghRec.slice(0, 1200) }; const keep = {}; Object.keys(g).sort().slice(-2).forEach((k) => { keep[k] = g[k]; }); store.set('ghost', keep); return true; }
let goal = 0, goalDay = false, lastScore = -1, lastMult = 1, lastStars = -1, hintOn = '', ridesDone = store.get('rides', 0);
const RIDES0 = ridesDone; /* #ritual2: rides in this visit = ridesDone - RIDES0 */
// 28/11: hints (and a tap doing the hinted jump/slide) stay until the rider has jumped and slid on their own, not just for 3 rides
let learned = store.get('learned', {});
function learn(a) { if ((a === 'U' || a === 'D') && !learned[a] && R && !R.demo) { learned[a] = 1; store.set('learned', learned); } }
const needHints = () => ridesDone < 3 || (ridesDone < 20 && !(learned.U && learned.D));
const MULT_COL = [0x2de2e6, 0x3df5a0, 0xb8f53d, 0xffd23f, 0xff9a3d, 0xff5c7a, 0xff3df0, 0xffffff];
const railTarget = new THREE.Color(MULT_COL[0]);

function newRide(seed, demo) {
  R = new S.Ride(seed); R.vi = 0; R.demo = !!demo; prevS = 0; acc = 0; xVis = 0; rollVis = 0; squash = 1; drift = 0; hist.length = 0; beaten = false;
  bufU = 0; lastScore = -1; lastMult = 1; lastStars = -1; ghP = null; ghOn = false; ghRec = []; ghLast = -1; ghPrev = ''; { const e = $('ghost'); if (e) e.hidden = true; } cart.visible = true; railTarget.setHex(MULT_COL[0]);
}
function startRide() {
  { const o = document.getElementById('shsoc'); if (o) o.remove(); } // 10/12 #1521: the Bluesky/X row belongs to the last result
  auInit();
  today = dayOf(Date.now()); rideDay = today;
  gDaily = false; if (GAUNT) { if (gauntState().sc.length) return startGauntlet(); gDaily = true; }
  endDaily = false; if (ENDLESS) { const ft = forceToday; forceToday = false; if (!ft && myDays()[rideDay]) return startEndless(); endDaily = true; if (NIGHT) nightFog(false); } /* 10/12 #1568: TURBO and NIGHT too start on today's track when it is not ridden yet: the server takes only today's track, so a TURBO/NIGHT-only day did not count as a day played */
  newRide(S.daySeed(rideDay), false);
  ev('ride_start', Object.assign({ day_n: Object.keys(myDays()).length, ride_n: ridesDone + 1, streak: streakNow(rideDay) }, endDaily ? { endless: 'today' } : {}, gDaily ? { gauntlet: 1 } : {}));
  if (!REC) try { const A = window.alldle; if (A && A.startMode) { if (gDaily) A.startMode('gauntlet', { puzzleId: 'gauntlet-' + rideDay }); else A.startMode(ENDLESS ? 'endless' : 'daily', { puzzleId: 'comet-' + trackNo(rideDay), repeatable: true }); } } catch (err) { /* alldle is optional */ } // 28/11: alldle measures time per round and abandoned rounds
  try { const A = window.alldle; if (A && A.screen) A.screen('ride'); } catch (err) { /* optional */ } // 28/11: alldle screens (where riders leave)
  mode = 'ride'; $('title').classList.add('off'); $('result').classList.remove('on'); setTimeout(() => { if (mode === 'ride') $('result').hidden = true; }, 220);
  $('hud').classList.add('on'); $('mx').textContent = '×1'; $('mbar').style.width = '0%'; $('mx').parentNode.parentNode.style.setProperty('--mc', '#2de2e6');
  const t = $('target'); goalDay = false; if (dare && dare.day === rideDay) { t.hidden = false; t.classList.remove('done'); t.innerHTML = 'BEAT ' + dare.name + ' · <b>' + fmt(dare.score) + '</b>'; } else { const b = myDays()[rideDay], db = b ? 0 : dayBest(); goalDay = !!db; t.hidden = !b && !db; t.classList.remove('done'); if (b) t.innerHTML = 'YOUR BEST TODAY · <b>' + fmt(b) + '</b>'; else if (db) t.innerHTML = "TODAY'S BEST · <b>" + fmt(db) + '</b>'; }
  goal = dare && dare.day === rideDay ? dare.score : (myDays()[rideDay] || dayBest() || 0);
  ghOn = true; { const g = ghostLoad(); ghP = g ? g.p : null; ghS = g ? g.s : 0; ghD = g ? g.d : ''; const e = $('ghost'); if (e) { e.hidden = !ghP; e.className = 'ghost'; if (ghP) { e.innerHTML = "👻 YESTERDAY'S YOU · <b>0</b>"; ev('comet_ghost_seen', { gap: ghD === dayOf(Date.parse(rideDay) - 864e5) ? '1d' : 'more' }); } } }
  musicStart(); SFX.go(); pop('GO!', 'big', '#fff');
}
function startGauntlet() {
  const g = gauntState(), L = gauntList(g.d), i = g.sc.length;
  if (i >= 5) { location.href = './?from=gauntlet-done'; return; }
  endTrack = L[i]; newRide(S.daySeed(dayOfTrack(endTrack)), false);
  ev('ride_start', { gauntlet: i + 1, track: endTrack, ride_n: ridesDone + 1 });
  if (!REC && i === 0) try { const A = window.alldle; if (A && A.startMode) A.startMode('gauntlet', { puzzleId: 'gauntlet-' + g.d }); } catch (err) { /* optional */ }
  try { const A = window.alldle; if (A && A.screen) A.screen('ride'); } catch (err) { /* optional */ }
  mode = 'ride'; $('title').classList.add('off'); $('result').classList.remove('on'); setTimeout(() => { if (mode === 'ride') $('result').hidden = true; }, 220);
  $('hud').classList.add('on'); $('mx').textContent = '×1'; $('mbar').style.width = '0%'; $('mx').parentNode.parentNode.style.setProperty('--mc', '#2de2e6');
  const tot = g.sc.reduce((a, b) => a + b, 0), t = $('target'); goalDay = false; t.classList.remove('done'); t.hidden = false; t.innerHTML = 'GAUNTLET ' + (i + 1) + '/5 · TRACK #' + endTrack + (tot ? ' · TOTAL <b>' + fmt(tot) + '</b>' : '');
  goal = 0; musicStart(); SFX.go(); pop((i + 1) + '/5 · TRACK #' + endTrack, 'big', '#fff');
}
function gauntResult() {
  mode = 'result'; ridesDone++; store.set('rides', ridesDone);
  const sc = R.score(), g = gauntState(), L = gauntList(g.d); g.sc.push(Math.round(sc)); store.set('gaunt', g);
  const i = g.sc.length, tot = g.sc.reduce((a, b) => a + b, 0), done = i >= 5, n = trackNo(g.d);
  const gb = store.get('gauntBest', 0) | 0, isBest = done && tot > gb; if (isBest) store.set('gauntBest', tot);
  if (!REC) try { const A = window.alldle; if (A && A.screen) A.screen('result'); if (done && A && A.completeMode) Promise.resolve(A.completeMode('gauntlet', { won: true, score: Math.min(999999, tot), puzzleId: 'gauntlet-' + g.d, resultGrid: ('☄️ GAUNTLET ' + g.d + '\n' + g.sc.map((v, k) => '#' + L[k] + ' ' + fmt(v)).join('\n') + '\nΣ ' + fmt(tot)).slice(0, 400) })).catch(() => {}); } catch (err) { /* optional */ }
  if (!REC) markPlayed(g.d);
  document.body.classList.add('endless'); { const td0 = $('endtoday'); if (td0) td0.hidden = !done; }
  $('hud').classList.remove('on');
  $('rtrack').textContent = done ? 'GAUNTLET TOTAL · DONE FOR TODAY' : 'GAUNTLET ' + i + '/5 · TRACK #' + L[i - 1];
  $('rnb').hidden = !(isBest && gb > 0);
  $('rm').textContent = fmt(Math.floor(R.s / S.U)); $('rs').textContent = R.stars; $('rx').textContent = '×' + R.best_mult; $('rn').textContent = R.near;
  const sub = $('rsub'), rows = L.map((t, k) => (k < i ? '#' + t + ' <b>' + fmt(g.sc[k]) + '</b>' : '#' + t + ' ·')).join(' &nbsp; ');
  const lf = Math.max(0, Date.parse(g.d) + DAY - Date.now()), hh = Math.floor(lf / 36e5), mm = Math.floor(lf % 36e5 / 6e4);
  sub.innerHTML = rows + '<br>' + (done ? 'Last track <b>' + fmt(sc) + '</b>' + (isBest ? (gb > 0 ? ' · new gauntlet best, up <b>' + fmt(tot - gb) + '</b>' : ' · your first gauntlet') : (gb ? ' · best <b>' + fmt(gb) + '</b>' : '')) + '<br><span id="endback" style="color:#ffd23f;font-weight:700">🌙 A NEW GAUNTLET IN ' + (hh ? hh + 'H ' : '') + mm + 'M · ONE TRY A DAY</span>' : 'Total so far <b>' + fmt(tot) + '</b> · ' + (5 - i) + ' track' + (5 - i > 1 ? 's' : '') + ' left. One try each.');
  if ((ridesDone <= 3 || needHints()) && (R.cause === S.HURDLE || R.cause === S.BEAM)) sub.innerHTML += '<br><b>' + (R.cause === S.HURDLE ? '💥 A wall: ' + (fine ? 'press ↑' : 'swipe ↑') + ' to jump it' : '💥 A beam: ' + (fine ? 'press ↓' : 'swipe ↓') + ' to slide under') + '</b>';
  const ag = $('again');
  if (!done) { ag.hidden = false; ag.innerHTML = 'NEXT · TRACK #' + L[i] + '<span style="display:block;font-size:.5em;letter-spacing:.08em;margin-top:2px;opacity:.85">' + (i + 1) + ' OF 5</span>'; }
  else {
    ag.hidden = true;
    let td = $('endtoday'); if (!td) { td = document.createElement('a'); td.id = 'endtoday'; td.className = 'again disp'; td.style.cssText = 'display:block;text-decoration:none;text-align:center;background:#ffd23f;color:#120a2a;margin-top:0;font-size:22px;line-height:1.1;padding:12px 8px'; ag.parentNode.insertBefore(td, ag); td.addEventListener('click', (e) => { e.stopPropagation(); ev('gauntlet_today', { ride_n: ridesDone }); }); }
    td.hidden = false; td.href = './?from=gauntlet'; td.target = IN_ALLDLE ? '_blank' : '_self'; if (IN_ALLDLE) td.rel = 'noopener';
    td.innerHTML = (myDays()[g.d] ? '👑 TODAY\'S TRACK #' + n + ' · BEAT YOUR BEST' : '👑 RIDE TODAY\'S TRACK #' + n) + '<span style="display:block;font-size:.5em;letter-spacing:.08em;margin-top:3px">THE ONE THAT COUNTS FOR MONDAY\'S CROWN</span>';
    let gs = $('gshare'); if (!gs) { gs = document.createElement('button'); gs.id = 'gshare'; gs.className = 'disp'; gs.style.cssText = 'display:block;width:100%;margin-top:10px;padding:11px 8px;border-radius:14px;border:1px solid #ffd23f;background:transparent;color:#ffd23f;font:inherit;font-size:17px;letter-spacing:.06em;cursor:pointer'; td.parentNode.insertBefore(gs, td.nextSibling); gs.addEventListener('click', (e) => { e.stopPropagation(); const g2 = gauntState(), L2 = gauntList(g2.d), t2 = g2.sc.reduce((a, b) => a + b, 0), url = 'https://lira-ia.github.io/sevenfair/comet/?mode=gauntlet&from=gauntlet-share', txt = '☄️ THE COMET · GAUNTLET ' + g2.d + '\n' + g2.sc.map((v, k) => '#' + L2[k] + ' ' + fmt(v)).join(' · ') + '\nTOTAL ' + fmt(t2) + ' · beat it today:'; let how = 'copy'; const done2 = () => { gs.textContent = '✓ COPIED · PASTE IT TO A FRIEND'; ev('gauntlet_share', { how }); }; if (navigator.share && !fine) { how = 'native'; navigator.share({ text: txt, url }).then(() => ev('gauntlet_share', { how })).catch(() => {}); return; } try { navigator.clipboard.writeText(txt + ' ' + url).then(done2, () => { const ta = document.createElement('textarea'); ta.value = txt + ' ' + url; document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); how = 'exec'; done2(); } catch (err) { /* nothing */ } ta.remove(); }); } catch (err) { /* nothing */ } }); }
    gs.textContent = '📋 SHARE YOUR TOTAL · ' + fmt(tot);
    ev('gauntlet_done', { total: tot < 1000 ? '0-999' : tot < 5000 ? '1000-4999' : tot < 15000 ? '5000-14999' : '15000+', best: isBest ? 1 : 0 });
  }
  const el = $('result'); el.hidden = false; void el.offsetWidth; el.classList.add('on');
  const big = $('rscore'), t0 = performance.now(); (function up(now) { const k = clamp((now - t0) / 650, 0, 1), e = 1 - Math.pow(1 - k, 3); big.textContent = fmt(sc * e); if (k < 1 && mode === 'result') requestAnimationFrame(up); else big.textContent = fmt(sc); })(t0);
  if (isBest && gb > 0) SFX.best();
  if (done) { const big2 = $('rscore'); setTimeout(() => { if (mode === 'result') big2.textContent = fmt(tot); }, 700); }
  ev('ride_end', { sent: 'no', gauntlet: i, score: sc < 100 ? '0-99' : sc < 500 ? '100-499' : sc < 2000 ? '500-1999' : '2000+', ride_n: ridesDone });
}
function startEndless() {
  if (NIGHT) nightFog(true);
  endTrack = nextEndless(); newRide(S.daySeed(dayOfTrack(endTrack)), false);
  ev('ride_start', Object.assign({ endless: 1, track: endTrack, ride_n: ridesDone + 1 }, TURBO ? { turbo: 1 } : NIGHT ? { night: 1 } : {}));
  if (!REC) try { const A = window.alldle; if (A && A.startMode) A.startMode(XM || 'endless', { puzzleId: (XM ? XM + '-' : 'comet-') + endTrack, repeatable: true }); } catch (err) { /* optional */ }
  try { const A = window.alldle; if (A && A.screen) A.screen('ride'); } catch (err) { /* optional */ }
  mode = 'ride'; $('title').classList.add('off'); $('result').classList.remove('on'); setTimeout(() => { if (mode === 'ride') $('result').hidden = true; }, 220);
  $('hud').classList.add('on'); $('mx').textContent = '×1'; $('mbar').style.width = '0%'; $('mx').parentNode.parentNode.style.setProperty('--mc', '#2de2e6');
  const eb = store.get(EK, 0) | 0, t = $('target'); goalDay = false; t.classList.remove('done'); t.hidden = !eb; if (eb) t.innerHTML = (TURBO ? 'TURBO ×1.5 · TRACK #' + endTrack + ' · BEST <b>' : NIGHT ? 'NIGHT · TRACK #' + endTrack + ' · BEST <b>' : 'PAST TRACK #' + endTrack + ' · ENDLESS BEST <b>') + fmt(eb) + '</b>';
  goal = eb; musicStart(); SFX.go(); pop(TURBO ? 'TURBO ×1.5' : NIGHT ? 'LIGHTS OUT' : 'TRACK #' + endTrack, 'big', TURBO ? '#ffd23f' : NIGHT ? '#9fd4ff' : '#fff');
}
function endlessResult() {
  mode = 'result'; ridesDone++; store.set('rides', ridesDone);
  const sc = R.score(), best = store.get(EK, 0) | 0, isBest = sc > best; if (isBest) store.set(EK, sc);
  if (!REC) try { const A = window.alldle; if (A && A.screen) A.screen('result'); if (A && A.completeMode) Promise.resolve(A.completeMode(XM || 'endless', { won: true, score: Math.min(999999, Math.round(sc)), puzzleId: (XM ? XM + '-' : 'comet-') + endTrack, resultGrid: (() => { try { const m = Math.floor(R.s / S.U); return ((XM === 'turbo' ? '⚡' : XM === 'night' ? '🌑' : '♾️') + ' ' + '🟪'.repeat(Math.max(1, Math.min(15, Math.floor(m / 200)))) + (R.dead ? '💥' : '🏁') + '\n📏 ' + m + '  ⭐ ' + (R.stars | 0)).slice(0, 400); } catch (err) { return undefined; } })() /* 10/12: alldle's toast offers 'Copy result': Endless had no grid to copy */ })).catch(() => {}); } catch (err) { /* optional */ }
  document.body.classList.add('endless'); { const td0 = $('endtoday'); if (td0) td0.hidden = false; const er = $('endretry'); if (er) er.hidden = true; }
  $('hud').classList.remove('on');
  $('rtrack').textContent = (TURBO ? 'TURBO ×1.5 · TRACK #' : NIGHT ? 'NIGHT · TRACK #' : 'ENDLESS · PAST TRACK #') + endTrack;
  $('rnb').hidden = !(isBest && best > 0);
  $('rm').textContent = fmt(Math.floor(R.s / S.U)); $('rs').textContent = R.stars; $('rx').textContent = '×' + R.best_mult; $('rn').textContent = R.near;
  const n = trackNo(dayOf(Date.now())), sub = $('rsub');
  sub.innerHTML = NIGHT ? (isBest ? (best > 0 ? 'New night best, up <b>' + fmt(sc - best) + '</b>.' : 'Your first night ride.') : 'Night best: <b>' + fmt(best) + '</b>. ' + fmt(best - sc + 1) + ' short.') + '<br>Night stays on this device. Only today\'s track #' + n + ' in daylight counts on the weekly board.' : TURBO ? (isBest ? (best > 0 ? 'New turbo best, up <b>' + fmt(sc - best) + '</b>.' : 'Your first turbo ride.') : 'Turbo best: <b>' + fmt(best) + '</b>. ' + fmt(best - sc + 1) + ' short.') + '<br>Turbo stays on this device. Only today\'s track #' + n + ' at normal speed counts on the weekly board.' : (isBest ? (best > 0 ? 'New endless best, up <b>' + fmt(sc - best) + '</b>.' : 'Your first endless ride.') : 'Endless best: <b>' + fmt(best) + '</b>. ' + fmt(best - sc + 1) + ' short.') + '<br>Endless stays on this device. Only today\'s track #' + n + ' counts on the weekly board.'
  { const lf = Math.max(0, Date.parse(dayOf(Date.now())) + DAY - Date.now()), hh = Math.floor(lf / 36e5), mm = Math.floor(lf % 36e5 / 6e4); sub.innerHTML = '<span id="endback" style="color:#ffd23f;font-weight:700;display:inline-block;white-space:nowrap;font-size:min(1em,3.3vw)">🌙 ' + (TURBO ? 'NEW TURBO TRACK' : NIGHT ? 'NEW NIGHT TRACK' : 'TRACK #' + (n + 1)) + ' IN ' + (hh ? hh + 'H ' : '') + mm + 'M' + ' · BACK TOMORROW' + '</span><br>' + sub.innerHTML; } /* 10/12 #1530: last in the sub it sat under the fade of the card, on phone and pc: first now */ // 4/12: endless riders left from this screen with no reason to come back; 8/12 #876: the alldle 'add to ritual' pointer went (0 of 17 who saw ritual came back)

  if ((ridesDone <= 3 || needHints()) && (R.cause === S.HURDLE || R.cause === S.BEAM)) sub.innerHTML += '<br><b>' + (R.cause === S.HURDLE ? '💥 A wall: ' + (fine ? 'press ↑' : 'swipe ↑') + ' to jump it' : '💥 A beam: ' + (fine ? 'press ↓' : 'swipe ↓') + ' to slide under') + '</b>';
  const ag = $('again'); ag.textContent = TURBO ? 'TURBO AGAIN · TRACK #' + endTrack : NIGHT ? 'NIGHT AGAIN · TRACK #' + endTrack : 'NEXT TRACK · #' + Math.max(1, endTrack - 1 >= 1 ? endTrack - 1 : n - 1);
  let td = $('endtoday'); if (!td) { td = document.createElement('a'); td.id = 'endtoday'; td.className = 'again disp'; td.style.cssText = 'display:block;text-decoration:none;text-align:center;background:#ffd23f;color:#120a2a;margin-top:10px;font-size:22px;line-height:1.1;padding:12px 8px'; ag.parentNode.insertBefore(td, ag.nextSibling); td.addEventListener('click', (e) => { e.stopPropagation(); ev('endless_today', { ride_n: ridesDone, pos: td.dataset.pos || 'below' }); if (ENDLESS && !TURBO && mode === 'result') { e.preventDefault(); forceToday = true; startRide(); } }); }
  window.__es = (window.__es || 0) + 1; const top2 = window.__es >= 2; td.dataset.pos = top2 ? 'top' : 'below'; ag.parentNode.insertBefore(td, top2 ? ag : ag.nextSibling); td.style.marginTop = top2 ? '0' : '10px'; td.style.marginBottom = top2 ? '10px' : '0'; // 8/12: from the 2nd endless ride the crown track is the first button (1 in 11 tapped it when it was second)
  const ridden = !!myDays()[dayOf(Date.now())];
  td.href = './?from=' + (XM || 'endless'); td.target = IN_ALLDLE ? '_blank' : '_self'; if (IN_ALLDLE) td.rel = 'noopener';
  td.innerHTML = (ridden ? '👑 TODAY\'S TRACK #' + n + ' · BEAT YOUR BEST' : '👑 RIDE TODAY\'S TRACK #' + n) + '<span style="display:block;font-size:.5em;letter-spacing:.08em;margin-top:3px">THE ONE THAT COUNTS FOR MONDAY\'S CROWN</span>';
  const el = $('result'); el.hidden = false; void el.offsetWidth; el.classList.add('on');
  const big = $('rscore'), t0 = performance.now(); (function up(now) { const k = clamp((now - t0) / 650, 0, 1), e = 1 - Math.pow(1 - k, 3); big.textContent = fmt(sc * e); if (k < 1 && mode === 'result') requestAnimationFrame(up); else big.textContent = fmt(sc); })(t0);
  if (isBest && best > 0) SFX.best();
  ev('ride_end', { sent: 'no', endless: 1, turbo: TURBO ? 1 : 0, night: NIGHT ? 1 : 0, score: sc < 100 ? '0-99' : sc < 500 ? '100-499' : sc < 2000 ? '500-1999' : '2000+', ride_n: ridesDone });
}
function demoRide() { newRide(S.hashSeed('demo' + Math.floor(Math.random() * 1e6)), true); }

// what a careful rider would do: drives the cart on the title screen (and in tests)
function pilot(r) {
  const rows = r.course.rows; r.course.ensure(r.s + 400 * S.U);
  let i = r.ri; while (i < rows.length && rows[i].k < 0) i++;
  const ob = rows[i]; if (!ob) return;
  const v = S.speedAt(r.s), eta = Math.ceil((ob.s - r.s) / v), order = [r.lane + 1, 1, 0, 2];
  let target = -1, need = 0;
  for (const li of order) if (ob.c[li] === S.EMPTY) { target = li; break; }
  if (target < 0) for (const li of order) if (ob.c[li] === S.HURDLE) { target = li; need = 1; break; }
  if (target < 0) for (const li of order) if (ob.c[li] === S.BEAM) { target = li; need = 2; break; }
  let want = target; const sr = rows[r.ri];
  if (sr && sr.k < 0 && eta > 9) want = sr.c.indexOf(S.STAR);
  const cur = r.lane + 1;
  if (want < cur) act('L', r); else if (want > cur) act('R', r);
  if (r.lane + 1 === target) { if (need === 1 && eta <= 12 && eta >= 5 && r.jumpT < S.AIR_LO) act('U', r); if (need === 2 && eta <= 10 && r.duckT <= eta) act('D', r); }
}
let bufU = 0;
function act(a, r) {
  r = r || R; if (!r || r.dead) return;
  if (!r.input(a)) { if (a === 'U' && !r.demo) bufU = 14; return; }
  if (a === 'U' || a === 'D') bufU = 0;
  if (r.demo) return;
  if (a === 'L' || a === 'R') SFX.lane(); else if (a === 'U') SFX.jump(); else SFX.duck();
}

// ---------- HUD ----------
const pops = $('pops');
function pop(text, cls, color, x) {
  const el = document.createElement('div'); el.className = 'pop ' + (cls || ''); el.textContent = text; if (color) el.style.color = color;
  if (x != null) el.style.left = x + '%';
  pops.appendChild(el); setTimeout(() => el.remove(), 1150);
  while (pops.children.length > 7) pops.firstChild.remove();
}
function flash(a) { const f = $('flash'); f.style.transition = 'none'; f.style.opacity = a; requestAnimationFrame(() => { f.style.transition = 'opacity .32s'; f.style.opacity = 0; }); }
function onEvents(ev) {
  for (const e of ev) {
    if (e.t === 'star') {
      if (R.demo) continue;
      SFX.star(e.streak); burst(xVis, 1.0, -0.6, 7, 0xffd23f, 5);
      if (e.up) { SFX.mult(e.mult); pop('×' + e.mult + (e.mult === S.MULT_MAX ? ' MAX!' : ''), 'big', '#' + MULT_COL[e.mult - 1].toString(16).padStart(6, '0')); punch = 1; firework(MULT_COL[e.mult - 1]); firework(0xffd23f); const x = $('mx'); x.classList.remove('pop', 'lost'); void x.offsetWidth; x.classList.add('pop'); buzz(20); }
    } else if (e.t === 'near') {
      if (R.demo) continue; SFX.near(); pop('CLOSE! +' + e.pts, '', '#7df9ff', 50 + (R.lane * 14)); shake = Math.max(shake, 0.25); buzz(12);
    } else if (e.t === 'lost') {
      if (R.demo) continue; SFX.lost(); pop('COMBO LOST', '', '#ff6b85'); const x = $('mx'); x.classList.remove('pop', 'lost'); void x.offsetWidth; x.classList.add('lost');
    } else if (e.t === 'crash') {
      if (R.demo) { demoRide(); return; }
      crash();
    }
  }
}
function hud() {
  const sc = R.score(), m = R.mult();
  if (sc !== lastScore) { $('score').textContent = fmt(sc); lastScore = sc; }
  if (ghOn && !R.demo) { const sec = Math.floor(R.f / S.FPS); if (sec !== ghLast) { ghLast = sec; ghRec[sec] = Math.round(sc); for (let i = sec - 1; i >= 0 && ghRec[i] === undefined; i--) ghRec[i] = ghRec[i + 1]; }
    if (ghP) { const gone = sec >= ghP.length, gv = ghP[Math.min(sec, ghP.length - 1)] | 0, d = Math.round(sc) - gv, k = gone ? (d > 0 ? 'past' : 'end') : d >= 0 ? 'up' : 'down', txt = k + (gone ? '' : Math.abs(d)); if (txt !== ghPrev) { ghPrev = txt; const e = $('ghost'); e.className = 'ghost ' + (d >= 0 ? 'up' : 'down'); e.innerHTML = gone ? (d > 0 ? "👻 YOU PASSED YESTERDAY'S YOU" : "👻 YESTERDAY'S YOU CRASHED AT <b>" + fmt(gv) + '</b>') : "👻 YESTERDAY'S YOU · <b>" + (d >= 0 ? '+' : '−') + fmt(Math.abs(d)) + '</b>'; } } }
  if (R.stars !== lastStars) { $('nstars').textContent = R.stars; lastStars = R.stars; }
  if (m !== lastMult) { $('mx').textContent = '×' + m; $('mx').parentNode.parentNode.style.setProperty('--mc', '#' + MULT_COL[m - 1].toString(16).padStart(6, '0')); lastMult = m; railTarget.setHex(MULT_COL[m - 1]); AU.level = m >= 6 ? 3 : m >= 4 ? 2 : m >= 2 ? 1 : 0; }
  $('mbar').style.width = (m >= S.MULT_MAX ? 100 : (R.streak % S.STREAK_PER_MULT) / S.STREAK_PER_MULT * 100) + '%';
  if (!beaten && goal > 0 && sc > goal) { beaten = true; $('target').classList.add('done'); SFX.beat(); pop(dare && dare.day === rideDay ? 'YOU BEAT ' + dare.name + '!' : goalDay ? "YOU PASSED TODAY'S BEST!" : 'NEW BEST!', 'big', '#7dffb0'); firework(0x7dffb0); firework(0xffd23f); }
  // first rides: show what to do
  let h = '';
  if (needHints()) {
    const rows = R.course.rows; let i = R.ri; while (i < rows.length && rows[i].k < 0) i++;
    const ob = rows[i];
    if (ob) {
      const eta = (ob.s - R.s) / S.speedAt(R.s), li = R.lane + 1, c = ob.c[li];
      if (eta < (c === S.GATE ? 62 : 100) && eta > 3) {
        if (c === S.GATE) { const l = li > 0 ? ob.c[li - 1] : S.GATE, r = li < 2 ? ob.c[li + 1] : S.GATE; h = l === S.EMPTY ? 'L' : r === S.EMPTY ? 'R' : l !== S.GATE ? 'L' : 'R'; }
        else if (c === S.HURDLE && !R.airborne() && R.jumpT === 0) h = 'U';
        else if (c === S.BEAM && !R.sliding()) h = 'D';
      }
    }
  }
  if (h !== hintOn) { hintOn = h; const el = $('hint'); el.classList.toggle('on', !!h); if (h) { el.dataset.d = h; $('hintt').textContent = fine ? (h === 'U' ? 'UP ARROW' : h === 'D' ? 'DOWN ARROW' : h === 'L' ? 'LEFT ARROW' : 'RIGHT ARROW') : (h === 'U' ? 'SWIPE UP · JUMP' : h === 'D' ? 'SWIPE DOWN · SLIDE' : 'SWIPE'); } }
}

// ---------- crash and result ----------
function crash() {
  mode = 'crash'; crashT = 0; prevS = R.s - 60; drift = -S.speedAt(R.s) / S.U * 60 * 0.22; cart.visible = false; shake = 1.1; flash(0.45); buzz(160);
  musicStop(); SFX.crash(); $('hint').classList.remove('on'); hintOn = '';
  for (let i = 0; i < 46; i++) { const a = Math.random() * 6.283, s = rnd(3, 13); sparks.emit(xVis + rnd(-0.4, 0.4), rnd(0.4, 1.4), rnd(-0.6, 0.4), Math.cos(a) * s, rnd(2, 10), -rnd(2, 16), rnd(0.5, 1.1), i % 3 === 0 ? 0xffffff : i % 3 === 1 ? cartCol.getHex() : 0xff5c7a, 14); }
}
function showResult() {
  if (GAUNT && !R.demo && !gDaily) return gauntResult();
  if (ENDLESS && !R.demo && !endDaily) return endlessResult();
  mode = 'result'; ridesDone++; store.set('rides', ridesDone);
  if (!REC) try { const A = window.alldle; if (A && A.screen) A.screen('result'); } catch (err) { /* optional */ }
  const sc = R.score(), days = store.get('days', {}), before = days[rideDay] || 0, isBest = sc > before;
  if (!REC && !R.demo && !GAUNT) try { const A = window.alldle; if (A && A.completeMode) Promise.resolve(A.completeMode(ENDLESS ? 'endless' : 'daily', { won: true, score: Math.min(999999, Math.round(sc)), puzzleId: 'comet-' + trackNo(rideDay), resultGrid: (() => { try { const m = Math.floor(R.s / S.U); return ('🟪'.repeat(Math.max(1, Math.min(15, Math.floor(m / 200)))) + (R.dead ? '💥' : '🏁') + '\n📏 ' + m + '  ⭐ ' + (R.stars | 0) + '  🔥 ' + Math.max(1, streakTo(rideDay))).slice(0, 400); } catch (err) { return undefined; } })() })).catch(() => {}); } catch (err) { /* alldle is optional */ } // 28/11: rounds count for alldle's daily ritual and streaks
  if (!REC && !R.demo && !GAUNT && window.parent !== window) try { if (/^vibegamebox/.test(new URLSearchParams(location.search).get('from') || '')) window.parent.postMessage({ type: 'VGB_SCORE', score: Math.round(sc) }, '*'); } catch (err) { /* optional */ } // 9/12 #1371: vibegamebox shows a daily board on its page
  if (!REC) { markPlayed(rideDay); const was = looksN; applyLooks(); const u = unlockLine(); if (u) ev('unlock_seen', { n: looksN, up: looksN > was && looksN >= 2 ? 1 : 0 }); const l = store.get('last', {}); store.set('last', l.d === rideDay ? Object.assign(l, { s: Math.max(l.s || 0, sc) }) : { d: rideDay, s: sc }); }
  if (isBest) { days[rideDay] = sc; const keep = {}; for (const d of weekDays(dayOf(Date.now()))) if (days[d]) keep[d] = days[d]; if (days[rideDay]) keep[rideDay] = days[rideDay]; store.set('days', keep); }
  $('hud').classList.remove('on');
  $('rtrack').textContent = "THE COMET #" + trackNo(rideDay) + " · TODAY'S TRACK"; hintLine();
  $('rnb').hidden = !(isBest && before > 0);
  $('rm').textContent = fmt(Math.floor(R.s / S.U)); $('rs').textContent = R.stars; $('rx').textContent = '×' + R.best_mult; $('rn').textContent = R.near;
  const sub = $('rsub');
  if (dare && dare.day === rideDay) sub.innerHTML = sc > dare.score ? 'You beat ' + dare.name + ' by <b>' + fmt(sc - dare.score) + '</b>. Send it back.' : '<b>' + fmt(dare.score - sc + 1) + '</b> more to beat ' + dare.name + '.';
  else if (isBest && before > 0) sub.innerHTML = 'Up <b>' + fmt(sc - before) + '</b> on your best today.';
  else if (!isBest) sub.innerHTML = 'Your best today: <b>' + fmt(before) + '</b>. ' + fmt(before - sc + 1) + ' short.';
  else sub.innerHTML = 'First ride on today\'s track. Now beat it.';
  if (ghOn && !R.demo && !REC) { ghRec.push(Math.round(sc)); const fin = ghP ? Math.max(ghS, ghP[ghP.length - 1] | 0) : 0, saved = ghostSave(sc); ghOn = false; if (ghP) { sub.innerHTML += '<br>👻 ' + (sc > fin ? "You beat yesterday's you by <b>" + fmt(sc - fin) + '</b>.' : "Yesterday's you wins by <b>" + fmt(fin - sc + 1) + '</b>. Ride again.' /* 14/12 #1953 */); /* 9/12 #1412: the extra sentence pushed the line under the fold of the top block; a rider who just raced the ghost knows it comes back */ ev('comet_ghost_end', { r: sc > fin ? 'beat' : 'lost' }); } else if (saved) sub.innerHTML += "<br>👻 Tomorrow this ride races you."; }
  if ((ridesDone <= 3 || needHints()) && (R.cause === S.HURDLE || R.cause === S.BEAM)) sub.innerHTML += '<br><b>' + (R.cause === S.HURDLE ? '💥 A wall: ' + (fine ? 'press ↑' : 'swipe ↑') + ' to jump it' : '💥 A beam: ' + (fine ? 'press ↓' : 'swipe ↓') + ' to slide under') + '</b>'; // 28/11: say what killed a new rider
  { const bst = Math.max(sc, myDays()[rideDay] || 0), lost = dare && dare.day === rideDay && bst <= dare.score; const ag = $('again'); ag.textContent = 'RIDE AGAIN'; if (endDaily) { document.body.classList.remove('endless'); const td0 = $('endtoday'); if (td0) td0.hidden = true; ag.innerHTML = '<span class="agk" style="font-size:min(1em,5.4vw)">' + (TURBO ? 'NEXT: TURBO · TRACK #' : NIGHT ? 'NEXT: NIGHT · TRACK #' : 'NEXT: ENDLESS · TRACK #') + Math.max(1, trackNo(rideDay) - (NIGHT ? 2 : 1)) + '</span><span class="agsub" style="display:block;font-size:.5em;letter-spacing:.08em;margin-top:2px;opacity:.85">' + (TURBO ? 'YESTERDAY\'S TRACK · 1.5× FASTER' : NIGHT ? 'LIGHTS OUT · YOU SEE 50 M AHEAD' : 'PAST TRACKS, ONE AFTER ANOTHER') + '</span>'; } { let er = $('endretry'); if (endDaily && !TURBO) { if (!er) { er = document.createElement('button'); er.id = 'endretry'; er.className = 'disp'; er.style.cssText = 'display:block;width:100%;margin-top:10px;padding:11px 8px;border:2px solid #ffd23f;border-radius:14px;background:transparent;color:#ffd23f;font-size:17px;letter-spacing:.04em;cursor:pointer'; ag.parentNode.insertBefore(er, ag.nextSibling); er.addEventListener('click', (e) => { e.stopPropagation(); if (mode !== 'result') return; ev('endless_retry', { ride_n: ridesDone }); forceToday = true; startRide(); }); } er.hidden = false; er.textContent = '↻ TODAY\'S TRACK · BEAT ' + fmt(bst); er.style.whiteSpace = 'nowrap'; er.style.fontSize = 'clamp(13px,4.3vw,17px)'; /* 11/12 #1715: on a phone in alldle's frame the two-line label pushed the daily reminder under alldle's 'solved' toast */ } else if (er) er.hidden = true; } if (lost) { const sm = document.createElement('span'); sm.style.cssText = 'display:block;font-size:.5em;letter-spacing:.08em;margin-top:2px;opacity:.85'; sm.textContent = fmt(dare.score - bst + 1) + ' MORE TO BEAT ' + dare.name; ag.appendChild(sm); } } // 29/11: a lost dare stays on the big button
  if (GAUNT && gDaily && !R.demo) { gDaily = false; const g = gauntState(); if (!g.sc.length) { g.sc.push(Math.round(sc)); store.set('gaunt', g); } const L = gauntList(g.d), ag = $('again'); ag.hidden = false; ag.innerHTML = '<span class="agk" style="font-size:min(.8em,5.4vw)">NEXT: GAUNTLET · TRACK #' + L[1] + '</span><span class="agsub" style="display:block;font-size:.5em;letter-spacing:.08em;margin-top:2px;opacity:.85">2 OF 5 · TOTAL SO FAR ' + fmt(g.sc[0]) + '</span>'; /* 11/12 #2016: on a computer the label wrapped and SPACE sat alone on a third line */ ev('ride_end', { sent: 'daily', gauntlet: 1 }); } // 8/12: gauntlet stage 1 is the daily result, with the next stage on the big button
  shareLabel(); // 29/11: the share button is a dare with your number on it (3 shares in 7 days with 'SHARE MY RESULT')
  week(); board(); remindLine(); streakLine(); nextLine(); pushLine(); try { bookmarkLine(); } catch (e) { /* not needed to ride */ } installLine(); nameAsk();
  alldleLine(); lemmyLine();
  setTimeout(askCount, 1500);
  const el = $('result'); el.hidden = false; void el.offsetWidth; el.classList.add('on');
  const big = $('rscore'), t0 = performance.now(); (function up(now) { const k = clamp((now - t0) / 650, 0, 1), e = 1 - Math.pow(1 - k, 3); big.textContent = fmt(sc * e); if (k < 1 && mode === 'result') requestAnimationFrame(up); else big.textContent = fmt(sc); })(t0);
  if (isBest && before > 0) SFX.best();
  const endP = { score: sc < 100 ? '0-99' : sc < 500 ? '100-499' : sc < 2000 ? '500-1999' : '2000+', ride_n: ridesDone };
  { const f = fpsT > 0.5 ? fpsN / fpsT : 0; endP.fps = f === 0 ? '?' : f >= 50 ? '50+' : f >= 30 ? '30-49' : f >= 15 ? '15-29' : '<15'; fpsN = 0; fpsT = 0; }
  try { const cr = R.course.rows[R.ri - 1], k = cr && cr.k >= 0 ? cr.k : -1; endP.cause = R.cause === S.GATE ? 'gate' : R.cause === S.HURDLE ? 'wall' : R.cause === S.BEAM ? 'beam' : 'other'; endP.obs = k < 0 ? '?' : k < 6 ? '0-5' : k === 6 ? '6 first wall' : k < 12 ? '7-11' : k === 12 ? '12 first beam' : k < 18 ? '13-17' : k < 30 ? '18-29' : k < 48 ? '30-47' : '48+'; } catch (err) { /* 1/12: where a ride ends, to see why 35% of first rides stop under 500 */ }
  if (isBest || (CFG.api && !you)) submit(sc, endP);    // every new best, and the first ride of a visit so the rider sees their place
  else ev('ride_end', Object.assign({ sent: 'no' }, endP));
}
/* 28/11: riders who came from alldle (link or alldle's frame) see the "add it to your ritual" line right under the stats: alldle reminds them tomorrow */
const FROM_ALLDLE = (() => { try { const q = new URLSearchParams(location.search).get('from') || ''; const anc = location.ancestorOrigins && location.ancestorOrigins.length ? location.ancestorOrigins[0] : ''; return /^alldle/.test(q) || /alldle\.net/.test(document.referrer + ' ' + anc); } catch (e) { return false; } })();
/* 28/11: inside alldle's own frame the "Add to Ritual" button sits right under the game: point at it instead of opening alldle in a new tab */
/* 1/12 #463: open !dailygames on the player's own instance (referrer origin, remembered), else lemmyverse.link */
const LEMMY_C = (function(){var h='';try{var m=/^https:\/\/([a-z0-9.-]+)\//i.exec(document.referrer||'');var q=new URLSearchParams(location.search).get('from')||'';if(m&&/^lemmy/.test(q)&&!/github\.io|alldle|sevenfair/.test(m[1])){h=m[1].toLowerCase();localStorage.setItem('sf_lemmy_inst',h);}else{h=localStorage.getItem('sf_lemmy_inst')||'';}}catch(e){}return h?'https://'+h+'/c/dailygames@lemmy.zip':'https://lemmyverse.link/c/dailygames@lemmy.zip';})();
const IN_ALLDLE = (() => { try { if (window.top === window.self) return false; const anc = location.ancestorOrigins && location.ancestorOrigins.length ? location.ancestorOrigins[0] : ''; return /alldle\.net/.test(anc + ' ' + document.referrer); } catch (e) { return false; } })();
/* 30/11 #436: lemmy-daily is the best source of new riders (5 of 10 today). Tell them where tomorrow's track shows up: the same community, every morning. */
const FROM_LEMMY = (() => { try { return /^lemmy/.test(new URLSearchParams(location.search).get('from') || ''); } catch (e) { return false; } })();
let lemmySeen = false;
/* 1/12 #494: the post names only riders in the week's top 50 (the board the server shows): say so, and say how far #50 is */
function lemmyTop() {
  const el = document.querySelector('#lemmybox .lbtop'); if (!el) return;
  const w = (boardData && boardData.week) || [], rk = you && you.rank, last = w.length >= 50 ? w[49] : null;
  const yn = boardData && boardData.yesterday && Array.isArray(boardData.yesterday.names);
  /* 1/12 #501: once the GET carries yesterday.names (proposal #13) the post names every rider of the day, not just the top 50 */
  if (yn) { el.innerHTML = 'THAT POST NAMES EVERYONE WHO RODE TODAY · LOOK FOR <b class="lbname"></b>'; const nb0 = el.querySelector('.lbname'); if (nb0) nb0.textContent = riderName; return; }
  let t = "THAT POST NAMES WHO RODE TODAY IN THE WEEK'S TOP 50";
  if (rk && rk <= 50) t += ' · YOU ARE #' + rk + ' · LOOK FOR <b class="lbname"></b>';
  else if (rk && last && you.p) t += ' · #50 HAS ' + fmt(last.p) + ' PTS, YOU HAVE ' + fmt(you.p) + ' · EVERY DAY ADDS UP';
  else t += ' · LOOK FOR <b class="lbname"></b>';
  el.innerHTML = t; const nb = el.querySelector('.lbname'); if (nb) nb.textContent = riderName;
}
function lemmyLine() {
  const st = document.querySelector('#result .stats'); if (!st || !FROM_LEMMY || REC || true) return; /* 2/12: !dailygames posts paused while the community decides about the bot */
  let el = $('lemmybox'); if (!el) { el = document.createElement('div'); el.id = 'lemmybox'; el.className = 'alldle top'; el.innerHTML = '<span>NEW TRACK EVERY MORNING · I POST #' + (trackNo(dayOf(Date.now())) + 1) + ' ON <a href="' + LEMMY_C + '" target="_blank" rel="noopener" style="color:#ffd23f;text-decoration:underline">!DAILYGAMES</a> EVERY DAY · SUBSCRIBE THERE AND IT FINDS YOU' + (Date.now() >= Date.UTC(2026, 11, 1) ? '<br><span class="lbtop"></span>' : '') + '</span>'; /* 1/12 #451: the snapshots start 30/11, first named post 2/12 */ el.querySelector('a').addEventListener('click', (e) => { e.stopPropagation(); ev('bar_click', { where: 'lemmy-result' }); });
    /* 30/11 #441: !dailygames lives on pasted results. One tap: the grid in a code block (as the community asks), then the thread opens */
    const cb = document.createElement('button'); cb.type = 'button'; cb.className = 'share'; cb.id = 'lemmycopy'; cb.style.cssText = 'display:block;margin:10px auto 0;font-size:12px'; cb.textContent = '📋 COPY MY RESULT FOR !DAILYGAMES';
    ['pointerdown', 'touchstart', 'mousedown'].forEach((k) => cb.addEventListener(k, (e) => e.stopPropagation()));
    cb.addEventListener('click', (e) => {
      e.stopPropagation();
      const sc = Math.max(R ? R.score() : 0, myDays()[rideDay] || 0); let g = '☄️ The Comet #' + trackNo(rideDay) + ' · ' + fmt(sc) + ' pts · 🔥' + Math.max(1, streakTo(rideDay));
      try { if (R && !R.demo && R.score() === sc) { const m = Math.floor(R.s / S.U); g += '\n' + '🟪'.repeat(Math.max(1, Math.min(15, Math.floor(m / 200)))) + (R.dead ? '💥' : '🏁') + ' ' + fmt(m) + ' m · ⭐' + R.stars; } } catch (err) { /* first line is enough */ }
      const txt = '```\n' + g + '\n```\n' + (CFG.url || (location.origin + location.pathname)) + '?from=lemmy-grid';
      let th = LEMMY_C; try { if (/^https:\/\/[^/]+\/post\/\d+/.test(document.referrer)) th = document.referrer; } catch (err) {}
      ev('bar_click', { where: 'lemmy-copy' });
      const ok = () => { cb.textContent = 'COPIED · PASTE IT AS A COMMENT ON TODAY’S POST'; setTimeout(() => { cb.textContent = '📋 COPY MY RESULT FOR !DAILYGAMES'; }, 6000); };
      try { navigator.clipboard.writeText(txt).then(ok, () => { cb.textContent = g; }); } catch (err) { cb.textContent = g; }
      try { window.open(th, '_blank', 'noopener'); } catch (err) {}
    });
    el.appendChild(cb); }
  if (el.previousElementSibling !== st) st.parentNode.insertBefore(el, st.nextSibling);
  lemmyTop();
  if (!lemmySeen) { lemmySeen = true; ev('card_seen', { where: 'lemmy-result' }); }
}
let ritualSeen = false;
function alldleLine() {
  const el = $('alldlebox'), st = document.querySelector('#result .stats'); if (!el || !st || !FROM_ALLDLE || REC) return;
  const ag = $('again'), rmb = $('share') || $('remind'), twice = IN_ALLDLE && ridesDone - RIDES0 >= 2; /* 12/12 #ritual2: from the 2nd ride in a row the ritual line goes above RIDE AGAIN (fast re-riders never scrolled to it) */ if (twice && ag && el.nextElementSibling !== ag) { ag.parentNode.insertBefore(el, ag); if (!el._up) { el._up = 1; ev('ritual_seen2', { ride_n: ridesDone }); } } /* 8/12 #876: on alldle the ritual box sat between RIDE AGAIN and the reminder; ritual brought 0 of 17 back, the reminder 6.5x: it goes under the dare */ if (IN_ALLDLE && !twice && ag && rmb && el.previousElementSibling !== rmb) { rmb.parentNode.insertBefore(el, rmb.nextSibling); document.body.classList.add('inalldle'); el.classList.add('top'); el.firstChild.firstChild.textContent = '👇 TAP “ADD TO RITUAL” UNDER THE GAME: ALLDLE BRINGS YOU BACK FOR TRACK #' + (trackNo(dayOf(Date.now())) + 1) + ' TOMORROW · '; if (el.children[1]) el.children[1].hidden = true; }
  else if (!IN_ALLDLE && el.previousElementSibling !== st) { st.parentNode.insertBefore(el, st.nextSibling); el.classList.add('top'); el.firstChild.firstChild.textContent = IN_ALLDLE ? '👇 TAP “ADD TO RITUAL” UNDER THE GAME: ALLDLE BRINGS YOU BACK FOR TRACK #' + (trackNo(dayOf(Date.now())) + 1) + ' TOMORROW · ' : 'NEW TRACK TOMORROW · ADD THE COMET TO YOUR ALLDLE RITUAL AND ALLDLE REMINDS YOU · '; if (IN_ALLDLE && el.children[1]) el.children[1].hidden = true; }
  if (ENDLESS && !IN_ALLDLE && $('alldleEnd') && el.children[1]) { el.children[1].hidden = true; $('alldleEnd').hidden = false; } // 4/12: endless links its own alldle page
  if (GAUNT && !IN_ALLDLE && $('alldleGaunt') && el.children[1]) { el.children[1].hidden = true; $('alldleGaunt').hidden = false; } // 8/12: gauntlet links its own alldle page (badge added when alldle approves it)
  keepLine(el);
  if (!ritualSeen) { ritualSeen = true; ev('ritual_seen', { ride_n: ridesDone, framed: IN_ALLDLE ? 'y' : 'n' }); }
}
/* 29/11 #324: Safari and every iPhone browser wipe a framed page's storage when the browser closes, so a rider who plays inside alldle comes back as a stranger.
   Offer one honest way out: open the Comet in its own tab (carry.js moves the rider's token along), where name and days stay. */
const WEBKIT_EPHEMERAL = (() => { try { const ua = navigator.userAgent || ''; return /iP(hone|ad|od)/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1) || (/Version\/[\d.]+.*Safari/.test(ua) && !/Chrome|Chromium|Edg|Android/.test(ua)); } catch (e) { return false; } })();
function keepLine(box) {
  if (!IN_ALLDLE || !WEBKIT_EPHEMERAL || !box || $('keepbox')) return;
  const k = document.createElement('div'); k.id = 'keepbox'; k.className = 'alldle';
  k.innerHTML = '<span>HEADS UP: IN THIS FRAME SAFARI FORGETS YOUR NAME AND YOUR DAYS WHEN IT CLOSES · <a href="/sevenfair/comet/?from=alldle-keep" target="_blank" rel="noopener" style="color:#ffd34d">KEEP THEM: OPEN THE COMET IN ITS OWN TAB →</a></span>';
  box.parentNode.insertBefore(k, box.nextSibling);
  k.querySelector('a').addEventListener('click', () => ev('keep_click', { ride_n: ridesDone }));
  ev('keep_seen', { ride_n: ridesDone });
}
/* end of a ride: the streak and the countdown to tomorrow's track (updated every second while the result is shown) */
function streakLine() {
  const el = $('rstreak'); if (!el) return;
  if (REC) { el.hidden = true; return; }
  const now = Date.now(), d = dayOf(now), n = streakTo(d), left = Date.parse(d) + DAY - now;
  const u = unlockLine();
  el.hidden = false; el.innerHTML = '🔥 STREAK <b>' + Math.max(1, n) + '</b> · TRACK #' + (trackNo(d) + 1) + ' IN <span class="cd">' + hms(left) + '</span>' + (u ? '<br>' + u : '');
  /* 10/12 #1513: in alldle's 560 px phone frame the streak line sat under the fade of the score area and the gold-cart unlock (the reason to ride tomorrow) was out of view: one short line instead (the countdown is already under RIDE AGAIN) */
  if (u && innerHeight < 640) { el.innerHTML = u + ' · 🔥 <b>' + Math.max(1, n) + '</b>'; el.classList.add('one'); }
}
/* end of a ride: a real peek at tomorrow's track, generated from tomorrow's seed with the same Course the ride uses */
function trackFacts(day, M) {
  const c = new S.Course(S.daySeed(day)); c.ensure(M * S.U);
  const o = { jump: 0, slide: 0, dbl: 0, rows: [] };
  for (const r of c.rows) {
    if (r.k < 0 || r.s > M * S.U) continue;
    const g = r.c.filter((x) => x === S.GATE).length;
    if (r.c.includes(S.HURDLE)) o.jump++; if (r.c.includes(S.BEAM)) o.slide++; if (g === 2) o.dbl++;
    o.rows.push(r);
  }
  return o;
}
/* title, for a rider who comes back: what changed on today's track since yesterday (the peek they saw at the end of their last ride) */
let tvyMemo = null;
function todayVsYesterday() {
  if (tvyMemo && tvyMemo.d === today) return tvyMemo.t;
  let t = '';
  try {
    const a = trackFacts(today, 1000), b = trackFacts(yesterday(today), 1000), lab = { jump: 'JUMPS', slide: 'SLIDES', dbl: 'DOUBLE GATES' };
    const k = ['jump', 'slide', 'dbl'].sort((x, y) => Math.abs(a[y] - b[y]) - Math.abs(a[x] - b[x]))[0], v = a[k] - b[k];
    if (v) t = 'NEW ON #' + trackNo(today) + ': <b>' + a[k] + ' ' + lab[k] + '</b> IN THE FIRST 1,000 M (#' + (trackNo(today) - 1) + ' HAD ' + b[k] + ')';
  } catch (e) { t = ''; }
  tvyMemo = { d: today, t }; return t;
}
function nextLine() {
  const el = $('rnext'); if (!el) return;
  if (REC) { el.hidden = true; return; }
  const today = dayOf(Date.now()), tom = dayOf(Date.parse(today) + DAY + 1000), n = trackNo(tom);
  let a, b; try { a = trackFacts(tom, 1000); b = trackFacts(today, 1000); } catch (e) { el.hidden = true; return; }
  el.hidden = false;
  $('nxhd').innerHTML = 'TOMORROW · <b>TRACK #' + n + '</b> · A PEEK';
  const cv = $('nxc'), dpr = Math.min(2, window.devicePixelRatio || 1), w = Math.max(200, cv.clientWidth || 300), h = 46;
  cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
  const g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
  const M = 500, pad = 6, lane = (h - 2 * pad) / 3, X = (s) => pad + (s / (M * S.U)) * (w - 2 * pad);
  g.strokeStyle = 'rgba(45,226,230,.18)'; g.lineWidth = 1;
  for (let i = 1; i < 3; i++) { g.beginPath(); g.moveTo(pad, pad + lane * i); g.lineTo(w - pad, pad + lane * i); g.stroke(); }
  g.fillStyle = 'rgba(169,163,214,.5)'; g.font = "700 8px 'Chakra Petch', sans-serif"; g.textBaseline = 'bottom';
  for (let m = 100; m < M; m += 100) { const x = X(m * S.U); g.fillRect(x, h - 3, 1, 3); }
  const bw = Math.max(3, Math.min(6, (w - 2 * pad) / 110));
  for (const r of a.rows) {
    if (r.s > M * S.U) break;
    const x = X(r.s);
    r.c.forEach((c, i) => {
      if (!c) return;
      const y = pad + lane * i + 1.5, hh = lane - 3;
      g.fillStyle = c === S.GATE ? '#ff3b5c' : c === S.HURDLE ? '#ffd060' : c === S.BEAM ? '#b9adff' : 'transparent';
      g.fillRect(x - bw / 2, y, bw, hh);
    });
  }
  const d = (k, lab) => { const v = a[k] - b[k]; return '<b>' + a[k] + '</b> ' + lab + (v ? ' (' + (v > 0 ? '+' : '−') + Math.abs(v) + ')' : ' (same)'); };
  const more = [['jump', 'JUMPS'], ['slide', 'SLIDES'], ['dbl', 'DOUBLE GATES']].map(([k, l]) => [l, a[k] - b[k]]).sort((x, y) => Math.abs(y[1]) - Math.abs(x[1]))[0];
  const go = $('nxgo'); if (go) go.innerHTML = '🔔 <u>SEND ME TRACK #' + n + ' WHEN IT OPENS</u> · TELEGRAM, ONE MESSAGE A DAY';
  askHead();
  $('nxnote').innerHTML = 'First 1,000 m vs today: ' + d('jump', 'jumps') + ' · ' + d('slide', 'slides') + ' · ' + d('dbl', 'double gates') + '.' +
    (more[1] ? ' <b>' + (more[1] > 0 ? 'MORE ' : 'FEWER ') + more[0] + '.</b>' : '') + ' Same track for everyone, from midnight UTC.';
}
/* the vote is closed (25/11): at the end of a ride, a reason and a way to come back tomorrow */
/* 28/11: one ask for tomorrow, right under RIDE AGAIN, with the time left: the same ask was in the peek and at the bottom */
function askHead() {
  const rh = $('rmhd'); if (!rh) return; const now = Date.now(), left = Date.parse(dayOf(now)) + DAY - now, n = trackNo(dayOf(now)) + 1;
  /* 29/11 #329 variant B: 0 taps on 11 views of 'WANT A NUDGE?' with two equal buttons. Now the ask says what is at stake
     (today's points + tomorrow's add up) and offers one action: a calendar nudge tomorrow at the hour you play */
  const mine = myDays(), best = mine[dayOf(now)] || 0, nd = Object.keys(mine).length;
  const t = new Date(now + DAY); t.setMinutes(Math.ceil(t.getMinutes() / 15) * 15, 0, 0);
  const hm = String(t.getHours()).padStart(2, '0') + ':' + String(t.getMinutes()).padStart(2, '0');
  const pl = played(), on = pl.indexOf(dayOf(now)) >= 0, sk = streakTo(dayOf(now)), wk = Object.values(mine).reduce((a, b) => a + b, 0);
  /* 2/12 #582: 3+ days, crown already on the rider: day 4 is worth the streak (if it runs) and the week total, both true */
  const lead3 = best && on && pl.length >= 3 ? '👑 DAY ' + pl.length + ' · WEEK ' + fmt(wk) + ' PTS · ' + (sk >= 2 ? 'TRACK #' + n + ' MAKES IT A ' + (sk + 1) + '-DAY 🔥 STREAK' : 'TRACK #' + n + ' ADDS ON TOP') : '';
  const lead = lead3 ? lead3 : best && !CHALLENGE_ON && pl.length === 2 && played().indexOf(dayOf(now)) >= 0 ? 'DAY 2 BANKED · RIDE TRACK #' + n + ' AND DAY 3 PUTS A 👑 ON YOUR RIDER' : best ? (nd <= 1 ? 'YOUR ' + fmt(best) + ' PTS COUNT 7 DAYS · TRACK #' + n + ' ADDS ON TOP' : 'DAY ' + nd + ' BANKED · TRACK #' + n + ' ADDS ON TOP') : 'TRACK #' + n + ' IS A NEW TRACK';
  rh.innerHTML = '🔔 ' + lead + '<small>OPENS IN ' + Math.floor(left / 36e5) + 'H ' + String(Math.floor(left % 36e5 / 6e4)).padStart(2, '0') + 'M · SAME TRACK FOR EVERYONE</small>';
  const ct = $('rmcalt'); if (ct) ct.textContent = 'REMIND ME TOMORROW AT ' + hm;
  /* 9/12 #1409: the button said 'tomorrow at HH:MM' but the static .ics was fixed at 19:00. Now the file carries the hour on the button (local time, daily). iOS inside a frame can't take a generated file: there the static one, and the button says its real hour */
  const ca = $('rmcal'); if (ca) { if (isIOS()) { ca.setAttribute('href', '../sevenfair-daily.ics'); if (ct) ct.textContent = 'DAILY REMINDER AT 19:00'; } else { const p2 = (v) => String(v).padStart(2, '0'), ds = t.getFullYear() + p2(t.getMonth() + 1) + p2(t.getDate()), u = 'https://lira-ia.github.io/sevenfair/comet/?from=cal';
    const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Sevenfair//Daily track//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'BEGIN:VEVENT', 'UID:sevenfair-comet-' + ds + '-' + p2(t.getHours()) + p2(t.getMinutes()) + '@lira-ia.github.io', 'DTSTAMP:' + new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z', 'DTSTART:' + ds + 'T' + p2(t.getHours()) + p2(t.getMinutes()) + '00', 'DURATION:PT10M', 'RRULE:FREQ=DAILY', "SUMMARY:Sevenfair: one ride on today's Comet track", 'DESCRIPTION:A new track every day. Your best ride of each day counts for 7 days. ' + u, 'URL:' + u, 'BEGIN:VALARM', 'ACTION:DISPLAY', "DESCRIPTION:Today's Comet track is waiting", 'TRIGGER:PT0M', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
    ca.setAttribute('href', 'data:text/calendar;charset=utf-8,' + encodeURIComponent(ics + '\r\n')); } }
}
let askSeen = '';
function askCount() { // counted once per result screen: which ask was shown, to a first-day rider or not
  if (REC) return; const r = $('remind'), nb = $('notify'), kind = nb && !nb.hidden ? 'push-' + nb.dataset.s : r && r.style.display !== 'none' && r.offsetParent ? ($('rmpush') ? 'remind-p' : 'remind-b') : 'none';
  const k = ridesDone + kind; if (askSeen === k) return; askSeen = k;
  ev('ask_seen', { kind, first: Object.keys(myDays()).length <= 1 ? 'y' : 'n', framed: IN_ALLDLE ? 'y' : 'n' });
}
function remindLine() {
  if (REC) for (const id of ['remind', 'totg']) { const a = $(id); if (a) a.style.display = 'none'; } // the park's own camera never films these lines
}
function week() {
  const now = Date.now(), d7 = weekDays(dayOf(now)), mine = myDays(), max = Math.max(1, ...d7.map((d) => mine[d] || 0));
  let sum = 0, bars = '', labs = '';
  d7.forEach((d, i) => { const v = mine[d] || 0; sum += v; bars += '<i class="' + (v ? 'has ' : '') + (i === 6 ? 'today ' : '') + (i === 0 ? 'old' : '') + '" style="height:' + (v ? Math.max(8, v / max * 100) : 5) + '%"></i>'; labs += '<span>' + (i === 6 ? 'TODAY' : ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'][new Date(d + 'T12:00:00Z').getUTCDay()]) + '</span>'; });
  $('wsum').textContent = fmt(sum); $('wbars').innerHTML = bars; $('wdays').innerHTML = labs;
  const left = Date.parse(dayOf(now)) + DAY - now, h = Math.floor(left / 36e5), m = Math.floor(left % 36e5 / 6e4), old = mine[d7[0]] || 0;
  $('wnote').innerHTML = 'Your best ride of each day counts for 7 days, then it is gone. ' + (old ? '<b>' + fmt(old) + ' points vanish in ' + h + 'h ' + m + 'm.</b>' : 'New track in ' + h + 'h ' + m + 'm.');
}
let boardData = null, you = null, crown = store.get('crown', '');
function drawBoard() {
  const el = $('board'), rows = (boardData && boardData.week) || [];
  if (!rows.length) { el.hidden = true; return; }
  el.hidden = false; let html = ''; const mine = you ? you.n : riderName;
  rows.slice(0, 8).forEach((r, i) => { const n = cleanName(r.n); const dn = Math.min(7, Number(r.d) || 0); html += '<li class="' + (n === mine ? 'me' : '') + '"><span>' + (i + 1) + '. ' + n + (i === 0 ? ' 👑' : '') + (dn >= 2 ? ' <b style="color:#ffd23f">★' + dn + '</b>' : '') + '</span><span>' + fmt(r.p) + '</span></li>'; });
  /* 30/11 (#387): every rider on the board has ridden 1 day. Show the days next to the names, and that a 2nd day is what puts the ★ there */
  const st = rows.slice(0, 8).filter((r) => Number(r.d) >= 2).length; html += '<li style="opacity:.8;font-size:.85em;justify-content:center"><span>' + (st ? '★N = DAYS RIDDEN THIS WEEK. ' + st + ' OF THE TOP 8 CAME BACK' : 'NOBODY HERE HAS RIDDEN 2 DAYS YET · COME BACK TOMORROW FOR THE FIRST <b style="color:#ffd23f">★2</b>') + '</span></li>';
  if (!drawBoard.ev) { drawBoard.ev = 1; ev('stars_seen', { where: 'comet', stars: st }); }
  if (you && you.rank > 8) html += '<li class="me"><span>' + you.rank + '. ' + cleanName(you.n) + '</span><span>' + fmt(you.p) + '</span></li>';
  $('blist').innerHTML = html;
}
/* 9/12 #1085: on a phone the result card scrolls inside a 150 px window, so the week challenge (inside #rrank) sat out of sight
   (screenshots /mondo/aiutanti/fine1081). The fixed hint under that window now carries it: days this week and what day 3 gives. */
function hintLine() {
  try {
    const h = $('morehint'); if (!h || !CHALLENGE_ON || (ENDLESS && !endDaily)) return; // 9/12 #1091: endless starts on today's track, and that result shows the challenge too
    const n = Object.keys(myDays()).length;
    h.innerHTML = n >= 3 ? '↓ YOUR WEEK · THE BOARD' : '🎯 DAY <b style="color:#ffd23f">' + n + '/3</b> THIS WEEK · DAY 3 = 👑 · ↓ BOARD';
  } catch (e) { /* keep the default hint */ }
}
function rankLine() {
  hintLine(); const el = $('rrank'); if (!you) { el.hidden = true; return; }
  el.hidden = false; el.classList.toggle('court', you.rank <= 5);
  el.innerHTML = 'YOU ARE <b>#' + fmt(you.rank) + '</b> OF ' + fmt(you.of) + ' THIS WEEK' + (you.rank === 1 ? ' · THE CROWN IS YOURS ON MONDAY' : you.rank <= 5 ? ' · IN THE QUEEN\'S COURT' : '') + (twoDayLine() || chaseLine()) + crownChase() + challengeLine() + govLine();
}
/* 7/12 #695: the top 3 of each day's track govern a city on The Siege the next day. The server only says today's best, so: if your ride is today's best, say it */
function govLine() {
  try {
    const t = boardData && boardData.today, mine = myDays()[dayOf(Date.now())] || 0;
    if (!t || !(mine > 0) || mine < (Number(t.best) || 0)) return '';
    if (!govLine.ev) { govLine.ev = 1; ev('gov_line', { where: 'comet' }); }
    return '<br>⚔ <span style="color:#ffd23f">TODAY\'S BEST ON THIS TRACK IS YOURS</span> · HOLD IT TILL MIDNIGHT UTC AND TOMORROW YOU GOVERN A CITY ON <a href="../siege/?from=comet-gov" style="color:#ffd23f">THE SIEGE</a>';
  } catch (e) { return ''; }
}
/* 1/12 #542: week challenge (D2 candidate), OFF until CHALLENGE_ON is flipped; ?challenge=1 shows it for testing. 3 different days in the 7 that count, from this phone's own days */
const CHALLENGE_ON = true || /[?&]challenge=1/.test(location.search);
function challengeLine() {
  try {
    if (!CHALLENGE_ON) return '';
    const n = Object.keys(myDays()).length, today = !!myDays()[dayOf(Date.now())];
    if (!challengeLine.ev) { challengeLine.ev = 1; ev('challenge_seen', { days: Math.min(3, n) }); }
    if (n >= 3) return '<br>🎯 WEEK CHALLENGE <b style="color:#ffd23f">DONE</b> · ' + n + ' DAYS · 👑 ON YOUR RIDER · KEEP IT GOING TOMORROW';
    return '<br>🎯 WEEK CHALLENGE: RIDE 3 DIFFERENT DAYS · <b style="color:#ffd23f">' + n + '/3</b>' + (today ? ' · NEXT: TOMORROW\'S TRACK' : '') + (played().length < 3 ? ' · DAY 3 = 👑 ON YOUR RIDER' : '');
  } catch (e) { return ''; }
}
/* 29/11 (#312): 53 alldle riders, 0 came back on a 2nd day. On the 7-day board the days add up: show a first-day rider what one more day like today is worth */
function twoDayLine() {
  try {
    const mine = myDays(), ds = Object.keys(mine);
    if (ds.length !== 1 || !mine[dayOf(Date.now())] || !you || !(you.p > 0) || !(you.rank > 1)) return '';
    const proj = you.p * 2, rows = ((boardData && boardData.week) || []).filter((r) => r && r.p > 0 && cleanName(r.n) !== cleanName(you.n));
    const k = rows.filter((r) => r.p > proj).length + 1;
    if (!(k < you.rank)) return '';
    if (!twoDayLine.ev) { twoDayLine.ev = 1; ev('twoday_seen', { rank: you.rank, to: k }); }
    return '<br>DAYS ADD UP: ONE MORE DAY LIKE TODAY = <span style="white-space:nowrap"><b>' + fmt(proj) + '</b> PTS → <b>#' + fmt(k) + '</b></span>';
  } catch (e) { return ''; }
}
/* 27/11: the weekend before the crown, the top 5 see how far #1 is and how long is left (last 72h of the week) */
function crownClock() {
  const n = Date.now(), wd = (new Date(n).getUTCDay() + 6) % 7, left = Date.parse(dayOf(n)) + (7 - wd) * DAY - n;
  if (!(left > 0) || left > 3 * DAY) return '';
  const h = Math.floor(left / 36e5), m = Math.floor(left % 36e5 / 6e4);
  return h >= 24 ? Math.floor(h / 24) + 'D ' + (h % 24) + 'H' : h + 'H ' + String(m).padStart(2, '0') + 'M';
}
function crownChase() {
  try {
    const c = crownClock(); if (!c || !you || !(you.rank <= 5) || !(you.p > 0)) return '';
    if (you.rank === 1) return '<br>👑 CROWN IN <b>' + c + '</b> · MONDAY 00:00 UTC';
    const top = ((boardData && boardData.week) || []).filter((r) => r && r.p > 0 && cleanName(r.n) !== cleanName(you.n)).sort((x, y) => y.p - x.p)[0];
    if (!top || !(top.p >= you.p)) return '';
    if (!crownChase.seen) { crownChase.seen = 1; ev('crown_chase_seen', { rank: you.rank }); }
    return '<br>👑 ' + (you.rank === 2 ? 'PASS THEM' : '<b>' + fmt(top.p - you.p + 1) + '</b> PTS TO #1') + ' BEFORE THE CROWN (<b>' + c + '</b>)';
  } catch (e) { return ''; }
}
/* the rider right above you (or right behind, if you lead): the number that makes people ride again */
function chaseLine() {
  try {
    const rows = ((boardData && boardData.week) || []).filter((r) => r && r.p > 0 && cleanName(r.n) !== cleanName(you.n));
    if (!(you.p > 0)) return '';
    if (you.rank === 1) { const b = rows.filter((r) => r.p <= you.p).sort((x, y) => y.p - x.p)[0]; return b ? '<br><b>' + fmt(you.p - b.p) + '</b> AHEAD OF ' + cleanName(b.n) + ' · HOLD IT UNTIL MONDAY' : ''; }
    const a = rows.filter((r) => r.p >= you.p).sort((x, y) => x.p - y.p)[0];
    return a ? '<br><b>' + fmt(a.p - you.p + 1) + '</b> MORE TO PASS ' + cleanName(a.n) : '';
  } catch (e) { return ''; }
}
function board() {
  $('crownrow').hidden = !CFG.api; rankLine(); drawBoard();
  const src = CFG.api || CFG.board; if (!src) return;
  fetch(src + (CFG.api ? '' : (src.indexOf('?') < 0 ? '?' : '&') + 't=' + Math.floor(Date.now() / 60000))).then((r) => r.json()).then((j) => { if (j && j.week) { if (!j.yesterday && window.__ydf) j.yesterday = window.__ydf; boardData = j; if (mode === 'result') { drawBoard(); pushLine(); } if (mode === 'title') titleText(); } }).catch(() => { /* no board right now */ });
  /* 29/11: until the park's GET carries 'yesterday', the day's winner comes from yesterday.json (written by Lira at 23:58 UTC from the week board) */
  fetch('../yesterday.json?d=' + today).then((r) => r.json()).then((y) => { if (!y || !y.top) return; window.__ydf = y; if (boardData && !boardData.yesterday) { boardData.yesterday = y; if (mode === 'title') titleText(); } }).catch(() => {});
}
// the ride itself is sent, not just a number: the park re-runs it and counts what really happened
/* 28/11: a name picked after the ride reaches the board now, not with the next ride: the same ride is sent again with the new name (the park re-runs it; best score stays) */
let lastSent = null, renameT = 0;
function renameSend() {
  clearTimeout(renameT); renameT = setTimeout(() => {
    if (!CFG.api || !lastSent || lastSent.n === riderName || /^RIDER-/.test(riderName)) return;
    const body = JSON.stringify({ v: 1, r: 'comet', d: lastSent.d, n: riderName, t: token, s: lastSent.s, c: lastSent.c, i: lastSent.i }); lastSent.n = riderName;
    try { fetch(CFG.api, { method: 'POST', body, keepalive: body.length < 60000 }).then((r) => r.json()).then((j) => { ev('name_sent', { ok: !!(j && j.ok) }); if (j && j.ok && j.week) { boardData = Object.assign(boardData || {}, { week: j.week }); you = j.you || you; if (mode === 'result') drawBoard(); } }).catch(() => { /* offline: it goes with the next ride */ }); } catch (e) { /* same */ }
  }, 1200);
}
function submit(score, endP) {
  const done = (s) => { if (endP) { ev('ride_end', Object.assign({ sent: s }, endP)); endP = null; } };
  if (window.__lfAuto) { /* 8/12 A/B 'title-autostart' in alldle: a ride the page started by itself counts only if the player touched it */ window.__lfAuto = false; const touched = !!(R && R.log && R.log.length); try { if (window.alldle) window.alldle.track('auto_ride', { mode: 'daily', touched: touched ? 'y' : 'n' }); } catch (e) { /* optional */ } if (!touched) { done('auto-idle'); return; } }
  const inputs = S.encode(R.log);
  if (CFG.api) {
    const body = JSON.stringify({ v: 1, r: 'comet', d: rideDay, n: riderName, t: token, s: score, c: crown, i: inputs });
    lastSent = { d: rideDay, s: score, c: crown, i: inputs, n: riderName };
    try {
      fetch(CFG.api, { method: 'POST', body, keepalive: body.length < 60000 }).then((r) => r.json()).then((j) => {
        done(j && j.ok ? 'ok' : 'refused'); if (!j || !j.ok) return; you = j.you; try { const l = store.get('last', {}); if (you && you.rank && l.d === rideDay) store.set('last', Object.assign(l, { r: you.rank, of: you.of })); if (you && you.rank && you.p > 0) store.set('wkr', { d: dayOf(Date.now()), r: you.rank, of: you.of, p: you.p }); } catch (e) { /* no memory */ } if (you && you.n && cleanName(you.n) !== riderName) { nameEl.value = ''; nameEl.placeholder = 'NAME NOT ALLOWED · PICK ANOTHER'; } boardData = Object.assign(boardData || {}, { week: (j.week || []) });
        if (mode === 'result') { rankLine(); drawBoard(); lemmyTop(); if (you && you.rank <= 5) SFX.best(); }
      }).catch(() => { done('err'); /* offline: the ride still counts on this phone */ });
    } catch (e) { /* same */ }
    return;
  }
  done('sent');
  if (!CFG.submit) return;
  const id = token.slice(0, 6) + Date.now().toString(36), size = 3200, n = Math.max(1, Math.ceil(inputs.length / size));
  for (let i = 0; i < n; i++) {
    const body = JSON.stringify({ v: 1, r: 'comet', d: rideDay, n: riderName, t: token, s: score, c: crown, id, p: [i + 1, n], i: inputs.slice(i * size, (i + 1) * size) });
    try { fetch(CFG.submit, { method: 'POST', body, keepalive: true }).catch(() => { /* offline */ }); } catch (e) { /* same */ }
  }
}
/* push (27/11): "track #N is out", only if the rider asks, only when the park's server has a push key */
const PUSH = { sw: '../sw.js', scope: '../' };
/* 28/11: the same worker keeps a spare copy of the ride, so the Comet on the home screen opens without a network (not inside other sites' frames) */
try { if (!REC && 'serviceWorker' in navigator && window.top === window.self) { const go = () => navigator.serviceWorker.register(PUSH.sw, { scope: PUSH.scope }).catch(() => {}); if (document.readyState === 'complete') go(); else window.addEventListener('load', go); } } catch (e) { /* no worker here */ }
const pushOk = () => { try { return !REC && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window; } catch (e) { return false; } };
const isIOS = () => /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const inApp = () => /Instagram|FBAN|FBAV|FB_IAB|musical_ly|TikTok|Snapchat|Line\//i.test(navigator.userAgent); // 29/11: in-app browsers can't add to the home screen
const standalone = () => { try { return matchMedia('(display-mode: standalone)').matches || navigator.standalone === true; } catch (e) { return false; } };
const FRAMED = (() => { try { return window.top !== window.self; } catch (e) { return true; } })();
const PUSH_ASK = /[?&]push=1/.test(location.search) && !FRAMED;  // 30/11 #402: opened from alldle's frame to switch the ping on
const b64u = (s) => { const p = '='.repeat((4 - s.length % 4) % 4), r = atob((s + p).replace(/-/g, '+').replace(/_/g, '/')), o = new Uint8Array(r.length); for (let i = 0; i < r.length; i++) o[i] = r.charCodeAt(i); return o; };
/* 10/12 #1594: 81% of real visitors are on a computer and none took the ping/mail/install. A bookmark is the oldest way back: one line, desktop only, and the key press itself is counted */
function bookmarkLine() {
  const r = $('remind'); if (!r || REC) return; let bl = $('rmbook');
  let fine = false; try { fine = matchMedia('(pointer: fine)').matches && !matchMedia('(any-pointer: coarse)').matches; } catch (e) { fine = false; }
  if (!fine || standalone()) { if (bl) bl.hidden = true; return; }
  const mac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent || '');
  if (!bl) { bl = document.createElement('span'); bl.id = 'rmbook'; bl.className = 'rmtg'; bl.style.cursor = 'default'; const row = r.querySelector('.rmrow'); row && row.nextSibling ? r.insertBefore(bl, row.nextSibling) : r.appendChild(bl); }
  bl.hidden = false; bl.textContent = '⭐ or press ' + (mac ? '⌘D' : 'Ctrl+D') + ' to keep track #' + (trackNo(today) + 1) + ' one click away';
  if (bookmarkLine.seen !== ridesDone) { bookmarkLine.seen = ridesDone; ev('bookmark_seen', { framed: FRAMED ? 'y' : 'n' }); }
}
window.addEventListener('keydown', (e) => { if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && (e.key === 'd' || e.key === 'D') && !bookmarkKey.done) { bookmarkKey.done = 1; bookmarkKey(); } }, true);
function bookmarkKey() { ev('bookmark_key', { mode: typeof mode === 'string' ? mode : '?', framed: FRAMED ? 'y' : 'n' }); const bl = $('rmbook'); if (bl && !bl.hidden) bl.textContent = '⭐ see you on track #' + (trackNo(today) + 1) + ' tomorrow'; }
function rmPushLine(b) { // 2/12 #597: the ping as one line inside the remind box
  const r = $('remind'); let pl = $('rmpush'); if (pl || !r) return pl;
  pl = document.createElement('a'); pl.id = 'rmpush'; pl.className = 'rmtg'; pl.href = '#';
  const row = r.querySelector('.rmrow'); row && row.nextSibling ? r.insertBefore(pl, row.nextSibling) : r.appendChild(pl);
  pl.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); if (b.dataset.s === 'frame') { ev('push_frame', { where: 'result-line' }); try { window.open('/sevenfair/comet/?push=1&from=alldle-push', '_blank', 'noopener'); } catch (x) { /* popup blocked */ } return; } pushToggle(b, 'result-line'); });
  return pl;
}
function pushLine() {
  const b = $('notify'); if (!b) return; { const p0 = $('rmpush'); if (p0) p0.hidden = true; }
  const key = boardData && boardData.push_key, next = trackNo(dayOf(Date.now())) + 1;
  if (!key || !CFG.api || REC) { b.hidden = true; return; }
  if (inApp()) { b.hidden = true; return; }
  if (FRAMED && !IN_ALLDLE) { b.hidden = true; b.dataset.s = 'other'; const r = $('remind'); if (r && !REC) r.style.display = ''; return; } // 8/12 #896: other hosts (aimade) block new tabs and a framed page can't be added to the home screen: no ping lines there, the reminder box stays
  if (FRAMED && isIOS()) { b.hidden = true; b.dataset.s = 'frame-ios'; const r = $('remind'); if (r && !REC) r.style.display = ''; return; } // 9/12 #982: on an iPhone inside a frame 'add to home screen' would add the host, not the ride: the reminder box (calendar, Telegram) instead
  if (FRAMED && !isIOS()) { b.hidden = true; b.dataset.s = 'frame'; const r = $('remind'); if (r && !REC) r.style.display = ''; const pf = rmPushLine(b); if (pf) { pf.hidden = false; pf.textContent = '🔔 or a browser ping when track #' + next + ' opens ↗ (new tab)'; } return; }  // 30/11 #402: a framed page can't ask for notifications; 2/12 #599: on alldle the remind box stays (seen-remind riders came back 5x more)
  if (isIOS() && !standalone()) { b.hidden = false; b.dataset.s = 'ios'; b.innerHTML = '🔔 WANT A PING WHEN #' + next + ' IS OUT? ON IPHONE: SHARE → ADD TO HOME SCREEN, THEN OPEN IT FROM THERE'; return; }
  if (!pushOk()) { b.hidden = true; return; }
  if (Notification.permission === 'denied') { b.hidden = true; const r0 = $('remind'); if (r0 && !REC) r0.style.display = ''; return; }
  const on = store.get('push', '') && Notification.permission === 'granted';
  /* 2/12 #597: the big push button hid the reminder box (DAY 3 crown line, calendar, Telegram, RSS): 38 saw it in 7 days, 0 turned it on.
     Now the box always shows, and the ping is one more line inside it */
  b.dataset.s = on ? 'on' : 'off'; b.hidden = true;
  const r = $('remind'); if (r && !REC) r.style.display = '';
  const pl = rmPushLine(b);
  if (pl) pl.hidden = false;
  if (pl) pl.textContent = on ? '🔔 browser ping is on · turn off' : '🔔 or a browser ping when track #' + next + ' opens →';
  if (!on && pushLine.seen !== ridesDone) { pushLine.seen = ridesDone; ev('push_seen', { where: 'result-line', first: Object.keys(myDays()).length <= 1 ? 'y' : 'n' }); }
}
async function pushToggle(b = $('notify'), where = 'result') {
  const s = b.dataset.s, key = boardData && boardData.push_key;
  if (s === 'ios' || s === 'denied' || !key || !pushOk()) return;
  const post = (body) => fetch(CFG.pushApi || CFG.api.replace(/\/park\/?$/, '/park_push'), { method: 'POST', body: JSON.stringify(body) }).then((r) => r.json()); // 27/11: sub/unsub go to the park_push function
  try {
    const reg = await navigator.serviceWorker.register(PUSH.sw, { scope: PUSH.scope });
    await navigator.serviceWorker.ready;
    if (s === 'on') {
      const sub = await reg.pushManager.getSubscription();
      if (sub) { post({ a: 'push_unsub', e: sub.endpoint }).catch(() => {}); await sub.unsubscribe(); }
      store.set('push', ''); ev('push_off', {}); pushLine(); return;
    }
    ev('push_prompt', { streak: streakTo(dayOf(Date.now())), where });
    const perm = await Notification.requestPermission();
    if (perm !== 'granted') { ev('push_denied', { where }); pushLine(); titlePush(); return; }
    b.innerHTML = '🔔 ONE MOMENT…';
    let sub = await reg.pushManager.getSubscription();
    if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64u(key) });
    const j = sub.toJSON(), out = await post({ a: 'push_sub', e: j.endpoint, k: j.keys && j.keys.p256dh, s: j.keys && j.keys.auth });
    if (!out || !out.ok) throw new Error('refused');
    store.set('push', dayOf(Date.now())); ev('push_on', { where }); try { caches.open('sevenfair-pref').then((k) => k.put('/sevenfair/__ride', new Response('comet'))).catch(() => {}); } catch (e) { /* no cache */ } pushLine(); titlePush();
  } catch (e) { b.innerHTML = '🔔 THAT DID NOT WORK IN THIS BROWSER · <u>TRY AGAIN</u>'; const pe = $('rmpush'); if (pe) pe.textContent = '🔔 the ping did not work in this browser · try again'; }
}
{ const b = $('notify'); if (b) b.addEventListener('click', (e) => { e.stopPropagation(); if (b.dataset.s === 'frame') { ev('push_frame', { where: 'result' }); try { window.open('/sevenfair/comet/?push=1&from=alldle-push', '_blank', 'noopener'); } catch (x) { /* popup blocked */ } return; } pushToggle(); }); }
/* 30/11 (#401): a rider back on day 2+ gets the same ping offer on the title, before riding; hidden once on, denied, or if it would push TAP TO RIDE off screen */
function titlePush() {
  const b = $('tpush'); if (!b) return;
  const key = boardData && boardData.push_key, back = PUSH_ASK || played().some((d) => d < today);
  let show = !!(key && CFG.api && !REC && !FRAMED && back && !inApp() && !(isIOS() && !standalone()) && pushOk() && Notification.permission === 'default' && !store.get('push', ''));
  if (show && b.dataset.busy !== '1' && b.dataset.err !== '1') { const t = '🔔 <u>PING ME WHEN TRACK #' + (trackNo(today) + 1) + ' IS OUT</u>'; if (b.innerHTML !== t) b.innerHTML = t; }
  if (b.dataset.busy === '1' || b.dataset.err === '1') show = true;
  b.hidden = !show;
  if (show && mode === 'title') { const go = $('go'); if (go && go.getBoundingClientRect().bottom > innerHeight - 6) { b.hidden = true; return; } if (!titlePush.seen) { titlePush.seen = 1; ev('push_seen', { where: 'title', streak: streakTo(yesterday(today)) }); } }
}
{ const b = $('tpush'); if (b) b.addEventListener('click', async (e) => { e.stopPropagation(); e.preventDefault(); b.dataset.s = 'off'; b.dataset.busy = '1'; b.dataset.err = ''; await pushToggle(b, 'title'); b.dataset.busy = ''; if (/DID NOT WORK/.test(b.textContent)) b.dataset.err = '1'; titlePush(); }); }
/* install (27/11): the Comet on the home screen, offered only when the browser says it can be installed */
let installEv = null;
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installEv = e; if (mode === 'result') installLine(); });
window.addEventListener('appinstalled', () => { ev('app_installed', {}); installEv = null; installLine(); });
function installLine() { // 28/11: iPhone has no install prompt, so there the button explains Safari's own way (unless the push line already does)
  const b = $('install'); if (!b) return; const n = $('notify'), iosPush = n && !n.hidden && n.dataset.s === 'ios';
  b.hidden = REC || standalone() || inApp() || (FRAMED && (!IN_ALLDLE || isIOS())) || !(installEv || (isIOS() && !iosPush)); // #896: not inside other hosts' frames
  if (!b.hidden && !installSeen) { installSeen = 1; ev('install_seen', { how: installEv ? 'prompt' : 'ios' }); } // 30/11: does anyone even see the offer?
}
let installSeen = 0;
{ const b = $('install'); if (b) b.addEventListener('click', (e) => { e.stopPropagation(); if (!installEv) { if (isIOS() && !b.dataset.ios) { b.dataset.ios = '1'; ev('install_click', { how: 'ios' }); b.innerHTML = '📲 ON IPHONE: TAP SHARE ⬆️ AT THE BOTTOM OF SAFARI, THEN “ADD TO HOME SCREEN”'; } return; } ev('install_click', { how: 'prompt' }); const p = installEv; installEv = null; try { p.prompt(); p.userChoice.then((c) => ev('install_choice', { outcome: c && c.outcome })).catch(() => {}); } catch (err) { /* nothing */ } installLine(); }); }
function crownShow() { document.querySelectorAll('#crownrow button').forEach((b) => b.classList.toggle('on', b.dataset.c === crown)); }
document.querySelectorAll('#crownrow button').forEach((b) => b.addEventListener('click', (e) => { e.stopPropagation(); crown = b.dataset.c; store.set('crown', crown); crownShow(); }));
crownShow();
const nameEl = $('name'); nameEl.value = riderName;
nameEl.addEventListener('input', () => { const c = cleanName(nameEl.value); if (c !== nameEl.value.toUpperCase().slice(0, 14)) nameEl.value = c; });
nameEl.addEventListener('change', () => { const was = riderName; riderName = cleanName(nameEl.value) || riderName; nameEl.value = riderName; store.set('name', riderName); if (riderName !== was && !/^RIDER-/.test(riderName)) { ev('name_set', { ride_n: ridesDone }); renameSend(); } nameAsk(); });
/* 27/11: a rider still called RIDER-XXXX is asked for a name: the board, the crown and "yesterday" show it */
function nameAsk() {
  const row = $('namerow'); if (!row) return; const anon = /^RIDER-/.test(riderName) && !REC;
  row.classList.toggle('ask', anon); row.firstChild.textContent = anon ? 'NAME ' : 'RIDER ';
  const dice = $('namedice'); if (dice) dice.hidden = !anon;
  if (anon && document.activeElement !== nameEl) { nameEl.value = ''; nameEl.placeholder = 'TYPE A NAME'; }
  const st = document.querySelector('#result .stats'), home = $('crownrow');                 // asked: up, right under the score; named: back at the bottom
  if (anon && st && row.nextElementSibling !== st) st.parentNode.insertBefore(row, st);
  else if (!anon && home && row.previousElementSibling !== home) home.parentNode.insertBefore(row, home.nextSibling);
}
/* 28/11 #189: 2 riders in 15 typed a name; one tap gives a real one for the board and the crown */
const DICE_A = ['NEON', 'LUNAR', 'SOLAR', 'COSMIC', 'ASTRO', 'NOVA', 'ORBIT', 'PIXEL', 'TURBO', 'VELVET', 'STAR', 'NIGHT'];
const DICE_B = ['FOX', 'OWL', 'LYNX', 'MOTH', 'WOLF', 'HARE', 'CROW', 'KOI', 'YAK', 'ELK', 'BAT', 'RAY'];
const diceName = () => { const r = (n) => Math.floor(Math.random() * n); return cleanName(DICE_A[r(DICE_A.length)] + ' ' + DICE_B[r(DICE_B.length)] + ' ' + (10 + r(90))); };
if ($('namedice')) $('namedice').addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); riderName = diceName(); nameEl.value = riderName; store.set('name', riderName); ev('name_set', { ride_n: ridesDone, via: 'dice' }); renameSend(); nameAsk();
  const row = $('namerow'), st = document.querySelector('#result .stats'); if (row && st) { st.parentNode.insertBefore(row, st); row.classList.add('just'); setTimeout(() => row.classList.remove('just'), 1600); } }); // stays in sight with the new name, still editable; back to the bottom next ride
nameEl.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') nameEl.blur(); });
$('again').addEventListener('click', (e) => { e.stopPropagation(); if (mode === 'result') { ev('again_click', { ride: 'comet', ride_n: ridesDone, framed: IN_ALLDLE ? 'y' : 'n' }); startRide(); } });
function shareLabel() { const b = $('share'); if (!b) return; const sc = Math.max(R ? R.score() : 0, myDays()[rideDay] || 0); const back = dare && dare.day === rideDay && sc > dare.score; b.textContent = back ? '⚔️ SEND IT BACK TO ' + dare.name : sc > 0 ? '⚔️ DARE A FRIEND TO BEAT ' + fmt(sc) : 'SHARE MY RESULT'; } // 29/11: the dare goes back to who sent it
$('share').addEventListener('click', (e) => {
  e.stopPropagation();
  const sc = Math.max(R ? R.score() : 0, myDays()[rideDay] || 0), base = CFG.url || (location.origin + location.pathname);
  const url = base + '?from=share&c=' + sc + '&n=' + encodeURIComponent(riderName) + '&d=' + rideDay;
  let text = '☄️ The Comet #' + trackNo(rideDay) + ' · ' + fmt(sc) + ' pts' + (you && you.rank ? ' · #' + fmt(you.rank) + '/' + fmt(you.of) + ' this week' : '') + ' · 🔥' + Math.max(1, streakTo(rideDay));
  try { if (R && !R.demo && R.score() === sc) { const m = Math.floor(R.s / S.U); text += '\n' + '🟪'.repeat(Math.max(1, Math.min(15, Math.floor(m / 200)))) + (R.dead ? '💥' : '') + ' ' + fmt(m) + ' m · ⭐' + R.stars + ' · ×' + R.best_mult; } } catch (err) { /* the first line is enough */ } // 27/11: a run you can paste, like a Wordle grid
  if (dare && dare.day === rideDay && sc > dare.score) text = dare.name + ', I beat your ' + fmt(dare.score) + ' 😎\n' + text; // 29/11: the reply to a dare
  text += '\nSame track for everyone today. Beat me 👇'; // 29/11
  const done = (msg, ms) => { const b = $('share'); b.textContent = msg; setTimeout(shareLabel, ms || 1800); };
  /* 10/12 #1521: daily-game players post their grids on Bluesky; after a share tap, one tap more puts it there (popups are allowed in alldle's frame) */
  const soc = () => { try { let r = $('shsoc'); if (!r) { r = document.createElement('div'); r.id = 'shsoc'; r.style.cssText = 'display:flex;gap:7px;justify-content:center;font-size:12px;font-weight:700;letter-spacing:.06em'; $('share').insertAdjacentElement('afterend', r); }
    const u = (f) => url.replace('from=share', 'from=' + f), st = 'flex:1;text-align:center;padding:9px 6px;border-radius:12px;text-decoration:none;';
    r.innerHTML = '<a id="shbsky" target="_blank" rel="noopener" style="' + st + 'color:#7cc4ff;border:1px solid rgba(124,196,255,.55);background:rgba(17,133,254,.12)">🦋 POST ON BLUESKY</a><a id="shx" target="_blank" rel="noopener" style="' + st + 'color:#ddd;border:1px solid rgba(220,220,220,.4);background:rgba(255,255,255,.05)">𝕏 POST</a>';
    r.firstChild.href = 'https://bsky.app/intent/compose?text=' + encodeURIComponent(text + '\n' + u('share-bsky'));
    r.lastChild.href = 'https://x.com/intent/post?text=' + encodeURIComponent(text) + '&url=' + encodeURIComponent(u('share-x'));
    r.firstChild.addEventListener('click', (e) => { e.stopPropagation(); ev('share_social', { to: 'bsky', framed: IN_ALLDLE ? 'y' : 'n' }); });
    r.lastChild.addEventListener('click', (e) => { e.stopPropagation(); ev('share_social', { to: 'x', framed: IN_ALLDLE ? 'y' : 'n' }); });
  } catch (err) { /* sharing still works by copy */ } };
  soc();
  const copy = () => { ev('share_click', { method: 'copy', ride_n: ridesDone }); try { navigator.clipboard.writeText(text + '\n' + url).then(() => done('LINK COPIED · SEND IT TO A FRIEND'), () => fallback(text + '\n' + url)); } catch (err) { fallback(text + '\n' + url); } };
  /* 8/12 #773: inside alldle's iframe the clipboard API is refused and the link sat on the button for 9 s, where nobody can copy it. Try the old copy, else show the dare in a box, already selected. */
  const fallback = (all) => { let ok = false; const ta = document.createElement('textarea'); ta.value = all; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0'; document.body.appendChild(ta); try { ta.select(); ok = document.execCommand('copy'); } catch (e) { ok = false; } ta.remove(); ev('share_fallback', { ok: ok ? 'y' : 'n', framed: IN_ALLDLE ? 'y' : 'n' }); if (ok) { done('LINK COPIED · SEND IT TO A FRIEND'); return; } let bx = $('darebox'); if (!bx) { bx = document.createElement('div'); bx.id = 'darebox'; bx.style.cssText = 'margin:8px auto 0;max-width:30em;text-align:center;font-size:10.5px;letter-spacing:.08em;font-weight:700;color:#ffd34d'; bx.innerHTML = '<div>COPY THIS AND SEND IT TO A FRIEND</div><textarea readonly rows="4" style="width:100%;box-sizing:border-box;margin-top:6px;font:12px/1.35 monospace;color:#fff;background:#140a26;border:1px solid #ffd34d;border-radius:8px;padding:8px;resize:none"></textarea>'; $('share').insertAdjacentElement('afterend', bx); } const t2 = bx.querySelector('textarea'); t2.value = all; bx.hidden = false; try { t2.focus(); t2.select(); t2.setSelectionRange(0, all.length); } catch (e) {} done('⚔️ YOUR DARE IS BELOW · COPY IT', 6000); };
  try { const fp = document.featurePolicy || document.permissionsPolicy; const shareOk = !!navigator.share && (window.self === window.top || (fp && fp.allowsFeature ? fp.allowsFeature('web-share') : false)); /* 29/11 #314: inside alldle's iframe web-share is not allowed and share() fails silently */ if (shareOk && matchMedia('(pointer: coarse)').matches) { ev('share_click', { method: 'native', ride_n: ridesDone }); navigator.share({ text: text + '\n' + url }).catch((e) => { if (e && e.name !== 'AbortError') copy(); }); } else copy(); } catch (err) { copy(); }
});
function scoreCard(sc) {
  const W = 1080, H = 1920, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
  const bg = g.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#0b0620'); bg.addColorStop(.55, '#2a0b3d'); bg.addColorStop(1, '#090314'); g.fillStyle = bg; g.fillRect(0, 0, W, H);
  g.strokeStyle = 'rgba(45,226,230,.55)'; g.lineWidth = 3; const hy = 1180;
  for (let i = -12; i <= 12; i++) { g.beginPath(); g.moveTo(W / 2 + i * 18, hy); g.lineTo(W / 2 + i * 260, H); g.stroke(); }
  for (let k = 0; k < 14; k++) { const y = hy + Math.pow(k / 13, 2) * (H - hy); g.globalAlpha = .25 + .5 * k / 13; g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
  g.globalAlpha = 1; g.textAlign = 'center';
  const sun = g.createRadialGradient(W / 2, hy, 10, W / 2, hy, 300); sun.addColorStop(0, 'rgba(255,200,90,.9)'); sun.addColorStop(1, 'rgba(255,80,160,0)'); g.fillStyle = sun; g.fillRect(0, hy - 300, W, 300);
  g.fillStyle = '#f6d98a'; g.font = "64px Bungee, 'Chakra Petch', sans-serif"; g.fillText(String(CFG.park || 'SEVENFAIR').toUpperCase(), W / 2, 230);
  g.fillStyle = '#2de2e6'; g.font = "700 46px 'Chakra Petch', sans-serif"; g.fillText('THE COMET #' + trackNo(rideDay) + ' \u00b7 TODAY\'S TRACK', W / 2, 310);
  g.fillStyle = '#ffffff'; g.font = "700 56px 'Chakra Petch', sans-serif"; g.fillText(String(riderName || 'RIDER').slice(0, 14) + ' SCORED', W / 2, 560);
  let fs = 300; const st = fmt(sc); g.font = fs + "px Bungee, sans-serif"; while (g.measureText(st).width > W - 120 && fs > 120) { fs -= 10; g.font = fs + "px Bungee, sans-serif"; }
  g.shadowColor = '#ff3d9a'; g.shadowBlur = 40; g.fillStyle = '#f6d98a'; g.fillText(st, W / 2, 560 + fs + 20); g.shadowBlur = 0;
  if (you && you.rank) { g.fillStyle = '#ffffff'; g.font = "700 52px 'Chakra Petch', sans-serif"; g.fillText('#' + fmt(you.rank) + ' OF ' + fmt(you.of) + ' THIS WEEK', W / 2, 1010); }
  g.fillStyle = 'rgba(9,3,20,.78)'; g.fillRect(0, 1340, W, 500); g.fillStyle = '#f6d98a'; g.font = "700 40px 'Chakra Petch', sans-serif"; g.fillText('TOP RIDER IS CROWNED EVERY MONDAY', W / 2, 1100); g.fillStyle = '#ffffff'; g.font = "92px Bungee, sans-serif"; g.fillText('CAN YOU', W / 2, 1450); g.fillText('BEAT ME?', W / 2, 1560);
  g.fillStyle = '#2de2e6'; g.font = "700 44px 'Chakra Petch', sans-serif"; g.fillText('lira-ia.github.io/sevenfair', W / 2, 1720);
  g.fillStyle = 'rgba(255,255,255,.7)'; g.font = "500 34px 'Chakra Petch', sans-serif"; g.fillText('Free \u00b7 no account \u00b7 a park run by an AI', W / 2, 1790);
  const d = c.toDataURL('image/png'), b = atob(d.split(',')[1]), a = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i);
  return new File([a], 'sevenfair-' + sc + '.png', { type: 'image/png' });
}
window.__scoreCard = scoreCard;

// ---------- title ----------
/* today's best ride on today's track, from the park's server (0 if nobody rode yet or no board) */
function dayBest() { const t = boardData && boardData.today; return t && t.best > 0 ? Math.floor(t.best) : 0; }
/* the rival (27/11): who is right above you in this week's table, and by how much. Only for riders already on the table */
function rivalLine() {
  const w = (boardData && boardData.week) || [], i = w.findIndex((r) => cleanName(r.n) === riderName);
  if (i < 0 || !(w[i].p > 0)) return '';
  if (i === 0) return (w[1] && w[1].p > 0 ? '👑 <b>YOU LEAD THE WEEK</b> · ' + cleanName(w[1].n) + ' IS <b>' + fmt(Math.max(0, w[0].p - w[1].p)) + '</b> PTS BEHIND' : '👑 <b>YOU LEAD THE WEEK</b>') + crownLeft();
  const gap = w[i - 1].p - w[i].p;
  return 'THIS WEEK YOU ARE <b>#' + (i + 1) + '</b> · <b>' + cleanName(w[i - 1].n) + '</b> IS ' + (gap > 0 ? '<b>' + fmt(gap) + '</b> PTS' : 'JUST') + ' AHEAD' + crownLeft();
}
/* 29/11 #328: share the crown (native share on phones outside frames, else copy, else open the page) */
function showOff(el, text, url, ride) {
  const done = (m) => { showOff.msg = { m, t: Date.now() }; el.textContent = m; };
  let method = 'open';
  try {
    const fp = document.featurePolicy || document.permissionsPolicy; const ok = !!navigator.share && (window.self === window.top || (fp && fp.allowsFeature ? fp.allowsFeature('web-share') : false));
    if (ok && matchMedia('(pointer: coarse)').matches) { method = 'native'; navigator.share({ text, url }).catch(() => {}); }
    else if (navigator.clipboard && navigator.clipboard.writeText) { method = 'copy'; navigator.clipboard.writeText(text + '\n' + url).then(() => done('LINK COPIED · SEND IT'), () => done(url)); }
    else window.open(url, '_blank', 'noopener');
  } catch (err) { done(url); }
  ev('crownshare_click', { ride, method, framed: IN_ALLDLE ? 'y' : 'n' });
}
/* 27/11: who wears the crown right now (royal in the park's GET), so a newcomer sees there is a person to dethrone */
function royalLine() {
  const r = boardData && boardData.royal;
  if (!r || !r.n || !(r.p > 0)) return '';
  const nm = cleanName(r.n), me = nm === riderName, fresh = r.since === dayOf(Date.now());
  const who = /NICK/i.test(nm) ? 'TAKEN' : '<b>' + nm + '</b>';
  if (me) return '👑 <b>YOU WEAR THE CROWN</b>' + (fresh ? ' · SINCE TODAY' : '') + ' · <a href="../crowns/?from=crown-share" class="crownshare" style="color:#ffd23f;text-decoration:underline;pointer-events:auto;padding:4px 2px">' + (showOff.msg && Date.now() - showOff.msg.t < 9000 ? String(showOff.msg.m).replace(/[&<>"]/g, '') : '📣 SHOW IT OFF') + '</a>';
  if (fresh) return '👑 NEW CROWN TODAY: ' + who + ' WITH <b>' + fmt(r.p) + '</b> PTS';
  const sd = r.since ? new Date(r.since + 'T12:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' }).toUpperCase() : '';
  return '👑 CROWN: ' + who + ' · WON WITH <b>' + fmt(r.p) + '</b>' + (sd && innerWidth >= 420 ? ' · SINCE ' + sd : '');  // 10/12 #1528: on a phone the date wrapped to its own line
}
/* 27/11: the last 72 hours of the week, the crown gets a clock (Monday 00:00 UTC) */
function crownLeft() {
  const n = Date.now(), wd = (new Date(n).getUTCDay() + 6) % 7, left = Date.parse(dayOf(n)) + (7 - wd) * DAY - n;
  if (!(left > 0) || left > 3 * DAY) return '';
  const h = Math.floor(left / 36e5), m = Math.floor(left % 36e5 / 6e4);
  return '<br>👑 CROWN IN <b>' + (h >= 24 ? Math.floor(h / 24) + 'D ' + (h % 24) + 'H' : h + 'H ' + String(m).padStart(2, '0') + 'M') + '</b> · MONDAY 00:00 UTC';
}
/* 28/11: the board is a rolling 7 days (each day's best ride counts for 7 days, then drops off at midnight UTC; nothing resets on Monday).
   Say it when your oldest points are about to drop, and when all of them have dropped */
function weekEnd(n) { const wd = (new Date(n).getUTCDay() + 6) % 7; return dayOf(Date.parse(dayOf(n)) + (7 - wd) * DAY); }
function lastWeekLine() {
  if (!boardData) return '';
  const w = boardData.week || [], today = dayOf(Date.now()), i = w.findIndex((r) => cleanName(r.n) === riderName);
  if (i >= 0 && w[i].p > 0) {
    store.set('wkr', { d: today, r: i + 1, of: Number(boardData.riders) || w.length, p: w[i].p });
    const mine = myDays(), ds = Object.keys(mine).sort(), od = ds[0];
    if (!od || mine[today]) return '';  // rode today: nothing to warn about
    const left = Math.round((Date.parse(od) + 7 * DAY - Date.parse(today)) / DAY);
    if (left < 1 || left > 2) return '';
    if (!lastWeekLine.ev) { lastWeekLine.ev = 1; ev('lastweek_seen', { where: 'title', kind: 'expiring', rank: i + 1 }); }
    return 'YOUR <b>' + fmt(mine[od]) + '</b> PTS FROM #' + trackNo(od) + ' DROP OFF THE 7-DAY BOARD ' + (left === 1 ? '<b>AT MIDNIGHT UTC</b>' : 'IN <b>2 DAYS</b>') + '<br>A RIDE TODAY ADDS NEW POINTS';
  }
  const s = store.get('wkr', null);
  if (!s || !s.d || !(s.r > 0) || s.d >= today || s.d < dayOf(Date.now() - 21 * DAY)) return '';
  if (!lastWeekLine.ev) { lastWeekLine.ev = 1; ev('lastweek_seen', { where: 'title', kind: 'gone', rank: s.r, empty: w.length ? 0 : 1 }); }
  return 'YOUR POINTS HAVE LEFT THE 7-DAY BOARD · YOU WERE <b>#' + fmt(s.r) + '</b> OF ' + fmt(s.of) + ' WITH <b>' + fmt(s.p) + '</b><br>' + (w.length ? 'TOP NOW: <b>' + fmt(w[0].p) + '</b> · ONE RIDE PUTS YOU BACK ON' : 'THE BOARD IS EMPTY: YOUR NEXT RIDE TAKES <b>#1</b>');
}
/* 28/11: in small frames (alldle on a phone is 356x478) a returning rider got so many lines that TAP TO RIDE fell below the edge.
   Keep the lines that make people ride today, drop the rest until the button fits */
function fitTitle(bk, out, wk) {
  const go = $('go'); if (!go || bk.hidden || mode !== 'title') return;
  const fits = () => { const tb = $('tbest'); const b = (tb && tb.textContent.trim()) ? Math.max(go.getBoundingClientRect().bottom, tb.getBoundingClientRect().bottom) : go.getBoundingClientRect().bottom; return b <= innerHeight - 6; };
  if (fits()) return;
  /* 29/11: a rider who came back already knows the controls: hide the swipe box before dropping their own lines */
  const how = document.querySelector('#title .how'); let hh = 0;
  if (how && how.style.display !== 'none' && played().some((d) => d < today)) { how.style.display = 'none'; hh = 1; if (fits()) { if (!fitTitle.ev) { fitTitle.ev = 1; ev('title_fit', { dropped: 0, how: 1, h: innerHeight }); } return; } }
  const rank = (h) => /DROP OFF|LEFT THE 7-DAY|YOU WEAR|NEW CROWN/.test(h) ? 6 : /THIS WEEK YOU|LEAD/.test(h) ? 5 : /YESTERDAY YOU|YESTERDAY'S YOU/.test(h) ? 4.5 /* 14/12 #1953 */ : /STREAK|UNLOCK/.test(h) ? 4 : /YESTERDAY #/.test(h) ? 3 : /LAST TIME/.test(h) ? 2 : 1;
  let items = out.map((h, i) => ({ h, i, r: rank(h) })), dropped = 0;
  while (items.length > 1 && !fits()) {
    let lo = 0; for (let k = 1; k < items.length; k++) if (items[k].r < items[lo].r || (items[k].r === items[lo].r && items[k].i > items[lo].i)) lo = k;
    if (items[lo].r >= 4.5 && wk && !wk.hidden) { wk.hidden = true; dropped++; continue; }  // 29/11: in alldle's phone frame the week box pushed out 'YESTERDAY YOU SCORED'; the rival line already says where you stand
    items.splice(lo, 1); dropped++; bk.innerHTML = items.map((x) => x.h).join('<br>');
  }
  if (!fits() && wk && !wk.hidden) { wk.hidden = true; dropped++; }
  if (dropped && !fitTitle.ev) { fitTitle.ev = 1; let fr = 'n'; try { fr = IN_ALLDLE ? 'y' : 'n'; } catch (e) { /* not set yet */ } ev('title_fit', { dropped, how: hh, h: innerHeight, framed: fr }); }
}
/* 11/12 #1973: ENDLESS, NIGHT and TURBO return before the day-2 line, so a rider back from yesterday saw no number of theirs (yesterday's you races them anyway). Same line, in the wk box that stays in the 560px frame */
function ghostTitle(w0) { try { const l = store.get('last', null); if (!w0 || !l || l.d !== yesterday(today) || !(l.s > 0) || myDays()[today]) return; const g = '👻 BEAT YESTERDAY\'S YOU: <b>' + fmt(l.s) + '</b> · <b>#' + trackNo(today) + '</b>'; const dm = !w0.hidden && w0.innerHTML.match(/DAY <b[^>]*>(\d)\/3<\/b>/); w0.innerHTML = dm ? '👻 BEAT YESTERDAY\'S YOU: <b>' + fmt(l.s) + '</b> · 🎯 DAY <b style="color:#ffd23f">' + dm[1] + '/3</b>' : g; w0.hidden = false; if (!titleText.yl) { titleText.yl = 1; ev('ylast_seen', { s: Math.round(l.s), m: ENDLESS ? 'endless' : NIGHT ? 'night' : 'turbo' }); } } catch (e) { /* keep the title as it is */ } }
function titleText() {
  today = dayOf(Date.now());
  const left = Date.parse(today) + DAY - Date.now(), p = (n) => String(n).padStart(2, '0');
  if (GAUNT) { const g = gauntState(), L = gauntList(g.d), i = g.sc.length, tot = g.sc.reduce((a, b) => a + b, 0), gb = store.get('gauntBest', 0) | 0; $('today').innerHTML = '<b>THE COMET · GAUNTLET</b> · ' + (i >= 5 ? 'done today: <b>' + fmt(tot) + '</b>' : i ? 'track ' + (i + 1) + ' of 5 · total <b>' + fmt(tot) + '</b>' : 'today\'s track #' + L[0] + ', then #' + L[1] + ' to #' + L[4] + ' · one try each') + (gb ? ' · best <b>' + fmt(gb) + '</b>' : '') + '<br>' + (i >= 5 ? 'Today\'s track <a href="./?from=gauntlet-title" style="color:#ffd23f">#' + trackNo(today) + '</a> counts for the crown · ' : '') + 'new gauntlet in <span class="cd">' + p(Math.floor(left / 36e5)) + ':' + p(Math.floor(left % 36e5 / 6e4)) + ':' + p(Math.floor(left % 6e4 / 1e3)) + '</span>'; const w0 = $('wk'); if (w0) w0.hidden = true; try { const pv = store.get('gauntPrev', null); if (w0 && !i && pv && pv.d === yesterday(today) && pv.t > 0) { w0.hidden = false; w0.innerHTML = '👻 YESTERDAY\'S GAUNTLET: <b>' + fmt(pv.t) + '</b>' + (pv.n < 5 ? ' (' + pv.n + '/5)' : '') + ' · BEAT IT TODAY'; if (!titleText.yl) { titleText.yl = 1; ev('ylast_seen', { s: Math.round(pv.t), m: 'gauntlet' }); } } } catch (e) { /* keep it hidden */ } return; }
  if (NIGHT) { const eb = store.get(EK, 0) | 0; $('today').innerHTML = '<b>THE COMET · NIGHT</b> · ' + (myDays()[today] ? '' : 'first, today\'s track #' + trackNo(today) + ' in daylight, then ') + 'track #' + Math.max(1, trackNo(today) - 2) + ' with the lights out: you see 50 m ahead' + (eb ? ' · your best <b>' + fmt(eb) + '</b>' : '') + '<br>Today\'s track <a href="./?from=night-title" style="color:#ffd23f">#' + trackNo(today) + '</a> in daylight counts for the crown · new night in <span class="cd">' + p(Math.floor(left / 36e5)) + ':' + p(Math.floor(left % 36e5 / 6e4)) + ':' + p(Math.floor(left % 6e4 / 1e3)) + '</span>'; const w0 = $('wk'); if (w0) w0.hidden = true; ghostTitle(w0); return; }
  if (TURBO) { const eb = store.get(EK, 0) | 0; $('today').innerHTML = '<b>THE COMET · TURBO ×1.5</b> · ' + (myDays()[today] ? '' : 'first, today\'s track #' + trackNo(today) + ' at normal speed, then ') + 'yesterday\'s track #' + Math.max(1, trackNo(today) - 1) + ', half again as fast' + (eb ? ' · your best <b>' + fmt(eb) + '</b>' : '') + '<br>Today\'s track <a href="./?from=turbo-title" style="color:#ffd23f">#' + trackNo(today) + '</a> at normal speed counts for the crown · new turbo in <span class="cd">' + p(Math.floor(left / 36e5)) + ':' + p(Math.floor(left % 36e5 / 6e4)) + ':' + p(Math.floor(left % 6e4 / 1e3)) + '</span>'; const w0 = $('wk'); if (w0) w0.hidden = true; ghostTitle(w0); return; }
  if (ENDLESS) { const eb = store.get('endBest', 0) | 0; $('today').innerHTML = '<b>THE COMET · ENDLESS</b> · ' + (myDays()[today] ? 'past tracks, one after another' : 'first, today\'s track #' + trackNo(today) + ', then past tracks') + (eb ? ' · your best <b>' + fmt(eb) + '</b>' : '') + '<br>Today\'s track <a href="./?from=endless-title" style="color:#ffd23f">#' + trackNo(today) + '</a> is the one that counts · new in <span class="cd">' + p(Math.floor(left / 36e5)) + ':' + p(Math.floor(left % 36e5 / 6e4)) + ':' + p(Math.floor(left % 6e4 / 1e3)) + '</span>'; const w0 = $('wk'); if (w0) w0.hidden = true;
    /* 9/12 #1097: endless is the most visited alldle card and its first ride is today's track, which counts: show the 3-day challenge there too */
    try { const md = myDays(), n = Object.keys(md).length; if (w0 && CHALLENGE_ON && n >= 1 && n < 3) { w0.hidden = false; w0.innerHTML = '🎯 ' + (md[today] ? 'DAY <b style="color:#ffd23f">' + n + '/3</b> THIS WEEK · come back tomorrow for DAY ' + (n + 1) : 'TODAY\'S FIRST RIDE = DAY <b style="color:#ffd23f">' + (n + 1) + '/3</b>') + (!md[today] && n === 2 ? ' = 👑 ON YOUR RIDER' : ' · DAY 3 = 👑 ON YOUR RIDER'); } } catch (e) { /* keep it hidden */ }
    ghostTitle(w0); return; }
  $('today').innerHTML = '<b>THE COMET #' + trackNo(today) + '</b> · the same for everyone today<br>New track in <span class="cd">' + p(Math.floor(left / 36e5)) + ':' + p(Math.floor(left % 36e5 / 6e4)) + ':' + p(Math.floor(left % 6e4 / 1e3)) + '</span>';
  const wk = $('wk'), mine = myDays(), nd = Object.keys(mine).length;
  if (wk) {
    if (nd) {
      const tot = Object.values(mine).reduce((a, b) => a + b, 0), t = mine[today];
      wk.hidden = false; wk.innerHTML = 'YOUR WEEK <b>' + fmt(tot) + '</b> pts · ' + nd + ' of 7 days · ' + (t ? 'today: <b>' + fmt(t) + '</b>, beat it' : "today's track <b>not ridden yet</b>");
      /* 9/12 #1093: a rider back on day 2 saw '1 of 7 days' but not the 3-day crown challenge; the title now says what today's ride gives */
      try { if (CHALLENGE_ON && nd < 3) wk.innerHTML = (t ? wk.innerHTML : 'YOUR WEEK <b>' + fmt(tot) + '</b> pts · ' + nd + ' of 7 days') + '<br>🎯 ' + (t ? 'DAY <b style="color:#ffd23f">' + nd + '/3</b> · come back tomorrow for DAY ' + (nd + 1) : 'RIDE TODAY = DAY <b style="color:#ffd23f">' + (nd + 1) + '/3</b>') + (!t && nd === 2 ? ' = 👑 ON YOUR RIDER' : ' · DAY 3 = 👑 ON YOUR RIDER'); else if (CHALLENGE_ON && nd >= 3) wk.innerHTML += '<br>👑 <b style="color:#ffd23f">' + Math.min(nd, 7) + ' DAYS THIS WEEK</b> · THE CROWN IS ON YOUR RIDER'; } catch (e) { /* title keeps the week line */ }
    } else wk.hidden = true;
  }
  const bk = $('back');
  if (bk) {
    const out = [], l = store.get('last', null), ridden = played().indexOf(today) >= 0, y = streakTo(yesterday(today));
    const yd = boardData && boardData.yesterday, yt = yd && yd.day === yesterday(today) && yd.top && yd.top[0];
    if (yt && yt.p > 0) { const me = yd.top.findIndex((x) => cleanName(x.n) === riderName); out.push((innerWidth < 420 ? 'YDAY #' : 'YESTERDAY #') + trackNo(yd.day) + ': <b>' + cleanName(yt.n) + '</b> ' + (innerWidth < 420 ? 'WON' : 'WON WITH') + ' <b>' + fmt(yt.p) + '</b>' + (me > 0 ? ' · YOU CAME <b>#' + (me + 1) + '</b>' : me === 0 ? ' · THAT WAS YOU' : yd.riders > 1 ? ' · ' + fmt(yd.riders) + ' RIDERS' : '')); }
    if (yt && yt.p > 0 && !REC) { const gi = yd.top.slice(0, 3).findIndex((x) => cleanName(x.n) === riderName); if (gi >= 0) { out.unshift('⚔ YOU WERE <b>#' + (gi + 1) + '</b> YESTERDAY · TODAY YOU GOVERN A CITY ON <a class="govtoday" href="../siege/?from=comet-gov-today" style="color:#ffd23f;pointer-events:auto">THE SIEGE →</a>'); if (!titleText.gv) { titleText.gv = 1; ev('govtoday_seen', { rank: gi + 1 }); } } }  // 8/12 #759: yesterday's podium governs a Siege city today: tell them when they come back
    const back = played().some((d) => d < today);
    if (back && !ridden) { const c = todayVsYesterday(); if (c) out.push(c); }
    const rv = rivalLine(), ry = royalLine();
    const lw = lastWeekLine(); if (lw) out.push(lw);
    if (ry && (!rv || ry.indexOf('NEW CROWN') >= 0 || ry.indexOf('YOU WEAR') >= 0)) out.unshift(ry);
    if (!ridden && l && l.d === yesterday(today) && l.s > 0) { out.push(played().length === 1 ? '👻 BEAT YESTERDAY\'S YOU: <b>' + fmt(l.s) + '</b> · <b>#' + trackNo(today) + '</b> · 🔓 <b>GOLD CART</b>' /* 10/12 #1513: in the 560px frame fitTitle drops the streak line, so the day-2 unlock rides on this one */ : 'YESTERDAY YOU SCORED <b>' + fmt(l.s) + '</b>' + ' · BEAT IT ON <b>#' + trackNo(today) + '</b>'); if (!titleText.yl) { titleText.yl = 1; ev('ylast_seen', { s: Math.round(l.s) }); } }  // 28/11: a rider back the next day sees their own number
    else if (!rv && l && l.d && l.d < today && l.s > 0) out.push('LAST TIME: <b>#' + trackNo(l.d) + '</b> · ' + fmt(l.s) + ' pts' + (l.r ? ' · #' + fmt(l.r) + ' of ' + fmt(l.of) : ''));  // the box above already names today's track
    if (rv) { out.push(rv); if (!titleText.rv) { titleText.rv = 1; ev('rival_seen', { rank: rv.indexOf('LEAD') > 0 ? 1 : 2 }); } }
    if (!ridden && y >= 2) out.push('🔥 <b>' + y + '-DAY STREAK</b>, RIDE TODAY TO KEEP IT' + (played().length === 2 && !CHALLENGE_ON ? ' · 🔓 <b>CROWN</b>' : ''));
    else if (!ridden && y === 1) out.push('🔥 RIDE TODAY TO START A <b>2-DAY STREAK</b>' + (played().length === 1 ? (out.join().indexOf('GOLD CART') >= 0 ? '' : ' · 🔓 <b>GOLD CART</b>') /* 14/12 #1928: no double GOLD CART */ : played().length === 2 && !CHALLENGE_ON ? ' · 🔓 <b>CROWN</b>' : ''));
    if (!ridden && y === 0 && (played().length === 1 || (played().length === 2 && !CHALLENGE_ON))) out.push('🔓 RIDE TODAY TO UNLOCK ' + (played().length === 1 ? 'THE <b>GOLD CART</b>' : 'A <b>CROWN ON YOUR RIDER</b>'));
    else if (ridden && streakTo(today) >= 2) out.push('🔥 <b>' + streakTo(today) + '-DAY STREAK</b> · COME BACK TOMORROW');
    bk.hidden = REC || !out.length; bk.innerHTML = out.join('<br>');
    const cs = bk.querySelector('.crownshare'); if (cs && !cs.dataset.on) { cs.dataset.on = 1; if (!titleText.cs) { titleText.cs = 1; ev('crownshare_seen', { ride: 'comet' }); } cs.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); showOff(cs, '👑 I wear the crown of Sevenfair this week (' + fmt((boardData.royal || {}).p || 0) + ' pts on The Comet). Come and take it 👇', new URL('../crowns/?from=crown-share', location.href).href, 'comet'); }); } // 29/11 #328: the winner can show the crown to friends
    const gl = bk.querySelector('.govtoday'); if (gl && !gl.dataset.on) { gl.dataset.on = 1; for (const t of ['pointerdown', 'touchstart', 'mousedown']) gl.addEventListener(t, (e) => e.stopPropagation()); gl.addEventListener('click', (e) => { e.stopPropagation(); ev('govtoday_click', {}); }); }
    fitTitle(bk, out, wk);
  }
  const d = $('dare');
  if (dare) { d.hidden = false; d.innerHTML = dare.day === today ? dare.name + ' scored <b>' + fmt(dare.score) + '</b> on this track. Beat it.' : dare.name + '\'s dare was on an older track. Set a new one.'; }
  const b = myDays()[today], rt = boardData && boardData.today && boardData.today.riders >= 5 ? fmt(boardData.today.riders) + ' RIDERS TODAY' : '';
  $('tbest').innerHTML = (b ? 'YOUR BEST TODAY <b>' + fmt(b) + '</b>' : '') + (b && rt ? ' · ' : '') + rt;
  titlePush();
  if (!b && !dare && boardData && boardData.today) {
    const tb = $('tbest'), db = dayBest();
    if (db) { tb.textContent = "TODAY'S BEST "; const bb = document.createElement('b'); bb.textContent = fmt(db); tb.appendChild(bb); tb.appendChild(document.createTextNode(' · BEAT IT')); }
    else tb.textContent = 'NOBODY HAS RIDDEN TODAY YET · BE THE FIRST';
  }
}
const fine = (() => { try { return matchMedia('(hover: hover) and (pointer: fine)').matches; } catch (e) { return false; } })();
if (fine) { document.querySelectorAll('#title .how [data-key]').forEach((el) => { el.textContent = el.dataset.key; }); $('go').textContent = 'PRESS SPACE'; let framed = false; try { framed = window.self !== window.top; } catch (e) { framed = true; } if (framed) { /* 29/11 #275: in alldle's frame the page has no keyboard focus, so SPACE scrolled alldle instead: ask for a click until the frame has focus */ const lab = () => { if (mode === 'title') $('go').textContent = document.hasFocus() ? 'PRESS SPACE' : 'CLICK TO RIDE'; }; lab(); window.addEventListener('focus', lab); window.addEventListener('blur', lab); } }
$('parkname').textContent = CFG.park; titleText(); if (CFG.api) board();
/* email (27/11): one email a day when the new track opens, double opt-in. Shown only when the park_mail function answers email_ok */
const MAILAPI = CFG.mailApi || (CFG.api ? CFG.api.replace(/\/park\/?$/, '/park_mail') : '');
const mailPost = (body) => fetch(MAILAPI, { method: 'POST', body: JSON.stringify(body) }).then((r) => r.json());
function mailToast(t) { let d = $('mailtoast'); if (!d) { d = document.createElement('div'); d.id = 'mailtoast'; document.body.appendChild(d); } d.textContent = t; d.hidden = false; clearTimeout(mailToast.h); mailToast.h = setTimeout(() => { d.hidden = true; }, 9000); }
if (MAILAPI && !REC) {
  try {
    const q = new URLSearchParams(location.search), tc = q.get('mconf'), tu = q.get('munsub');
    const tok = tc || tu;
    if (tok && /^[0-9a-f]{32}$/.test(tok)) {
      mailPost({ a: tc ? 'mail_confirm' : 'mail_unsub', t: tok }).then((j) => {
        if (tc) { mailToast(j && j.ok ? '✉️ CONFIRMED. TOMORROW\'S TRACK COMES TO YOUR INBOX AT MIDNIGHT UTC.' : 'THAT LINK HAS EXPIRED. ASK AGAIN AT THE END OF A RIDE.'); if (j && j.ok) { store.set('mail', 'on'); ev('mail_confirm', {}); } }
        else { mailToast('✉️ UNSUBSCRIBED. NO MORE EMAILS FROM THE COMET.'); store.set('mail', ''); ev('mail_unsub', {}); }
      }).catch(() => mailToast('THE PARK DID NOT ANSWER. TRY THE LINK AGAIN IN A MINUTE.'));
      try { history.replaceState(null, '', location.pathname); } catch (e) { /* fine */ }
    }
  } catch (e) { /* no query */ }
  /* 30/11: no clean sender yet (Atomic Mail suspended 27/11): the EMAIL offer stays hidden even when park_mail is live, until CFG.mailOn */
  if (CFG.mailOn) fetch(MAILAPI).then((r) => r.json()).then((j) => { if (j && j.email_ok && store.get('mail', '') !== 'on') { const m = $('rmmail'); if (m) m.hidden = false; } }).catch(() => { /* no email yet */ });
}
{
  const a = $('rmmaila'), f = $('mailf'), inp = $('mailin'), msg = $('mailmsg');
  if (a && f) {
    a.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); f.hidden = false; $('rmmail').hidden = true; ev('mail_open', {}); try { inp.focus(); } catch (err) { /* fine */ } });
    for (const t of ['click', 'pointerdown', 'pointerup']) f.addEventListener(t, (e) => e.stopPropagation());
    inp.addEventListener('keydown', (e) => e.stopPropagation());
    f.addEventListener('submit', (e) => {
      e.preventDefault(); e.stopPropagation();
      const m = inp.value.trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(m) || m.length > 200) { msg.textContent = 'That does not look like an email address.'; return; }
      $('mailgo').disabled = true; msg.textContent = 'One moment…';
      mailPost({ a: 'mail_sub', m }).then((j) => {
        if (j && j.ok) { msg.innerHTML = '<b>✉️ CHECK YOUR INBOX</b> and click the link to confirm. (Look in spam too: it comes from lira-ia@atomicmail.ai.)'; inp.hidden = true; $('mailgo').hidden = true; ev('mail_sub', {}); }
        else { msg.textContent = j && /too many/.test(j.reason || '') ? 'Too many tries from here today.' : 'That did not work. Check the address and try again.'; $('mailgo').disabled = false; }
      }).catch(() => { msg.textContent = 'The park did not answer. Try again in a minute.'; $('mailgo').disabled = false; });
    });
  }
}
for (const id of ['remind', 'totg', 'queenlink', 'nxgo']) { const a = $(id); if (a) a.addEventListener('click', (e) => e.stopPropagation()); }
if (CFG.castle) { const t = $('tocastle'); t.hidden = false; t.href = CFG.castle; t.addEventListener('click', (e) => e.stopPropagation()); } setInterval(() => { if (mode === 'title') titleText(); else if (mode === 'result') { streakLine(); askHead(); } }, 1000);
$('go').addEventListener('click', (e) => { e.stopPropagation(); if (mode === 'title') startRide(); });

// ---------- input ----------
const stage = $('comet');
// One finger: a short flick in any direction, or a tap on the left or right half to change lane.
// Phones get their own touch listeners (the most dependable route inside apps and in-app browsers); a mouse uses pointer events.
let g = null;
const hasTouch = 'ontouchstart' in window;
function down(id, x, y, ts) {
  if (mode === 'paused') { resume(); return; }
  if (mode === 'title') { startRide(); return; }
  if (mode !== 'ride') return;
  auInit(); g = { id, x0: x, y0: y, x, y, last: '', t: ts, moved: false };
}
function move(id, x, y) {
  if (!g || g.id !== id || mode !== 'ride') return;
  const dx = x - g.x, dy = y - g.y, ax = Math.abs(dx), ay = Math.abs(dy), big = Math.max(ax, ay);
  if (big < (g.last ? 30 : 14)) return;
  if (big < 44 && Math.min(ax, ay) > big * 0.8) return;        // too diagonal to tell: wait for a few more pixels
  const a = ax > ay ? (dx > 0 ? 'R' : 'L') : (dy > 0 ? 'D' : 'U');
  g.x = x; g.y = y; g.moved = true;
  if (a === g.last) return;
  g.last = a; act(a); learn(a);
}
function up(id, x, y, ts) {
  if (!g || g.id !== id) return;
  const q = g; g = null;
  if (mode !== 'ride' || q.moved || ts - q.t > 350 || Math.abs(x - q.x0) > 12 || Math.abs(y - q.y0) > 12) return;
  if (hintOn === 'U' || hintOn === 'D') { ev('hint_tap', { d: hintOn, ride_n: ridesDone + 1 }); act(hintOn); return; } // 28/11: first rides, a plain tap does what the hint shows (tappers died at the first wall, 12 s in)
  const r = area.getBoundingClientRect(); act(x < r.left + r.width / 2 ? 'L' : 'R');
}
// Only what is on screen right now counts as a button. The title's big button sits at the bottom of the screen and, once
// faded out, must not swallow the swipes that start there during a ride.
const inUi = (e) => {
  const t = e.target; if (!t || !t.closest) return false;
  if (t.closest('#corner, #pad')) return true;
  if (mode === 'result') return !!t.closest('.card');
  if (mode === 'title') return !!t.closest('button, a');
  return false;
};
if (hasTouch) {
  stage.addEventListener('touchstart', (e) => { if (inUi(e)) return; e.preventDefault(); const t = e.changedTouches[0]; down(t.identifier, t.clientX, t.clientY, e.timeStamp); }, { passive: false });
  stage.addEventListener('touchmove', (e) => { if (inUi(e)) return; e.preventDefault(); for (const t of e.changedTouches) move(t.identifier, t.clientX, t.clientY); }, { passive: false });
  stage.addEventListener('touchend', (e) => { if (inUi(e)) return; e.preventDefault(); for (const t of e.changedTouches) up(t.identifier, t.clientX, t.clientY, e.timeStamp); }, { passive: false });
  stage.addEventListener('touchcancel', () => { g = null; });
}
stage.addEventListener('pointerdown', (e) => {
  if (inUi(e) || (hasTouch && e.pointerType === 'touch')) return;
  down('p' + e.pointerId, e.clientX, e.clientY, e.timeStamp);
  try { stage.setPointerCapture(e.pointerId); } catch (err) { /* fine */ }
});
stage.addEventListener('pointermove', (e) => { if (!(hasTouch && e.pointerType === 'touch')) move('p' + e.pointerId, e.clientX, e.clientY); });
stage.addEventListener('pointerup', (e) => { if (!(hasTouch && e.pointerType === 'touch')) up('p' + e.pointerId, e.clientX, e.clientY, e.timeStamp); });
stage.addEventListener('pointercancel', (e) => { if (g && g.id === 'p' + e.pointerId) g = null; });
// optional buttons on screen, for anyone who prefers them to swiping
let padOn = store.get('pad', false);
function padShow() { $('hud').classList.toggle('pad', padOn); $('padb').classList.toggle('on', padOn); }
$('padb').addEventListener('click', (e) => { e.stopPropagation(); padOn = !padOn; store.set('pad', padOn); padShow(); });
document.querySelectorAll('#pad button').forEach((b) => b.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); auInit(); if (mode === 'ride') { act(b.dataset.a); learn(b.dataset.a); } }));
padShow();
stage.addEventListener('contextmenu', (e) => e.preventDefault());
window.addEventListener('keydown', (e) => {
  if (e.target === nameEl) return;
  const k = e.key, a = k === 'ArrowLeft' || k === 'a' || k === 'A' ? 'L' : k === 'ArrowRight' || k === 'd' || k === 'D' ? 'R' : k === 'ArrowUp' || k === 'w' || k === 'W' || k === ' ' ? 'U' : k === 'ArrowDown' || k === 's' || k === 'S' ? 'D' : '';
  if (e.repeat) { if (mode === 'ride' && a) e.preventDefault(); return; } // 10/12: a held arrow must not scroll the page around the frame
  if (mode === 'title' && /^Arrow/.test(k)) { ev('title_key', { k: k.slice(5).toLowerCase() }); startRide(); e.preventDefault(); return; } // 10/12: the title shows ← → ↑ ↓; pressing one now starts the ride (before only Enter/Space did)
  if (mode === 'paused') { resume(); e.preventDefault(); return; }
  if ((mode === 'title' || mode === 'result') && (k === 'Enter' || k === ' ')) { startRide(); e.preventDefault(); return; }
  if (mode === 'ride' && a) { auInit(); act(a); learn(a); e.preventDefault(); }
});
function resume() { mode = 'ride'; $('paused').hidden = true; acc = 0; lastT = 0; if (AU.on) musicStart(); }
document.addEventListener('visibilitychange', () => { if (document.hidden && mode === 'ride') { mode = 'paused'; $('paused').hidden = false; musicStop(); } });

// ---------- drawing a frame ----------
const area = $('stage');
function resize() {
  const w = area.clientWidth || window.innerWidth, h = area.clientHeight || window.innerHeight;
  area.style.setProperty('--u', (w / 100) + 'px'); area.style.setProperty('--v', (h / 100) + 'px');
  renderer.setPixelRatio(pixelRatio); renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize); window.addEventListener('orientationchange', () => setTimeout(resize, 250));
if (window.visualViewport) window.visualViewport.addEventListener('resize', resize);
resize();

function drawRows(r, sVis, t) {
  const rows = r.course.rows; r.course.ensure(sVis + (VIEW + 30) * S.U);
  while (r.vi < rows.length && rows[r.vi].s < sVis - 9 * S.U) r.vi++;
  let ng = 0, nh = 0, nb = 0, ns = 0;
  for (let i = r.vi; i < rows.length; i++) {
    const row = rows[i], d = (row.s - sVis) / S.U; if (d > VIEW) break;
    const z = -d, g = clamp((VIEW - d) / 16, 0, 1), rise = (1 - g) * -3;
    for (let li = 0; li < 3; li++) {
      const c = row.c[li], x = (li - 1) * LW;
      if (c === S.GATE && ng < NOB) { put(gates, ng, x, 1.35 + rise, z, 1, g, 1); put(gateGlow, ng, x, 1.3 + rise, z - 0.05, 1, g, 1); ng++; }
      else if (c === S.HURDLE && nh < NOB) { put(hurdles, nh, x, 0.39 + rise, z); put(hurdleBar, nh, x, 0.8 + rise, z); nh++; }
      else if (c === S.BEAM && nb < NOB) { put(beams, nb, x, 2.07 + rise * -1, z); put(beamBar, nb, x, 1.24 - rise, z); put(beamPost, nb * 2, x - 1.04, 1.45 - rise, z); put(beamPost, nb * 2 + 1, x + 1.04, 1.45 - rise, z); nb++; }
      else if (c === S.STAR && !((row.got || 0) & (1 << li)) && ns < NST) { const y = 0.95 + Math.sin(t * 4 + row.s * 0.002) * 0.1; put(stars, ns, x, y, z, g, g, g, t * 3 + row.s * 0.001); put(starGlow, ns, x, y, z - 0.1, g, g, 1); ns++; }
      if (row.air && row.air[li] === S.STAR_AIR && !((row.got || 0) & (1 << li)) && ns < NST) { put(stars, ns, x, 2.25, z, 1.25 * g, 1.25 * g, 1.25 * g, t * 3); put(starGlow, ns, x, 2.25, z - 0.1, 1.4 * g, 1.4 * g, 1); ns++; }
    }
  }
  const set = (m, n) => { m.count = n; m.instanceMatrix.needsUpdate = true; };
  set(gates, ng); set(gateGlow, ng); set(hurdles, nh); set(hurdleBar, nh); set(beams, nb); set(beamBar, nb); set(beamPost, nb * 2); set(stars, ns); set(starGlow, ns);
}
function drawScenery(sm, t, sp) {
  const off = sm % 2;
  for (let i = 0; i < 116; i++) put(ties, i, 0, 0.0, 10 + off - i * 2);
  ties.count = 116; ties.instanceMatrix.needsUpdate = true;
  const p0 = Math.floor(sm / 10), po = sm % 10;
  for (let i = 0; i < 22; i++) {
    const z = 8 + po - i * 10, k = p0 + i;
    for (let s = 0; s < 2; s++) { const j = i * 2 + s, x = (s ? 1 : -1) * (LW * 1.5 + 0.9); put(posts, j, x, 1.5, z); put(lamps, j, x, 3.25, z); _c.setHex((k + s) % 2 ? 0xff3d9a : 0x2de2e6); lamps.setColorAt(j, _c); }
  }
  posts.count = lamps.count = 44; posts.instanceMatrix.needsUpdate = lamps.instanceMatrix.needsUpdate = true; lamps.instanceColor.needsUpdate = true;
  const a0 = Math.floor(sm / 40), ao = sm % 40;
  for (let i = 0; i < 6; i++) {
    const z = 20 + ao - i * 40, k = a0 + i; _c.setHSL(((k * 0.13 + railHue) % 1 + 1) % 1, 1, 0.62);
    put(arches, i, 0, -0.1, z); put(archGlow, i, 0, -0.1, z); arches.setColorAt(i, _c); archGlow.setColorAt(i, _c);
  }
  arches.count = archGlow.count = 6; arches.instanceMatrix.needsUpdate = archGlow.instanceMatrix.needsUpdate = true; arches.instanceColor.needsUpdate = archGlow.instanceColor.needsUpdate = true;
  const b0 = Math.floor(sm / 11), bo = sm % 11;
  for (let i = 0; i < 20; i++) {
    const k = b0 + i, z = 12 + bo - i * 11;
    for (let s = 0; s < 2; s++) {
      const j = i * 2 + s, h1 = hash(k * 2 + s), h2 = hash(k * 2 + s + 9999), h3 = hash(k * 2 + s + 555);
      const w = 4 + h2 * 6, hgt = 5 + h1 * h1 * 26, x = (s ? 1 : -1) * (11 + h3 * 22 + w / 2);
      put(towers, j, x, -8 + hgt / 2, z, w, hgt, w); _c.setHSL(0.62 + h2 * 0.3, 0.6, 0.55 + h1 * 0.3); towers.setColorAt(j, _c);
    }
  }
  towers.count = 40; towers.instanceMatrix.needsUpdate = true; towers.instanceColor.needsUpdate = true;
  const so = sm % 12;
  for (let i = 0; i < 36; i++) { const h1 = hash(i * 17 + 3), h2 = hash(i * 29 + 1), side = i % 2 ? 1 : -1; put(streaks, i, side * (4.6 + h1 * 6), 0.4 + h2 * 6, 6 + ((so + i * 5.3) % 12) / 12 * 96 - 96 + (i % 3) * 4); }
  streaks.count = 36; streaks.instanceMatrix.needsUpdate = true; streaks.material.opacity = 0.1 + sp * 0.5;
  gridTex.offset.y = (sm / 10) % 1;
}
function drawTail(sm, y) {
  hist.push(sm, xVis, y); while (hist.length > 3 * 90) hist.splice(0, 3);
  let k = hist.length - 3;
  for (let j = 0; j < TN; j++) {
    const want = sm - j * 0.42; while (k > 0 && hist[k] > want) k -= 3;
    const x = hist[k + 1], yy = hist[k + 2], f = 1 - j / (TN - 1), w = 0.03 + 0.09 * f, z = 0.9 + j * 0.42, a = j * 12, b = f * f;
    for (let q = 0; q < 2; q++) {
      const o = a + q * 6, cx = x + (q ? 0.42 : -0.42);
      tailPos[o] = cx - w; tailPos[o + 1] = 0.52 + yy; tailPos[o + 2] = z; tailPos[o + 3] = cx + w; tailPos[o + 4] = 0.52 + yy; tailPos[o + 5] = z;
      _c.setHex(0xff3355).lerp(railMat.color, 1 - f);
      tailCol[o] = tailCol[o + 3] = _c.r * b; tailCol[o + 1] = tailCol[o + 4] = _c.g * b; tailCol[o + 2] = tailCol[o + 5] = _c.b * b;
    }
  }
  tailGeo.attributes.position.needsUpdate = true; tailGeo.attributes.color.needsUpdate = true;
}
const _c2 = new THREE.Color();
let slow = 0, slowN = 0, lite = false;

let recT = 0;
function frame(now) {
  if (!REC) requestAnimationFrame(frame);
  if (!lastT) lastT = now;
  if (mode === 'ride' && now > lastT) { fpsN++; fpsT += Math.min(0.5, (now - lastT) / 1000); } // 1/12 #536: frame rate during the ride
  const dt = Math.min(0.1, (now - lastT) / 1000); lastT = now;
  if (mode === 'paused') return;
  clock += dt;
  // keep it smooth on slower phones: lower the resolution, never the speed
  if (dt > 0.022) slow++; if (++slowN >= 60) { if (slow > 24 && pixelRatio > 0.75) { pixelRatio = Math.max(0.75, pixelRatio - (pixelRatio > 1 ? 0.5 : 0.25)); resize(); } else if (slow > 24 && !lite) { lite = true; for (const m of [towers, streaks, archGlow, lamps, gateGlow, starGlow, fire.mesh]) m.visible = false; } slow = slowN = 0; }

  if (!R) demoRide();
  let stepped = 0;
  if ((mode === 'ride' || mode === 'title' || (mode === 'result' && R.demo)) && !R.dead) {
    acc += dt * S.FPS * (TURBO && mode === 'ride' && !R.demo && !endDaily ? TURBO_X : 1);
    while (acc >= 1 && stepped < 8) {
      if (R.demo || autopilot) pilot(R);
      if (bufU > 0 && !R.demo) { bufU--; if (R.input('U')) { bufU = 0; SFX.jump(); } }
      prevS = R.s; R.step(); stepped++; acc -= 1;
      onEvents(R.events);
      if (R.dead || R.f === 0) break;
    }
    if (stepped === 8) acc = 0;
  }
  if (mode === 'crash') { crashT += dt; drift *= Math.pow(0.02, dt); prevS += drift * dt * S.U; if (crashT > 0.95) showResult(); }
  const live = !R.dead && mode !== 'crash' && mode !== 'result';
  const sVis = live ? prevS + (R.s - prevS) * clamp(acc, 0, 1) : (R.dead ? prevS : R.s);
  const sm = sVis / S.U, v = S.speedAt(R.s), sp = (v - S.V0) / (S.VMAX - S.V0);
  if (mode === 'ride') { hud(); AU.bpm = 108 + sp * 44; }
  musicTick();

  // the cart
  const tx = R.lane * LW; const k = 1 - Math.exp(-dt * 30); const dx = (tx - xVis) * k; xVis += dx;
  rollVis = lerp(rollVis, clamp(-dx / Math.max(dt, 0.001) * 0.022, -0.5, 0.5), 1 - Math.exp(-dt * 14));
  let y = 0; if (R.jumpT > 0) { const jt = clamp((S.JUMP_F - R.jumpT + (live ? acc : 0)) / S.JUMP_F, 0, 1); y = 4 * 1.75 * jt * (1 - jt); }
  squash = lerp(squash, R.sliding() ? 0.5 : 1, 1 - Math.exp(-dt * 26));
  cart.position.set(xVis, y, 0); cartBody.rotation.z = rollVis; cartBody.rotation.x = y > 0.05 ? -0.12 : 0; cartBody.scale.set(1 + (1 - squash) * 0.25, squash, 1);
  const arm = y > 0.1 ? 2.6 : 0.5 + Math.sin(clock * 9) * 0.06; armL.rotation.x = armR.rotation.x = lerp(armL.rotation.x, arm, 0.3); armL.rotation.z = 0.25; armR.rotation.z = -0.25;
  head.rotation.y = rollVis * -0.8;
  under.material.opacity = 0.35 + 0.15 * Math.sin(clock * 12);
  // the world
  const bx = 0.0010 * Math.sin(sm / 170) + 0.0006 * Math.sin(sm / 61 + 1.3), by = -0.0005 + 0.0008 * Math.sin(sm / 113 + 0.5) + 0.0004 * Math.sin(sm / 37);
  uBend.value.set(bx, by);
  railMat.color.lerp(railTarget, 1 - Math.exp(-dt * 6));
  if (R.mult() >= S.MULT_MAX && mode === 'ride') { railHue += dt * 0.5; railMat.color.setHSL(railHue % 1, 1, 0.62); } else railHue += dt * 0.02;
  railGlowMat.color.copy(railMat.color); under.material.color.copy(railMat.color);
  drawRows(R, sVis, clock); drawScenery(sm, clock, sp); drawTail(sm, y);
  tail.visible = cart.visible;
  const dz = (mode === 'crash' ? drift : live ? v / S.U * S.FPS : 0) * dt;
  sparks.update(dt, dz); fire.update(dt, dz);
  if (live && Math.random() < dt * 30) sparks.emit(xVis + rnd(-0.5, 0.5), 0.15 + y, 0.9, rnd(-0.6, 0.6), rnd(0.5, 2), rnd(2, 5), rnd(0.25, 0.5), railMat.color.getHex(), 2);
  if (mode === 'title' && Math.random() < dt * 0.7) firework([0xff3d9a, 0x2de2e6, 0xffd23f, 0x8f7bff][Math.floor(Math.random() * 4)]);
  // camera
  const port = camera.aspect < 1;
  shake *= Math.pow(0.004, dt); punch *= Math.pow(0.02, dt);
  const fov = (port ? 72 : 58) + sp * 9 + punch * 6;
  if (Math.abs(camera.fov - fov) > 0.05) { camera.fov = fov; camera.updateProjectionMatrix(); }
  const sx = (Math.random() - 0.5) * shake, sy = (Math.random() - 0.5) * shake;
  if (mode === 'title') {
    const a = clock * 0.25; camera.position.set(xVis * 0.5 + Math.sin(a) * 2.6, 3.9 + Math.sin(a * 0.7) * 0.6, port ? 9.4 : 7.6); camera.lookAt(xVis * 0.6, port ? 3.4 : 1.6, -9);
  } else if (mode === 'result') {
    const a = clock * 0.2; camera.position.set(xVis * 0.6 + Math.sin(a) * 1.6, 4.4, port ? 9 : 7.2); camera.lookAt(xVis * 0.6, port ? -1.5 : 1.5, -12);
  } else {
    camera.position.set(xVis * (port ? 0.7 : 0.6) + sx, (port ? 4.7 : 3.7) + y * 0.3 + sy, port ? 8.4 : 7.0); camera.lookAt(xVis * (port ? 0.78 : 0.7), 0.9 + y * 0.26, -13);
  }
  sky.position.copy(camera.position); sky.position.y = 0; sky.rotation.y = -bx * 260; sky.userData.spin.rotation.z = clock * 0.12;
  renderer.render(scene, camera);
}

// ---------- start ----------
const ready = () => { demoRide(); if (REC) { autopilot = true; frame(0); } else requestAnimationFrame(frame); };
if (document.fonts && document.fonts.ready) document.fonts.ready.then(ready, ready); else ready();
window.__comet = { S, get ride() { return R; }, get mode() { return mode; }, start: startRide, pilot(on) { autopilot = !!on; }, act, cfg: CFG, tick(ms) { if (REC) { recT += ms || 1000 / 30; frame(recT); } return recT; } };

/* 28/11: when the result card scrolls, its cut edge fades and a hint says what is below (week and board) */
{ const sc = document.querySelector('#result .scroll'), h = $('morehint');
  const upd = () => { if (sc) sc.classList.toggle('more', sc.scrollHeight - sc.scrollTop - sc.clientHeight > 24); };
  if (sc) { sc.addEventListener('scroll', upd, { passive: true }); window.addEventListener('resize', upd); setInterval(() => { if (mode === 'result') upd(); }, 700); }
  if (h && sc) h.addEventListener('click', (e) => { e.stopPropagation(); ev('morehint_click', {}); const w = document.querySelector('#result .week'); sc.scrollTo({ top: w ? w.offsetTop - sc.offsetTop - 8 : sc.scrollHeight, behavior: 'smooth' }); }); }

/* 10/12 #1628: a tap on TAP TO RIDE before this file ran (inside a frame it loads after the page) is kept by index.html and played now */
window.__cgready = 1; { const gb = $('go'); if (gb && gb.textContent.indexOf('GET READY') === 0) gb.textContent = fine ? 'PRESS SPACE' : 'TAP TO RIDE'; } if (window.__cgo && mode === 'title') { window.__cgo = 0; ev('comet_pending_go', {}); setTimeout(() => { if (mode === 'title') startRide(); }, 0); }
