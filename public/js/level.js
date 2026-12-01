'use strict';
// ---------- deterministic level layout per chapter ----------
// floors: walkable ground spans at GY. pits = gaps between floors. plats: one-way ledges [x0,x1,y].
// arenas: camera lock zones with enemy waves. The last arena is the boss arena.
function rng32(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const PROPS = {
  1: { back: ['shacks', 'canopy', 'lantern', 'banner0', 'post', 'scaff'], fg: ['chainh', 'post', 'drum1'], brk: ['pot0', 'pot1', 'crate0', 'drum0'] },
  2: { back: ['crate1', 'chainh', 'cyl'], fg: ['post', 'chain1'], brk: ['crate0', 'crate2', 'drum1'] },
  3: { back: ['arch', 'ruin', 'wall0', 'wall1', 'pillar0', 'banner1', 'flag', 'stairs'], fg: ['pillar1', 'ruin'], brk: ['pot0', 'pot1', 'potb', 'crate1'] },
  4: { back: ['girder', 'crane', 'hook', 'cyl', 'scaff2', 'girder2', 'drum2'], fg: ['chainh', 'hook', 'post'], brk: ['drum0', 'drum1', 'crate2', 'cyl'] },
  5: { back: ['ghat0', 'ghat1', 'lantern', 'canopy', 'flag', 'pot1'], fg: ['post', 'lantern'], brk: ['pot0', 'pot1', 'potb'] },
  6: { back: ['marble0', 'marble1', 'pillar1', 'lantern'], fg: ['pillar1', 'chain1'], brk: ['crate0', 'drum1', 'crate1'] },
};
function buildLevel(ch) {
  const C = CHAPTERS[ch]; const r = rng32(ch * 977 + 13);
  const floors = [], plats = [], arenas = [], props = [], breakables = [], pickups = [];
  let x = 0;
  const arena = (x0, waves) => { arenas.push({ x0, x1: x0 + W, waves, done: false }); };
  const types = C.enemies;
  const wave = (n, mix) => { const w = []; for (let i = 0; i < n; i++) w.push(mix ? pick2(types, r) : types[i % Math.min(2, types.length)]); return w; };
  // A: intro street + first arena
  floors.push([x, x + 3200]);
  arena(1000, [wave(3, false), wave(3, true)]);
  x += 3200;
  // B: pits + ledges (train: no pits, just a longer car run with crates)
  const nPits = C.train ? 0 : 3;
  for (let i = 0; i < nPits; i++) {
    const gap = Math.round(220 + r() * 90);
    const seg = Math.round(700 + r() * 400);
    if (i === 1) plats.push([x + 40, x + gap - 40, GY - 230]);     // a ledge over one pit
    x += gap; floors.push([x, x + seg]); x += seg;
  }
  if (C.train) { floors[floors.length - 1][1] += 2600; x += 2600; }
  const m0 = floors[floors.length - 1][0];
  plats.push([m0 + 160, m0 + 520, GY - 250]);
  // C: second arena (on one long floor)
  const gapC = C.train ? 0 : 260; x += gapC;
  const cStart = x; floors.push([x, x + 3000]);
  arena(x + 500, [wave(3, true), wave(4, true)]);
  x += 3000;
  // D: more pits
  for (let i = 0; i < (C.train ? 0 : 2); i++) {
    const gap = Math.round(240 + r() * 80); const seg = Math.round(800 + r() * 300);
    if (i === 0) plats.push([x - 60, x + gap + 60, GY - 260]);
    x += gap; floors.push([x, x + seg]); x += seg;
  }
  const gapE = C.train ? 0 : 280; x += gapE;
  // E: third arena then the boss arena, one floor
  floors.push([x, x + 5000]);
  arena(x + 400, [wave(4, true), wave(4, true)]);
  const bossX = x + 2700; arenas.push({ x0: bossX, x1: bossX + W, boss: C.boss, waves: [], done: false });
  x += 5000;
  // merge touching floors (train)
  const fl = []; for (const f of floors) { if (fl.length && f[0] <= fl[fl.length - 1][1]) fl[fl.length - 1][1] = Math.max(fl[fl.length - 1][1], f[1]); else fl.push(f.slice()); }
  // props + breakables on floors, not inside pits
  const P = PROPS[ch];
  for (const f of fl) {
    for (let px = f[0] + 200; px < f[1] - 200; px += 520 + r() * 520) props.push({ k: P.back[(r() * P.back.length) | 0], x: px, layer: 'back' });
    for (let px = f[0] + 400; px < f[1] - 300; px += 1300 + r() * 900) props.push({ k: P.fg[(r() * P.fg.length) | 0], x: px, layer: 'fg' });
  }
  for (const a of arenas) if (!a.boss) { breakables.push({ k: P.brk[(r() * P.brk.length) | 0], x: a.x0 + 300 + r() * 300 }); breakables.push({ k: P.brk[(r() * P.brk.length) | 0], x: a.x1 - 300 - r() * 300 }); }
  for (const f of fl) if (f[1] - f[0] < 1400) breakables.push({ k: P.brk[(r() * P.brk.length) | 0], x: (f[0] + f[1]) / 2 });
  pickups.push({ k: 'ammo', x: 600, y: GY });
  for (const p of plats) pickups.push({ k: r() < 0.5 ? 'rupees' : 'chai', x: (p[0] + p[1]) / 2, y: p[2] });
  pickups.push({ k: 'medkit', x: bossX - 300, y: GY });
  pickups.push({ k: 'ammo', x: bossX - 450, y: GY });
  const checkpoints = [200, ...arenas.map(a => a.x0 + 200)];
  return { len: x, floors: fl, plats, arenas, props, breakables, pickups, checkpoints, bossArena: arenas[arenas.length - 1] };
}
function pick2(arr, r) { return arr[(r() * arr.length) | 0]; }
