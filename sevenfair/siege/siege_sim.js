// SEVENFAIR · THE SIEGE · the war, without pictures. One file, no imports, no Math.random, no Date.
// The server runs it once a day at 18:00 UTC (simulateWar) and stores the result; the browser imports the same file and
// replays the same war step by step (createWar) to draw it. Same input -> same war, on every machine:
//   - randomness comes only from mulberry32(seed);
//   - only + - * / and Math.sqrt / Math.round / Math.floor / Math.imul are used in the rules (IEEE-exact everywhere):
//     sin, cos and atan2 are computed here (dsin, dcos, datan2) because Math.sin & co. may differ in the last digit
//     between browsers, and a war is chaotic enough that one digit would change who wins.
// Rules and numbers are those of game.js (sim, KIND, TANK, BASE_R, LOT, think). Ground height is ignored (flat plateaus).

export const VERSION = 1;
export const LOT = 25;                 // game.js: const LOT = 25
export const BASE_R = 135;
export const SLOTS = [[-330, 330], [330, -330], [-330, -330], [330, 330]];          // x, z of the four plateaus (game.js FACTIONS)
export const COLORS = ['#3fa9ff', '#ffb020', '#ff4b3e', '#49d17d'];
export const KIND = {
  hq: { hp: 5200, cost: 0 }, house: { hp: 260, cost: 40 }, plant: { hp: 380, cost: 70 },
  factory: { hp: 520, cost: 110 }, turret: { hp: 560, cost: 60, range: 175, dmg: 36, reload: 1.05 },
};
export const TANK = { hp: 130, speed: 17, range: 115, dmg: 23, reload: 1.35 };
export const COSTS = { house: 40, plant: 70, factory: 110, turret: 60 };
export const RULES = { start_credits: 400, income_base: 60, income_house: 8, credits_cap: 3000, max_buildings: 60, max_tanks: 40,
  house_credits: 1480, war_s: 190, dt: 0.1, shell_speed: 260 };

// ---------- numbers that are the same in every browser ----------
const PI = 3.141592653589793, TAU = 6.283185307179586, HALF = 1.5707963267948966, QUART = 0.7853981633974483;
export function dsin(x) {
  x = x - TAU * Math.round(x / TAU);
  if (x > HALF) x = PI - x; else if (x < -HALF) x = -PI - x;
  const q = x * x;
  return x * (1 + q * (-1 / 6 + q * (1 / 120 + q * (-1 / 5040 + q * (1 / 362880 + q * (-1 / 39916800 + q * (1 / 6227020800 - q / 1307674368000)))))));
}
export const dcos = (x) => dsin(x + HALF);
function datan(z) {                     // z >= 0
  let off = 0;
  if (z > 1) { z = 1 / z; off = 1; }
  let base = 0;
  if (z > 0.41421356237309503) { z = (z - 1) / (z + 1); base = QUART; }
  const q = z * z;
  const r = base + z * (1 + q * (-1 / 3 + q * (1 / 5 + q * (-1 / 7 + q * (1 / 9 + q * (-1 / 11 + q * (1 / 13 + q * (-1 / 15 + q * (1 / 17 - q / 19)))))))));
  return off ? HALF - r : r;
}
export function datan2(y, x) {
  if (x === 0 && y === 0) return 0;
  if (x === 0) return y > 0 ? HALF : -HALF;
  const a = datan(Math.abs(y / x));
  if (x > 0) return y >= 0 ? a : -a;
  return y >= 0 ? PI - a : a - PI;
}
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// ---------- the lots of a city: same grid for every city, index = place in this list ----------
export const LOTS = (() => {
  const out = [];
  for (let i = -5; i <= 5; i++) for (let j = -5; j <= 5; j++) {
    if (Math.abs(i) < 2 && Math.abs(j) < 2) continue;
    const x = i * LOT, z = j * LOT, d = Math.sqrt(x * x + z * z);
    if (d < BASE_R - 8) out.push({ i, j, x, z, d });
  }
  out.sort((a, b) => a.d - b.d || a.i - b.i || a.j - b.j);
  return Object.freeze(out.map((l, n) => Object.freeze({ n, ...l })));
})();

// ---------- the house script: what a city that nobody plays builds with its credits (game.js think(), 'balanced') ----------
export function houseBuild(credits = RULES.house_credits) {
  const out = [], used = new Set(); let h = 0, p = 0, fa = 0, tu = 0;
  const free = (outer) => { for (const l of LOTS) if (!used.has(l.n) && (!outer || l.d > BASE_R * 0.62)) return l.n; return outer ? free(false) : -1; };
  while (out.length < RULES.max_buildings) {
    const wantF = 1 + h / 6, wantT = 1 + h / 5;
    const k = h < 2 ? 'house' : fa > p * 2 - 0.5 ? 'plant' : fa < wantF ? 'factory' : tu < wantT ? 'turret' : 'house';
    if (credits < COSTS[k]) break;
    const lot = free(k === 'turret'); if (lot < 0) break;
    used.add(lot); credits -= COSTS[k]; out.push({ k, lot });
    if (k === 'house') h++; else if (k === 'plant') p++; else if (k === 'factory') fa++; else tu++;
  }
  return out;
}

// ---------- the army a layout gives at 18:00 ----------
export function army(buildings) {
  let h = 0, p = 0, fa = 0;
  for (const b of buildings || []) { if (b.k === 'house') h++; else if (b.k === 'plant') p++; else if (b.k === 'factory') fa++; }
  const powered = Math.min(fa, 2 * p), cap = Math.round(8 + 0.7 * h);
  return { tanks: Math.min(cap, 2 + 4 * powered, RULES.max_tanks), cap, powered };
}
export const incomePerHour = (buildings) => RULES.income_base + RULES.income_house * (buildings || []).filter((b) => b.k === 'house').length;

// ---------- the war ----------
// input: { seed, cities: [{ slot, alive, buildings:[{k, lot}], tanks, target }] }
export function createWar(input) {
  const DT = RULES.dt, END = Math.round(RULES.war_s / DT);
  const rnd = mulberry32((input && input.seed) >>> 0);
  const C = [null, null, null, null];                       // cities by slot
  const B = [], T = [], shells = [];
  const list = ((input && input.cities) || []).filter((c) => c && Number.isInteger(c.slot) && c.slot >= 0 && c.slot < 4).sort((a, b) => a.slot - b.slot);
  for (const c of list) {
    if (C[c.slot]) continue;
    const [cx, cz] = SLOTS[c.slot];
    const city = { slot: c.slot, x: cx, z: cz, alive: c.alive !== false, target: Number.isInteger(c.target) && c.target !== c.slot ? c.target : null, b: [], hq: null, kills: 0, razed: 0 };
    C[c.slot] = city;
    const hq = { f: c.slot, k: 'hq', lot: -1, x: cx, z: cz, hp: KIND.hq.hp, max: KIND.hq.hp, cool: 0 };
    city.hq = hq; B.push(hq); city.b.push(hq);
    const seen = new Set();
    for (const b of (c.buildings || []).slice(0, RULES.max_buildings)) {
      if (!b || !COSTS[b.k] || !Number.isInteger(b.lot) || b.lot < 0 || b.lot >= LOTS.length || seen.has(b.lot)) continue;
      seen.add(b.lot);
      const l = LOTS[b.lot], o = { f: c.slot, k: b.k, lot: b.lot, x: cx + l.x, z: cz + l.z, hp: KIND[b.k].hp, max: KIND[b.k].hp, cool: rnd() };
      B.push(o); city.b.push(o);
    }
  }
  let nextId = 0;
  for (const city of C) {
    if (!city) continue;
    const src = list.find((c) => c.slot === city.slot);
    const n = city.alive ? Math.max(0, Math.min(RULES.max_tanks, Math.floor(Number(src.tanks) || 0))) : 0;
    for (let i = 0; i < n; i++) {
      const a = rnd() * TAU, r = BASE_R + 16 + rnd() * 10, x = city.x + dcos(a) * r, z = city.z + dsin(a) * r;
      T.push({ id: nextId++, f: city.slot, x, z, yaw: datan2(dcos(a), dsin(a)), aim: 0, hp: TANK.hp, cool: rnd(), side: (rnd() - 0.5) * 90, doomed: -1 });
      T[T.length - 1].aim = T[T.length - 1].yaw;
    }
    city.made = n;
  }
  const fallen = [];
  const state = { t: 0, tick: 0, done: false, tanks: T.slice(), buildings: B, cities: C, shots: [], booms: [], result: null };
  let tanks = T;
  const G = 16, CELL = 120, grid = Array.from({ length: G * G }, () => []);
  const cellOf = (v) => { const c = Math.floor(v / CELL) + 8; return c < 0 ? 0 : c >= G ? G - 1 : c; };

  function retarget(st) {
    let best = null, bd = 1e9;
    for (const o of C) if (o && o !== st && o.alive) { const dx = o.x - st.x, dz = o.z - st.z, d = Math.sqrt(dx * dx + dz * dz) * (0.75 + rnd() * 0.5); if (d < bd) { bd = d; best = o; } }
    st.target = best ? best.slot : null;
  }
  function fall(st, time) {
    st.alive = false; fallen.push(st.slot);
    for (const t of tanks) if (t.f === st.slot && t.hp > 0) { t.hp = Math.min(t.hp, 1 + rnd() * 60); t.doomed = time + rnd() * 6; }
  }
  function hurt(o, dmg, by, time) {
    if (!o || o.hp <= 0) return;
    o.hp -= dmg;
    if (o.hp > 0) return;
    state.booms.push({ x: o.x, z: o.z, k: o.k || 'tank' });
    const c = C[by];
    if (o.k) { if (c) c.razed++; if (o.k === 'hq') fall(C[o.f], time); } else if (c) c.kills++;
  }
  function shoot(fx, fz, target, dmg, by, shots) {
    const dx = target.x - fx, dz = target.z - fz, d = Math.sqrt(dx * dx + dz * dz), T2 = Math.max(0.12, d / RULES.shell_speed);
    shells.push({ target, dmg, by, t: 0, T: T2 });
    shots.push({ from: [fx, fz], to: [target.x, target.z], t: T2, by });
  }
  function finish() {
    const live = C.filter((c) => c && c.alive);
    const left = (c) => tanks.reduce((n, t) => n + (t.f === c.slot && t.hp > 0), 0), draw = C.map(() => rnd());
    // best HQ; then more tanks left; then more enemy tanks and buildings destroyed; then a seeded draw (never "lowest slot")
    live.sort((a, b) => b.hq.hp / b.hq.max - a.hq.hp / a.hq.max || left(b) - left(a) || (b.kills + b.razed) - (a.kills + a.razed) || draw[a.slot] - draw[b.slot]);
    const w = live[0] || null;
    const per = (fn) => C.map((c) => (c ? fn(c) : null));
    state.done = true;
    state.result = {
      v: VERSION,
      winner_slot: w ? w.slot : null,
      order_of_fall: fallen.slice(),
      hq_hp: per((c) => Math.max(0, Math.round(c.hq.hp))),
      hq_max: KIND.hq.hp,
      kills: per((c) => c.kills),
      razed: per((c) => c.razed),
      tanks_start: per((c) => c.made),
      tanks_left: per(left),
      points: per((c) => (w && c === w ? 3 : c.alive ? 1 : 0)),
      seconds: Math.round(state.tick * DT * 10) / 10,
    };
  }

  function tick(shots) {
    state.tick++; const time = state.tick * DT; state.t = time;
    // a grid of 120 m cells (a tank moves less than 2 m per tick: its neighbours within 115 m are always in the 3x3 cells around it)
    for (let i = 0; i < grid.length; i++) grid[i].length = 0;
    for (const t of tanks) grid[cellOf(t.x) * G + cellOf(t.z)].push(t);
    for (const st of C) if (st && st.alive && (st.target === null || !C[st.target] || !C[st.target].alive)) retarget(st);
    // turrets
    for (const b of B) {
      if (b.k !== 'turret' || b.hp <= 0 || !C[b.f].alive) continue;
      b.cool -= DT;
      let best = null, bd = KIND.turret.range * KIND.turret.range;
      const bi = cellOf(b.x), bj = cellOf(b.z);
      for (let i = Math.max(0, bi - 2); i <= Math.min(G - 1, bi + 2); i++) for (let j = Math.max(0, bj - 2); j <= Math.min(G - 1, bj + 2); j++) {
        const cell = grid[i * G + j];
        for (let k = 0; k < cell.length; k++) { const t = cell[k]; if (t.f !== b.f && t.hp > 0) { const dx = t.x - b.x, dz = t.z - b.z, d = dx * dx + dz * dz; if (d < bd) { bd = d; best = t; } } }
      }
      if (best) { b.aim = datan2(best.x - b.x, best.z - b.z); if (b.cool <= 0) { b.cool = KIND.turret.reload; shoot(b.x, b.z, best, KIND.turret.dmg, b.f, shots); } }
    }
    // tanks
    for (const t of tanks) {
      if (t.hp <= 0) continue;
      if (t.doomed >= 0 && time > t.doomed) { t.hp = 0; state.booms.push({ x: t.x, z: t.z, k: 'tank' }); continue; }
      const st = C[t.f]; t.cool -= DT;
      let foe = null, fd2 = TANK.range * TANK.range, gx, gz;
      const ti = cellOf(t.x), tj = cellOf(t.z);
      for (let i = Math.max(0, ti - 1); i <= Math.min(G - 1, ti + 1); i++) for (let j = Math.max(0, tj - 1); j <= Math.min(G - 1, tj + 1); j++) {
        const cell = grid[i * G + j];
        for (let k = 0; k < cell.length; k++) { const o = cell[k]; if (o.f !== t.f && o.hp > 0) { const dx = o.x - t.x, dz = o.z - t.z, d = dx * dx + dz * dz; if (d < fd2) { fd2 = d; foe = o; } } }
      }
      if (!foe) {
        let fd = TANK.range;
        for (const c of C) {
          if (!c || c.slot === t.f || !c.alive) continue;
          const cx = c.x - t.x, cz = c.z - t.z, reach = fd + 28 + BASE_R;
          if (cx * cx + cz * cz > reach * reach) continue;
          for (const b of c.b) {
            if (b.hp <= 0) continue;
            const dx = b.x - t.x, dz = b.z - t.z, d2 = dx * dx + dz * dz, lim = fd + 28;
            if (d2 >= lim * lim) continue;
            const d = Math.sqrt(d2) - (b.k === 'turret' ? 28 : b.k === 'hq' ? -6 : 0);
            if (d < fd) { fd = d; foe = b; }
          }
        }
      }
      const e = st.target === null ? null : C[st.target];
      if (e) { const dx = e.x - st.x, dz = e.z - st.z, L = Math.sqrt(dx * dx + dz * dz) || 1; gx = e.x - dz / L * t.side * 0.5 - dx / L * 60; gz = e.z + dx / L * t.side * 0.5 - dz / L * 60; }
      if (foe) {
        t.aim = datan2(foe.x - t.x, foe.z - t.z);
        if (t.cool <= 0) { t.cool = TANK.reload * (0.85 + rnd() * 0.3); shoot(t.x + dsin(t.aim) * 5, t.z + dcos(t.aim) * 5, foe, TANK.dmg, t.f, shots); }
      }
      if (gx !== undefined && !(foe && foe.k)) {
        const dx = gx - t.x, dz = gz - t.z, d2 = dx * dx + dz * dz;
        if (d2 > 36) {
          const want = datan2(dx, dz); const da = ((want - t.yaw + 9.4248) % 6.2832) - 3.1416;
          t.yaw += Math.max(-1.6 * DT, Math.min(1.6 * DT, da));
          const sp = TANK.speed * (foe ? 0.35 : 1) * (Math.abs(da) > 1 ? 0.4 : 1);
          t.x += dsin(t.yaw) * sp * DT; t.z += dcos(t.yaw) * sp * DT; if (!foe) t.aim = t.yaw;
        }
      }
    }
    tanks = tanks.filter((t) => t.hp > 0);
    // shells in flight
    for (let i = shells.length - 1; i >= 0; i--) { const s = shells[i]; s.t += DT; if (s.t >= s.T) { hurt(s.target, s.dmg, s.by, time); shells.splice(i, 1); } }
    tanks = tanks.filter((t) => t.hp > 0);
    state.tanks = tanks;
    const live = C.reduce((n, c) => n + (c && c.alive ? 1 : 0), 0);
    if (live <= 1 || state.tick >= END) finish();
  }

  let acc = 0;
  const war = {
    state,
    // advance the war by dt seconds (in fixed ticks of 0.1 s; the remainder is kept for the next call).
    // state.shots / state.booms: what was fired / destroyed during this call. Without dt: exactly one tick.
    step(dt) {
      const shots = []; state.booms = [];
      if (dt === undefined) { if (!state.done) tick(shots); }
      else { acc += dt; while (acc >= DT - 1e-9 && !state.done) { tick(shots); acc -= DT; } }
      state.shots = shots;
      return state;
    },
    get done() { return state.done; },
    get result() { return state.result; },
  };
  if (C.filter((c) => c && c.alive).length <= 1) finish();
  return war;
}

export function simulateWar(input) {
  const w = createWar(input);
  while (!w.done) w.step();
  return w.result;
}
