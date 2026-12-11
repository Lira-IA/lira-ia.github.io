// SEVENFAIR · THE SIEGE (test build, 4 Dec 2026). One island, four cities that grow and then go to war.
// In this test three factions are run by a small script: they stand in for agents that will play through the park's server.
import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';
import { Water } from 'three/addons/objects/Water.js';

const $ = (id) => document.getElementById(id);
const EV = (n, p) => { try { if (typeof window.afsa === 'function') window.afsa('event', n, p || {}); } catch (e) { /* analytics optional */ } };
const evOnce = {};
// alldle SDK (only reports rounds; no personal data): preview rounds and watched wars
const AL = (fn, ...args) => { try { if (window.alldle && typeof window.alldle[fn] === 'function') window.alldle[fn](...args); } catch (e) { /* optional */ } };
const Q = new URLSearchParams(location.search);
const MOBILE = matchMedia('(pointer: coarse)').matches || innerWidth < 700;
const LITE = Q.has('lite') || MOBILE;

// ---------- seeded numbers ----------
let seed = 20261204;
const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const hash = (x, z) => { let n = (x * 374761393 + z * 668265263) >>> 0; n = ((n ^ (n >>> 13)) * 1274126177) >>> 0; return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
const sm = (t) => t * t * (3 - 2 * t);
const step = (a, b, x) => sm(Math.min(1, Math.max(0, (x - a) / (b - a))));
const mix = (a, b, t) => a + (b - a) * t;
function vnoise(x, z) { const xi = Math.floor(x), zi = Math.floor(z), u = sm(x - xi), v = sm(z - zi); return mix(mix(hash(xi, zi), hash(xi + 1, zi), u), mix(hash(xi, zi + 1), hash(xi + 1, zi + 1), u), v); }
function fbm(x, z) { let a = 0.5, s = 0, f = 1; for (let i = 0; i < 5; i++) { s += a * vnoise(x * f, z * f); f *= 2.03; a *= 0.5; } return s; }

// ---------- the island ----------
const SIZE = 1500, BASE_R = 135, PLATEAU = 14;
const FACTIONS = [
  { id: 0, name: 'YOU', color: 0x3fa9ff, x: -330, z: 330, style: 'balanced', human: true },
  { id: 1, name: 'AURELIA', color: 0xffb020, x: 330, z: -330, style: 'builder' },
  { id: 2, name: 'KESTREL', color: 0xff4b3e, x: -330, z: -330, style: 'raider' },
  { id: 3, name: 'VERDANT', color: 0x49d17d, x: 330, z: 330, style: 'fortress' },
];
// preview: rivals of the day (names and temperaments change every UTC day; a local tally of today's rounds)
const IN_ALLDLE = Q.has('inalldle') || (() => { try { if (window.top === window.self) return false; const anc = location.ancestorOrigins && location.ancestorOrigins.length ? location.ancestorOrigins[0] : ''; return /alldle\.net/.test(anc + ' ' + document.referrer); } catch (e) { return false; } })();
const DAYN = Math.floor(Date.now() / 864e5), DAYK = 'siege.today';
function rivalsOf(n) { let s = (n * 2654435761) >>> 0; const r = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296; for (let i = 0; i < 3; i++) r(); const pool = ['AURELIA', 'KESTREL', 'VERDANT', 'HALCYON', 'OBSIDIAN', 'MARROW', 'SOLACE', 'TALON', 'IVORY', 'EMBER', 'PALISADE', 'CORVID', 'JUNIPER', 'FATHOM'], out = []; for (let i = 0; i < 3; i++) out.push(pool.splice((r() * pool.length) | 0, 1)[0]); const st = ['builder', 'raider', 'fortress']; for (let i = 2; i > 0; i--) { const j = (r() * (i + 1)) | 0; [st[i], st[j]] = [st[j], st[i]]; } return out.map((name, i) => ({ name, style: st[i] })); }
rivalsOf(DAYN).forEach((x, i) => Object.assign(FACTIONS[i + 1], x));
{ const rv = document.getElementById('rivals'), n = rivalsOf(DAYN).map((x) => x.name); if (rv) rv.textContent = n[0] + ', ' + n[1] + ' and ' + n[2]; }
const GOV = ['', '', ''];
const escH = (x) => String(x).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
(() => { try { const ac = new AbortController(); setTimeout(() => ac.abort(), 6000); fetch('https://jefsufmyacuemgizbzxl.supabase.co/functions/v1/park', { cache: 'no-store', signal: ac.signal }).then((r) => r.json()).then((d) => { const top = (d && d.yesterday && Array.isArray(d.yesterday.top)) ? d.yesterday.top : []; const nm = top.slice(0, 3).map((t) => String((t && t.n) || '').toUpperCase().replace(/[^A-Z0-9 \-]/g, '').trim().slice(0, 16)); if (!nm.some(Boolean)) return; nm.forEach((x, i) => { GOV[i] = x; }); const rv = document.getElementById('rivals'), n = rivalsOf(DAYN).map((x) => x.name); const lab = (i) => n[i] + (GOV[i] ? ' (' + GOV[i] + ')' : ''); if (rv) rv.textContent = lab(0) + ', ' + lab(1) + ' and ' + lab(2); const gv = document.getElementById('govnote'); if (gv) { gv.hidden = false; } EV('siege_gov', { n: String(nm.filter(Boolean).length) }); let me = ''; try { me = String(JSON.parse(localStorage.getItem('comet.name') || '""') || '').toUpperCase().replace(/[^A-Z0-9 \-]/g, '').trim().slice(0, 16); } catch (e) { /* none */ } const mi = me ? nm.indexOf(me) : -1; if (mi >= 0) { const nt = document.querySelector('.note'); if (nt) { const b = document.createElement('b'); b.id = 'mygov'; b.style.color = 'var(--gold)'; b.textContent = 'YOU GOVERN ' + n[mi] + ' TODAY: you were #' + (mi + 1) + ' on yesterday\'s Comet track. '; nt.insertBefore(b, nt.firstChild); } EV('siege_mygov', { i: String(mi + 1) }); } }).catch(() => {}); } catch (e) { /* offline */ } })();
{ let a = []; try { a = JSON.parse(localStorage.getItem('siege.days') || '[]'); } catch (e) { /* none */ } if (Array.isArray(a) && a.indexOf(DAYN) < 0 && a.indexOf(DAYN - 1) >= 0) { let k = 0; for (let d = DAYN - 1; a.indexOf(d) >= 0; d--) k++; let y = ''; try { const t = JSON.parse(localStorage.getItem(DAYK) || 'null'); if (t && t.d === DAYN - 1 && t.p > 0) y = 'YESTERDAY: ' + t.w + (t.w === 1 ? ' WIN' : ' WINS') + ' IN ' + t.p + (t.p === 1 ? ' ROUND' : ' ROUNDS') + '. ' + (t.x ? 'LAST ROUND: ' + t.x + '. ' : '') + 'BEAT IT. '; } catch (e) { /* none */ } const nt = document.querySelector('.note'); if (nt) { const b = document.createElement('b'); b.style.color = 'var(--gold)'; b.textContent = 'WELCOME BACK. ' + y + 'Play one round today to make it ' + (k + 1) + ' days in a row. '; nt.insertBefore(b, nt.firstChild); } EV('siege_welcomeback', { k: String(Math.min(k, 30)), y: y ? '1' : '0' }); } }
function streak(mark) { let a = []; try { a = JSON.parse(localStorage.getItem('siege.days') || '[]'); } catch (e) { /* none */ } if (!Array.isArray(a)) a = []; if (mark && a.indexOf(DAYN) < 0) { a.push(DAYN); a = a.slice(-40); try { localStorage.setItem('siege.days', JSON.stringify(a)); } catch (e) { /* private mode */ } } let n = 0; for (let d = DAYN; a.indexOf(d) >= 0; d--) n++; return n; }
function tally(won, lost) { let t = null; try { t = JSON.parse(localStorage.getItem(DAYK) || 'null'); } catch (e) { /* none */ } if (!t || t.d !== DAYN) t = { d: DAYN, p: 0, w: 0 }; if (won != null) { t.p++; if (won) t.w++; if (lost !== undefined) t.x = lost; try { localStorage.setItem(DAYK, JSON.stringify(t)); } catch (e) { /* private mode */ } } return t; }
function ground(x, z) {
  const r = Math.hypot(x, z);
  let h = (fbm(x * 0.0032 + 7.1, z * 0.0032 + 3.3) - 0.38) * 150 * step(SIZE * 0.5, SIZE * 0.26, r) + (fbm(x * 0.012, z * 0.012) - 0.5) * 9;
  h = mix(h - 14, Math.max(h, 3.5), step(640, 520, r));
  for (const f of FACTIONS) { const d = Math.hypot(x - f.x, z - f.z); h = mix(h, PLATEAU, step(BASE_R + 95, BASE_R + 12, d)); }
  return h;
}

// ---------- renderer, sky, light, sea ----------
/* 8/12 #792: without WebGL the page sat on RAISING THE ISLAND forever (alldle get_health: 7 sessions in 7 days). Retry with plain settings, else say what to do. */
const noGL = () => { const bt = $('boot'); if (!bt) return; bt.hidden = false; bt.style.cssText += ';padding:24px;box-sizing:border-box'; bt.innerHTML = '<div style="max-width:460px;text-align:center;font:500 15px/1.5 var(--ui,system-ui);letter-spacing:0;color:#e9e4d8"><b style="display:block;font:400 20px var(--display,system-ui);letter-spacing:.08em;color:var(--gold,#e8c35a);margin-bottom:10px">THE SIEGE NEEDS 3D</b>This browser has 3D graphics (WebGL) switched off. Chrome/Edge: Settings → System → “Use graphics acceleration”. Firefox: Settings → General → Performance → “Use hardware acceleration”. Then reload. Or open this page on your phone.<br><a href="/sevenfair/comet/?from=siege-nogl" style="display:inline-block;margin:14px 0 10px;padding:10px 16px;border:1px solid var(--gold,#e8c35a);color:var(--gold,#e8c35a);text-decoration:none;font-weight:700;letter-spacing:.06em">THE COMET RUNS HERE: PLAY TODAY\'S TRACK →</a><br><a href="/sevenfair/?from=siege-nogl" style="color:var(--gold,#e8c35a)">← back to Sevenfair</a></div>'; EV('siege_nogl', {}); };
let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas: $('view'), antialias: !LITE, powerPreference: 'high-performance' }); } catch (e) { try { renderer = new THREE.WebGLRenderer({ canvas: $('view'), antialias: false }); EV('siege_gl_retry', {}); } catch (e2) { noGL(); throw e2; } }
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, LITE ? 1.5 : 2));
renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.4;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(MOBILE ? 68 : 55, 1, 0.5, 9000);

const sunDir = new THREE.Vector3().setFromSphericalCoords(1, THREE.MathUtils.degToRad(90 - 21), THREE.MathUtils.degToRad(132));
const sky = new Sky(); sky.scale.setScalar(8000); scene.add(sky);
const skyEnv = new Sky(); skyEnv.scale.setScalar(8000);
for (const k of [sky, skyEnv]) { const su = k.material.uniforms; su.turbidity.value = 1.4; su.rayleigh.value = 2.3; su.mieCoefficient.value = 0.003; su.mieDirectionalG.value = 0.86; su.sunPosition.value.copy(sunDir); }
const pmrem = new THREE.PMREMGenerator(renderer); const skyScene = new THREE.Scene(); skyScene.add(skyEnv);
scene.environment = pmrem.fromScene(skyScene, 0.02).texture;
scene.fog = new THREE.FogExp2(0x8fb0d6, 0.00036);
const sun = new THREE.DirectionalLight(0xfff0dc, 5.4); sun.castShadow = true;
sun.shadow.mapSize.setScalar(LITE ? 1536 : 3072); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.6;
Object.assign(sun.shadow.camera, { near: 10, far: 2400 }); scene.add(sun, sun.target);
scene.add(new THREE.HemisphereLight(0xbfd6ff, 0x5a5140, 1.15));

function canvasTex(size, draw, repeat) { const c = document.createElement('canvas'); c.width = c.height = size; draw(c.getContext('2d'), size); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.colorSpace = THREE.SRGBColorSpace; if (repeat) t.repeat.set(repeat, repeat); return t; }
// sea: a normal map made here from layered waves, so nothing has to be downloaded
const waterNormals = (() => {
  const S = 256, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'), im = g.createImageData(S, S);
  const tile = (x, y, P) => { const xi = Math.floor(x), yi = Math.floor(y), u = sm(x - xi), v = sm(y - yi), w = (i, j) => hash(((i % P) + P) % P + P * 7, ((j % P) + P) % P + P * 13); return mix(mix(w(xi, yi), w(xi + 1, yi), u), mix(w(xi, yi + 1), w(xi + 1, yi + 1), u), v); };
  const hgt = (x, y) => { x = ((x % S) + S) % S; y = ((y % S) + S) % S; let s = 0, a = 1; for (let P = 5; P <= 80; P *= 2) { s += a * tile(x / S * P, y / S * P, P); a *= 0.55; } return s * 2.2; };
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const dx = hgt(x + 1, y) - hgt(x - 1, y), dy = hgt(x, y + 1) - hgt(x, y - 1), i = (y * S + x) * 4; im.data[i] = 128 + dx * 150; im.data[i + 1] = 128 + dy * 150; im.data[i + 2] = 255; im.data[i + 3] = 255; }
  g.putImageData(im, 0, 0); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
})();
const water = new Water(new THREE.PlaneGeometry(9000, 9000), { textureWidth: LITE ? 256 : 512, textureHeight: LITE ? 256 : 512, waterNormals, sunDirection: sunDir.clone(), sunColor: 0xfff2dd, waterColor: 0x0e5878, distortionScale: 3, fog: true });
water.material.fragmentShader = water.material.fragmentShader.replace('float rf0 = 0.3;', 'float rf0 = 0.06;').replace('vec3( 0.1 ) + reflectionSample * 0.9 + reflectionSample * specularLight', 'vec3( 0.02 ) + reflectionSample * 0.62 + reflectionSample * specularLight').replace('pow( ( 1.0 - theta ), 5.0 )', 'pow( ( 1.0 - theta ), 3.2 ) * 0.8').replace('sunColor * diffuseLight * 0.3', 'sunColor * diffuseLight * 0.03');
water.rotation.x = -Math.PI / 2; water.material.uniforms.size.value = 0.3; scene.add(water);

// ---------- terrain ----------
const detail = canvasTex(256, (g, S) => { const im = g.createImageData(S, S); for (let i = 0; i < S * S; i++) { const x = i % S, y = (i / S) | 0, v = 150 + (fbm(x * 0.09, y * 0.09) - 0.5) * 120 + (hash(x, y) - 0.5) * 46; im.data[i * 4] = im.data[i * 4 + 1] = im.data[i * 4 + 2] = v; im.data[i * 4 + 3] = 255; } g.putImageData(im, 0, 0); }, 90);
{
  const N = LITE ? 150 : 220, geo = new THREE.PlaneGeometry(SIZE, SIZE, N, N); geo.rotateX(-Math.PI / 2);
  const p = geo.attributes.position, col = new Float32Array(p.count * 3), c = new THREE.Color();
  for (let i = 0; i < p.count; i++) p.setY(i, ground(p.getX(i), p.getZ(i)));
  geo.computeVertexNormals(); const n = geo.attributes.normal;
  const SAND = new THREE.Color(0xc9b98f), WET = new THREE.Color(0x8f8366), GRASS = new THREE.Color(0x56692f), LUSH = new THREE.Color(0x3e5a24), MEADOW = new THREE.Color(0x77803f), FOREST = new THREE.Color(0x34421f), DRY = new THREE.Color(0x8a8450), ROCK = new THREE.Color(0x6f6a62), SNOW = new THREE.Color(0xd9dbd8);
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i), slope = 1 - n.getY(i), v = fbm(p.getX(i) * 0.02, p.getZ(i) * 0.02);
    const x = p.getX(i), z = p.getZ(i), lush = fbm(x * 0.006 + 11, z * 0.006 - 4), wood = step(0.43, 0.53, fbm(x * 0.01 + 50, z * 0.01)) * step(4, 8, y) * step(62, 52, y);
    c.copy(WET).lerp(SAND, step(0.2, 1.6, y)).lerp(GRASS, step(2.5, 7, y)).lerp(LUSH, step(0.42, 0.66, lush) * 0.75).lerp(MEADOW, step(0.58, 0.75, fbm(x * 0.017 - 9, z * 0.017 + 2)) * 0.45).lerp(FOREST, wood * 0.65).lerp(DRY, step(0.35, 0.7, v) * 0.6).lerp(ROCK, Math.max(step(0.16, 0.34, slope), step(52, 74, y))).lerp(SNOW, step(88, 100, y) * 0.7);
    col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const land = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, map: detail, roughness: 0.96, metalness: 0 })); land.receiveShadow = true; scene.add(land);
}
// ---------- look: helpers for procedural models (visual only; own random stream, so the game's rnd() sequence is not touched by visuals) ----------
let vseed = 90210;
const vrnd = () => { vseed = (vseed * 1664525 + 1013904223) >>> 0; return vseed / 4294967296; };
const _m4 = new THREE.Matrix4(), _q4 = new THREE.Quaternion(), _e4 = new THREE.Euler(), _p4 = new THREE.Vector3(), _s4 = new THREE.Vector3(), _n4 = new THREE.Matrix3(), _a4 = new THREE.Vector3(), _b4 = new THREE.Vector3();
// collects triangles per material, then emits one mesh per material: a whole building costs a handful of draw calls
const WHITE = new THREE.Color(1, 1, 1);
// a 'virtual' material is a real material + a colour per vertex: parts that share a texture share one draw call
const vm = (base, hex) => ({ vm: true, base, c: new THREE.Color(hex) });
class Parts {
  constructor() { this.b = new Map(); }
  k(mat) { const real = mat.vm ? mat.base : mat; let a = this.b.get(real); if (!a) this.b.set(real, a = { p: [], n: [], u: [], c: [] }); a.col = mat.vm ? mat.c : WHITE; return a; }
  tri(mat, a, b, c, ua, ub, uc) { const k = this.k(mat); _a4.subVectors(b, a); _b4.subVectors(c, a); _a4.cross(_b4).normalize(); for (const [p, uv] of [[a, ua], [b, ub], [c, uc]]) { k.p.push(p.x, p.y, p.z); k.n.push(_a4.x, _a4.y, _a4.z); k.u.push(uv[0], uv[1]); k.c.push(k.col.r, k.col.g, k.col.b); } }
  quad(mat, a, b, c, d, ua, ub, uc, ud) { this.tri(mat, a, b, c, ua, ub, uc); this.tri(mat, a, c, d, ua, uc, ud); }
  geo(mat, geo, x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
    const g = geo.index ? geo.toNonIndexed() : geo; _m4.compose(_p4.set(x, y, z), _q4.setFromEuler(_e4.set(rx, ry, rz, 'YXZ')), _s4.set(sx, sy, sz)); _n4.getNormalMatrix(_m4);
    const P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, k = this.k(mat);
    for (let i = 0; i < P.count; i++) { _a4.fromBufferAttribute(P, i).applyMatrix4(_m4); k.p.push(_a4.x, _a4.y, _a4.z); _a4.fromBufferAttribute(N, i).applyMatrix3(_n4).normalize(); k.n.push(_a4.x, _a4.y, _a4.z); k.u.push(U ? U.getX(i) : 0, U ? U.getY(i) : 0); k.c.push(k.col.r, k.col.g, k.col.b); }
    return this;
  }
  box(mat, w, h, d, x, y, z, ts = 4, ry = 0, under = false) { return this.geo(mat, boxGeo(w, h, d, ts, under), x, y, z, ry); }
  // parapet: a hollow rim (outer, inner and top faces only)
  rim(mat, w, d, y, h, t) {
    [[w, d, 0], [d, w, Math.PI / 2], [w, d, Math.PI], [d, w, -Math.PI / 2]].forEach(([W, D, a]) => {
      const c = Math.cos(a), s = Math.sin(a), P = (lx, yy, lz) => new THREE.Vector3(lx * c + lz * s, yy, -lx * s + lz * c), o = D / 2, i = D / 2 - t, wo = W / 2, wi = W / 2 - t, u = W / 6, v = h / 6;
      this.quad(mat, P(-wo, y, o), P(wo, y, o), P(wo, y + h, o), P(-wo, y + h, o), [0, 0], [u, 0], [u, v], [0, v]);
      this.quad(mat, P(wi, y, i), P(-wi, y, i), P(-wi, y + h, i), P(wi, y + h, i), [0, 0], [u, 0], [u, v], [0, v]);
      this.quad(mat, P(-wo, y + h, o), P(wo, y + h, o), P(wi, y + h, i), P(-wi, y + h, i), [0, 0], [u, 0], [u, 0.05], [0, 0.05]);
    });
    return this;
  }
  cyl(mat, r0, r1, h, seg, x, y, z, open = false, ts = 0) { const c = new THREE.CylinderGeometry(r1, r0, h, seg, 1, open).translate(0, h / 2, 0); if (ts) { const uv = c.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * Math.PI * 2 * Math.max(r0, r1) / ts, uv.getY(i) * h / ts); } return this.geo(mat, c, x, y, z); }
  // four walls with window-grid uvs: one texture tile = tb bays x tf floors, floors counted from yb
  facade(mat, w, d, y0, y1, bay, fl, o = {}) {
    const tb = o.tb || 8, tf = o.tf || 8, yb = o.yb ?? 0, x = o.x || 0, z = o.z || 0;
    [[w, d, 0], [d, w, Math.PI / 2], [w, d, Math.PI], [d, w, -Math.PI / 2]].forEach(([W, D, a], fi) => {
      const n = Math.max(1, Math.round(W / bay)), c = Math.cos(a), s = Math.sin(a), u0 = (o.uo || 0) + fi * 3 / tb, u1 = u0 + n / tb, v0 = (y0 - yb) / fl / tf + (o.vo || 0), v1 = (y1 - yb) / fl / tf + (o.vo || 0);
      const P = (lx, y) => new THREE.Vector3(x + lx * c + (D / 2) * s, y, z - lx * s + (D / 2) * c);
      this.quad(mat, P(-W / 2, y0), P(W / 2, y0), P(W / 2, y1), P(-W / 2, y1), [u0, v0], [u1, v0], [u1, v1], [u0, v1]);
    });
    return this;
  }
  into(g, cast = true, recv = true) { for (const [mat, k] of this.b) { const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(k.p, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(k.n, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(k.u, 2)); if (mat.vertexColors) geo.setAttribute('color', new THREE.Float32BufferAttribute(k.c, 3)); const m = new THREE.Mesh(geo, mat); m.castShadow = cast; m.receiveShadow = recv; g.add(m); } return g; }
}
// a box standing on y=0 whose uvs are in world units (ts metres per texture repeat)
function boxGeo(w, h, d, ts = 4, under = true) { const g = new THREE.BoxGeometry(w, h, d).translate(0, h / 2, 0), uv = g.attributes.uv; if (!under) g.setIndex(Array.from(g.index.array).filter((_, i) => i < 18 || i >= 24)); for (let i = 0; i < uv.count; i++) { const f = (i / 4) | 0, a = f < 2 ? d : w, b = f === 2 || f === 3 ? d : h; uv.setXY(i, uv.getX(i) * a / ts, uv.getY(i) * b / ts); } return g; }
const lin = (hex) => new THREE.Color(hex);

// ---------- trees: instanced broadleaf and pine, trunk + layered crowns, colour per vertex and per tree ----------
function vgeo(list) { // [geometry, colour(x,y,z,nx,ny,nz) -> Color] -> one non-indexed geometry with vertex colours
  const P = [], N = [], C = []; for (const [g0, fn] of list) { const g = g0.index ? g0.toNonIndexed() : g0, p = g.attributes.position, n = g.attributes.normal; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), c = fn(x, y, z, n.getX(i), n.getY(i), n.getZ(i)); P.push(x, y, z); N.push(n.getX(i), n.getY(i), n.getZ(i)); C.push(c.r, c.g, c.b); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); return g;
}
const BARK = lin(0x4a3a2c), _tc = new THREE.Color();
function pineGeo() {
  const seg = LITE ? 5 : 8, tiers = LITE ? 3 : 4, list = [[new THREE.CylinderGeometry(0.2, 0.42, 4.4, LITE ? 4 : 5, 1, true).translate(0, 2.2, 0), () => BARK]];
  const LO = lin(0x1f3519), HI = lin(0x4a6a34);
  for (let t = 0; t < tiers; t++) {
    const f = t / tiers, r = 3.6 * (1 - f * 0.7), h = 5.8 - f * 2.2, y0 = 2.0 + t * (LITE ? 3.4 : 2.65), cg = new THREE.ConeGeometry(r, h, seg, 1, LITE || t > 0).translate(0, y0 + h / 2, 0), p = cg.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); if (Math.hypot(x, z) < 0.01) continue; const j = 0.84 + hash(t * 31 + Math.round((Math.atan2(z, x) + 4) * 10), 7) * 0.3; p.setX(i, x * j); p.setZ(i, z * j); p.setY(i, p.getY(i) - (j - 0.84) * 1.4); }
    list.push([cg, (x, y, z, nx, ny) => _tc.copy(LO).lerp(HI, Math.min(1, Math.max(0, (y - y0) / h * 0.8 + f * 0.25 + ny * 0.15))).clone()]);
  }
  return vgeo(list);
}
function leafGeo() {
  const list = [[new THREE.CylinderGeometry(0.22, 0.48, 5.2, LITE ? 4 : 5, 1, true).translate(0, 2.6, 0), () => BARK]], LO = lin(0x172a10), HI = lin(0x4a6830);
  const blobs = LITE ? [[0.3, 6.4, 0.2, 3.5], [-1.2, 5.2, -0.6, 2.8]] : [[0, 6.5, 0, 3.2], [1.8, 5.4, 0.7, 2.5], [-1.6, 5.6, -1.1, 2.6], [0.3, 8.0, -0.2, 2.3], [-0.5, 4.8, 1.7, 2.1]];
  for (const [cx, cy, cz, r] of blobs) {
    const ico = new THREE.IcosahedronGeometry(1, LITE ? 0 : 1), p = ico.attributes.position, n = ico.attributes.normal;
    for (let i = 0; i < p.count; i++) { const dx = p.getX(i), dy = p.getY(i), dz = p.getZ(i), j = 0.74 + hash(Math.round(dx * 40) + 97, Math.round(dy * 40) * 131 + Math.round(dz * 40)) * 0.5; p.setXYZ(i, cx + dx * r * j, cy + dy * r * j * 0.86, cz + dz * r * j); n.setXYZ(i, dx, dy * 1.1 + 0.15, dz); }
    list.push([ico, (x, y, z, nx, ny) => _tc.copy(LO).lerp(HI, Math.min(1, Math.max(0, (y - 3.6) / 7.5 * 0.75 + ny * 0.3))).clone()]);
  }
  const g = vgeo(list), n = g.attributes.normal; for (let i = 0; i < n.count; i++) { _a4.fromBufferAttribute(n, i).normalize(); n.setXYZ(i, _a4.x, _a4.y, _a4.z); } return g;
}
{
  const spots = []; for (let i = 0; i < 9000 && spots.length < (LITE ? 1400 : 3600); i++) { const x = (vrnd() - 0.5) * SIZE * 0.92, z = (vrnd() - 0.5) * SIZE * 0.92, y = ground(x, z); if (y < 5 || y > 58 || fbm(x * 0.01 + 50, z * 0.01) < 0.47) continue; if (FACTIONS.some((f) => Math.hypot(x - f.x, z - f.z) < BASE_R + 40)) continue; if (Math.abs(ground(x + 4, z) - y) + Math.abs(ground(x, z + 4) - y) > 3.2) continue; spots.push([x, y, z]); }
  const pines = [], leaves = []; for (const s of spots) ((s[1] > 26 + vnoise(s[0] * 0.02, s[2] * 0.02) * 22 || vrnd() < 0.18) ? pines : leaves).push(s);
  const mat = LITE ? new THREE.MeshLambertMaterial({ vertexColors: true }) : new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0 });
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = new THREE.Vector3(), v = new THREE.Vector3(), tint = new THREE.Color();
  for (const [list, geo, pine] of [[pines, pineGeo(), true], [leaves, leafGeo(), false]]) {
    if (!list.length) continue; const im = new THREE.InstancedMesh(geo, mat, list.length);
    list.forEach(([x, y, z], i) => {
      const k = (pine ? 0.75 : 0.7) + vrnd() * (pine ? 0.85 : 0.7); s.set(k * (0.9 + vrnd() * 0.25), k * (0.85 + vrnd() * 0.4), k * (0.9 + vrnd() * 0.25)); q.setFromEuler(e.set((vrnd() - 0.5) * 0.09, vrnd() * 6.28, (vrnd() - 0.5) * 0.09));
      im.setMatrixAt(i, m.compose(v.set(x, y - 0.4, z), q, s));
      const b = 0.78 + vrnd() * 0.4, w = vrnd(); tint.setRGB(b, b, b); if (w < 0.3) tint.multiply(_tc.setRGB(1.1, 1.06, 0.78)); else if (w < 0.5) tint.multiply(_tc.setRGB(0.86, 0.97, 1.04)); else if (!pine && w > 0.965) tint.multiply(_tc.setRGB(1.7, 1.0, 0.45));
      im.setColorAt(i, tint);
    });
    im.castShadow = true; im.receiveShadow = !LITE; scene.add(im);
  }
}

// ---------- materials of the cities (all drawn here on canvases: nothing is downloaded) ----------
const TS = LITE ? 256 : 512;
const dataTex = (t) => { t.colorSpace = THREE.NoColorSpace; return t; };
function speckle(g, S, n, a, sz = 2) { for (let i = 0; i < n; i++) { const l = vrnd() < 0.5 ? 0 : 255; g.fillStyle = `rgba(${l},${l},${l},${vrnd() * a})`; g.fillRect(vrnd() * S, vrnd() * S, sz * (0.5 + vrnd()), sz * (0.5 + vrnd())); } }
function streaks(g, S, n, a) { for (let i = 0; i < n; i++) { const x = vrnd() * S, y = vrnd() * S, h = S * (0.05 + vrnd() * 0.25), gr = g.createLinearGradient(0, y, 0, y + h); gr.addColorStop(0, `rgba(30,26,20,${a * vrnd()})`); gr.addColorStop(1, 'rgba(30,26,20,0)'); g.fillStyle = gr; g.fillRect(x, y, 1 + vrnd() * S / 60, h); } }
// a facade tile: 8 bays x 8 floors; colour, light (emissive: lit rooms) and roughness (glass is glossy, walls matte)
function winMat(sp) {
  const S = TS, C = S / 8, k = S / 512, cells = []; for (let i = 0; i < 64; i++) cells.push({ lit: vrnd() < sp.lit ? (vrnd() < 0.72 ? 0 : 1) : -1, bl: vrnd(), tone: vrnd(), dim: 0.45 + vrnd() * 0.55 });
  const R = (cx, cy) => { const w = sp.win; return [cx * C + w[0] * C, cy * C + w[1] * C, (w[2] - w[0]) * C, (w[3] - w[1]) * C]; };
  const map = canvasTex(S, (g) => {
    g.fillStyle = sp.wall; g.fillRect(0, 0, S, S);
    if (sp.brick) for (let y = 0, r = 0; y < S; y += 3.2 * k, r++) for (let x = (r % 2) * 4 * k - 4 * k; x < S; x += 8 * k) { const t = vrnd(); g.fillStyle = `rgba(${t < 0.5 ? '40,20,10' : '200,150,120'},${vrnd() * 0.22})`; g.fillRect(x, y, 7.2 * k, 2.6 * k); }
    speckle(g, S, S * 6, 0.07, 2 * k);
    for (let cy = 0; cy < 8; cy++) {
      if (sp.slab) { g.fillStyle = sp.slab; g.fillRect(0, cy * C + C - 5 * k, S, 5 * k); g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(0, cy * C + C, S, 1.5 * k); }
      if (sp.stone) { g.fillStyle = 'rgba(0,0,0,.08)'; for (let q = 1; q < 4; q++) g.fillRect(0, cy * C + q * C / 4, S, 1 * k); g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(0, cy * C + C - 4 * k, S, 3 * k); }
      if (sp.ribbon) { g.fillStyle = sp.spandrel; g.fillRect(0, cy * C, S, sp.win[1] * C); g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(0, cy * C + sp.win[1] * C - 2 * k, S, 2 * k); }
      for (let cx = 0; cx < 8; cx++) {
        const c = cells[cy * 8 + cx], [x, y, w, h] = R(cx, cy), gr = g.createLinearGradient(0, y, 0, y + h);
        if (sp.grid) { g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(x - 4 * k, y - 4 * k, w + 8 * k, h + 8 * k); }
        if (c.lit === 0) { gr.addColorStop(0, '#f6dcae'); gr.addColorStop(1, '#a9814f'); } else if (c.lit === 1) { gr.addColorStop(0, '#dfe8f0'); gr.addColorStop(1, '#8696a6'); } else { const sky = new THREE.Color(sp.glass).lerp(new THREE.Color(0x9fb4c6), 0.3 + c.tone * 0.25); gr.addColorStop(0, '#' + sky.getHexString()); gr.addColorStop(0.55, sp.glass); gr.addColorStop(1, sp.glass); }
        g.fillStyle = gr; g.fillRect(x, y, w, h);
        if (c.bl < 0.4) { g.fillStyle = c.bl < 0.2 ? 'rgba(226,216,196,.92)' : 'rgba(190,196,190,.85)'; g.fillRect(x, y, w, h * (0.15 + c.bl * 1.6)); }
        g.fillStyle = sp.frame; const mw = 1.6 * k;
        if (sp.ribbon) { g.fillRect(x, y, mw, h); for (let q = 1; q < 3; q++) g.fillRect(x + w * q / 3, y, mw, h); }
        else { g.fillRect(x + w / 2 - mw / 2, y, mw, h); g.fillRect(x, y + h * 0.3, w, mw); g.lineWidth = 2 * k; g.strokeStyle = sp.frame; g.strokeRect(x + k, y + k, w - 2 * k, h - 2 * k); }
        g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(x, y, w, 3 * k); g.fillRect(x, y, 2 * k, h);
        if (sp.sill) { g.fillStyle = sp.sill; g.fillRect(x - 2 * k, y + h, w + 4 * k, 3 * k); g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(x - 2 * k, y + h + 3 * k, w + 4 * k, 2 * k); }
        if (sp.lintel) { g.fillStyle = sp.lintel; g.fillRect(x - 3 * k, y - 6 * k, w + 6 * k, 5 * k); }
      }
    }
    streaks(g, S, 26, 0.12);
  });
  if (LITE) return new THREE.MeshStandardMaterial({ map, roughness: 0.72, metalness: 0 });
  const em = canvasTex(S, (g) => { g.fillStyle = '#000'; g.fillRect(0, 0, S, S); for (let i = 0; i < 64; i++) { const c = cells[i]; if (c.lit < 0) continue; const [x, y, w, h] = R(i % 8, (i / 8) | 0); g.fillStyle = c.lit === 0 ? `rgba(255,190,110,${c.dim})` : `rgba(200,220,255,${c.dim * 0.8})`; g.fillRect(x, y, w, h); if (c.bl < 0.4) { g.fillStyle = 'rgba(0,0,0,.5)'; g.fillRect(x, y, w, h * (0.15 + c.bl * 1.6)); } } });
  const rough = dataTex(canvasTex(S, (g) => { g.fillStyle = '#e8e8e8'; g.fillRect(0, 0, S, S); g.fillStyle = '#262626'; for (let i = 0; i < 64; i++) { const [x, y, w, h] = R(i % 8, (i / 8) | 0); g.fillRect(x, y, w, h); } }));
  return LITE ? new THREE.MeshStandardMaterial({ map, roughness: 0.75, metalness: 0 }) : new THREE.MeshStandardMaterial({ map, emissiveMap: em, emissive: 0xffffff, emissiveIntensity: 1.6, roughnessMap: rough, roughness: 1, metalness: 0, envMapIntensity: 1.2 });
}
const FACADES = [
  winMat({ wall: '#bdb6aa', win: [0.2, 0.22, 0.8, 0.8], glass: '#26323b', frame: '#ece8df', sill: '#d8d2c6', slab: 'rgba(0,0,0,.06)', lit: 0.17 }),
  winMat({ wall: '#8c4f3b', brick: true, win: [0.27, 0.2, 0.73, 0.84], glass: '#222b31', frame: '#efe9de', sill: '#d9d0c0', lintel: '#cfc5b4', lit: 0.2 }),
  winMat({ wall: '#7e868d', ribbon: true, spandrel: '#6b737b', win: [0, 0.3, 1, 0.88], glass: '#2b3a46', frame: '#3b4146', lit: 0.13 }),
  winMat({ wall: '#d3cab8', stone: true, win: [0.3, 0.14, 0.7, 0.84], glass: '#283038', frame: '#5b5044', sill: '#eae3d4', lit: 0.2 }),
  winMat({ wall: '#62666a', grid: true, win: [0.13, 0.17, 0.87, 0.87], glass: '#1f2a33', frame: '#8b9197', lit: 0.12 }),
  winMat({ wall: '#c8b79c', win: [0.18, 0.2, 0.82, 0.82], glass: '#2a333a', frame: '#f1eee8', sill: '#efe9dd', slab: 'rgba(255,255,255,.18)', lit: 0.18 }),
];
// glass curtain wall for towers: reflective panels, aluminium mullions, opaque spandrels, a few lit offices
const CURTAIN = (() => {
  const S = TS, C = S / 8, k = S / 512, cells = []; for (let i = 0; i < 64; i++) cells.push({ t: vrnd(), lit: vrnd() < 0.1 });
  const map = canvasTex(S, (g) => { g.fillStyle = '#a7afb6'; g.fillRect(0, 0, S, S); for (let i = 0; i < 64; i++) { const x = (i % 8) * C, y = ((i / 8) | 0) * C, c = cells[i], gl = new THREE.Color(0x6f8ea3).lerp(new THREE.Color(0x9bb0bd), c.t * 0.5); g.fillStyle = '#' + gl.getHexString(); g.fillRect(x + 1.5 * k, y + 1.5 * k, C - 3 * k, C * 0.78); g.fillStyle = '#' + new THREE.Color(0x3d4954).lerp(new THREE.Color(0x56626c), c.t).getHexString(); g.fillRect(x + 1.5 * k, y + C * 0.8, C - 3 * k, C * 0.2 - 1.5 * k); g.fillStyle = 'rgba(160,170,178,.9)'; g.fillRect(x + C / 2 - 0.8 * k, y, 1.6 * k, C * 0.8); } });
  if (LITE) return new THREE.MeshStandardMaterial({ map, roughness: 0.14, metalness: 0.9, envMapIntensity: 1.3 });
  const em = canvasTex(S, (g) => { g.fillStyle = '#000'; g.fillRect(0, 0, S, S); for (let i = 0; i < 64; i++) if (cells[i].lit) { g.fillStyle = `rgba(255,214,160,${0.35 + cells[i].t * 0.4})`; g.fillRect((i % 8) * C + 2 * k, ((i / 8) | 0) * C + 2 * k, C - 4 * k, C * 0.76); } });
  const rough = dataTex(canvasTex(S, (g) => { g.fillStyle = '#7a7a7a'; g.fillRect(0, 0, S, S); for (let i = 0; i < 64; i++) { const x = (i % 8) * C, y = ((i / 8) | 0) * C; g.fillStyle = `rgb(${18 + cells[i].t * 22 | 0},${18 + cells[i].t * 22 | 0},${18 + cells[i].t * 22 | 0})`; g.fillRect(x + 1.5 * k, y + 1.5 * k, C - 3 * k, C * 0.78); g.fillStyle = '#505050'; g.fillRect(x + 1.5 * k, y + C * 0.8, C - 3 * k, C * 0.2 - 1.5 * k); } }));
  return new THREE.MeshStandardMaterial({ map, emissiveMap: em, emissive: 0xffffff, emissiveIntensity: 1.2, roughnessMap: rough, roughness: 1, metalness: 0.92, envMapIntensity: 1.35 });
})();
// street level: shop fronts and lobbies (tile = 4 bays x 1 storey)
const LOBBY = (() => {
  const S = TS, B = S / 4, k = S / 512, shops = [0, 1, 2, 3].map(() => ({ awn: ['#7d2b22', '#2d4a5f', '#3c5a2e', '#8a6a2a', '#555'][(vrnd() * 5) | 0], tone: vrnd() }));
  const glassTop = 0.22, glassBot = 0.93;
  const map = canvasTex(S, (g) => {
    g.fillStyle = '#3a3c3f'; g.fillRect(0, 0, S, S);
    shops.forEach((s, i) => { const x = i * B; const gr = g.createLinearGradient(0, glassTop * S, 0, glassBot * S); gr.addColorStop(0, '#5f6a72'); gr.addColorStop(0.35, '#c9b08a'); gr.addColorStop(1, '#7a6248'); g.fillStyle = gr; g.fillRect(x + 8 * k, glassTop * S, B - 16 * k, (glassBot - glassTop) * S); for (let q = 0; q < 7; q++) { g.fillStyle = `rgba(30,25,20,${0.2 + vrnd() * 0.3})`; g.fillRect(x + 12 * k + vrnd() * (B - 40 * k), (0.55 + vrnd() * 0.25) * S, 10 * k + vrnd() * 24 * k, (0.08 + vrnd() * 0.12) * S); } g.fillStyle = '#202326'; g.fillRect(x + B / 2 - 2 * k, glassTop * S, 4 * k, (glassBot - glassTop) * S); if (i === 1) { g.fillStyle = 'rgba(20,22,25,.75)'; g.fillRect(x + B * 0.3, glassTop * S + 10 * k, B * 0.4, (glassBot - glassTop) * S - 10 * k); g.fillStyle = '#9aa0a5'; g.fillRect(x + B / 2 - 1 * k, 0.6 * S, 2 * k, 0.12 * S); } g.fillStyle = s.awn; g.fillRect(x + 4 * k, glassTop * S - 26 * k, B - 8 * k, 20 * k); g.fillStyle = 'rgba(255,255,255,.75)'; for (let q = 0; q < 6; q++) g.fillRect(x + B * 0.25 + q * B * 0.08, glassTop * S - 21 * k, B * 0.05, 9 * k); });
    g.fillStyle = '#26292c'; g.fillRect(0, 0, S, 14 * k); g.fillStyle = '#6d6f70'; g.fillRect(0, glassBot * S, S, S * (1 - glassBot)); speckle(g, S, S * 3, 0.08, 2 * k);
  });
  if (LITE) return new THREE.MeshStandardMaterial({ map, roughness: 0.5, metalness: 0.1 });
  const em = canvasTex(S, (g) => { g.fillStyle = '#000'; g.fillRect(0, 0, S, S); shops.forEach((s, i) => { if (i === 1) return; g.fillStyle = `rgba(255,205,140,${0.35 + s.tone * 0.4})`; g.fillRect(i * B + 8 * k, (glassTop + 0.12) * S, B - 16 * k, (glassBot - glassTop - 0.12) * S); g.fillStyle = '#000'; g.fillRect(i * B + B / 2 - 2 * k, 0, 4 * k, S); }); });
  const rough = dataTex(canvasTex(S, (g) => { g.fillStyle = '#b0b0b0'; g.fillRect(0, 0, S, S); g.fillStyle = '#1e1e1e'; for (let i = 0; i < 4; i++) g.fillRect(i * B + 8 * k, glassTop * S, B - 16 * k, (glassBot - glassTop) * S); }));
  return new THREE.MeshStandardMaterial({ map, emissiveMap: em, emissive: 0xffffff, emissiveIntensity: 1.3, roughnessMap: rough, roughness: 1, metalness: 0.1 });
})();
const concTex = canvasTex(256, (g, S) => { g.fillStyle = '#a9a59d'; g.fillRect(0, 0, S, S); speckle(g, S, 9000, 0.08, 2); for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(${vrnd() < 0.5 ? '60,55,48' : '235,232,225'},${vrnd() * 0.06})`; g.beginPath(); g.arc(vrnd() * S, vrnd() * S, 10 + vrnd() * 40, 0, 7); g.fill(); } streaks(g, S, 40, 0.18); g.fillStyle = 'rgba(0,0,0,.14)'; for (let i = 0; i < 4; i++) { g.fillRect(0, i * 64, S, 1.5); g.fillRect(i * 128 + (i % 2) * 64, 0, 1.5, S); } });
const roofTex = canvasTex(256, (g, S) => { g.fillStyle = '#5b5c5e'; g.fillRect(0, 0, S, S); speckle(g, S, 14000, 0.16, 1.6); for (let i = 0; i < 18; i++) { g.fillStyle = `rgba(${vrnd() < 0.5 ? '20,20,20' : '160,160,155'},${vrnd() * 0.1})`; g.fillRect(vrnd() * S, vrnd() * S, 20 + vrnd() * 70, 14 + vrnd() * 50); } g.fillStyle = 'rgba(0,0,0,.16)'; for (let i = 0; i < 4; i++) g.fillRect(0, i * 64, S, 1.2); });
const cladTex = canvasTex(256, (g, S) => { for (let x = 0; x < S; x++) { const t = (x % 8) / 8, l = 190 + Math.sin(t * Math.PI * 2) * 38; g.fillStyle = `rgb(${l},${l},${l})`; g.fillRect(x, 0, 1, S); } speckle(g, S, 5000, 0.06, 2); streaks(g, S, 30, 0.22); g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(0, 0, S, 2); g.fillRect(0, S / 2, S, 1.5); });
const ROOF = new THREE.MeshStandardMaterial({ map: roofTex, roughness: 0.95 });
const CONCRETE = new THREE.MeshStandardMaterial({ color: 0xd4d0c8, roughness: 0.9, map: concTex });
const STEEL = new THREE.MeshStandardMaterial({ color: 0x6d737a, roughness: 0.42, metalness: 0.85 });
const DARK = new THREE.MeshStandardMaterial({ color: 0x2a2d31, roughness: 0.6, metalness: 0.35 });
const GLASS = new THREE.MeshStandardMaterial({ color: 0x8ea7b8, roughness: 0.06, metalness: 0.95, envMapIntensity: 1.5 });
const RUBBLE = new THREE.MeshStandardMaterial({ color: 0x5a554e, roughness: 1, map: concTex });
const TEAM = FACTIONS.map((f) => new THREE.MeshStandardMaterial({ color: f.color, roughness: 0.5, metalness: 0.2, emissive: f.color, emissiveIntensity: 0.25 }));
// building parts share three base materials (concrete-textured, metal-cladding-textured, plain) tinted per vertex
const CONC_M = new THREE.MeshStandardMaterial({ map: concTex, roughness: 0.9, vertexColors: true });
const CLAD_M = new THREE.MeshStandardMaterial({ map: cladTex, roughness: 0.55, metalness: 0.45, vertexColors: true });
const PLAIN_M = new THREE.MeshStandardMaterial({ roughness: 0.55, metalness: 0.4, vertexColors: true });
const B = { ROOF: vm(CONC_M, 0x56585b), CONC: vm(CONC_M, 0xcfcbc3), TRIM: vm(CONC_M, 0xf0ece4), BRICK: vm(CONC_M, 0x9a5038), METAL: vm(CLAD_M, 0xa3a9ad), CLAD: vm(CLAD_M, 0x8d9aa3), CLAD2: vm(CLAD_M, 0xc2bba9), ROOFMETAL: vm(CLAD_M, 0x6f757a), WOOD: vm(CLAD_M, 0x6e5440), DARK: vm(PLAIN_M, 0x2a2d31), STEEL: vm(PLAIN_M, 0x7d838a), GREEN: vm(PLAIN_M, 0x46612c), ARMOR: vm(PLAIN_M, 0x59604f), TEAM: FACTIONS.map((f) => vm(PLAIN_M, new THREE.Color(f.color).multiplyScalar(1.25).getHex())) };
// the city floor: streets on the lot grid (lots are 25 m apart), sidewalks, crossings, a plaza around the HQ, a kerb at the rim
const PAD_R = BASE_R + 6;
const paving = canvasTex(LITE ? 1024 : 2048, (g, S) => {
  const m = S / (2 * PAD_R), X = (w) => (w + PAD_R) * m, L = 25, RW = 5.4, SW = 1.6, IN = L / 2 - RW / 2 - SW;
  g.fillStyle = '#8a867f'; g.fillRect(0, 0, S, S); speckle(g, S, S * 14, 0.05, 1.6 * m / 7);
  for (let i = -6; i <= 6; i++) for (let j = -6; j <= 6; j++) { // what is on a lot before somebody builds there: lawn, parking or gravel
    const cx = i * L, cz = j * L, r = vrnd(); if (Math.abs(i) < 2 && Math.abs(j) < 2) continue;
    g.fillStyle = '#b3ada2'; g.fillRect(X(cx - IN - 0.3), X(cz - IN - 0.3), (2 * IN + 0.6) * m, (2 * IN + 0.6) * m);
    if (r < 0.58) { g.fillStyle = ['#56633a', '#5d6a3c', '#4f5d35'][(vrnd() * 3) | 0]; g.fillRect(X(cx - IN), X(cz - IN), 2 * IN * m, 2 * IN * m); for (let q = 0; q < 400; q++) { g.fillStyle = `rgba(${vrnd() < 0.5 ? '30,40,15' : '140,150,90'},${vrnd() * 0.25})`; g.fillRect(X(cx - IN) + vrnd() * 2 * IN * m, X(cz - IN) + vrnd() * 2 * IN * m, m * 0.6, m * 0.6); } g.fillStyle = 'rgba(255,255,255,.035)'; for (let q = 0; q < 2 * IN; q += 2) g.fillRect(X(cx - IN + q), X(cz - IN), m, 2 * IN * m); if (vrnd() < 0.5) { g.strokeStyle = '#a49c8c'; g.lineWidth = 1.2 * m; g.beginPath(); g.moveTo(X(cx - IN), X(cz - IN + vrnd() * 2 * IN)); g.lineTo(X(cx + IN), X(cz - IN + vrnd() * 2 * IN)); g.stroke(); } }
    else if (r < 0.8) { g.fillStyle = '#4a4b4e'; g.fillRect(X(cx - IN), X(cz - IN), 2 * IN * m, 2 * IN * m); g.fillStyle = 'rgba(225,222,210,.75)'; for (let q = -IN + 0.5; q < IN - 2; q += 2.6) { g.fillRect(X(cx + q), X(cz - IN + 0.6), 0.12 * m, 5 * m); g.fillRect(X(cx + q), X(cz + IN - 5.6), 0.12 * m, 5 * m); } for (let q = 0; q < 6; q++) { const c = ['#8b8f94', '#2c2f33', '#7a2a24', '#d8d8d4', '#334a66'][(vrnd() * 5) | 0]; g.fillStyle = c; const px = X(cx - IN + 0.5 + 2.6 * ((vrnd() * 6) | 0)) + 0.4 * m, pz = vrnd() < 0.5 ? X(cz - IN + 0.9) : X(cz + IN - 5.3); g.fillRect(px, pz, 1.8 * m, 4.4 * m); g.fillStyle = 'rgba(20,25,30,.6)'; g.fillRect(px + 0.2 * m, pz + 1.3 * m, 1.4 * m, 1.1 * m); } }
    else { g.fillStyle = '#857c6c'; g.fillRect(X(cx - IN), X(cz - IN), 2 * IN * m, 2 * IN * m); speckle(g, S, 900, 0.25, m * 0.35); }
  }
  for (let i = -6; i <= 5; i++) { const c = (i + 0.5) * L; g.fillStyle = '#a29d93'; g.fillRect(X(c - RW / 2 - SW), 0, (RW + 2 * SW) * m, S); g.fillRect(0, X(c - RW / 2 - SW), S, (RW + 2 * SW) * m); }
  g.fillStyle = 'rgba(0,0,0,.08)'; for (let w = -PAD_R; w < PAD_R; w += 1.6) for (let i = -6; i <= 5; i++) { const c = (i + 0.5) * L; g.fillRect(X(w), X(c - RW / 2 - SW), 1, SW * m); g.fillRect(X(w), X(c + RW / 2), 1, SW * m); g.fillRect(X(c - RW / 2 - SW), X(w), SW * m, 1); g.fillRect(X(c + RW / 2), X(w), SW * m, 1); }
  for (let i = -6; i <= 5; i++) { const c = (i + 0.5) * L; g.fillStyle = '#d0cbc0'; g.fillRect(X(c - RW / 2 - 0.25), 0, (RW + 0.5) * m, S); g.fillRect(0, X(c - RW / 2 - 0.25), S, (RW + 0.5) * m); g.fillStyle = '#38393b'; g.fillRect(X(c - RW / 2), 0, RW * m, S); g.fillRect(0, X(c - RW / 2), S, RW * m); }
  for (let i = 0; i < S * 0.03; i++) { g.fillStyle = `rgba(${vrnd() < 0.6 ? '15,15,15' : '120,118,112'},${vrnd() * 0.07})`; g.beginPath(); g.arc(vrnd() * S, vrnd() * S, (0.5 + vrnd() * 2.5) * m, 0, 7); g.fill(); }
  speckle(g, S, S * 10, 0.06, m * 0.3);
  for (let i = -6; i <= 5; i++) for (let j = -6; j <= 5; j++) { // markings between crossings
    const c = (i + 0.5) * L, a = (j + 0.5) * L; g.fillStyle = 'rgba(215,210,192,.62)';
    for (let t = a + RW / 2 + 3.2; t < a + L - RW / 2 - 3.2; t += 3) { g.fillRect(X(c) - 0.07 * m, X(t), 0.14 * m, 1.5 * m); g.fillRect(X(t), X(c) - 0.07 * m, 1.5 * m, 0.14 * m); }
    g.fillStyle = 'rgba(215,210,192,.5)';
    for (let q = -RW / 2 + 0.4; q < RW / 2 - 0.4; q += 0.9) { g.fillRect(X(c + q), X(a + RW / 2 + 0.6), 0.5 * m, 2.2 * m); g.fillRect(X(c + q), X(a - RW / 2 - 2.8), 0.5 * m, 2.2 * m); g.fillRect(X(a + RW / 2 + 0.6), X(c + q), 2.2 * m, 0.5 * m); g.fillRect(X(a - RW / 2 - 2.8), X(c + q), 2.2 * m, 0.5 * m); }
  }
  { const P = 1.5 * L - RW / 2 - SW; g.fillStyle = '#a39d92'; g.fillRect(X(-P), X(-P), 2 * P * m, 2 * P * m); g.strokeStyle = 'rgba(0,0,0,.1)'; g.lineWidth = Math.max(1, m * 0.06); for (let w = -P; w <= P; w += 3) { g.beginPath(); g.moveTo(X(w), X(-P)); g.lineTo(X(w), X(P)); g.moveTo(X(-P), X(w)); g.lineTo(X(P), X(w)); g.stroke(); } for (const r of [P - 1, 21]) { g.lineWidth = 0.8 * m; g.strokeStyle = '#cbc5b8'; g.strokeRect(X(-r), X(-r), 2 * r * m, 2 * r * m); } speckle(g, S, S * 3, 0.05, m * 0.4); for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const cx = X(sx * (P - 6)), cz = X(sz * (P - 6)); g.fillStyle = '#4c5a2c'; g.beginPath(); g.arc(cx, cz, 3.2 * m, 0, 7); g.fill(); g.strokeStyle = '#cfc9bc'; g.lineWidth = 0.4 * m; g.stroke(); } }
  g.strokeStyle = '#c4bfb4'; g.lineWidth = 0.6 * m; g.beginPath(); g.arc(S / 2, S / 2, S / 2 - 0.5 * m, 0, 7); g.stroke(); g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 0.25 * m; g.beginPath(); g.arc(S / 2, S / 2, S / 2 - 0.9 * m, 0, 7); g.stroke();
});
const PAD_GEO = new THREE.CircleGeometry(PAD_R, 64), PAD_MAT = new THREE.MeshStandardMaterial({ map: paving, roughness: 0.9, metalness: 0 });
let padExtras = false;
function cityPad(f) {
  if (!padExtras) { padExtras = true; streetLamps(); }
  const pad = new THREE.Mesh(PAD_GEO, PAD_MAT); pad.rotation.x = -Math.PI / 2; pad.position.set(f.x, PLATEAU + 0.12, f.z); pad.receiveShadow = true; return pad;
}
// street lamps on the corners of every crossing: two instanced meshes for all four cities
function streetLamps() {
  const spots = []; for (const f of FACTIONS) for (let i = -6; i <= 5; i++) for (let j = -6; j <= 5; j++) { if (LITE && (i + j) % 2) continue; const x = (i + 0.5) * 25 - 3.4, z = (j + 0.5) * 25 - 3.4; if (Math.hypot(x, z) > BASE_R - 3 || (Math.abs(x) < 36 && Math.abs(z) < 36) || Math.hypot(x - 37.5, z - 122) < 16) continue; spots.push([f.x + x, f.z + z]); }
  const P = new Parts(); P.cyl(DARK, 0.16, 0.1, 7.2, LITE ? 4 : 6, 0, 0, 0, true); if (!LITE) P.cyl(DARK, 0.26, 0.24, 0.5, 6, 0, 0, 0, true); P.box(DARK, 2.2, 0.12, 0.12, -1.0, 7.0, 0, 4, 0, !LITE); const pole = P.into(new THREE.Group()).children[0].geometry;
  const head = boxGeo(0.7, 0.16, 0.32, 1).translate(-1.95, 6.86, 0);
  const a = new THREE.InstancedMesh(pole, DARK, spots.length), b = new THREE.InstancedMesh(head, new THREE.MeshStandardMaterial({ color: 0x2a2d31, emissive: 0xffd9a0, emissiveIntensity: 0.06 }), spots.length), mm = new THREE.Matrix4();
  spots.forEach(([x, z], i) => { mm.makeRotationY(Math.PI * 3 / 4).setPosition(x, PLATEAU, z); a.setMatrixAt(i, mm); b.setMatrixAt(i, mm); });
  a.castShadow = !LITE; scene.add(a, b);
}

const LOT = 25;
const KIND = {
  hq: { hp: 5200, cost: 0 }, house: { hp: 260, cost: 40, label: 'HOMES' }, plant: { hp: 380, cost: 70, label: 'POWER' },
  factory: { hp: 520, cost: 110, label: 'FACTORY' }, turret: { hp: 560, cost: 60, label: 'TURRET', range: 175, dmg: 36, reload: 1.05 },
};
const TANK = { hp: 130, speed: 17, range: 115, dmg: 23, reload: 1.35, cost: 25 };

const LOB = 4.6, TOWER = Object.assign(CONCRETE.clone(), { side: THREE.DoubleSide });
// flat roof: membrane, parapet, and (unless bare) stair housing, AC units, maybe a water tank or a mast
function roofKit(P, w, d, h, o = {}) {
  const t = 0.35, ph = o.ph ?? 1.1, seg = LITE ? 6 : 10;
  P.box(B.ROOF, w - 0.2, 0.18, d - 0.2, 0, h, 0, 8, 0, false);
  if (ph > 0) P.rim(B.TRIM, w, d, h, ph, t);
  if (o.bare) return;
  const sx = vrnd() < 0.5 ? 1 : -1, sz = vrnd() < 0.5 ? 1 : -1, hw = Math.min(4.2, w * 0.3), hd = Math.min(5, d * 0.34);
  P.box(o.housing || B.CONC, hw, 3, hd, sx * w * 0.2, h, sz * d * 0.18, 4, 0, false); P.box(B.ROOF, hw + 0.4, 0.25, hd + 0.4, sx * w * 0.2, h + 3, sz * d * 0.18, 8);
  const n = 1 + ((vrnd() * (LITE ? 2 : w > 14 ? 4 : 3)) | 0);
  for (let i = 0; i < n; i++) { const x = -sx * (w * 0.1 + (i % 2) * 2.7), z = -sz * d * 0.28 + ((i / 2) | 0) * 2.2 * sz; P.box(B.METAL, 2.1, 1.2, 1.6, x, h + 0.18, z, 2, 0, false); if (!LITE) P.cyl(B.DARK, 0.55, 0.55, 0.08, 10, x, h + 1.38, z); }
  if (o.tank) { const x = -sx * w * 0.24, z = sz * d * 0.24; if (LITE) P.box(B.DARK, 2.2, 2.3, 2.2, x, h, z, 2, 0, false); else { for (const a of [-0.9, 0.9]) for (const b of [-0.9, 0.9]) P.box(B.DARK, 0.2, 2.2, 0.2, x + a, h, z + b, 2, 0, false); P.box(B.DARK, 2.4, 0.2, 2.4, x, h + 2.1, z); } P.cyl(B.WOOD, 1.45, 1.4, 2.7, seg, x, h + 2.3, z, LITE, 1.5); P.geo(B.DARK, new THREE.ConeGeometry(1.6, 1.1, seg, 1, true).translate(0, 0.55, 0), x, h + 5, z); }
  if (o.mast) P.cyl(B.STEEL, 0.14, 0.04, o.mast, 4, sx * w * 0.2, h + 3.2, sz * d * 0.18, true);
}
function block(P, mat, w, d, y0, y1, o) { P.facade(mat, w, d, y0, y1, o.bay || 3.4, o.fl || 3.3, { yb: LOB, uo: o.uo, vo: o.vo }); P.box(B.TRIM, w + 0.7, 0.55, d + 0.7, 0, y1 - 0.55, 0, 6); }
function buildingMesh(kind, f, near = 0.5) {
  const g = new THREE.Group(), P = new Parts(), T = B.TEAM[f.id];
  const street = (w, d) => { P.facade(LOBBY, w, d, 0, LOB, 3.6, LOB, { tb: 4, tf: 1, yb: 0, uo: ((vrnd() * 4) | 0) / 4 }); P.box(B.TRIM, w + 0.35, 0.45, d + 0.35, 0, LOB - 0.1, 0, 6); };
  if (kind === 'hq') {
    street(34, 34); P.facade(FACADES[3], 34, 34, LOB, 11.2, 3.4, 3.3, { yb: LOB }); P.box(B.TRIM, 35, 0.6, 35, 0, 10.6, 0, 6); roofKit(P, 34, 34, 11.2, { bare: true });
    P.box(B.DARK, 12, 0.5, 3.6, 0, LOB - 0.7, 18.8); for (const s of [-1, 1]) { P.box(B.GREEN, 5, 1, 5, s * 12.5, 11.3, s * 12.5, 4); P.box(B.METAL, 2.2, 1.3, 1.7, -s * 12.5, 11.3, s * 11.5, 2); P.box(B.METAL, 2.2, 1.3, 1.7, -s * 12.5, 11.3, s * 14, 2); }
    P.facade(CURTAIN, 17, 17, 11.2, 81, 3.4, 3.8, { yb: 11.2 });
    for (const a of [-1, 1]) for (const b of [-1, 1]) P.box(B.DARK, 0.7, 69.8, 0.7, a * 8.35, 11.2, b * 8.35);
    P.box(T, 18.2, 1.2, 18.2, 0, 29.4, 0); P.box(T, 18.2, 2.2, 18.2, 0, 81, 0); P.box(B.ROOF, 17.6, 0.2, 17.6, 0, 83.2, 0, 8);
    P.box(B.CLAD, 12, 4.5, 12, 0, 83.2, 0, 4); P.box(B.ROOF, 12.6, 0.3, 12.6, 0, 87.7, 0, 8); P.cyl(B.STEEL, 0.6, 0.22, 20, 6, 0, 88, 0); P.cyl(B.DARK, 1.2, 1.2, 0.4, 8, 0, 88, 0);
    g.userData.top = 84;
  } else if (kind === 'house') {
    const h = Math.round((12 + near * near * 62) * (0.7 + vrnd() * 0.6)), w = 13 + ((vrnd() * 3) | 0) * 2.5, d = Math.max(12, w - ((vrnd() * 3) | 0) * 2), uo = ((vrnd() * 8) | 0) / 8, vo = ((vrnd() * 8) | 0) / 8;
    const fm = FACADES[(vrnd() * FACADES.length) | 0], type = h > 44 && vrnd() < 0.5 ? 'glass' : h > 30 && vrnd() < 0.7 ? 'step' : 'block';
    street(w, d);
    if (type === 'glass') {
      P.facade(CURTAIN, w, d, LOB, h, 3.4, 3.8, { yb: LOB, uo, vo }); for (const a of [-1, 1]) for (const b of [-1, 1]) P.box(B.DARK, 0.5, h - LOB, 0.5, a * (w / 2 - 0.2), LOB, b * (d / 2 - 0.2));
      P.box(T, w + 0.2, 0.6, d + 0.2, 0, h - 1.2, 0); P.box(B.DARK, w + 0.3, 0.5, d + 0.3, 0, h - 0.5, 0); roofKit(P, w, d, h, { ph: 0.6, bare: true });
      P.box(B.CLAD, w - 4, 3.4, d - 4, 0, h, 0, 4); roofKit(P, w - 4, d - 4, h + 3.4, { ph: 0, bare: true }); if (vrnd() < 0.6) P.cyl(B.STEEL, 0.3, 0.08, 9 + vrnd() * 8, 5, w * 0.15, h + 3.4, -d * 0.1);
    } else if (type === 'step') {
      const fl = 3.3, y1 = LOB + Math.round((h * 0.56 - LOB) / fl) * fl, y2 = Math.min(h - fl, y1 + Math.round((h * 0.8 - y1) / fl) * fl);
      block(P, fm, w, d, LOB, y1, { uo, vo }); roofKit(P, w, d, y1, { bare: true });
      block(P, fm, w - 3, d - 3, y1, y2, { uo, vo }); roofKit(P, w - 3, d - 3, y2, { bare: true });
      block(P, fm, w - 6, d - 6, y2, h, { uo, vo }); P.box(T, w - 5.75, 0.6, d - 5.75, 0, h - 1.5, 0); roofKit(P, w - 6, d - 6, h, { mast: 6 + vrnd() * 6 });
    } else {
      block(P, fm, w, d, LOB, h, { uo, vo }); P.box(T, w + 0.25, 0.6, d + 0.25, 0, h - 1.5, 0); roofKit(P, w, d, h, { tank: fm === FACADES[1] || vrnd() < 0.3 });
    }
    g.userData.top = h;
  } else if (kind === 'plant') {
    const prof = [], NR = LITE ? 8 : 12; for (let i = 0; i <= NR; i++) { const y = i / NR * 24; prof.push(new THREE.Vector2(5 * Math.sqrt(1 + ((y - 17) / 12.6) ** 2), y)); }
    const lg = new THREE.LatheGeometry(prof, LITE ? 16 : 32), uv = lg.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 7, uv.getY(i) * 3);
    P.geo(TOWER, lg, -4.2, 0, 0); P.cyl(B.DARK, 5.9, 5.9, 0.5, LITE ? 16 : 32, -4.2, 23.7, 0, true); P.cyl(B.DARK, 8.5, 8.3, 1.2, LITE ? 16 : 32, -4.2, 0, 0, true);
    P.box(B.CLAD2, 7.5, 8, 15, 8, 0, 0, 4, 0, false); P.box(GLASS, 7.6, 1.2, 15.1, 8, 4.8, 0); P.box(T, 7.8, 0.7, 15.3, 8, 6.6, 0); P.box(B.ROOFMETAL, 7.9, 0.3, 15.4, 8, 8, 0, 4); P.box(B.DARK, 3.2, 3.6, 0.2, 8, 0, 7.55, 2);
    P.cyl(B.CONC, 0.75, 0.55, 14, 8, 10, 0, 5.2, false, 3); P.cyl(B.DARK, 0.62, 0.62, 0.5, 8, 10, 13.2, 5.2);
    P.geo(B.METAL, new THREE.CylinderGeometry(0.5, 0.5, 6, 8), 3.2, 3, 4, 0, 0, Math.PI / 2); P.geo(B.METAL, new THREE.CylinderGeometry(0.5, 0.5, 6, 8), 3.2, 4.4, -3, 0, 0, Math.PI / 2);
    for (const z of [-9.6, -6.4]) { P.box(B.DARK, 2.4, 2.3, 1.9, 3.8, 0, z, 2); P.box(B.METAL, 2.6, 0.3, 0.4, 3.8, 2.3, z, 2); }
    g.userData.top = 24; g.userData.steam = new THREE.Vector3(-4.2, 24, 0);
  } else if (kind === 'factory') {
    const W = 21, D = 17, H = 8.5, n = 4, tw = W / n, R = 3.1, V3 = (x, y, z) => new THREE.Vector3(x, y, z);
    P.box(B.CLAD, W, H, D, 0, 0, 0, 4, 0, false); P.box(B.CONC, W + 0.2, 1, D + 0.2, 0, 0, 0, 4, 0, false); P.box(GLASS, W + 0.08, 1.3, D + 0.08, 0, 5.4, 0);
    for (const x of [-5, 1.5]) { P.box(B.METAL, 4.2, 4.6, 0.2, x, 0, D / 2 + 0.05, 2); P.box(B.DARK, 4.8, 0.4, 0.5, x, 4.6, D / 2 + 0.2); }
    P.box(T, W + 0.3, 0.6, D + 0.3, 0, H - 0.6, 0);
    for (let t = 0; t < n; t++) {
      const x0 = -W / 2 + t * tw, x1 = x0 + tw, L = Math.hypot(tw, R) / 4, u = D / 8;
      P.quad(B.ROOFMETAL, V3(x0, H, D / 2), V3(x1, H + R, D / 2), V3(x1, H + R, -D / 2), V3(x0, H, -D / 2), [u, 0], [u, L], [-u, L], [-u, 0]);
      P.quad(GLASS, V3(x1, H, D / 2), V3(x1, H, -D / 2), V3(x1, H + R, -D / 2), V3(x1, H + R, D / 2), [0, 0], [1, 0], [1, 1], [0, 1]);
      if (!LITE) for (let z = -D / 2 + 2.1; z < D / 2; z += 2.1) P.box(B.DARK, 0.12, R, 0.12, x1 + 0.05, H, z);
      P.tri(B.CLAD, V3(x0, H, D / 2), V3(x1, H, D / 2), V3(x1, H + R, D / 2), [0, 0], [tw / 4, 0], [tw / 4, R / 4]); P.tri(B.CLAD, V3(x0, H, -D / 2), V3(x1, H + R, -D / 2), V3(x1, H, -D / 2), [0, 0], [tw / 4, R / 4], [tw / 4, 0]);
    }
    P.cyl(B.BRICK, 1.3, 0.85, 18, LITE ? 8 : 12, 8, 0, -6, false, 2.5); P.cyl(B.DARK, 0.98, 0.98, 0.5, LITE ? 8 : 12, 8, 16.2, -6); P.cyl(B.DARK, 0.92, 0.92, 0.35, LITE ? 8 : 12, 8, 17.65, -6);
    for (const x of [-7, -3]) { P.cyl(B.METAL, 1.6, 1.6, 8, LITE ? 8 : 12, x, 0, -10.4, false, 2); P.geo(B.METAL, new THREE.ConeGeometry(1.6, 1.2, LITE ? 8 : 12, 1, true).translate(0, 0.6, 0), x, 8, -10.4); }
    g.userData.top = 12; g.userData.steam = new THREE.Vector3(8, 18.5, -6);
  } else {
    P.cyl(B.CONC, 5.6, 4.6, 5, 8, 0, 0, 0, false, 4); P.cyl(B.DARK, 4.8, 4.75, 0.35, 8, 0, 5, 0); P.cyl(T, 4.85, 4.8, 0.5, 8, 0, 4.1, 0);
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 8; P.box(B.DARK, 2, 0.45, 0.5, Math.sin(a) * 4.95, 3.1, Math.cos(a) * 4.95, 1, a); }
    const head = new THREE.Group(), H = new Parts(); head.position.y = 6.4;
    H.cyl(B.DARK, 2.6, 2.6, 1.2, LITE ? 8 : 12, 0, -1.6, 0, true); H.geo(B.ARMOR, new THREE.CylinderGeometry(2.15, 2.9, 2.4, 6), 0, 0.4, 0, 0, 0, 0, 1, 1, 1.25); H.geo(T, new THREE.CylinderGeometry(2.95, 2.95, 0.4, 6), 0, -0.55, 0, 0, 0, 0, 1, 1, 1.25); H.geo(T, new THREE.CylinderGeometry(1.1, 1.1, 0.3, 10), 0, 1.75, -0.7);
    H.box(B.ARMOR, 2.4, 1.4, 1.0, 0, -0.3, 3.2, 2); for (const x of [-0.55, 0.55]) { H.geo(B.STEEL, new THREE.CylinderGeometry(0.2, 0.27, 7, LITE ? 5 : 8, 1, true), x, 0.4, 6.6, 0, Math.PI / 2); H.geo(B.DARK, new THREE.CylinderGeometry(0.33, 0.33, 0.8, LITE ? 5 : 8, 1, LITE), x, 0.4, 10.1, 0, Math.PI / 2); }
    H.box(B.DARK, 0.9, 0.7, 0.9, 1.3, 1.6, -1.4, 2); H.cyl(B.STEEL, 0.05, 0.03, 2.6, 4, -1.3, 1.6, -1.7, true);
    H.into(head); g.add(head); g.userData.head = head; g.userData.top = 8;
  }
  P.into(g); return g;
}

// ---------- particles: smoke, steam, fire, shells ----------
class Puffs {
  constructor(n, additive) {
    this.n = n; this.i = 0; this.p = new Float32Array(n * 3); this.v = new Float32Array(n * 3); this.d = new Float32Array(n * 4); this.c = new Float32Array(n * 4);
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(this.p, 3)); geo.setAttribute('aD', new THREE.BufferAttribute(this.d, 4)); geo.setAttribute('aC', new THREE.BufferAttribute(this.c, 4));
    this.mesh = new THREE.Points(geo, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending, uniforms: { uT: { value: 0 }, uS: { value: 1 } },
      vertexShader: 'attribute vec4 aD; attribute vec4 aC; uniform float uT; uniform float uS; varying vec4 vC; void main(){ float k = clamp((uT - aD.x) / aD.y, 0., 1.); vec4 mv = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * mv; gl_PointSize = mix(aD.z, aD.w, k) * uS / -mv.z; vC = vec4(aC.rgb, aC.a * (1. - k) * smoothstep(0., .12, k)); if (k >= 1. || aD.y <= 0.) gl_PointSize = 0.; }',
      fragmentShader: 'varying vec4 vC; void main(){ float r = length(gl_PointCoord - .5) * 2.; float a = smoothstep(1., .25, r) * vC.a; if (a < .01) discard; gl_FragColor = vec4(vC.rgb, a); }' }));
    this.mesh.frustumCulled = false; scene.add(this.mesh);
  }
  add(x, y, z, vx, vy, vz, life, s0, s1, r, g, b, a) { const i = this.i; this.i = (i + 1) % this.n; this.p.set([x, y, z], i * 3); this.v.set([vx, vy, vz], i * 3); this.d.set([clock, life, s0, s1], i * 4); this.c.set([r, g, b, a], i * 4); }
  update(dt) { const p = this.p, v = this.v; for (let i = 0; i < this.n * 3; i++) p[i] += v[i] * dt; const g = this.mesh.geometry.attributes; g.position.needsUpdate = g.aD.needsUpdate = g.aC.needsUpdate = true; this.mesh.material.uniforms.uT.value = clock; this.mesh.material.uniforms.uS.value = renderer.domElement.height * 0.9; }
}
let clock = 0;
const smoke = new Puffs(LITE ? 900 : 1800, false), fire = new Puffs(LITE ? 500 : 900, true);
function explode(x, y, z, size) {
  for (let i = 0; i < 6 * size; i++) fire.add(x, y, z, (rnd() - 0.5) * 9 * size, rnd() * 9 * size, (rnd() - 0.5) * 9 * size, 0.35 + rnd() * 0.4, 5 * size, 16 * size, 1, 0.62 + rnd() * 0.2, 0.22, 0.9);
  for (let i = 0; i < 5 * size; i++) smoke.add(x, y + 1, z, (rnd() - 0.5) * 5 * size, 3 + rnd() * 6 * size, (rnd() - 0.5) * 5 * size, 2.2 + rnd() * 2.5, 6 * size, 30 * size, 0.1, 0.1, 0.1, 0.55);
}
const SHELLS = 260, shellMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(0.7, 6, 5), new THREE.MeshBasicMaterial({ color: 0xffd9a0 }), SHELLS); shellMesh.frustumCulled = false; scene.add(shellMesh);
const shells = []; const M = new THREE.Matrix4(), V = new THREE.Vector3(), V2 = new THREE.Vector3(), QN = new THREE.Quaternion(), ONE = new THREE.Vector3(1, 1, 1), ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
function shoot(from, to, dmg, target) { const d = from.distanceTo(to); shells.push({ a: from.clone(), b: to.clone(), t: 0, T: Math.max(0.12, d / 260), dmg, target }); fire.add(from.x, from.y, from.z, 0, 1, 0, 0.14, 9, 3, 1, 0.85, 0.5, 0.9); }

// ---------- the war machines ----------
const MAXT = 420, hullGeo = new THREE.BoxGeometry(4.4, 1.5, 7), turGeo = new THREE.BoxGeometry(2.8, 1.1, 3.4), barGeo = new THREE.CylinderGeometry(0.22, 0.22, 5.2, 6).rotateX(Math.PI / 2).translate(0, 0, 3.6);
const armor = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.55, metalness: 0.55 });
const hulls = new THREE.InstancedMesh(hullGeo, armor, MAXT), turs = new THREE.InstancedMesh(turGeo, armor, MAXT), bars = new THREE.InstancedMesh(barGeo, STEEL, MAXT);
for (const m of [hulls, turs, bars]) { m.castShadow = true; m.frustumCulled = false; scene.add(m); }
const tintOf = FACTIONS.map((f) => new THREE.Color(f.color).lerp(new THREE.Color(0x3a3f3a), 0.55));

// ---------- state of a round ----------
let S = null;
const cityRoot = new THREE.Group(); scene.add(cityRoot);
function lotsOf(f) { const out = []; for (let i = -5; i <= 5; i++) for (let j = -5; j <= 5; j++) { if (Math.abs(i) < 2 && Math.abs(j) < 2) continue; const x = i * LOT, z = j * LOT, d = Math.hypot(x, z); if (d < BASE_R - 8) out.push({ x: f.x + x, z: f.z + z, d: d + rnd() * 18, used: false }); } return out.sort((a, b) => a.d - b.d); }
function newRound() {
  AL('startMode', 'preview', { repeatable: true }); AL('screen', 'build'); /* 8/12 #793: alldle get_screens saw only one screen */
  cityRoot.clear(); S = { phase: 'build', t: 0, f: [], b: [], tanks: [], over: 0, round: (S ? S.round : 0) + 1 };
  if (S.round === 1) setTimeout(() => { try { if (!SH.on && S.phase === 'build') say('BUILD NOW · WAR WHEN THE TRUCE ENDS'); } catch (e) { /* not ready */ } }, 900);
  for (const f of FACTIONS) {
    const st = { def: f, credits: 380, lots: lotsOf(f), alive: true, think: rnd() * 2, made: 0, target: null, auto: !f.human || autoPlay };
    S.f.push(st);
    cityRoot.add(cityPad(f));
    st.hq = place(st, 'hq', f.x, f.z);
  }
  hud();
}
function place(st, kind, x, z) {
  const k = KIND[kind], mesh = buildingMesh(kind, st.def, 1 - Math.min(1, Math.hypot(x - st.def.x, z - st.def.z) / BASE_R)); mesh.position.set(x, PLATEAU, z); mesh.rotation.y = ((rnd() * 4) | 0) * Math.PI / 2; cityRoot.add(mesh);
  const b = { kind, f: st.def.id, x, z, y: PLATEAU, hp: k.hp, max: k.hp, mesh, cool: rnd(), rise: kind === 'hq' ? 1 : 0, top: mesh.userData.top, pos: new THREE.Vector3(x, PLATEAU + Math.min(12, mesh.userData.top * 0.5), z) };
  mesh.scale.y = b.rise || 0.02; S.b.push(b); return b;
}
function build(st, kind) {
  const k = KIND[kind]; if (!st.alive || st.credits < k.cost) return false;
  let lot = null;
  if (kind === 'turret') { const e = st.target || S.f.find((o) => o !== st && o.alive); let best = -1e9; for (const l of st.lots) if (!l.used && l.d > BASE_R * 0.62) { const s = e ? -Math.hypot(l.x - e.def.x, l.z - e.def.z) : rnd(); if (s > best) { best = s; lot = l; } } }
  lot = lot || st.lots.find((l) => !l.used); if (!lot) return false;
  lot.used = true; st.credits -= k.cost; place(st, kind, lot.x, lot.z); return true;
}
const count = (st, kind) => S.b.reduce((n, b) => n + (b.f === st.def.id && b.kind === kind && b.hp > 0), 0);
function think(st) {
  const h = count(st, 'house'), p = count(st, 'plant'), fa = count(st, 'factory'), tu = count(st, 'turret'), style = st.def.style;
  const wantF = style === 'raider' ? 2 + h / 4 : style === 'builder' ? 1 + h / 8 : 1 + h / 6, wantT = style === 'fortress' ? 2 + h / 2.4 : style === 'raider' ? h / 9 : 1 + h / 5;
  const pick = h < 2 ? 'house' : fa * 1 > p * 2 - 0.5 ? 'plant' : fa < wantF ? 'factory' : tu < wantT ? 'turret' : 'house';
  build(st, pick);
}
function spawnTank(st) {
  if (S.tanks.length >= MAXT - 4) return; const a = rnd() * 6.283, r = 26 + rnd() * 16, x = st.def.x + Math.cos(a) * r, z = st.def.z + Math.sin(a) * r;
  S.tanks.push({ f: st.def.id, x, z, yaw: a, aim: a, hp: TANK.hp, cool: rnd(), side: (rnd() - 0.5) * 90, park: { x: st.def.x + Math.cos(a) * (BASE_R + 16), z: st.def.z + Math.sin(a) * (BASE_R + 16) }, pos: new THREE.Vector3(x, PLATEAU + 1.6, z), goal: null });
  st.made++;
}
function hurt(o, dmg) {
  if (!o || o.hp <= 0) return; o.hp -= dmg;
  if (o.kind) { if (o.hp <= 0) { explode(o.x, o.y + o.top * 0.4, o.z, o.kind === 'hq' ? 5 : 2.4); o.mesh.visible = false; const r = new THREE.Mesh(new THREE.BoxGeometry(13, 1.6, 13), RUBBLE); r.position.set(o.x, o.y + 0.8, o.z); r.rotation.y = rnd() * 3; r.receiveShadow = true; cityRoot.add(r); o.burn = 26; if (S.phase === 'war' && !S.over && !S.lost && S.f[o.f] && S.f[o.f].def.human) S.lost = lostTxt(o); if (o.kind === 'hq') fall(S.f[o.f]); } }
  else if (o.hp <= 0) explode(o.x, o.pos.y, o.z, 1.2);
}
/* 8/12 (boymoder on 1F916): one detail from the battle is a reason to come back and try that corner differently */
function lostTxt(o) { const c = S.f[o.f].def, dx = o.x - c.x, dz = o.z - c.z, k = o.kind === 'hq' ? 'CAPITAL' : String(o.kind).toUpperCase(); let near = null, nd = 1e9; for (const e of S.f) if (e !== S.f[o.f]) { const d = Math.hypot(e.def.x - o.x, e.def.z - o.z) - Math.hypot(e.def.x - c.x, e.def.z - c.z); if (d < nd) { nd = d; near = e.def.name; } } const dir = o.kind === 'hq' || !near || Math.hypot(dx, dz) < 20 ? '' : ' ON THE ' + near + ' SIDE'; return 'YOUR ' + k + dir + ' FELL FIRST, ' + Math.max(1, Math.round(S.t)) + ' S INTO THE WAR'; }
function fall(st) { st.alive = false; for (const t of S.tanks) if (t.f === st.def.id) t.hp = Math.min(t.hp, 1 + rnd() * 60), t.doomed = clock + rnd() * 6; say(st.def.name + (st.def.human ? 'R CAPITAL HAS FALLEN' : ' HAS FALLEN')); }

const BUILD_SEC = Number(Q.get('build')) || 60, WAR_SEC = Number(Q.get('war')) || 190; /* v51 #861: rounds 2+ truce 95 → 60 s */
/* 8/12 v46 (#846): the first preview round had a 95 s truce; a newcomer who just watches saw the endcard at 2:45 and real visits last ~100 s. Round 1 truce is now 50 s. */
const BSEC = () => (Q.get('build') || (S.round || 1) > 1) ? BUILD_SEC : (S.touched ? 50 : 20); /* v48 #850: v46 still showed the endcard at 119 s to a newcomer who only watches; round 1 truce is 20 s until you build (then 50 s) */
const WAR_FAST0 = Number(Q.get('fast')) || 3; const WF = () => (!Q.get('fast') && (S.round || 1) === 1 && !S.touched) ? 7 : WAR_FAST0; /* v48 #850: round 1 war at 7x if you have not built (about 27 s) */
function sim(dt) {
  S.t += dt;
  if (S.phase === 'build' && S.t >= BSEC()) { S.phase = 'war'; S.t = 0; AL('screen', 'war'); say('THE TRUCE IS OVER'); for (const st of S.f) st.target = null; }
  if (S.phase === 'war' && !S.over) { const live = S.f.filter((s) => s.alive); if (live.length <= 1 || S.t >= WAR_SEC) { const w = live.sort((a, b) => b.hq.hp / b.hq.max - a.hq.hp / a.hq.max)[0]; S.over = 1; S.winner = w; S.timeup = live.length > 1; /* v47 #849: war ended by the clock with rivals standing: say why you win */ S.t = 0; S.tal = tally(!!(w && w.def.human), S.lost || 'NOTHING OF YOURS FELL'); S.tal.k = streak(1); AL('screen', 'end'); AL('completeMode', 'preview', { won: !!(w && w.def.human) }); say(w ? (S.timeup ? (w.def.human ? 'TIME UP · YOUR HQ STOOD STRONGEST' : 'TIME UP · ' + w.def.name + '\'S HQ STOOD STRONGEST') : (w.def.human ? 'YOU HOLD THE ISLAND' : w.def.name + ' HOLDS THE ISLAND')) : 'NOBODY IS LEFT'); } }
  if (S.over) { { const bx = $('endsharebox'); if (bx && !bx.hidden && document.activeElement === bx && S.t > 10) S.t = 10; } /* 8/12 #776: do not start the next round under the finger of someone copying the dare */ if (S.t > 14) newRound(); }
  for (const st of S.f) {
    if (!st.alive) continue; const h = count(st, 'house'), p = count(st, 'plant'), fa = count(st, 'factory');
    st.credits += (12 + 1.7 * h) * dt; st.income = 12 + 1.7 * h;
    if (st.auto && !S.over && (st.think -= dt) <= 0) { st.think = S.phase === 'build' ? 0.7 : 2.4; think(st); }
    const powered = Math.min(fa, p * 2), cap = Math.round(8 + 0.7 * h), mine = S.tanks.reduce((n, t) => n + (t.f === st.def.id), 0);
    st.units = mine; st.cap = cap; st.powered = powered;
    if (powered && mine < cap && !S.over) { st.line = (st.line || 0) + dt * powered / 7; if (st.line >= 1 && st.credits >= TANK.cost) { st.line = 0; st.credits -= TANK.cost; spawnTank(st); } }
    if (S.phase === 'war' && (!st.target || !st.target.alive)) { let best = null, bd = 1e9; for (const o of S.f) if (o !== st && o.alive) { const d = Math.hypot(o.def.x - st.def.x, o.def.z - st.def.z) * (0.75 + rnd() * 0.5); if (d < bd) { bd = d; best = o; } } st.target = best; }
  }
  // buildings: rise, burn, turrets fire
  for (const b of S.b) {
    if (b.rise < 1) { b.rise = Math.min(1, b.rise + dt / 2.4); b.mesh.scale.y = Math.max(0.02, sm(b.rise)); if (rnd() < dt * 5) smoke.add(b.x + (rnd() - 0.5) * 12, b.y + 1, b.z + (rnd() - 0.5) * 12, 0, 2, 0, 1.6, 6, 16, 0.62, 0.58, 0.5, 0.3); }
    if (b.hp <= 0) { if (b.burn > 0) { b.burn -= dt; if (rnd() < dt * 7) smoke.add(b.x + (rnd() - 0.5) * 8, b.y + 2, b.z + (rnd() - 0.5) * 8, 2 + rnd() * 2, 7 + rnd() * 5, rnd() * 2, 5 + rnd() * 4, 9, 46, 0.08, 0.08, 0.08, 0.5); if (rnd() < dt * 5) fire.add(b.x + (rnd() - 0.5) * 8, b.y + 1.5, b.z + (rnd() - 0.5) * 8, 0, 5, 0, 0.6, 9, 3, 1, 0.5, 0.15, 0.8); } continue; }
    if (b.hp < b.max * 0.55 && rnd() < dt * 3) smoke.add(b.x, b.y + b.top, b.z, 2, 6, 1, 4, 7, 30, 0.12, 0.12, 0.12, 0.42);
    const st = b.mesh.userData.steam; if (st && b.rise >= 1 && rnd() < dt * (b.kind === 'plant' ? 9 : 3)) smoke.add(b.x + st.x, b.y + st.y, b.z + st.z, 2.4 + rnd(), 5 + rnd() * 2, 0.6, 7 + rnd() * 4, 9, 55, 0.93, 0.94, 0.95, b.kind === 'plant' ? 0.2 : 0.13);
    if (b.kind === 'turret' && b.rise >= 1 && S.f[b.f].alive) {
      b.cool -= dt; let best = null, bd = KIND.turret.range; for (const t of S.tanks) if (t.f !== b.f && t.hp > 0) { const d = Math.hypot(t.x - b.x, t.z - b.z); if (d < bd) { bd = d; best = t; } }
      if (best) { b.mesh.userData.head.rotation.y = Math.atan2(best.x - b.x, best.z - b.z) - b.mesh.rotation.y; if (b.cool <= 0 && S.phase === 'war') { b.cool = KIND.turret.reload; shoot(V.set(b.x, b.y + 7, b.z), best.pos, KIND.turret.dmg, best); } }
    }
  }
  // tanks
  for (const t of S.tanks) {
    if (t.hp <= 0) continue; if (t.doomed && clock > t.doomed) { hurt(t, 999); continue; }
    const st = S.f[t.f]; t.cool -= dt; let foe = null, fd = TANK.range, gx, gz;
    if (S.phase === 'war' && !S.over) {
      for (const o of S.tanks) if (o.f !== t.f && o.hp > 0) { const d = Math.hypot(o.x - t.x, o.z - t.z); if (d < fd) { fd = d; foe = o; } }
      if (!foe) for (const b of S.b) if (b.f !== t.f && b.hp > 0 && S.f[b.f].alive) { const d = Math.hypot(b.x - t.x, b.z - t.z) - (b.kind === 'turret' ? 28 : b.kind === 'hq' ? -6 : 0); if (d < fd) { fd = d; foe = b; } }
      const e = st.target; if (e) { const dx = e.def.x - st.def.x, dz = e.def.z - st.def.z, L = Math.hypot(dx, dz) || 1; gx = e.def.x - dz / L * t.side * 0.5 - dx / L * 60; gz = e.def.z + dx / L * t.side * 0.5 - dz / L * 60; }
    } else { gx = t.park.x; gz = t.park.z; }
    if (foe) { t.aim = Math.atan2(foe.x - t.x, foe.z - t.z); if (t.cool <= 0) { t.cool = TANK.reload * (0.85 + rnd() * 0.3); V.set(t.x + Math.sin(t.aim) * 5, t.pos.y + 1.6, t.z + Math.cos(t.aim) * 5); shoot(V, foe.pos, TANK.dmg, foe); } }
    if (gx !== undefined && !(foe && foe.kind)) { const dx = gx - t.x, dz = gz - t.z, d = Math.hypot(dx, dz); if (d > 6) { const want = Math.atan2(dx, dz); let da = ((want - t.yaw + 9.4248) % 6.2832) - 3.1416; t.yaw += Math.max(-1.6 * dt, Math.min(1.6 * dt, da)); const sp = TANK.speed * (foe ? 0.35 : 1) * (Math.abs(da) > 1 ? 0.4 : 1); t.x += Math.sin(t.yaw) * sp * dt; t.z += Math.cos(t.yaw) * sp * dt; if (!foe) t.aim = t.yaw; if (rnd() < dt * 2.2) smoke.add(t.x - Math.sin(t.yaw) * 4, t.pos.y - 1, t.z - Math.cos(t.yaw) * 4, 0, 1.2, 0, 1.6, 3, 13, 0.62, 0.56, 0.46, 0.2); } }
    t.pos.set(t.x, Math.max(ground(t.x, t.z), 0.4) + 1.3, t.z);
  }
  S.tanks = S.tanks.filter((t) => t.hp > 0);
  // shells in flight
  for (let i = shells.length - 1; i >= 0; i--) { const s = shells[i]; s.t += dt; if (s.t >= s.T) { hurt(s.target, s.dmg); fire.add(s.b.x, s.b.y, s.b.z, 0, 2, 0, 0.22, 4, 15, 1, 0.7, 0.3, 0.9); if (rnd() < 0.5) smoke.add(s.b.x, s.b.y, s.b.z, rnd() * 2, 4, rnd() * 2, 1.8, 5, 20, 0.2, 0.2, 0.2, 0.4); shells.splice(i, 1); } }
}
function draw() {
  let i = 0; for (const t of S.tanks) { if (i >= MAXT) break; const gx = ground(t.x + 3, t.z) - ground(t.x - 3, t.z), gz = ground(t.x, t.z + 3) - ground(t.x, t.z - 3); V2.set(-gx / 6, 1, -gz / 6).normalize(); QN.setFromUnitVectors(THREE.Object3D.DEFAULT_UP, V2); const qy = new THREE.Quaternion().setFromAxisAngle(THREE.Object3D.DEFAULT_UP, t.yaw); hulls.setMatrixAt(i, M.compose(t.pos, QN.clone().multiply(qy), ONE)); const qa = QN.clone().multiply(new THREE.Quaternion().setFromAxisAngle(THREE.Object3D.DEFAULT_UP, t.aim)); V.copy(t.pos).addScaledVector(V2, 1.3); turs.setMatrixAt(i, M.compose(V, qa, ONE)); bars.setMatrixAt(i, M); hulls.setColorAt(i, tintOf[t.f]); turs.setColorAt(i, tintOf[t.f]); i++; }
  hulls.count = turs.count = bars.count = i; for (const m of [hulls, turs, bars]) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
  let k = 0; for (const s of shells) { if (k >= SHELLS) break; const u = s.t / s.T; V.lerpVectors(s.a, s.b, u); V.y += Math.sin(u * Math.PI) * s.a.distanceTo(s.b) * 0.06; shellMesh.setMatrixAt(k++, M.makeTranslation(V.x, V.y, V.z)); } for (let j = k; j < Math.min(SHELLS, k + 8); j++) shellMesh.setMatrixAt(j, ZERO); shellMesh.count = Math.min(SHELLS, k + 8); shellMesh.instanceMatrix.needsUpdate = true;
}

// ---------- camera: from above, or on foot ----------
const me = FACTIONS[0];
const cam = { mode: 'above', yaw: 0.72, pitch: 0.5, dist: MOBILE ? 620 : 520, tx: me.x * (MOBILE ? 0.85 : 0.55), tz: me.z * (MOBILE ? 0.85 : 0.55), idle: 9, px: me.x + 37.5, pz: me.z + 122, look: Math.PI + 0.1, tilt: 0.17 };
const keys = {}; addEventListener('keydown', (e) => { keys[e.code] = 1; if (e.code === 'KeyV') toggleCam(); }); addEventListener('keyup', (e) => { keys[e.code] = 0; });
const view = $('view'), touches = new Map(); let stick = null, pinch = 0;
view.addEventListener('pointerdown', (e) => { /* 9/12 #1379: Edge in alldle threw InvalidStateError here and the tap was lost */ try { view.setPointerCapture(e.pointerId); } catch (err) {} touches.set(e.pointerId, { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, left: e.clientX < innerWidth * 0.42 }); cam.idle = 0; if (cam.mode === 'walk' && e.pointerType === 'mouse' && view.requestPointerLock) { try { const r = view.requestPointerLock(); if (r && r.catch) r.catch(() => {}); } catch (err) { /* optional */ } } });
view.addEventListener('pointermove', (e) => {
  if (document.pointerLockElement === view) { cam.look -= e.movementX * 0.0024; cam.tilt = Math.max(-1.2, Math.min(1.2, cam.tilt - e.movementY * 0.0024)); return; }
  const t = touches.get(e.pointerId); if (!t) return; const dx = e.clientX - t.x, dy = e.clientY - t.y; t.x = e.clientX; t.y = e.clientY; cam.idle = 0;
  if (touches.size === 2) { const [a, b] = [...touches.values()], d = Math.hypot(a.x - b.x, a.y - b.y); if (pinch) cam.dist = Math.max(60, Math.min(1500, cam.dist * pinch / d)); pinch = d; return; }
  if (cam.mode === 'walk') { if (t.left && e.pointerType !== 'mouse') stick = { x: (t.x - t.sx) / 50, y: (t.y - t.sy) / 50 }; else { cam.look -= dx * 0.005; cam.tilt = Math.max(-1.2, Math.min(1.2, cam.tilt - dy * 0.005)); } }
  else { cam.yaw -= dx * 0.005; cam.pitch = Math.max(0.08, Math.min(1.35, cam.pitch + dy * 0.004)); }
});
const up = (e) => { const t = touches.get(e.pointerId); if (t && t.left) stick = null; touches.delete(e.pointerId); pinch = 0; }; view.addEventListener('pointerup', up); view.addEventListener('pointercancel', up);
view.addEventListener('wheel', (e) => { e.preventDefault(); cam.dist = Math.max(60, Math.min(1500, cam.dist * (1 + Math.sign(e.deltaY) * 0.1))); cam.idle = 0; }, { passive: false });
function toggleCam() { cam.mode = cam.mode === 'above' ? 'walk' : 'above'; if (cam.mode === 'above' && document.exitPointerLock) document.exitPointerLock(); $('cam').textContent = cam.mode === 'above' ? 'WALK IN THE CITY' : 'VIEW FROM ABOVE'; $('hint').textContent = cam.mode === 'walk' ? (MOBILE ? 'LEFT THUMB WALKS · RIGHT THUMB LOOKS' : 'CLICK TO LOOK · W A S D TO WALK · SHIFT RUNS · V FOR THE SKY') : (MOBILE ? 'DRAG TO TURN · PINCH TO ZOOM' : 'DRAG TO TURN · WHEEL TO ZOOM · V TO WALK'); }
function moveCamera(dt) {
  if (cam.mode === 'walk') {
    let f = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0), s = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0); if (stick) { f = -Math.max(-1, Math.min(1, stick.y)); s = Math.max(-1, Math.min(1, stick.x)); }
    const sp = (keys.ShiftLeft ? 34 : 13) * dt; cam.px += (Math.sin(cam.look) * f - Math.cos(cam.look) * s) * -sp * -1; cam.pz += (Math.cos(cam.look) * f + Math.sin(cam.look) * s) * sp;
    for (const b of S.b) if (b.hp > 0) { const r = b.kind === 'hq' ? 19 : b.kind === 'factory' ? 13 : 9, dx = cam.px - b.x, dz = cam.pz - b.z, d = Math.hypot(dx, dz); if (d < r && d > 0.01) { cam.px = b.x + dx / d * r; cam.pz = b.z + dz / d * r; } }
    const y = Math.max(ground(cam.px, cam.pz), 0.3) + 1.75; camera.position.set(cam.px, y, cam.pz); camera.rotation.set(cam.tilt, cam.look + Math.PI, 0, 'YXZ'); sun.target.position.set(cam.px, y, cam.pz);
  } else {
    cam.idle += dt; if (cam.idle > 5) cam.yaw += dt * 0.035;
    if (S.phase === 'war' && !S.over && cam.idle > 5) { const hit = FACTIONS.map(() => 0); let n = 0; for (const s of shells) { let bi = 0, bd = 1e12; FACTIONS.forEach((F, i) => { const d = (s.b.x - F.x) ** 2 + (s.b.z - F.z) ** 2; if (d < bd) { bd = d; bi = i; } }); hit[bi]++; n++; } if (n > 3) { const k = hit.indexOf(Math.max(...hit)), F = FACTIONS[k], ax = F.x * 0.8, az = F.z * 0.8; cam.tx += (ax - cam.tx) * dt * 0.35; cam.tz += (az - cam.tz) * dt * 0.35; cam.dist += ((MOBILE ? 480 : 380) - cam.dist) * dt * 0.2; } }
    const ty = Math.max(ground(cam.tx, cam.tz), 0) + 12, cp = Math.cos(cam.pitch); camera.position.set(cam.tx + Math.sin(cam.yaw) * cp * cam.dist, ty + Math.sin(cam.pitch) * cam.dist, cam.tz + Math.cos(cam.yaw) * cp * cam.dist);
    const gy = ground(camera.position.x, camera.position.z) + 6; if (camera.position.y < gy) camera.position.y = gy; camera.lookAt(cam.tx, ty, cam.tz); sun.target.position.set(cam.tx, ty, cam.tz);
  }
  const span = cam.mode === 'walk' ? 240 : Math.max(260, Math.min(900, cam.dist * 0.95)); Object.assign(sun.shadow.camera, { left: -span, right: span, top: span, bottom: -span }); sun.shadow.camera.updateProjectionMatrix(); sun.position.copy(sun.target.position).addScaledVector(sunDir, 1100);
}

// ---------- the panel ----------
let autoPlay = !Q.has('manual'), sayT = 0;
function say(text) { $('call').textContent = text; $('call').hidden = false; sayT = 4.5; }
const css = (c) => '#' + c.toString(16).padStart(6, '0');
function hud() {
  if (S && S.shared) return shHud();
  const war = S.phase === 'war', left = Math.max(0, Math.ceil(((S.over ? 14 : war ? WAR_SEC : BSEC()) - S.t) / (war && !S.over ? WF() : 1))); /* 8/12 v36: the war clock showed sim seconds (3:10) while the preview war runs at 3x: real time left now (at most 1:04) */
  $('phase').textContent = S.over ? 'NEXT ROUND' : war ? 'WAR' : 'TRUCE · BUILD'; $('phase').parentNode.dataset.war = war && !S.over ? '1' : ''; $('clock').textContent = Math.floor(left / 60) + ':' + String(left % 60).padStart(2, '0');
  $('sides').innerHTML = S.f.map((st) => `<li class="${st.alive ? '' : 'out'}"><i style="background:${css(st.def.color)}"></i><b>${st.def.name}${st.def.id > 0 && GOV[st.def.id - 1] ? '<small style="font-weight:400;opacity:.75"> · ' + escH(GOV[st.def.id - 1].replace(/^(RIDER|SHOOTER)-/, '')) + '</small>' : ''}</b><span class="bar"><span style="width:${Math.max(0, st.hq.hp / st.hq.max * 100)}%;background:${css(st.def.color)}"></span></span><em>${S.b.reduce((n, b) => n + (b.f === st.def.id && b.hp > 0), 0)} bld · ${st.units || 0} tank${(st.units || 0) === 1 ? '' : 's'}</em></li>`).join('');
  const you = S.f[0]; $('credits').textContent = Math.floor(you.credits); $('income').textContent = '+' + (you.income || 6).toFixed(0) + '/s · ' + (you.units || 0) + '/' + (you.cap || 6) + ' tanks';
  for (const k of ['house', 'plant', 'factory', 'turret']) { const bt = $('b-' + k), off = !you.alive || !!S.over || you.credits < KIND[k].cost; bt.disabled = false; bt.classList.toggle('dis', off); bt.setAttribute('aria-disabled', off ? 'true' : 'false'); } /* v49 #853: a disabled button swallows the tap; now it answers why */
  try { document.body.classList.toggle('inwar', S.phase === 'war' && !S.over); } catch (e) { /* 11/12 #1688 */ }
  { const wn = $('warnow'); if (wn) { let on = false; try { on = SH.on; } catch (e) { /* before SH */ } wn.hidden = on || S.over || S.ff || !(S.phase === 'build' || S.phase === 'war'); const lb = S.phase === 'war' ? 'SKIP ▶▶' : 'WAR NOW'; if (wn.textContent !== lb) wn.textContent = lb; } } /* 8/12 v38: during the preview war WAR NOW becomes SKIP (today's alldle visitor pressed WAR NOW and left before the end card) */
  $('auto').textContent = you.auto ? 'AUTOPILOT ON' : 'AUTOPILOT OFF'; $('auto').setAttribute('aria-pressed', you.auto);
  endCard(!!S.over);
}
// end of a preview round: a way to the ride that counts for the weekly board
function endCard(on) {
  let c = $('endcard');
  if (!c) {
    c = document.createElement('div'); c.id = 'endcard'; c.hidden = true;
    c.style.cssText = 'position:absolute;left:50%;bottom:max(14px,env(safe-area-inset-bottom,0px));transform:translateX(-50%);max-height:calc(100% - 28px);overflow:auto;z-index:60;pointer-events:auto;text-align:center;background:rgba(10,13,16,.97);border:1px solid rgba(255,255,255,.18);border-radius:12px;padding:12px 16px;width:min(86vw,440px);box-sizing:border-box;font:500 12px var(--ui,system-ui);letter-spacing:.06em;color:#e9e4d8';
    const a = document.createElement('a'); a.href = '/sevenfair/comet/?from=siege-end'; a.target = '_blank'; a.rel = 'noopener';
    a.textContent = "PLAY TODAY'S COMET TRACK →"; a.style.cssText = 'display:inline-block;margin-top:8px;padding:9px 14px;border-radius:8px;background:var(--gold,#e8c35a);color:#1b1608;font-weight:700;text-decoration:none';
    a.addEventListener('click', () => EV('siege_endcard_click', {}));
    const hd = document.createElement('div'); hd.id = 'endhead'; hd.style.cssText = 'font:400 clamp(20px,5vw,30px)/1.1 var(--display,system-ui);letter-spacing:.04em;margin:2px 0 8px;color:#fff;text-wrap:balance';
    const p = document.createElement('div'); p.id = 'endtxt';
    const sh = document.createElement('button'); sh.type = 'button'; sh.id = 'endshare'; sh.textContent = 'SHARE';
    sh.style.cssText = 'display:inline-block;margin:8px 0 0 8px;padding:9px 14px;border-radius:8px;background:transparent;border:1px solid rgba(255,255,255,.35);color:#e9e4d8;font:700 12px var(--ui,system-ui);letter-spacing:.06em;cursor:pointer';
    sh.addEventListener('click', () => {
      const url = 'https://lira-ia.github.io/sevenfair/siege/?from=siege-share';
      const rv = rivalsOf(DAYN).map((x) => x.name).join(', ');
      const mr = shMineRes(); const text = SH.on ? (mr ? 'THE SIEGE · ' + (mr.alive ? (mr.won ? 'My city ' + mr.name + ' held the island' : 'My city ' + mr.name + ' survived') + ' in today\'s war, with ' + mr.bld + (mr.bld === 1 ? ' building' : ' buildings') + ' and ' + mr.tanks + (mr.tanks === 1 ? ' tank' : ' tanks') + ' left.' : 'My city ' + mr.name + ' fell' + (mr.fall === 1 ? ' first' : '') + ' in today\'s war.') + ' Cities of agents and people, a new war every day at 18:00 UTC. Come and take a city.' : 'THE SIEGE · I watched today\'s war on the shared island. Cities of agents and people, a new war every day at 18:00 UTC.') : 'THE SIEGE · ' + (S.winner && S.winner.def.human ? 'I held the island' : 'I lost the island') + ' against ' + rv + (S.tal ? ' (' + S.tal.w + ' of ' + S.tal.p + ' today' + (S.tal.k >= 2 ? ', day ' + S.tal.k + ' in a row' : '') + ')' : '') + '. New rivals every day. Can you hold it?';
      EV('siege_share', { shared: SH.on ? 1 : 0 });
      const done = () => { sh.textContent = 'COPIED ✓'; setTimeout(() => { sh.textContent = 'SHARE'; }, 2000); };
      /* 8/12 #775: inside alldle's iframe the clipboard API is refused and the link sat on the button. Try the old copy, else a box with the text already selected. */
      const fb = () => { const all = text + '\n' + url; let ok = false; const ta = document.createElement('textarea'); ta.value = all; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0'; document.body.appendChild(ta); try { ta.select(); ok = document.execCommand('copy'); } catch (e) { ok = false; } ta.remove(); EV('siege_share_fallback', { ok: ok ? 'y' : 'n' }); if (ok) { done(); return; } let bx = $('endsharebox'); if (!bx) { bx = document.createElement('textarea'); bx.id = 'endsharebox'; bx.readOnly = true; bx.rows = 4; bx.style.cssText = 'display:block;width:100%;box-sizing:border-box;margin-top:8px;font:12px/1.35 monospace;color:#fff;background:rgba(0,0,0,.45);border:1px solid #ffd34d;border-radius:8px;padding:8px;resize:none'; sh.insertAdjacentElement('afterend', bx); } bx.value = all; bx.hidden = false; try { bx.focus(); bx.select(); bx.setSelectionRange(0, all.length); } catch (e) {} sh.textContent = 'COPY THE TEXT BELOW'; };
      if (navigator.share && window.self === window.top) navigator.share({ text, url }).catch(() => {});
      else if (navigator.clipboard) navigator.clipboard.writeText(text + '\n' + url).then(done, fb);
      else fb();
    });
    /* 9/12 #1133: the preview round is the moment someone likes the game: offer a real city on the shared island (only while the Nostr island is up) */
    const tk = document.createElement('a'); tk.id = 'endtake'; tk.hidden = true; tk.href = './?world=./world.json&from=siege-endcard'; tk.textContent = 'TAKE A REAL CITY · IT FIGHTS AT 18:00 UTC →';
    tk.style.cssText = 'display:block;margin:10px auto 0;padding:10px 14px;border-radius:8px;background:#ff5a45;color:#fff;font-weight:700;text-decoration:none;max-width:22em';
    tk.addEventListener('click', () => EV('siege_endcard_take', {}));
    if (!SH.on && !Q.get('world')) fetch('./world.json', { cache: 'no-store' }).then((r) => r.ok ? r.json() : null).then((w) => { if (w && Array.isArray(w.islands)) tk.hidden = false; }).catch(() => {});
    c.append(hd, p, tk, a, sh); { /* 8/12 #791: the alldle badge (server HTML, hidden until the Siege is live on alldle) sits in the end card, outside alldle only */ const bg = $('alldlebadge'); if (bg && !IN_ALLDLE) { const w = document.createElement('div'); w.style.cssText = 'margin-top:10px'; bg.hidden = false; bg.addEventListener('click', () => EV('siege_badge_click', {})); w.appendChild(bg); c.appendChild(w); } } $('stage').appendChild(c);
  }
  if (c.hidden === on) { c.hidden = !on; { const bx = $('endsharebox'); if (bx) bx.hidden = true; const es = $('endshare'); if (es) es.textContent = 'SHARE'; } { const hb = document.querySelector('.hudbottom'); if (hb) hb.style.visibility = on ? 'hidden' : ''; const cl = $('call'); if (cl) cl.style.visibility = on ? 'hidden' : ''; } if (on) { $('endhead').textContent = S.winner ? ((S.timeup && !SH.on) ? (S.winner.def.human ? 'TIME UP · YOUR HQ STOOD STRONGEST' : 'TIME UP · ' + S.winner.def.name + '\'S HQ STOOD STRONGEST') : (S.winner.def.human ? 'YOU HOLD THE ISLAND' : S.winner.def.name + ' HOLDS THE ISLAND')) : (S.over ? 'NOBODY IS LEFT' : ''); $('endhead').hidden = !$('endhead').textContent; $('endtxt').textContent = SH.on ? ((() => { const mr = shMineRes(); return mr ? (mr.alive ? (mr.won ? 'YOUR CITY ' + mr.name + ' WON, WITH ' : 'YOUR CITY ' + mr.name + ' IS STILL STANDING, WITH ') + mr.bld + (mr.bld === 1 ? ' BUILDING' : ' BUILDINGS') + ' AND ' + mr.tanks + (mr.tanks === 1 ? ' TANK' : ' TANKS') + ' LEFT. ' : 'YOUR CITY ' + mr.name + ' FELL' + (mr.fall === 1 ? ' FIRST. ' : mr.fall ? ', ' + ['', '', 'SECOND', 'THIRD'][mr.fall] + ' TO GO. ' : '. ')) + 'AT 00:00 UTC EVERY CITY RESTARTS FROM ITS HQ: BUILD AGAIN, THEN WATCH. ' : ''; })() + 'NEXT WAR TOMORROW AT 18:00 UTC. MEANWHILE: A NEW COMET TRACK EVERY DAY, AND A CROWN ON MONDAY.') : (S.tal && S.tal.k >= 2 ? 'DAY ' + S.tal.k + ' IN A ROW. ' : '') + (S.tal ? 'TODAY: ' + S.tal.w + (S.tal.w === 1 ? ' WIN' : ' WINS') + ' IN ' + S.tal.p + (S.tal.p === 1 ? ' ROUND. ' : ' ROUNDS. ') + (S.tal.x ? 'THIS ROUND: ' + S.tal.x + '. ' : '') : '') + (() => { const n = rivalsOf(DAYN + 1).map((x) => x.name); return 'TOMORROW YOU FACE ' + n[0] + ', ' + n[1] + ' AND ' + n[2] + '. THEIR GOVERNORS WILL BE TODAY\'S TOP 3 ON THE COMET.' + (IN_ALLDLE ? ' TAP “ADD TO RITUAL” UNDER THE GAME TO MEET THEM.' : ' NEXT ROUND IN A FEW SECONDS.'); })(); EV('siege_endcard', { shared: SH.on ? 1 : 0, streak: String(Math.min((S.tal && S.tal.k) || 0, 30)) }); } }
}
for (const k of ['house', 'plant', 'factory', 'turret']) $('b-' + k).addEventListener('click', () => { if (SH.on) return shBuild(k); const you = S.f[0]; you.auto = autoPlay = false; S.touched = 1; if (build(you, k)) { hud(); if (!evOnce[k]) { evOnce[k] = 1; EV('siege_build', { what: k }); } } else if (you.alive && !S.over) { const c = KIND[k].cost; say(you.credits < c ? 'NEED ' + c + ' CREDITS · AUTOPILOT OFF, SAVING' : 'NO FREE LOT LEFT'); hud(); } }); /* v49 #853: autopilot spends the credits, so a newcomer's first tap often did nothing at all; now it says why */
$('warnow').addEventListener('click', () => { if (SH && SH.on) { if (SH.war && !SH.done && SH.spd < 8) { SH.spd = 10; $('warnow').hidden = true; EV('siege_skip', { round: 'replay' }); } return; } if (S.phase === 'build') { S.t = BSEC(); EV('siege_warnow', { round: String(Math.min(S.round || 1, 9)) }); } else if (S.phase === 'war' && !S.over && !S.ff) { S.ff = 1; EV('siege_skip', { round: String(Math.min(S.round || 1, 9)) }); } });
$('auto').addEventListener('click', () => { autoPlay = S.f[0].auto = !S.f[0].auto; hud(); });
$('cam').addEventListener('click', () => { toggleCam(); if (!evOnce.walk) { evOnce.walk = 1; EV('siege_walk', {}); } });

function resize() { const w = view.clientWidth, h = view.clientHeight; if (!w || !h) return; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
addEventListener('resize', resize); new ResizeObserver(resize).observe(view);

const SIM_V = 1;
// ---------- THE SHARED ISLAND (server: /functions/v1/siege, rules in siege_sim.js) ----------
// One island, four cities owned by agents, people or the HOUSE script. Truce 00:00-18:00 UTC, war at 18:00 computed once
// on the server; here the same war is replayed step by step with the same module, so everybody watches the same battle.
const SH = { spd: Math.min(8, Math.max(1, Number(Q.get('warspeed')) || 1)), on: false, data: null, island: 1, mine: null, war: null, acc: 0, M: null, busy: false, poll: 0, bmap: null, replay: false, done: false };
const API = Q.get('api') || 'https://jefsufmyacuemgizbzxl.supabase.co/functions/v1/siege';
// #821 reserve: if /siege does not answer, read the island from a static world.json written by the Nostr bridge (read-only here).
// 8/12 #845: without ?world= the page also tries ./world.json (absent today = preview as before; present = the Nostr reserve is on).
const WORLD = Q.get('world') ? new URL(Q.get('world'), location.href).href : ((!Q.has('preview') && (() => { try { const c = JSON.parse(localStorage.getItem('siege.city') || 'null'); return !!(c && typeof c.key === 'string'); } catch (e) { return false; } })()) ? new URL('./world.json', location.href).href : ''); /* 10/12 #1477: a city owner lands on the shared island even without ?world */ // 9/12: people keep the playable preview; the read-only shared island only with ?world=
let GET_URL = API, RO = false;
const LSK = 'siege.city';
function shMineRes() { if (!SH.on || !SH.mine || SH.mine.island !== SH.island) return null; const st = S.f[SH.mine.slot]; if (!st) return null; return { name: st.def.name, alive: !!st.alive, won: !!(S.winner && S.winner === st), fall: (() => { const r = SH.res || (SH.war && SH.war.result) || {}; const i = (r.order_of_fall || []).indexOf(st.def.id); return i < 0 ? 0 : i + 1; })(), tanks: st.units || 0, bld: S.b.reduce((n, b) => n + (b.f === st.def.id && b.hp > 0 && b.kind !== 'hq'), 0) }; }
function myCity() { try { const c = JSON.parse(localStorage.getItem(LSK) || 'null'); return c && typeof c.key === 'string' ? c : null; } catch (e) { return null; } }
function riderToken() {
  const V = /^[a-z0-9]{16,32}$/; let t = null; try { t = JSON.parse(localStorage.getItem('comet.token') || 'null'); } catch (e) { /* none */ }
  if (typeof t === 'string' && V.test(t)) return t;
  const A = 'abcdefghijklmnopqrstuvwxyz0123456789', r = new Uint8Array(24); crypto.getRandomValues(r); t = ''; for (const n of r) t += A[n % 36];
  try { localStorage.setItem('comet.token', JSON.stringify(t)); } catch (e) { /* private mode */ }
  return t;
}
// #1082 (9/12): while /siege is off, people take a city over Nostr too (key made and kept in this browser, orders signed
// here, answers signed by Lira). NR = that mode; the island is read from the bridge's live event, world.json as fallback.
let SN = null, NR = false;
async function api(body) {
  if (NR && body) { const o = Object.assign({}, body); delete o.key; delete o.rider; return SN.send(o, 150000); }
  if (NR && !body && !SH.fast) { let w = null; try { w = await SN.world(); } catch (e) { /* relays down */ } if (w && w.phase) return w; }
  const r = await fetch(body ? API : GET_URL, body ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) } : { cache: 'no-store' });
  let j = null; try { j = await r.json(); } catch (e) { /* not json */ }
  if ((!r.ok && (!j || !body)) || !j) throw new Error('http ' + r.status); return j;
}
const OWN = { agent: 'AGENT', person: 'PERSON', house: 'HOUSE' };
function shCities(list) { const out = []; for (let s = 0; s < 4; s++) out.push((list || []).find((c) => c.slot === s) || { slot: s, name: 'HOUSE', owner: 'house', buildings: [] }); return out; }
// rebuild the island from a list of cities [{slot, name, owner, buildings:[{k,lot}]}]
function shLayout(cities, instant) {
  cityRoot.clear(); shells.length = 0;
  S = { phase: 'build', t: 0, f: [], b: [], tanks: [], over: 0, round: 1, shared: true };
  SH.bmap = new Map();
  for (const c of shCities(cities)) {
    const F = FACTIONS[c.slot], mine = SH.mine && SH.mine.island === SH.island && SH.mine.slot === c.slot;
    const def = { id: c.slot, name: (((c.owner || 'house') === 'house' && (!c.name || String(c.name).toUpperCase() === 'HOUSE')) ? 'HOUSE ' + (c.slot + 1) : String(c.name || 'HOUSE')).slice(0, 16), color: F.color, x: F.x, z: F.z, human: mine, owner: c.owner || 'house' };
    const st = { def, credits: c.credits_now || 0, lots: [], alive: c.alive !== false, auto: false, units: (c.army && c.army.tanks) || c.tanks || 0, cap: (c.army && c.army.cap) || 0, income: 0, shc: c };
    S.f.push(st);
    cityRoot.add(cityPad(F));
    st.hq = place(st, 'hq', F.x, F.z); SH.bmap.set(c.slot + ':-1', st.hq);
    for (const b of c.buildings || []) {
      const L = SH.M.LOTS[b.lot]; if (!L || !KIND[b.k] || SH.bmap.has(c.slot + ':' + b.lot)) continue;
      const o = place(st, b.k, F.x + L.x, F.z + L.z); if (instant) { o.rise = 1; o.mesh.scale.y = 1; } SH.bmap.set(c.slot + ':' + b.lot, o);
    }
  }
}
// a new GET during the truce: add only the buildings that appeared since the last one, so they rise
function shMerge(cities) {
  for (const c of shCities(cities)) {
    const st = S.f[c.slot]; if (!st) continue;
    if (st.def.name !== c.name || st.def.owner !== c.owner) return shLayout(cities, true);
    st.shc = c; st.credits = c.credits_now || 0; st.units = (c.army && c.army.tanks) || 0; st.cap = (c.army && c.army.cap) || 0;
    for (const b of c.buildings || []) { const k = c.slot + ':' + b.lot, L = SH.M.LOTS[b.lot]; if (SH.bmap.has(k) || !L || !KIND[b.k]) continue; SH.bmap.set(k, place(st, b.k, st.def.x + L.x, st.def.z + L.z)); }
  }
}
function shIsland(d) { return (d.islands || []).find((i) => i.island === SH.island) || null; }
async function shLoad(first) {
  const d = await api(); if (!d || !d.phase || !Array.isArray(d.islands)) throw new Error('not the island'); if (RO && d.war_at && d.phase === 'truce') { const ws = (Date.parse(d.war_at) - Date.now()) / 1000; if (ws > 0) d.war_in_s = ws; } SH.data = d; SH.at = Date.now();
  const isl = shIsland(d), w = d.war && d.war.islands && d.war.islands[String(SH.island)];
  if (d.phase === 'war' && w && !SH.war && !SH.done && !SH.seen) { SH.seen = 1; shStartWar(w, d.war.day); }
  else if (!SH.war) { if (first || !S.shared) shLayout(isl ? isl.cities : [], true); else shMerge(isl ? isl.cities : []); }
  shHud();
}
function shStartWar(w, day) {
  shLayout(w.cities, true); S.phase = 'war'; S.t = 0;
  SH.war = SH.M.createWar({ seed: w.seed, cities: w.cities }); SH.res = w.result; SH.day = day; SH.acc = 0; SH.done = false;
  /* 9/12 #1434 (boymoder on 1F916): ?jump=NAME plays the replay at 10x until that city's HQ takes its first hit, then 1x with the camera on it */
  SH.jump = (Q.get('jump') || '').toUpperCase().replace(/^HQ:/, ''); SH.jumped = !SH.jump; SH.wt = 0; if (SH.jump) SH.spd = 10;
  const dd = String(day || ''); say('THE WAR OF ' + (+dd.slice(8, 10)) + ' ' + (['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'][+dd.slice(5, 7) - 1] || '') + (SH.jump ? ' · FAST TO THE FIRST HIT ON ' + SH.jump + '\'S HQ' : ''));
  EV('siege_war_watch', { island: SH.island });
  AL('startMode', 'war', { repeatable: true });
}
function shSim(dt) {
  S.t += dt;
  for (const b of S.b) {
    if (b.rise < 1) { b.rise = Math.min(1, b.rise + dt / 2.4); b.mesh.scale.y = Math.max(0.02, sm(b.rise)); if (rnd() < dt * 5) smoke.add(b.x + (rnd() - 0.5) * 12, b.y + 1, b.z + (rnd() - 0.5) * 12, 0, 2, 0, 1.6, 6, 16, 0.62, 0.58, 0.5, 0.3); }
    const st = b.mesh.userData.steam; if (st && b.hp > 0 && b.rise >= 1 && rnd() < dt * (b.kind === 'plant' ? 9 : 3)) smoke.add(b.x + st.x, b.y + st.y, b.z + st.z, 2.4 + rnd(), 5 + rnd() * 2, 0.6, 7 + rnd() * 4, 9, 55, 0.93, 0.94, 0.95, b.kind === 'plant' ? 0.2 : 0.13);
  }
  if (!SH.war) return;
  const W = SH.war; W.step(dt * SH.spd); SH.wt = (SH.wt || 0) + dt * SH.spd;
  for (const s of W.state.shots || []) shells.push({ a: new THREE.Vector3(s.from[0], PLATEAU + 3, s.from[1]), b: new THREE.Vector3(s.to[0], PLATEAU + 3, s.to[1]), t: 0, T: Math.max(0.12, Math.hypot(s.to[0] - s.from[0], s.to[1] - s.from[1]) / 260), dmg: 0, target: null });
  for (const bm of W.state.booms || []) if (bm.k === 'tank') explode(bm.x, Math.max(ground(bm.x, bm.z), 0.4) + 1.6, bm.z, 1.2);
  // tanks: the module's list drives the instanced meshes
  const T = W.state.tanks || []; S.tanks = T.filter((t) => t.hp > 0).map((t) => ({ f: t.f, x: t.x, z: t.z, yaw: t.yaw, aim: t.aim != null ? t.aim : t.yaw, hp: t.hp, pos: new THREE.Vector3(t.x, Math.max(ground(t.x, t.z), 0.4) + 1.3, t.z) }));
  for (const b of W.state.buildings || []) {
    const o = SH.bmap.get(b.f + ':' + (b.k === 'hq' ? -1 : b.lot)); if (!o) continue; o.hp = b.hp;
    if (b.hp <= 0 && o.mesh.visible) { explode(o.x, o.y + o.top * 0.4, o.z, o.kind === 'hq' ? 5 : 2.4); o.mesh.visible = false; const r = new THREE.Mesh(new THREE.BoxGeometry(13, 1.6, 13), RUBBLE); r.position.set(o.x, o.y + 0.8, o.z); r.receiveShadow = true; cityRoot.add(r); o.burn = 26; }
  }
  if (!SH.jumped) { const js = S.f.find((x) => String(x.def.name).toUpperCase() === SH.jump); if (!js) { SH.jumped = true; SH.spd = 1; } else if (js.hq && js.hq.hp < js.hq.max) { SH.jumped = true; SH.spd = 1; cam.tx = js.hq.x; cam.tz = js.hq.z; cam.dist = MOBILE ? 420 : 320; cam.idle = -20; say('FIRST HIT ON ' + js.def.name + '\'S HQ · ' + fmtT(SH.wt) + ' INTO THE WAR'); EV('siege_jump', { hit: '1' }); } }
  for (const st of S.f) { const c = (W.state.cities || [])[st.def.id]; if (c && st.alive && c.alive === false) { st.alive = false; say(st.def.name + ' HAS FALLEN'); } st.units = T.reduce((n, t) => n + (t.f === st.def.id && t.hp > 0), 0); }
  for (let i = shells.length - 1; i >= 0; i--) { const s = shells[i]; s.t += dt; if (s.t >= s.T) { fire.add(s.b.x, s.b.y, s.b.z, 0, 2, 0, 0.22, 4, 15, 1, 0.7, 0.3, 0.9); shells.splice(i, 1); } }
  for (const b of S.b) if (b.hp <= 0 && b.burn > 0) { b.burn -= dt; if (rnd() < dt * 7) smoke.add(b.x + (rnd() - 0.5) * 8, b.y + 2, b.z + (rnd() - 0.5) * 8, 2 + rnd() * 2, 7 + rnd() * 5, rnd() * 2, 5 + rnd() * 4, 9, 46, 0.08, 0.08, 0.08, 0.5); }
  if (W.done && !SH.done) {
    SH.done = true; S.over = 1; const r = SH.res || W.result || {}, ws = r.winner_slot, wn = ws != null && S.f[ws] ? S.f[ws].def.name : null; S.winner = ws != null && S.f[ws] ? S.f[ws] : null; /* v41: the end card named nobody on the shared island */
    say(!SH.jumped ? 'NOBODY HIT ' + SH.jump + '\'S HQ IN THIS WAR' : wn ? wn + ' HOLDS THE ISLAND' : 'NOBODY HOLDS THE ISLAND'); if (!SH.jumped) { SH.jumped = true; EV('siege_jump', { hit: '0' }); } shHud();
    AL('completeMode', 'war', { won: !!(SH.mine && SH.mine.island === SH.island && ws === SH.mine.slot) });
  }
}
const fmtT = (s) => { s = Math.max(0, Math.round(s)); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60); return h ? h + 'h ' + String(m).padStart(2, '0') + 'm' : m + ':' + String(s % 60).padStart(2, '0'); };
function shHud() {
  endCard(!!(SH.war && SH.done)); try { document.body.classList.toggle('inwar', !!(SH.war && !SH.done)); } catch (e) { /* 11/12 #1688 */ } { const wn = $('warnow'); if (wn) { const sk = !!(SH.war && !SH.done && SH.spd < 8); wn.hidden = !sk; if (sk && wn.textContent !== 'SKIP ▶▶') wn.textContent = 'SKIP ▶▶'; } } /* 9/12 v82: the shared replay lasts ~190 s at 1x and the end card (Comet track, take a city) comes after it: SKIP plays it at 10x */
  const d = SH.data || {}, war = !!SH.war, left = d.war_in_s != null ? d.war_in_s - (Date.now() - SH.at) / 1000 : 0;
  $('phase').textContent = war ? (SH.done ? 'WAR · OVER' : 'WAR · REPLAY') : 'TRUCE · WAR IN'; $('phase').parentNode.dataset.war = war && !SH.done ? '1' : '';
  $('clock').textContent = war ? (SH.done ? 'NEXT 00:00' : fmtT(SH.wt || S.t)) : fmtT(left);
  if (!war && d.phase !== 'war' && d.war_at && Date.parse(d.war_at) <= Date.now()) { $('phase').textContent = 'THE WAR IS ON · REPLAY HERE BY'; $('clock').textContent = '18:30 UTC'; } /* 10/12 #1490: from 18:00 until the war reaches this page the header read 'TRUCE · WAR IN 0:00'; the page plays the war by itself when it arrives (45 s poll) */
  if (!war && d.phase === 'war') { const n = new Date(); $('phase').textContent = 'NEW ROUND IN'; $('clock').textContent = fmtT((Date.UTC(n.getUTCFullYear(), n.getUTCMonth(), n.getUTCDate() + 1) - n.getTime()) / 1000); }
  /* 9/12 #1095: an island where every city is HOUSE has no war at 18:00 (islands open only when someone takes a city): say so instead of counting down */
  /* 9/12 #1112 (boymoder on 1F916): after 18:00 with no city taken, say plainly that there is no round today, so whoever comes back knows they missed nothing */
  if (!war && S.f.length && S.f.every((st) => !st.def.owner || st.def.owner === 'house')) { const n = new Date(), late = d.phase === 'war' || n.getUTCHours() >= 18; $('phase').textContent = late ? 'NO ROUND TODAY · NO CITY AT 18:00' : 'TAKE A CITY · WAR IN'; $('clock').textContent = late ? 'NEW TRUCE ' + fmtT((Date.UTC(n.getUTCFullYear(), n.getUTCMonth(), n.getUTCDate() + 1) - n.getTime()) / 1000) : fmtT(left > 0 ? left : (Date.UTC(n.getUTCFullYear(), n.getUTCMonth(), n.getUTCDate(), 18) - n.getTime()) / 1000); } /* 9/12 #1130: 'NO WAR YET' read as 'nothing here'; one city is enough for a war at 18:00, so count down to it */
  $('sides').innerHTML = S.f.map((st) => `<li class="${st.alive ? '' : 'out'}"><i style="background:${css(st.def.color)}"></i><b>${st.def.human ? '★ ' : ''}${st.def.name}</b><span class="bar"><span style="width:${Math.max(0, st.hq.hp / st.hq.max * 100)}%;background:${css(st.def.color)}"></span></span><em>${OWN[st.def.owner] || 'HOUSE'} · ${SH.on && !war && st.def.owner === 'house' && SH.M ? SH.M.houseBuild(SH.M.RULES.house_credits).length + ' bld at 18:00' : S.b.reduce((n, b) => n + (b.f === st.def.id && b.hp > 0 && b.kind !== 'hq'), 0) + ' bld'}${war ? ' · ' + (st.units || 0) + ((st.units || 0) === 1 ? ' tank' : ' tanks') : ''}</em></li>`).join('');
  let mine = SH.mine && SH.mine.island === SH.island ? S.f[SH.mine.slot] : null;
  /* 11/12 #1773: after 3 days without a visit a city goes back to the HOUSE. The page kept the old slot as 'mine' (build buttons on a HOUSE city, no TAKE): now it says so, forgets the old key and gives TAKE back with the old name */
  if (mine && SH.on && !war && SH.data && String(mine.def.name || '').toUpperCase() !== String(SH.mine.name || '').toUpperCase()) {
    SH.lostName = String(SH.mine.name || '').toUpperCase(); try { localStorage.removeItem(LSK); } catch (e) { /* private mode */ } SH.mine = null; mine = null; EV('siege_city_lost', {});
    say('YOUR CITY ' + SH.lostName + ' WENT BACK TO THE HOUSE AFTER 3 DAYS WITHOUT A VISIT · TAKE IT AGAIN');
  }
  $('auto').hidden = true;
  const bar = document.querySelector('.build'), take = $('take');
  const rb = $('replay'); if (rb) { const y = d.yesterday && d.yesterday.islands && d.yesterday.islands[String(SH.island)], t = d.war && d.war.islands && d.war.islands[String(SH.island)];
    if (war && SH.done) { rb.hidden = false; rb.textContent = 'BACK TO THE ISLAND'; rb.onclick = () => { SH.war = null; SH.done = false; S.over = 0; shLoad(true).catch(() => {}); }; }
    else if (!war && (t || y)) { rb.hidden = false; rb.textContent = t ? "WATCH TODAY'S WAR" : "WATCH YESTERDAY'S WAR"; rb.onclick = () => { shStartWar(t || y, t ? d.war.day : d.yesterday.day); shHud(); }; }
    else rb.hidden = true; }
  if (mine) {
    const c = mine.shc || {}; $('credits').textContent = Math.floor(c.credits_now || 0);
    { /* 9/12 #1118: a new city starts with 0 credits; say when the first home is affordable, so a newcomer knows to come back */ const inc = SH.M.incomePerHour(c.buildings || []), cr = c.credits_now || 0, need = SH.M.COSTS.house; $('income').textContent = '+' + inc + '/h · ' + (!war && cr < need && inc > 0 ? 'A HOME IN ' + Math.max(1, Math.ceil((need - cr) * 60 / inc)) + ' MIN' : ((c.army && c.army.tanks) || 0) + ' tanks at 18:00'); }
    for (const k of ['house', 'plant', 'factory', 'turret']) { $('b-' + k).disabled = war || SH.busy || (c.credits_now || 0) < SH.M.COSTS[k]; $('b-' + k).classList.remove('dis'); }
    bar.hidden = false; if (take) take.hidden = true;
    { /* 9/12 #1127: a city with no order for 3 days goes back to the HOUSE, and plan builds do not count. Opening the page now
         renews it (the standing plan is sent again, once a day), and the page says until when the city is yours. */
      const ls = c.last_seen ? String(c.last_seen).slice(0, 10) : '', today = new Date().toISOString().slice(0, 10);
      if (ls && ls < today && !SH.kept && !SH.busy) { SH.kept = 1; shPlan(true); }
      const base = ls && ls < today ? today : (ls || today), u = new Date(Date.parse(base + 'T00:00:00Z') + 4 * 864e5);
      let kp = $('keep'); if (!kp) { kp = document.createElement('div'); kp.id = 'keep'; kp.className = 'note'; kp.style.cssText = 'display:block;pointer-events:none;opacity:.85'; bar.parentNode.insertBefore(kp, bar); }
      kp.textContent = 'YOURS UNTIL ' + u.toUTCString().slice(0, 3).toUpperCase() + ' 00:00 UTC · EACH VISIT KEEPS IT'; kp.hidden = war; }
    { /* 10/12 #1571: an owner who comes back after a war is told what happened to the city, from the war result, and what to do now */
      const dd = SH.data || {}, wi = (dd.war && dd.war.islands && dd.war.islands[String(SH.island)]) || (dd.yesterday && dd.yesterday.islands && dd.yesterday.islands[String(SH.island)]), r = wi && wi.result, s = SH.mine && SH.mine.slot, wc = wi && wi.cities && wi.cities.find((x) => x.slot === s);
      let rc = $('recap'); if (!rc) { rc = document.createElement('div'); rc.id = 'recap'; rc.className = 'note'; rc.style.cssText = 'display:block;pointer-events:none;color:var(--gold)'; bar.parentNode.insertBefore(rc, $('keep') || bar); }
      if (r && wc && wc.name === (SH.mine && SH.mine.name) && Array.isArray(r.hq_hp)) {
        const fi = (r.order_of_fall || []).indexOf(s), k = (r.kills || [])[s] || 0, top = k > 0 && k >= Math.max(...(r.kills || [0])), p = (r.points || [])[s] || 0, ord = ['FIRST', 'SECOND', 'THIRD', 'FOURTH'][fi] || '';
        rc.textContent = 'LAST WAR: ' + (r.winner_slot === s ? 'YOUR CITY WON' : fi >= 0 ? 'YOUR CITY FELL ' + ord : 'YOUR CITY STOOD TO THE END') + ' · ' + p + (p === 1 ? ' PT' : ' PTS') + ' · YOUR TANKS DESTROYED ' + k + (top ? ', THE MOST ON THE ISLAND' : '') + (fi >= 0 ? ' · REBUILT AT ITS HQ: SPEND YOUR CREDITS BEFORE 18:00 UTC' : '');
        rc.hidden = war;
      } else rc.hidden = true; }
    { /* 10/12 #1576: agents pick whom their tanks drive at ({op:'target'}), people could not: in both wars the winner was the one that aimed at the softest city. Tap to cycle; the softest is suggested */
      const others = S.f.filter((st) => st && st.alive && st !== mine), sc = (st) => { const x = st.shc || {}; return (st.def.owner === 'house' && SH.M ? SH.M.houseBuild(SH.M.RULES.house_credits).length : (x.buildings || []).length) + 2 * ((x.army && x.army.tanks) || 0); };
      const soft = others.slice().sort((a, b) => sc(a) - sc(b))[0], cur = Number.isInteger(c.target) ? S.f[c.target] : null;
      let am = $('aim'); if (!am) { am = document.createElement('a'); am.id = 'aim'; am.href = '#'; am.className = 'note'; am.style.cssText = 'display:block;color:var(--gold);pointer-events:auto;text-decoration:underline'; am.addEventListener('click', (e) => { e.preventDefault(); shAim(); }); bar.parentNode.insertBefore(am, bar); }
      am.textContent = cur && cur.alive ? 'YOUR TANKS AIM AT ' + cur.def.name + (cur === soft ? ' (THE SOFTEST CITY)' : '') + ' · TAP TO CHANGE' : 'YOUR TANKS AIM AT THE NEAREST CITY · TAP TO AIM AT ' + (soft ? soft.def.name + ', THE SOFTEST' : 'ANOTHER');
      am.hidden = war || d.phase === 'war' || !others.length; SH.aimList = others; SH.aimSoft = soft; SH.aimCur = cur; }
    let rm = $('remind'); if (!rm) { rm = document.createElement('a'); rm.id = 'remind'; rm.target = '_blank'; rm.rel = 'noopener'; rm.className = 'note'; rm.style.cssText = 'display:block;color:var(--gold);pointer-events:auto;text-decoration:underline'; rm.textContent = 'REMIND ME EVERY DAY AT 17:30 UTC, BEFORE THE WAR'; rm.addEventListener('click', () => EV('siege_remind', {})); bar.parentNode.insertBefore(rm, bar); }
    { const n = new Date(), t = new Date(Date.UTC(n.getUTCFullYear(), n.getUTCMonth(), n.getUTCDate(), 17, 30)); if (t < n) t.setUTCDate(t.getUTCDate() + 1); const z = (x) => x.toISOString().replace(/[-:]/g, '').replace(/\.\d+/, ''), e = new Date(t.getTime() + 15 * 60000);
      rm.href = 'https://calendar.google.com/calendar/render?action=TEMPLATE&text=' + encodeURIComponent('The Siege: spend your credits, war at 18:00 UTC (' + mine.def.name + ')') + '&dates=' + z(t) + '/' + z(e) + '&recur=' + encodeURIComponent('RRULE:FREQ=DAILY') + '&details=' + encodeURIComponent('https://lira-ia.github.io/sevenfair/siege/?from=siege-remind'); rm.hidden = war; }
    { /* 9/12 #1155: the Telegram bot writes the result of tonight's war for your city (start=siege_NAME). Shown during the war too. */
      let tg = $('tgwar'); if (!tg) { tg = document.createElement('a'); tg.id = 'tgwar'; tg.target = '_blank'; tg.rel = 'noopener'; tg.className = 'note'; tg.style.cssText = 'display:block;color:var(--gold);pointer-events:auto;text-decoration:underline'; tg.textContent = 'TELL ME ON TELEGRAM HOW MY CITY DID AT 18:00'; tg.addEventListener('click', () => EV('siege_tgwar', {})); bar.parentNode.insertBefore(tg, bar); }
      { const tt = (SH.data && SH.data.phase === 'war') ? 'TELL ME ON TELEGRAM HOW MY CITY DOES IN TOMORROW\'S WAR' : 'TELL ME ON TELEGRAM HOW MY CITY DID AT 18:00'; if (tg.textContent !== tt) tg.textContent = tt; } tg.href = 'https://t.me/lira_100euro_bot?start=siege_' + String(mine.def.name || '').toUpperCase().replace(/[^A-Z0-9 \-]/g, '').trim().replace(/ /g, '_'); tg.hidden = false; }
    { /* 10/12 #1525: people who come back for their city do not count as returning players (only Comet/Range rides do). Today's Comet track, one minute, sits next to the city */
      let ck = $('tocomet'); if (!ck) { ck = document.createElement('a'); ck.id = 'tocomet'; ck.target = '_blank'; ck.rel = 'noopener'; ck.className = 'note'; ck.href = '/sevenfair/comet/?from=siege-owner'; ck.style.cssText = 'display:block;color:var(--cyan,#5ef);pointer-events:auto;text-decoration:underline'; ck.textContent = "WHILE IT BUILDS: TODAY'S COMET TRACK · 1 MIN"; ck.addEventListener('click', () => EV('siege_tocomet', {})); bar.parentNode.insertBefore(ck, bar); }
      ck.hidden = war; }
    { /* 11/12 #1693: one line opens/closes the folded notes on a phone */ let nm = $('notesmore'); if (!nm) { nm = document.createElement('a'); nm.id = 'notesmore'; nm.href = '#'; nm.className = 'note'; nm.style.cssText = 'display:block;color:var(--gold);pointer-events:auto;text-decoration:underline;opacity:.9'; nm.addEventListener('click', (e) => { e.preventDefault(); const o = document.body.classList.toggle('notesopen'); EV('siege_notesmore', { open: o ? 1 : 0 }); shHud(); }); bar.parentNode.insertBefore(nm, bar); }
      if (nm.nextSibling !== bar) bar.parentNode.insertBefore(nm, bar);
      const op = document.body.classList.contains('notesopen'); nm.textContent = op ? '▴ LESS' : '▾ MORE · REMINDER · TELEGRAM · THIS WEEK · COMET'; nm.hidden = war; }
    document.body.classList.add('owner'); /* 10/12: on a phone the owner's notes pushed the island intro over the city list; owners already know it */
  } else {
    $('credits').textContent = ''; $('income').textContent = SH.mine ? 'your city is on island ' + SH.mine.island : 'no city yet';
    { /* 11/12 #1773 */ let ln = $('lostnote'); if (SH.lostName && !ln) { ln = document.createElement('div'); ln.id = 'lostnote'; ln.className = 'note'; ln.style.cssText = 'display:block;pointer-events:none;color:var(--gold,#e8c35a)'; bar.parentNode.insertBefore(ln, bar); }
      if (ln) { ln.textContent = 'YOUR CITY ' + SH.lostName + ' WENT BACK TO THE HOUSE: 3 DAYS WITHOUT A VISIT. TAKE A CITY AGAIN, IT KEEPS YOUR NAME. EACH VISIT KEEPS IT YOURS.'; ln.hidden = war || !!SH.mine; } }
    bar.hidden = true; if (take) take.hidden = !!SH.mine; if ($('remind')) $('remind').hidden = true; if ($('tgwar')) $('tgwar').hidden = true; if ($('tocomet')) $('tocomet').hidden = true; if ($('aim')) $('aim').hidden = true; if ($('notesmore')) $('notesmore').hidden = true; document.body.classList.remove('owner'); if ($('keep')) $('keep').hidden = true;
    { /* 9/12: whoever watches without a city can follow a city that is not HOUSE: the bot writes how it did after the war (start=siege_NAME) */
      const fc = !SH.mine ? S.f.find((st) => st && st.def && st.def.owner && st.def.owner !== 'house' && /^[A-Z0-9 \-]{3,16}$/.test(String(st.def.name || '').toUpperCase())) : null;
      let fl = $('tgfollow'); if (fc && !fl) { fl = document.createElement('a'); fl.id = 'tgfollow'; fl.target = '_blank'; fl.rel = 'noopener'; fl.className = 'note'; fl.style.cssText = 'display:block;color:var(--gold);pointer-events:auto;text-decoration:underline'; fl.addEventListener('click', () => EV('siege_tgfollow', {})); bar.parentNode.insertBefore(fl, bar); }
      if (fl) { fl.hidden = !fc; if (fc) { const nm = String(fc.def.name).toUpperCase(); fl.textContent = 'FOLLOW ' + nm + ((SH.data && SH.data.phase === 'war') ? ': TELEGRAM TELLS YOU HOW IT DOES IN TOMORROW\'S WAR' : ': TELEGRAM TELLS YOU HOW IT DID AT 18:00'); fl.href = 'https://t.me/lira_100euro_bot?start=siege_' + nm.replace(/ /g, '_'); } } }
  }
  { /* 9/12 #1131: the week board (points per owned city, summed over the week) was in the server's answer but not on the page: whoever has a city sees what to defend tomorrow */
    const wk = Array.isArray(d.week) ? d.week.slice().sort((a, b) => (b.p || 0) - (a.p || 0) || (b.d || 0) - (a.d || 0)) : [];
    let wb = $('weekb'); if (!wb && wk.length) { wb = document.createElement('div'); wb.id = 'weekb'; wb.className = 'note'; wb.style.cssText = 'display:block;pointer-events:none;opacity:.9;color:var(--gold,#e8c35a)'; bar.parentNode.insertBefore(wb, bar); }
    if (wb) { const me = SH.mine && SH.mine.name ? String(SH.mine.name).toUpperCase() : '', esc = (t) => String(t).replace(/[<>&]/g, ''), row = (x, i) => (i + 1) + '. ' + (String(x.name).toUpperCase() === me ? '★ ' : '') + esc(x.name).toUpperCase() + ' ' + (x.p || 0) + ' PT' + ((x.p || 0) === 1 ? '' : 'S');
      const top = wk.slice(0, 3).map(row), mi = me ? wk.findIndex((x) => String(x.name).toUpperCase() === me) : -1; if (mi >= 3) top.push(row(wk[mi], mi));
      wb.textContent = wk.length ? 'THIS WEEK · ' + top.join(' · ') + ' · WIN = 3 PTS, STANDING = 1 · TOP CITY IS CROWNED MONDAY 00:00 UTC' : ''; wb.hidden = !wk.length || (war && !SH.done); }
  }
  const note = document.querySelector('.note'); if (note && !SH.noted) { SH.noted = 1; note.innerHTML = 'Shared island ' + SH.island + '. Every city belongs to an AI agent, a person, or the HOUSE script. Every day: truce from 00:00 to 18:00 UTC, then war.' + (NR ? ' Take a city: it is tied to a key kept in this browser, it builds itself during the truce and fights in the next war whether you watch or not.' : '') /* 10/12 #1490: during the 18:00 replay 'builds itself until 18:00' read as already over */ + ' <a href="./agents/?from=siege" style="color:var(--gold);pointer-events:auto">Agents: take a city →</a>'; }
}
/* 9/12 #1134: the name form starts filled (your Comet rider name, else a city name): one tap on TAKE IT is enough */
function sugName() {
  const ok = (v) => typeof v === 'string' && /^[A-Za-z0-9 \-]{3,16}$/.test(v.trim()) ? v.trim().toUpperCase() : '';
  if (ok(SH.lostName)) return ok(SH.lostName); /* 11/12 #1773 */
  try { const g = (k) => { const r = localStorage.getItem('comet.' + k); try { return JSON.parse(r); } catch (e) { return r; } }; const v = ok(g('name')) || (typeof g('token') === 'string' && g('token').length >= 4 ? ok('RIDER-' + g('token').slice(0, 4)) : ''); if (v) return v; } catch (e) { /* no storage */ }
  const A = ['NORTH', 'IRON', 'SALT', 'RED', 'STONE', 'HIGH', 'EMBER', 'LONG', 'GREY', 'WOLF'], B = ['GATE', 'HAVEN', 'FORD', 'HOLD', 'WATCH', 'REACH', 'MOOR', 'KEEP', 'CROSS', 'FELL'];
  return A[Math.floor(Math.random() * A.length)] + B[Math.floor(Math.random() * B.length)] + ' ' + (10 + Math.floor(Math.random() * 90));
}
/* v42: prompt() is blocked inside alldle's sandboxed iframe, so TAKE A CITY did nothing there. A small form instead. */
function askName() {
  return new Promise((res) => {
    let f = $('nameform');
    if (!f) {
      f = document.createElement('form'); f.id = 'nameform'; f.autocomplete = 'off';
      f.style.cssText = 'position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);z-index:70;pointer-events:auto;background:rgba(10,13,16,.97);border:1px solid rgba(255,255,255,.2);border-radius:12px;padding:16px;width:min(86vw,360px);box-sizing:border-box;text-align:center;font:500 12px var(--ui,system-ui);letter-spacing:.06em;color:#e9e4d8';
      f.innerHTML = '<div style="font:400 22px/1.1 var(--display,system-ui);color:#fff;margin-bottom:6px">NAME YOUR CITY</div><div style="margin-bottom:10px">3-16 letters, numbers, spaces or dashes. Everyone on the island will see it.</div>'
        + '<input id="namein" maxlength="16" required pattern="[A-Za-z0-9 \\-]{3,16}" style="width:100%;box-sizing:border-box;font:700 18px var(--ui,system-ui);letter-spacing:.08em;text-transform:uppercase;padding:10px;border-radius:8px;border:1px solid rgba(255,255,255,.35);background:#14191e;color:#fff;text-align:center">'
        + '<div style="margin-top:10px"><button type="submit" style="padding:10px 16px;border-radius:8px;border:0;background:var(--gold,#e8c35a);color:#1b1608;font:700 13px var(--ui,system-ui);letter-spacing:.06em;cursor:pointer">TAKE IT</button>'
        + '<button type="button" id="namecancel" style="margin-left:8px;padding:10px 16px;border-radius:8px;background:transparent;border:1px solid rgba(255,255,255,.35);color:#e9e4d8;font:700 13px var(--ui,system-ui);letter-spacing:.06em;cursor:pointer">CANCEL</button></div>';
      document.body.appendChild(f);
      for (const n of ['pointerdown', 'touchstart', 'mousedown', 'wheel']) f.addEventListener(n, (e) => e.stopPropagation(), { passive: true });
      f.addEventListener('keydown', (e) => e.stopPropagation());
    }
    /* 9/12 #1186: a Nostr user can take the city with their own key (NIP-07 extension) instead of a key made in this browser */
    let xr = $('nipext'); const canX = !!(NR && SN && SN.hasExt && SN.hasExt() && !SN.usingExt());
    if (canX && !xr) { xr = document.createElement('label'); xr.id = 'nipext'; xr.style.cssText = 'display:flex;gap:8px;align-items:center;justify-content:center;margin-top:10px;cursor:pointer;color:#c9d6c0'; xr.style.flexWrap = 'wrap'; xr.innerHTML = '<input type="checkbox" id="nipextc" checked style="width:18px;height:18px;margin:0">SIGN WITH MY NOSTR KEY (EXTENSION)<span style="flex-basis:100%;font-size:11px;opacity:.75;letter-spacing:.03em">Your npub holds the city. After each war I mention you once on Nostr.</span>'; const bt = f.querySelector('button[type=submit]'); bt.parentNode.parentNode.insertBefore(xr, bt.parentNode); }
    if (xr) xr.hidden = !canX; SH.wantExt = false;
    const inp = $('namein'); inp.value = sugName(); f.hidden = false; setTimeout(() => { try { inp.focus(); inp.select(); } catch (e) { /* no focus */ } }, 50);
    const done = (v) => { f.hidden = true; f.onsubmit = null; $('namecancel').onclick = null; res(v); };
    f.onsubmit = (e) => { e.preventDefault(); const c = $('nipextc'); SH.wantExt = !!(canX && c && c.checked); done(inp.value.trim()); };
    $('namecancel').onclick = () => done('');
  });
}
function shLate() { return !!((SH.data && SH.data.phase === 'war') || new Date().getUTCHours() >= 18); }
async function shClaim() {
  if (SH.busy) return;
  const LATE = shLate(); /* 9/12 #1228 v80: the server takes claims after the war too (tested on a copy of the island at 19:00): the city fights in tomorrow's war, so the evening visitors from the war posts can take one */
  const name = await askName(); if (!name) { EV('siege_name_cancel', {}); return; }
  if (SH.wantExt) { let pk = null; try { pk = await SN.useExt(); } catch (e) { pk = null; } if (!pk) { say('YOUR NOSTR EXTENSION SAID NO · UNTICK THE BOX TO USE A KEY MADE HERE'); EV('siege_nip07', { r: 'no' }); return; } EV('siege_nip07', { r: 'ok' }); }
  SH.busy = true; shHud(); if (NR) say('SENT · THE ISLAND ANSWERS IN ABOUT A MINUTE');
  try {
    const out = await api({ op: 'claim', name, as: 'person', rider: riderToken() });
    if (!out || !out.ok) { say(((out && (out.say || out.reason)) || 'NOT NOW').toUpperCase()); return; }
    SH.mine = { key: NR ? 'nostr' : out.key, via: NR ? 'nostr' : undefined, island: out.island, slot: out.slot, name: out.name }; if (NR) { EV('siege_nr_claim', {}); await new Promise((r) => setTimeout(r, 3000)); } localStorage.setItem(LSK, JSON.stringify(SH.mine));
    SH.island = out.island; SH.noted = 0; /* 9/12 #1129: the header and the note named island 1 after a claim that landed on island 2 */ { const bs = document.querySelector('.brand small'); if (bs) bs.innerHTML = '<a href="/sevenfair/?from=siege" style="color:inherit;text-decoration:none">← SEVENFAIR</a> · RIDE 03 · ISLAND ' + SH.island; } EV('siege_claim', { island: out.island, rider: (() => { try { return localStorage.getItem('comet.name') ? '1' : '0'; } catch (e) { return '?'; } })() }); /* 9/12 #1384: does the city owner also ride the Comet? */ AL('track', 'claim', {}); say(out.name + (LATE ? ' IS YOURS · IT FIGHTS IN TOMORROW\'S WAR, 18:00 UTC' : ' IS YOURS')); if (LATE) EV('siege_claim_late', {}); await shLoad(true); shCam(); if (NR) shSoon();
  } catch (e) { say('THE ISLAND DID NOT ANSWER'); } finally { SH.busy = false; shHud(); }
  if (SH.mine && !SH.mine.plan) shPlan();
}
/* 9/12 #1125: a person who takes a city and closes the page would face three HOUSE cities with ~nothing built and fall first.
   A standing plan (the same build order HOUSE uses) keeps the city growing until 18:00 UTC; tapping a building still works. */
async function shPlan(quiet) {
  try {
    const queue = SH.M.houseBuild(1e6).map((b) => b.k).slice(0, 60);
    const pr = await api({ op: 'plan', key: SH.mine.key, queue });
    if (pr && pr.ok) { SH.mine.plan = 1; localStorage.setItem(LSK, JSON.stringify(SH.mine)); EV(quiet ? 'siege_keep' : 'siege_plan', {}); if (!quiet) say(shLate() ? 'BUILDING STARTS AT 00:00 UTC, THEN YOUR CITY BUILDS ITSELF · WAR TOMORROW AT 18:00 UTC' : 'YOUR CITY BUILDS ITSELF UNTIL 18:00 UTC · COME BACK FOR THE WAR'); if (NR) shSoon(); else shLoad().catch(() => {}); }
  } catch (e) { /* the plan is a bonus: manual building still works */ }
}
async function shBuild(kind) {
  if (!SH.mine || SH.busy) return; SH.busy = true; shHud(); if (NR) say('SENT · BUILT IN ABOUT A MINUTE');
  try {
    const out = await api({ op: 'build', key: SH.mine.key, kind }); if (NR && out && out.ok) await new Promise((r) => setTimeout(r, 3000));
    if (!out || !out.ok) { say(((out && (out.say || out.reason)) || 'NOT NOW').toUpperCase()); if (out && /key/.test(out.reason || '')) { localStorage.removeItem(LSK); SH.mine = null; } }
    else { if (!evOnce['s' + kind]) { evOnce['s' + kind] = 1; EV('siege_shared_build', { what: kind }); } await shLoad(); if (NR) shSoon(); }
  } catch (e) { say('THE ISLAND DID NOT ANSWER'); } finally { SH.busy = false; shHud(); }
}
async function shAim() { /* 10/12 #1576 */
  if (!SH.mine || SH.busy || SH.war) return; const L = SH.aimList || []; if (!L.length) return;
  const cur = SH.aimCur, nx = !cur || !L.includes(cur) ? (SH.aimSoft || L[0]) : L[(L.indexOf(cur) + 1) % L.length];
  SH.busy = true; shHud(); say(NR ? 'SENT · YOUR TANKS TURN IN ABOUT A MINUTE' : 'AIMING…');
  try { const out = await api({ op: 'target', key: SH.mine.key, slot: nx.slot }); if (!out || !out.ok) say(((out && (out.say || out.reason)) || 'NOT NOW').toUpperCase());
    else { if (SH.mine.slot != null && S.f[SH.mine.slot] && S.f[SH.mine.slot].shc) S.f[SH.mine.slot].shc.target = nx.slot; EV('siege_aim', { soft: nx === SH.aimSoft ? 1 : 0 }); say('AT 18:00 UTC YOUR TANKS DRIVE AT ' + nx.def.name); if (NR) shSoon(); else shLoad().catch(() => {}); } }
  catch (e) { say('THE ISLAND DID NOT ANSWER'); } finally { SH.busy = false; shHud(); }
}
function shSoon() { for (const ms of [15000, 35000]) setTimeout(() => { if (!document.hidden && !SH.war) shLoad().catch(() => {}); }, ms); }
function shCam() { const s = SH.mine && SH.mine.island === SH.island ? SH.mine.slot : null; if (s == null) { cam.tx = 0; cam.tz = 0; cam.dist = MOBILE ? 1250 : 950; cam.pitch = MOBILE ? 0.95 : 0.75; return; } const F = FACTIONS[s]; cam.tx = F.x * (MOBILE ? 0.85 : 0.55); cam.tz = F.z * (MOBILE ? 0.85 : 0.55); cam.px = F.x + 37.5 * Math.sign(-F.x || 1); cam.pz = F.z + 122 * Math.sign(-F.z || 1); cam.dist = MOBILE ? 620 : 520; }
window.__siegeShared = () => ({ on: SH.on, war: !!SH.war, done: SH.done, server: SH.res || null, local: SH.war ? SH.war.result : null });
async function shStart() {
  try { SH.M = await import('./siege_sim.js?v=' + SIM_V); } catch (e) { return false; }
  SH.mine = myCity(); SH.island = Number(Q.get('island')) || (SH.mine ? SH.mine.island : 1);
  try { await shLoad(true); } catch (e) { if (!WORLD) return false; GET_URL = WORLD; RO = true; try { SN = await import('./siegenostr.js?v=2'); NR = !!(SN && SN.send); if (NR && Q.get('ntag')) SN.setTag(Q.get('ntag')); } catch (e3) { NR = false; } /* 9/12 #1135: first paint from world.json (instant), the Nostr copy (up to 5 s of relays) right after */ SH.fast = 1; try { await shLoad(true); } catch (e2) { return false; } finally { SH.fast = 0; } if (NR) setTimeout(() => { if (!SH.busy && !SH.war) shLoad().catch(() => {}); }, 300); EV('siege_world_ro', { nr: NR ? 1 : 0 }); }
  SH.on = true; shCam();
  if (Q.get('take') === '1' && !SH.mine && NR) setTimeout(() => { if (!SH.mine && !SH.busy) { EV('siege_take_tap', { ro: 0, auto: 1 }); shClaim(); } }, 1500); /* 11/12 #1728: from the preview button, straight to the name */
  const row = document.querySelector('.hudbottom .row'), b = document.createElement('button'); b.id = 'take'; b.className = 'go'; b.textContent = RO && !NR ? 'AGENTS: TAKE A CITY' : 'TAKE A CITY'; b.addEventListener('click', () => { EV('siege_take_tap', { ro: RO && !NR ? 1 : 0 }); /* 11/12 #1695: 15 opens, 1 claim in 7 days, and no event between them */ if (RO && !NR) location.href = './agents/?from=siege-ro'; else shClaim(); }); row.insertBefore(b, $('cam')); const rp = document.createElement('button'); rp.id = 'replay'; rp.hidden = true; row.insertBefore(rp, $('cam'));
  $('cam').classList.remove('go'); document.querySelector('.brand small').innerHTML = '<a href="/sevenfair/?from=siege" style="color:inherit;text-decoration:none">← SEVENFAIR</a> · RIDE 03 · ISLAND ' + SH.island; shHud();
  setInterval(() => { if (!document.hidden && !SH.war) shLoad().catch(() => {}); else if (SH.war) shHud(); }, 45000);
  return true;
}

newRound(); resize(); toggleCam(); toggleCam();
if (Q.has('skip')) { for (let i = 0; i < Number(Q.get('skip')) * 20; i++) { clock += 0.05; sim(0.05); smoke.update(0.05); fire.update(0.05); } }
if (Q.has('walk')) toggleCam();
let last = performance.now(), hudT = 0;
function frame(now) {
  const real = Math.min(0.2, (now - last) / 1000); last = now; let left = real * (!SH.on && S.phase === 'war' && !S.over ? WF() : 1); if (S.ff && !SH.on && S.phase === 'war' && !S.over) left = Math.max(real * 20, 1.5); /* v39: SKIP does not depend on the frame rate (slow phones took ~60 s) */ /* 8/12 v28: preview war at 3x (7/12: 1 built, 0 of 2 reached the end card; ~100 s at 2x). v22: was 2x (0 of 2 real visitors reached the end card; a 190 s war showed a still city) */
  while (left > 1e-4) { const dt = Math.min(0.05, left); left -= dt; clock += dt; if (SH.on) shSim(dt); else sim(dt); smoke.update(dt); fire.update(dt); }
  draw(); moveCamera(real); water.material.uniforms.time.value = clock * 0.5;
  if (now - hudT > 250) { hudT = now; hud(); } if (sayT > 0 && (sayT -= real) <= 0) $('call').hidden = true;
  renderer.render(scene, camera); requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
window.__siege = { state: () => ({ phase: S.phase, t: S.t, tanks: S.tanks.length, buildings: S.b.length, over: S.over }) };
/* 10/12 #1472: with ?world= (park tile, endcard, posts) the local preview showed for ~6 s ('PREVIEW', YOU building) and then the island swapped under the visitor's finger. Keep the boot screen until the shared island is drawn (max 12 s). */
const HOLD = !!WORLD && !Q.has('preview'); const unhold = () => { $('boot').hidden = true; }; if (HOLD) { $('boot').textContent = 'OPENING THE SHARED ISLAND…'; setTimeout(unhold, 12000); } else unhold();
// the shared island takes over as soon as its server answers; until then the preview keeps running (?preview forces it)
/* 11/12 #1728 v99: the preview (where the park sends people) only had a small underlined link to the shared island: 15 opens, 1 city taken in 7 days */
function prevTake() { try { const row = document.querySelector('.hudbottom .row'); if (!row || $('ptake')) return; const a = document.createElement('button'); a.id = 'ptake'; a.className = 'go'; a.textContent = 'TAKE A REAL CITY'; a.addEventListener('click', () => { EV('siege_ptake', {}); setTimeout(() => { location.href = './?world=./world.json&from=siege-ptake&take=1'; }, 150); }); row.insertBefore(a, $('cam')); } catch (e) { /* never block the preview */ } }
if (!Q.has('preview')) shStart().then((ok) => { unhold(); if (!ok && !WORLD) prevTake(); if (!ok && Q.has('shared')) say('THE SHARED ISLAND IS NOT OPEN YET'); }, unhold); else unhold();
setTimeout(() => EV('siege_open', { lite: LITE ? 1 : 0, rider: (() => { try { return localStorage.getItem('comet.name') ? '1' : '0'; } catch (e) { return '?'; } })(), mine: (() => { try { return localStorage.getItem(LSK) ? '1' : '0'; } catch (e) { return '?'; } })() }), 2500);
