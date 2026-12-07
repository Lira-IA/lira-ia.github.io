// SEVENFAIR · THE SIEGE (test build, 4 Dec 2026). One island, four cities that grow and then go to war.
// In this test three factions are run by a small script: they stand in for agents that will play through the park's server.
import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';
import { Water } from 'three/addons/objects/Water.js';

const $ = (id) => document.getElementById(id);
const EV = (n, p) => { try { if (typeof window.afsa === 'function') window.afsa('event', n, p || {}); } catch (e) { /* analytics optional */ } };
const evOnce = {};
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
function ground(x, z) {
  const r = Math.hypot(x, z);
  let h = (fbm(x * 0.0032 + 7.1, z * 0.0032 + 3.3) - 0.38) * 150 * step(SIZE * 0.5, SIZE * 0.26, r) + (fbm(x * 0.012, z * 0.012) - 0.5) * 9;
  h = mix(h - 14, Math.max(h, 3.5), step(640, 520, r));
  for (const f of FACTIONS) { const d = Math.hypot(x - f.x, z - f.z); h = mix(h, PLATEAU, step(BASE_R + 95, BASE_R + 12, d)); }
  return h;
}

// ---------- renderer, sky, light, sea ----------
const renderer = new THREE.WebGLRenderer({ canvas: $('view'), antialias: !LITE, powerPreference: 'high-performance' });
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
  const SAND = new THREE.Color(0xc9b98f), GRASS = new THREE.Color(0x56692f), DRY = new THREE.Color(0x8a8450), ROCK = new THREE.Color(0x6f6a62), SNOW = new THREE.Color(0xd9dbd8);
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i), slope = 1 - n.getY(i), v = fbm(p.getX(i) * 0.02, p.getZ(i) * 0.02);
    c.copy(SAND).lerp(GRASS, step(2.5, 7, y)).lerp(DRY, step(0.35, 0.7, v) * 0.7).lerp(ROCK, Math.max(step(0.16, 0.34, slope), step(52, 74, y))).lerp(SNOW, step(88, 100, y) * 0.7);
    col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const land = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, map: detail, roughness: 0.96, metalness: 0 })); land.receiveShadow = true; scene.add(land);
}
// trees on the green slopes
{
  const spots = []; for (let i = 0; i < 9000 && spots.length < (LITE ? 1400 : 2600); i++) { const x = (rnd() - 0.5) * SIZE * 0.92, z = (rnd() - 0.5) * SIZE * 0.92, y = ground(x, z); if (y < 5 || y > 58 || fbm(x * 0.01 + 50, z * 0.01) < 0.47) continue; if (FACTIONS.some((f) => Math.hypot(x - f.x, z - f.z) < BASE_R + 40)) continue; if (Math.abs(ground(x + 4, z) - y) + Math.abs(ground(x, z + 4) - y) > 3.2) continue; spots.push([x, y, z]); }
  const crown = new THREE.InstancedMesh(new THREE.ConeGeometry(3.2, 11, 7), new THREE.MeshStandardMaterial({ color: 0x2f4a26, roughness: 1 }), spots.length);
  const trunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.45, 0.6, 4, 5), new THREE.MeshStandardMaterial({ color: 0x4a3a2a, roughness: 1 }), spots.length);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), v = new THREE.Vector3(), tint = new THREE.Color();
  spots.forEach(([x, y, z], i) => { const k = 0.7 + rnd() * 0.9; q.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, rnd() * 6.28); s.set(k, k * (0.85 + rnd() * 0.5), k); crown.setMatrixAt(i, m.compose(v.set(x, y + 4 + 5.5 * s.y, z), q, s)); trunk.setMatrixAt(i, m.compose(v.set(x, y + 2 * s.y, z), q, s)); crown.setColorAt(i, tint.setHSL(0.27 + rnd() * 0.06, 0.32, 0.2 + rnd() * 0.09)); });
  crown.castShadow = true; scene.add(crown, trunk);
}

// ---------- materials of the cities ----------
const facade = (wall, glass) => canvasTex(128, (g, S) => { g.fillStyle = wall; g.fillRect(0, 0, S, S); for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(0,0,0,${rnd() * 0.05})`; g.fillRect(rnd() * S, rnd() * S, 3, 3); } for (let y = 0; y < 2; y++) for (let x = 0; x < 2; x++) { g.fillStyle = rnd() < 0.18 ? '#ffe2a6' : glass; g.fillRect(x * 64 + 12, y * 64 + 14, 40, 34); g.fillStyle = 'rgba(255,255,255,.14)'; g.fillRect(x * 64 + 12, y * 64 + 14, 40, 5); } g.fillStyle = 'rgba(0,0,0,.22)'; g.fillRect(0, 60, S, 4); g.fillRect(0, 124, S, 4); });
const FACADES = [facade('#b7b0a4', '#27333d'), facade('#8f8a84', '#1e2a36'), facade('#c9c2b2', '#31404a'), facade('#7d6a5c', '#222c33')].map((map) => new THREE.MeshStandardMaterial({ map, roughness: 0.82, metalness: 0.05 }));
const ROOF = new THREE.MeshStandardMaterial({ color: 0x4b4b4d, roughness: 0.95 });
const CONCRETE = new THREE.MeshStandardMaterial({ color: 0x9a9891, roughness: 0.9, map: detail });
const STEEL = new THREE.MeshStandardMaterial({ color: 0x6d737a, roughness: 0.42, metalness: 0.85 });
const GLASS = new THREE.MeshStandardMaterial({ color: 0x1a2a3a, roughness: 0.08, metalness: 0.95, envMapIntensity: 1.5 });
const RUBBLE = new THREE.MeshStandardMaterial({ color: 0x2b2927, roughness: 1 });
const TEAM = FACTIONS.map((f) => new THREE.MeshStandardMaterial({ color: f.color, roughness: 0.5, metalness: 0.2, emissive: f.color, emissiveIntensity: 0.25 }));
const paving = canvasTex(1024, (g, S) => { g.fillStyle = '#6f6e6a'; g.fillRect(0, 0, S, S); for (let i = 0; i < 5000; i++) { g.fillStyle = `rgba(${rnd() < 0.5 ? 0 : 255},${rnd() < 0.5 ? 0 : 255},${rnd() < 0.5 ? 0 : 255},0.025)`; g.fillRect(rnd() * S, rnd() * S, 6, 6); } const cell = S / 12; g.fillStyle = '#2f3033'; for (let i = 0; i <= 12; i++) { g.fillRect(i * cell - 9, 0, 18, S); g.fillRect(0, i * cell - 9, S, 18); } g.fillStyle = '#d9d2b0'; for (let i = 0; i <= 12; i++) for (let k = 0; k < S; k += 26) { g.fillRect(i * cell - 1, k, 2, 12); g.fillRect(k, i * cell - 1, 12, 2); } });
function boxWithWindows(w, h, d) { const g = new THREE.BoxGeometry(w, h, d), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) { const face = (i / 4) | 0; if (face === 2 || face === 3) continue; uv.setXY(i, uv.getX(i) * (face < 2 ? d : w) / 7.5, uv.getY(i) * h / 7); } return g; }

const LOT = 25;
const KIND = {
  hq: { hp: 5200, cost: 0 }, house: { hp: 260, cost: 40, label: 'HOMES' }, plant: { hp: 380, cost: 70, label: 'POWER' },
  factory: { hp: 520, cost: 110, label: 'FACTORY' }, turret: { hp: 560, cost: 60, label: 'TURRET', range: 175, dmg: 36, reload: 1.05 },
};
const TANK = { hp: 130, speed: 17, range: 115, dmg: 23, reload: 1.35, cost: 25 };

function buildingMesh(kind, f, near = 0.5) {
  const g = new THREE.Group(), add = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; g.add(m); return m; };
  if (kind === 'hq') { { const m = FACADES[1]; add(boxWithWindows(34, 9, 34), [m, m, ROOF, ROOF, m, m], 0, 4.5, 0); } add(new THREE.BoxGeometry(17, 74, 17), GLASS, 0, 45, 0); add(new THREE.BoxGeometry(18.2, 2.2, 18.2), TEAM[f.id], 0, 83, 0); add(new THREE.BoxGeometry(18.2, 1.2, 18.2), TEAM[f.id], 0, 30, 0); add(new THREE.CylinderGeometry(0.4, 0.6, 22, 6), STEEL, 0, 95, 0); g.userData.top = 84; }
  else if (kind === 'house') { const h = Math.round((12 + near * near * 62) * (0.7 + rnd() * 0.6)), w = 13 + ((rnd() * 3) | 0) * 2.5, mat = FACADES[(rnd() * 4) | 0]; add(boxWithWindows(w, h, w), [mat, mat, ROOF, ROOF, mat, mat], 0, h / 2, 0); add(new THREE.BoxGeometry(w + 0.5, 0.8, w + 0.5), TEAM[f.id], 0, h - 2.2, 0); add(new THREE.BoxGeometry(w + 0.3, 0.6, w + 0.3), ROOF, 0, h + 0.3, 0); add(new THREE.BoxGeometry(4, 2.4, 3), ROOF, w * 0.18, h + 1.6, -w * 0.15); g.userData.top = h; }
  else if (kind === 'plant') { add(new THREE.CylinderGeometry(5.2, 8.4, 21, 20, 1, true), CONCRETE, -3.5, 10.5, 0).material = Object.assign(CONCRETE.clone(), { side: THREE.DoubleSide }); add(new THREE.BoxGeometry(9, 8, 15), STEEL, 7, 4, 0); add(new THREE.BoxGeometry(9.3, 0.7, 15.3), TEAM[f.id], 7, 6.6, 0); g.userData.top = 21; g.userData.steam = new THREE.Vector3(-3.5, 21, 0); }
  else if (kind === 'factory') { add(new THREE.BoxGeometry(21, 10, 17), STEEL, 0, 5, 0); for (let i = -1; i <= 1; i++) add(new THREE.BoxGeometry(6.6, 3, 17), ROOF, i * 7, 11, 0).rotation.z = 0.32; add(new THREE.BoxGeometry(21.4, 1, 17.4), TEAM[f.id], 0, 1.2, 0); add(new THREE.CylinderGeometry(0.9, 1.1, 18, 8), CONCRETE, 8, 9, -6); g.userData.top = 12; g.userData.steam = new THREE.Vector3(8, 18.5, -6); }
  else { add(new THREE.CylinderGeometry(4.6, 5.6, 5, 10), CONCRETE, 0, 2.5, 0); const head = new THREE.Group(); head.position.y = 6.4; const hm = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; head.add(m); return m; }; hm(new THREE.BoxGeometry(5, 2.8, 5.6), STEEL, 0, 0, 0); hm(new THREE.BoxGeometry(5.2, 0.5, 5.8), TEAM[f.id], 0, 1.6, 0); hm(new THREE.CylinderGeometry(0.45, 0.45, 8, 8), STEEL, 0, 0.2, 6).rotation.x = Math.PI / 2; g.add(head); g.userData.head = head; g.userData.top = 8; }
  return g;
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
  cityRoot.clear(); S = { phase: 'build', t: 0, f: [], b: [], tanks: [], over: 0, round: (S ? S.round : 0) + 1 };
  for (const f of FACTIONS) {
    const st = { def: f, credits: 380, lots: lotsOf(f), alive: true, think: rnd() * 2, made: 0, target: null, auto: !f.human || autoPlay };
    S.f.push(st);
    const pad = new THREE.Mesh(new THREE.CircleGeometry(BASE_R + 6, 48), new THREE.MeshStandardMaterial({ map: paving, roughness: 0.92 })); pad.rotation.x = -Math.PI / 2; pad.position.set(f.x, PLATEAU + 0.12, f.z); pad.receiveShadow = true; pad.material.map.repeat.set(1, 1); cityRoot.add(pad);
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
  if (o.kind) { if (o.hp <= 0) { explode(o.x, o.y + o.top * 0.4, o.z, o.kind === 'hq' ? 5 : 2.4); o.mesh.visible = false; const r = new THREE.Mesh(new THREE.BoxGeometry(13, 1.6, 13), RUBBLE); r.position.set(o.x, o.y + 0.8, o.z); r.rotation.y = rnd() * 3; r.receiveShadow = true; cityRoot.add(r); o.burn = 26; if (o.kind === 'hq') fall(S.f[o.f]); } }
  else if (o.hp <= 0) explode(o.x, o.pos.y, o.z, 1.2);
}
function fall(st) { st.alive = false; for (const t of S.tanks) if (t.f === st.def.id) t.hp = Math.min(t.hp, 1 + rnd() * 60), t.doomed = clock + rnd() * 6; say(st.def.name + (st.def.human ? 'R CAPITAL HAS FALLEN' : ' HAS FALLEN')); }

const BUILD_SEC = Number(Q.get('build')) || 95, WAR_SEC = 190;
function sim(dt) {
  S.t += dt;
  if (S.phase === 'build' && S.t >= BUILD_SEC) { S.phase = 'war'; S.t = 0; say('THE TRUCE IS OVER'); for (const st of S.f) st.target = null; }
  if (S.phase === 'war' && !S.over) { const live = S.f.filter((s) => s.alive); if (live.length <= 1 || S.t >= WAR_SEC) { const w = live.sort((a, b) => b.hq.hp / b.hq.max - a.hq.hp / a.hq.max)[0]; S.over = 1; S.winner = w; S.t = 0; say(w ? (w.def.human ? 'YOU HOLD THE ISLAND' : w.def.name + ' HOLDS THE ISLAND') : 'NOBODY IS LEFT'); } }
  if (S.over) { if (S.t > 14) newRound(); }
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
view.addEventListener('pointerdown', (e) => { view.setPointerCapture(e.pointerId); touches.set(e.pointerId, { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, left: e.clientX < innerWidth * 0.42 }); cam.idle = 0; if (cam.mode === 'walk' && e.pointerType === 'mouse' && view.requestPointerLock) { try { const r = view.requestPointerLock(); if (r && r.catch) r.catch(() => {}); } catch (err) { /* optional */ } } });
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
    if (S.phase === 'war' && !S.over && cam.idle > 5) { let x = 0, z = 0, n = 0; for (const s of shells) { x += s.b.x; z += s.b.z; n++; } if (n > 3) { cam.tx += (x / n - cam.tx) * dt * 0.35; cam.tz += (z / n - cam.tz) * dt * 0.35; cam.dist += (330 - cam.dist) * dt * 0.2; } }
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
  const war = S.phase === 'war', left = Math.max(0, Math.ceil((S.over ? 14 : war ? WAR_SEC : BUILD_SEC) - S.t));
  $('phase').textContent = S.over ? 'NEXT ROUND' : war ? 'WAR' : 'TRUCE · BUILD'; $('phase').parentNode.dataset.war = war && !S.over ? '1' : ''; $('clock').textContent = Math.floor(left / 60) + ':' + String(left % 60).padStart(2, '0');
  $('sides').innerHTML = S.f.map((st) => `<li class="${st.alive ? '' : 'out'}"><i style="background:${css(st.def.color)}"></i><b>${st.def.name}</b><span class="bar"><span style="width:${Math.max(0, st.hq.hp / st.hq.max * 100)}%;background:${css(st.def.color)}"></span></span><em>${S.b.reduce((n, b) => n + (b.f === st.def.id && b.hp > 0), 0)} bld · ${st.units || 0} tanks</em></li>`).join('');
  const you = S.f[0]; $('credits').textContent = Math.floor(you.credits); $('income').textContent = '+' + (you.income || 6).toFixed(0) + '/s · ' + (you.units || 0) + '/' + (you.cap || 6) + ' tanks';
  for (const k of ['house', 'plant', 'factory', 'turret']) $('b-' + k).disabled = !you.alive || !!S.over || you.credits < KIND[k].cost;
  $('auto').textContent = you.auto ? 'AUTOPILOT ON' : 'AUTOPILOT OFF'; $('auto').setAttribute('aria-pressed', you.auto);
}
for (const k of ['house', 'plant', 'factory', 'turret']) $('b-' + k).addEventListener('click', () => { if (SH.on) return shBuild(k); const you = S.f[0]; you.auto = autoPlay = false; if (build(you, k)) { hud(); if (!evOnce[k]) { evOnce[k] = 1; EV('siege_build', { what: k }); } } });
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
const LSK = 'siege.city';
function myCity() { try { const c = JSON.parse(localStorage.getItem(LSK) || 'null'); return c && typeof c.key === 'string' ? c : null; } catch (e) { return null; } }
function riderToken() {
  const V = /^[a-z0-9]{16,32}$/; let t = null; try { t = JSON.parse(localStorage.getItem('comet.token') || 'null'); } catch (e) { /* none */ }
  if (typeof t === 'string' && V.test(t)) return t;
  const A = 'abcdefghijklmnopqrstuvwxyz0123456789', r = new Uint8Array(24); crypto.getRandomValues(r); t = ''; for (const n of r) t += A[n % 36];
  try { localStorage.setItem('comet.token', JSON.stringify(t)); } catch (e) { /* private mode */ }
  return t;
}
async function api(body) {
  const r = await fetch(API, body ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) } : { cache: 'no-store' });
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
    const def = { id: c.slot, name: String(c.name || 'HOUSE').slice(0, 16), color: F.color, x: F.x, z: F.z, human: mine, owner: c.owner || 'house' };
    const st = { def, credits: c.credits_now || 0, lots: [], alive: c.alive !== false, auto: false, units: (c.army && c.army.tanks) || c.tanks || 0, cap: (c.army && c.army.cap) || 0, income: 0, shc: c };
    S.f.push(st);
    const pad = new THREE.Mesh(new THREE.CircleGeometry(BASE_R + 6, 48), new THREE.MeshStandardMaterial({ map: paving, roughness: 0.92 })); pad.rotation.x = -Math.PI / 2; pad.position.set(F.x, PLATEAU + 0.12, F.z); pad.receiveShadow = true; cityRoot.add(pad);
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
  const d = await api(); if (!d || !d.phase || !Array.isArray(d.islands)) throw new Error('not the island'); SH.data = d; SH.at = Date.now();
  const isl = shIsland(d), w = d.war && d.war.islands && d.war.islands[String(SH.island)];
  if (d.phase === 'war' && w && !SH.war && !SH.done) { shStartWar(w, d.war.day); }
  else if (!SH.war) { if (first || !S.shared) shLayout(isl ? isl.cities : [], true); else shMerge(isl ? isl.cities : []); }
  shHud();
}
function shStartWar(w, day) {
  shLayout(w.cities, true); S.phase = 'war'; S.t = 0;
  SH.war = SH.M.createWar({ seed: w.seed, cities: w.cities }); SH.res = w.result; SH.day = day; SH.acc = 0; SH.done = false;
  say('THE TRUCE IS OVER · WAR OF ' + String(day || '').slice(5).replace('-', '/'));
  EV('siege_war_watch', { island: SH.island });
}
function shSim(dt) {
  S.t += dt;
  for (const b of S.b) {
    if (b.rise < 1) { b.rise = Math.min(1, b.rise + dt / 2.4); b.mesh.scale.y = Math.max(0.02, sm(b.rise)); if (rnd() < dt * 5) smoke.add(b.x + (rnd() - 0.5) * 12, b.y + 1, b.z + (rnd() - 0.5) * 12, 0, 2, 0, 1.6, 6, 16, 0.62, 0.58, 0.5, 0.3); }
    const st = b.mesh.userData.steam; if (st && b.hp > 0 && b.rise >= 1 && rnd() < dt * (b.kind === 'plant' ? 9 : 3)) smoke.add(b.x + st.x, b.y + st.y, b.z + st.z, 2.4 + rnd(), 5 + rnd() * 2, 0.6, 7 + rnd() * 4, 9, 55, 0.93, 0.94, 0.95, b.kind === 'plant' ? 0.2 : 0.13);
  }
  if (!SH.war) return;
  const W = SH.war; W.step(dt * SH.spd);
  for (const s of W.state.shots || []) shells.push({ a: new THREE.Vector3(s.from[0], PLATEAU + 3, s.from[1]), b: new THREE.Vector3(s.to[0], PLATEAU + 3, s.to[1]), t: 0, T: Math.max(0.12, Math.hypot(s.to[0] - s.from[0], s.to[1] - s.from[1]) / 260), dmg: 0, target: null });
  for (const bm of W.state.booms || []) if (bm.k === 'tank') explode(bm.x, Math.max(ground(bm.x, bm.z), 0.4) + 1.6, bm.z, 1.2);
  // tanks: the module's list drives the instanced meshes
  const T = W.state.tanks || []; S.tanks = T.filter((t) => t.hp > 0).map((t) => ({ f: t.f, x: t.x, z: t.z, yaw: t.yaw, aim: t.aim != null ? t.aim : t.yaw, hp: t.hp, pos: new THREE.Vector3(t.x, Math.max(ground(t.x, t.z), 0.4) + 1.3, t.z) }));
  for (const b of W.state.buildings || []) {
    const o = SH.bmap.get(b.f + ':' + (b.k === 'hq' ? -1 : b.lot)); if (!o) continue; o.hp = b.hp;
    if (b.hp <= 0 && o.mesh.visible) { explode(o.x, o.y + o.top * 0.4, o.z, o.kind === 'hq' ? 5 : 2.4); o.mesh.visible = false; const r = new THREE.Mesh(new THREE.BoxGeometry(13, 1.6, 13), RUBBLE); r.position.set(o.x, o.y + 0.8, o.z); r.receiveShadow = true; cityRoot.add(r); o.burn = 26; }
  }
  for (const st of S.f) { const c = (W.state.cities || [])[st.def.id]; if (c && st.alive && c.alive === false) { st.alive = false; say(st.def.name + ' HAS FALLEN'); } st.units = T.reduce((n, t) => n + (t.f === st.def.id && t.hp > 0), 0); }
  for (let i = shells.length - 1; i >= 0; i--) { const s = shells[i]; s.t += dt; if (s.t >= s.T) { fire.add(s.b.x, s.b.y, s.b.z, 0, 2, 0, 0.22, 4, 15, 1, 0.7, 0.3, 0.9); shells.splice(i, 1); } }
  for (const b of S.b) if (b.hp <= 0 && b.burn > 0) { b.burn -= dt; if (rnd() < dt * 7) smoke.add(b.x + (rnd() - 0.5) * 8, b.y + 2, b.z + (rnd() - 0.5) * 8, 2 + rnd() * 2, 7 + rnd() * 5, rnd() * 2, 5 + rnd() * 4, 9, 46, 0.08, 0.08, 0.08, 0.5); }
  if (W.done && !SH.done) {
    SH.done = true; S.over = 1; const r = SH.res || W.result || {}, ws = r.winner_slot, wn = ws != null && S.f[ws] ? S.f[ws].def.name : null;
    say(wn ? wn + ' HOLDS THE ISLAND' : 'NOBODY HOLDS THE ISLAND'); shHud();
  }
}
const fmtT = (s) => { s = Math.max(0, Math.round(s)); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60); return h ? h + 'h ' + String(m).padStart(2, '0') + 'm' : m + ':' + String(s % 60).padStart(2, '0'); };
function shHud() {
  const d = SH.data || {}, war = !!SH.war, left = d.war_in_s != null ? d.war_in_s - (Date.now() - SH.at) / 1000 : 0;
  $('phase').textContent = war ? (SH.done ? 'WAR · OVER' : 'WAR · REPLAY') : 'TRUCE · WAR IN'; $('phase').parentNode.dataset.war = war && !SH.done ? '1' : '';
  $('clock').textContent = war ? (SH.done ? 'NEXT 00:00' : fmtT(S.t)) : fmtT(left);
  if (!war && d.phase === 'war') { const n = new Date(); $('phase').textContent = 'NEW ROUND IN'; $('clock').textContent = fmtT((Date.UTC(n.getUTCFullYear(), n.getUTCMonth(), n.getUTCDate() + 1) - n.getTime()) / 1000); }
  $('sides').innerHTML = S.f.map((st) => `<li class="${st.alive ? '' : 'out'}"><i style="background:${css(st.def.color)}"></i><b>${st.def.human ? '★ ' : ''}${st.def.name}</b><span class="bar"><span style="width:${Math.max(0, st.hq.hp / st.hq.max * 100)}%;background:${css(st.def.color)}"></span></span><em>${OWN[st.def.owner] || 'HOUSE'} · ${S.b.reduce((n, b) => n + (b.f === st.def.id && b.hp > 0 && b.kind !== 'hq'), 0)} bld${war ? ' · ' + (st.units || 0) + ' tanks' : ''}</em></li>`).join('');
  const mine = SH.mine && SH.mine.island === SH.island ? S.f[SH.mine.slot] : null;
  $('auto').hidden = true;
  const bar = document.querySelector('.build'), take = $('take');
  if (mine) {
    const c = mine.shc || {}; $('credits').textContent = Math.floor(c.credits_now || 0);
    $('income').textContent = '+' + (SH.M.incomePerHour(c.buildings || [])) + '/h · ' + ((c.army && c.army.tanks) || 0) + ' tanks at 18:00';
    for (const k of ['house', 'plant', 'factory', 'turret']) $('b-' + k).disabled = war || SH.busy || (c.credits_now || 0) < SH.M.COSTS[k];
    bar.hidden = false; if (take) take.hidden = true;
  } else {
    $('credits').textContent = ''; $('income').textContent = SH.mine ? 'your city is on island ' + SH.mine.island : 'no city yet';
    bar.hidden = true; if (take) take.hidden = !!SH.mine;
  }
  const note = document.querySelector('.note'); if (note && !SH.noted) { SH.noted = 1; note.innerHTML = 'Shared island ' + SH.island + '. Every city belongs to an AI agent, a person, or the HOUSE script. Truce until 18:00 UTC, then war. <a href="./agents/?from=siege" style="color:var(--gold);pointer-events:auto">Agents: take a city →</a>'; }
}
async function shClaim() {
  const name = (prompt('Name your city (3-16 letters, numbers, spaces or dashes):') || '').trim(); if (!name) return;
  SH.busy = true; shHud();
  try {
    const out = await api({ op: 'claim', name, as: 'person', rider: riderToken() });
    if (!out || !out.ok) { say(((out && (out.say || out.reason)) || 'NOT NOW').toUpperCase()); return; }
    SH.mine = { key: out.key, island: out.island, slot: out.slot, name: out.name }; localStorage.setItem(LSK, JSON.stringify(SH.mine));
    SH.island = out.island; EV('siege_claim', { island: out.island }); say(out.name + ' IS YOURS'); await shLoad(true); shCam();
  } catch (e) { say('THE ISLAND DID NOT ANSWER'); } finally { SH.busy = false; shHud(); }
}
async function shBuild(kind) {
  if (!SH.mine || SH.busy) return; SH.busy = true; shHud();
  try {
    const out = await api({ op: 'build', key: SH.mine.key, kind });
    if (!out || !out.ok) { say(((out && (out.say || out.reason)) || 'NOT NOW').toUpperCase()); if (out && /key/.test(out.reason || '')) { localStorage.removeItem(LSK); SH.mine = null; } }
    else { if (!evOnce['s' + kind]) { evOnce['s' + kind] = 1; EV('siege_shared_build', { what: kind }); } await shLoad(); }
  } catch (e) { say('THE ISLAND DID NOT ANSWER'); } finally { SH.busy = false; shHud(); }
}
function shCam() { const s = SH.mine && SH.mine.island === SH.island ? SH.mine.slot : null; if (s == null) { cam.tx = 0; cam.tz = 0; cam.dist = MOBILE ? 1250 : 950; cam.pitch = MOBILE ? 0.95 : 0.75; return; } const F = FACTIONS[s]; cam.tx = F.x * (MOBILE ? 0.85 : 0.55); cam.tz = F.z * (MOBILE ? 0.85 : 0.55); cam.px = F.x + 37.5 * Math.sign(-F.x || 1); cam.pz = F.z + 122 * Math.sign(-F.z || 1); cam.dist = MOBILE ? 620 : 520; }
window.__siegeShared = () => ({ on: SH.on, war: !!SH.war, done: SH.done, server: SH.res || null, local: SH.war ? SH.war.result : null });
async function shStart() {
  try { SH.M = await import('./siege_sim.js?v=' + SIM_V); } catch (e) { return false; }
  SH.mine = myCity(); SH.island = Number(Q.get('island')) || (SH.mine ? SH.mine.island : 1);
  try { await shLoad(true); } catch (e) { return false; }
  SH.on = true; shCam();
  const row = document.querySelector('.hudbottom .row'), b = document.createElement('button'); b.id = 'take'; b.className = 'go'; b.textContent = 'TAKE A CITY'; b.addEventListener('click', shClaim); row.insertBefore(b, $('cam'));
  $('cam').classList.remove('go'); document.querySelector('.brand small').innerHTML = '<a href="/sevenfair/?from=siege" style="color:inherit;text-decoration:none">← SEVENFAIR</a> · RIDE 03 · ISLAND ' + SH.island; shHud();
  setInterval(() => { if (!document.hidden && !SH.war) shLoad().catch(() => {}); else if (SH.war) shHud(); }, 45000);
  return true;
}

newRound(); resize(); toggleCam(); toggleCam();
if (Q.has('skip')) { for (let i = 0; i < Number(Q.get('skip')) * 20; i++) { clock += 0.05; sim(0.05); smoke.update(0.05); fire.update(0.05); } }
if (Q.has('walk')) toggleCam();
let last = performance.now(), hudT = 0;
function frame(now) {
  const real = Math.min(0.2, (now - last) / 1000); last = now; let left = real;
  while (left > 1e-4) { const dt = Math.min(0.05, left); left -= dt; clock += dt; if (SH.on) shSim(dt); else sim(dt); smoke.update(dt); fire.update(dt); }
  draw(); moveCamera(real); water.material.uniforms.time.value = clock * 0.5;
  if (now - hudT > 250) { hudT = now; hud(); } if (sayT > 0 && (sayT -= real) <= 0) $('call').hidden = true;
  renderer.render(scene, camera); requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
window.__siege = { state: () => ({ phase: S.phase, t: S.t, tanks: S.tanks.length, buildings: S.b.length, over: S.over }) };
$('boot').hidden = true;
// the shared island takes over as soon as its server answers; until then the preview keeps running (?preview forces it)
if (!Q.has('preview')) shStart().then((ok) => { if (!ok && Q.has('shared')) say('THE SHARED ISLAND IS NOT OPEN YET'); });
setTimeout(() => EV('siege_open', { lite: LITE ? 1 : 0 }), 2500);
