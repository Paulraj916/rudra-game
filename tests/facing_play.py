#!/usr/bin/env python3
"""Runtime pixel test #2 (in the real game): every character's VISUAL facing (read back from rendered pixels)
matches its movement direction while walking and points at the hero while attacking. Also checks the hero
turning both ways and the no-moonwalk invariant during a live arena fight."""
import asyncio, sys, json
from common import *
JS_LIB = r'''
window.__orient = (sp) => new Promise(res => {
  // Render the sprite alone into a RenderTexture (with its real flipX), read the pixels back, and compare the
  // alpha silhouette to the atlas frame drawn as-is (= faces RIGHT) and mirrored (= faces LEFT).
  const sc = sp.scene, f = sp.frame; const w = Math.ceil(f.realWidth * sp.scaleX) + 8, h = Math.ceil(f.realHeight * sp.scaleY) + 8;
  const rt = sc.make.renderTexture({ width: w, height: h }, false);
  const ox = sp.x, oy = sp.y, a = sp.alpha, tf = sp.isTintFill; sp.setAlpha(1);
  rt.draw(sp, w * sp.originX + 4 - 0, h * sp.originY + 4 - 0);
  sp.setAlpha(a);
  rt.snapshot(img => {
    const N = 64;
    const cv = document.createElement('canvas'); cv.width = img.width; cv.height = img.height; const cx = cv.getContext('2d'); cx.drawImage(img, 0, 0);
    const d = cx.getImageData(0, 0, cv.width, cv.height).data;
    let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1;
    for (let y = 0; y < cv.height; y++) for (let x = 0; x < cv.width; x++) if (d[(y * cv.width + x) * 4 + 3] > 40) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    rt.destroy();
    if (x1 < 0) return res({ o: 0, why: 'empty' });
    const grab = (src, sx, sy, sw, sh, flip) => { const c = document.createElement('canvas'); c.width = N; c.height = N; const g = c.getContext('2d');
      if (flip) { g.translate(N, 0); g.scale(-1, 1); } g.drawImage(src, sx, sy, sw, sh, 0, 0, N, N); const p = g.getImageData(0, 0, N, N).data;
      const v = new Float32Array(N * N); let m = 0; for (let i = 0; i < N * N; i++) { v[i] = p[i * 4 + 3] / 255 + 0.5 * (p[i * 4] + p[i * 4 + 1] + p[i * 4 + 2]) / 765 * (p[i * 4 + 3] / 255); m += v[i]; }
      m /= N * N; let n = 0; for (let i = 0; i < N * N; i++) { v[i] -= m; n += v[i] * v[i]; } n = Math.sqrt(n) || 1; for (let i = 0; i < N * N; i++) v[i] /= n; return v; };
    const r = grab(cv, x0, y0, x1 - x0 + 1, y1 - y0 + 1, false);
    // atlas frame pixels
    const srcImg = f.source.image; const fc = document.createElement('canvas'); fc.width = f.cutWidth; fc.height = f.cutHeight;
    fc.getContext('2d').drawImage(srcImg, f.cutX, f.cutY, f.cutWidth, f.cutHeight, 0, 0, f.cutWidth, f.cutHeight);
    const fd = fc.getContext('2d').getImageData(0, 0, fc.width, fc.height).data;
    let a0 = 1e9, b0 = 1e9, a1 = -1, b1 = -1;
    for (let y = 0; y < fc.height; y++) for (let x = 0; x < fc.width; x++) if (fd[(y * fc.width + x) * 4 + 3] > 40) { if (x < a0) a0 = x; if (x > a1) a1 = x; if (y < b0) b0 = y; if (y > b1) b1 = y; }
    const asis = grab(fc, a0, b0, a1 - a0 + 1, b1 - b0 + 1, false), mir = grab(fc, a0, b0, a1 - a0 + 1, b1 - b0 + 1, true);
    let s1 = 0, s2 = 0; for (let i = 0; i < N * N; i++) { s1 += r[i] * asis[i]; s2 += r[i] * mir[i]; }
    res({ o: s1 > s2 ? 1 : -1, ev: +(s1 - s2).toFixed(3), frame: f.name });
  });
});
window.__prep = () => {
  const s = RUDRA_SCENE; s.god = true; s.frozen = false;
  s.enemies.forEach(e => e.destroy()); s.enemies = []; s.boss = null; s.tokens.clear();
  s.projs.forEach(p => p.go.destroy()); s.projs = [];
  const f = s.L.floors.reduce((a, b) => (b[1] - b[0] > a[1] - a[0] ? b : a));
  const cx = Math.round((f[0] + f[1]) / 2); const ar = { x0: cx - 960, x1: cx + 960, waves: [], done: false, test: true, boss: 'test' };
  s.L.arenas.forEach(a => a.done = true); s.arena = ar; s.arenaIdx = 99;
  const h = s.hero; h.x = cx; h.y = GY; h.vx = 0; h.vy = 0; h.setState('idle'); h.inv = 0; h.buf = {};
  return cx;
};
window.__spawn = (type, side, boss) => {
  const s = RUDRA_SCENE, h = s.hero, ar = s.arena;
  const x = h.x + side * (boss ? 900 : 760);
  const e = boss ? new Boss(s, type, x, GY, ar) : new Enemy(s, type, x, GY, { arena: ar });
  e.setState('idle'); e.cd = boss ? 1.4 : 99; e.facing = -side; if (boss) { e.phase = 0; const pat = e.def.phases[0]; const melee = pat.findIndex(k => ['melee', 'charge'].includes(e.def.atks[k].type)); e.pIdx = melee >= 0 ? melee : 0; if (melee < 0) e.x = h.x + side * 300; }
  if (!boss && e.d.ranged) e.prefD = 200;
  s.enemies.push(e); window.__e = e; return true;
};
true;
'''
async def run_facing(P, chapter_chars, label):
    out = []; ok = True
    await P.p.evaluate(JS_LIB)
    for typ, boss in chapter_chars:
        for side in (1, -1):
            await P.p.evaluate('__prep()'); await P.p.evaluate(f'__spawn({json.dumps(typ)}, {side}, {str(boss).lower()})')
            await asyncio.sleep(0.6)
            r = await P.p.evaluate('''(async () => { const e = __e, h = RUDRA_SCENE.hero; const o = await __orient(e.sp);
                return { vx: e.vx, facing: e.facing, anim: e.curAnim, o, state: e.state, dx: h.x - e.x }; })()''')
            approach = (1 if r['dx'] > 0 else -1) == (1 if r['vx'] > 0 else -1)
            walk_ok = r['state'] == 'walk' and r['vx'] != 0 and (1 if r['vx'] > 0 else -1) == r['facing'] == r['o']['o'] and (approach or boss)
            # attack: let it attack the hero from close range
            await P.p.evaluate(f'(() => {{ const e = __e, h = RUDRA_SCENE.hero; e.x = h.x + {side} * Math.min(e.boss ? 200 : (e.d.range * 0.6), 400); e.vx = 0; e.cd = 0; if (e.boss) {{ e.pIdx = 0; e.setState("idle"); }} RUDRA_SCENE.tokens.clear(); }})()')
            r2 = None
            for _ in range(70):
                await asyncio.sleep(0.05)
                st = await P.p.evaluate('__e.state')
                if st == 'attack': break
            await asyncio.sleep(0.12)
            r2 = await P.p.evaluate('''(async () => { const e = __e, h = RUDRA_SCENE.hero; const o = await __orient(e.sp);
                return { facing: e.facing, o, state: e.state, anim: e.curAnim, dx: h.x - e.x }; })()''')
            atk_ok = r2['state'] == 'attack' and (1 if r2['dx'] > 0 else -1) == r2['facing'] == r2['o']['o']
            line = f"{label} {typ:8s} from {'right' if side > 0 else 'left '}: walk({'approach' if approach else 'retreat'}) vx={r['vx']:+.0f} facing={r['facing']:+d} pixels={r['o']['o']:+d} ({r['o'].get('ev')}) {'OK' if walk_ok else 'FAIL'} | attack {r2['anim']} facing={r2['facing']:+d} pixels={r2['o']['o']:+d} toward-hero={'yes' if (1 if r2['dx'] > 0 else -1) == r2['facing'] else 'NO'} {'OK' if atk_ok else 'FAIL'}"
            print(line); out.append(line); ok = ok and walk_ok and atk_ok
    return ok, out
async def run_hero_facing(P, label):
    await P.p.evaluate(JS_LIB); await P.p.evaluate('__prep()'); out = []; ok = True
    for k, want in (('a', -1), ('d', 1), ('a', -1)):
        await P.p.keyboard.down(k); await asyncio.sleep(0.45)
        r = await P.p.evaluate('(async () => { const h = RUDRA_SCENE.hero; const o = await __orient(h.sp); return { vx: h.vx, facing: h.facing, o: o.o, ev: o.ev, anim: h.curAnim }; })()')
        await P.p.keyboard.up(k)
        await key(P, 'j', 0.05); await asyncio.sleep(0.1)
        r2 = await P.p.evaluate('(async () => { const h = RUDRA_SCENE.hero; const o = await __orient(h.sp); return { facing: h.facing, o: o.o, anim: h.curAnim }; })()')
        good = (1 if r['vx'] > 0 else -1) == want == r['facing'] == r['o'] and r2['facing'] == want == r2['o']
        line = f"{label} hero run {'LEFT ' if want < 0 else 'RIGHT'}: vx={r['vx']:+.0f} facing={r['facing']:+d} pixels={r['o']:+d} ({r['ev']}) | slash {r2['anim']} pixels={r2['o']:+d} {'OK' if good else 'FAIL'}"
        print(line); out.append(line); ok = ok and good
        await asyncio.sleep(0.4)
    return ok, out
async def run_moonwalk(P, label, secs=6):
    """live arena fight: any enemy in its walk animation must face the way it moves"""
    await P.p.evaluate('''(() => { const s = RUDRA_SCENE; s.L.arenas.forEach(a => a.done = false); s.arena = null; s.arenaIdx = 0; s.enemies.forEach(e => e.destroy()); s.enemies = []; s.boss = null;
        s.hero.x = s.L.arenas[0].x0 + 1000; s.hero.y = GY; s.god = true; })()''')
    bad = 0; n = 0
    for i in range(int(secs / 0.1)):
        r = await P.p.evaluate("RUDRA_SCENE.enemies.filter(e => e.state === 'walk' && Math.abs(e.vx) > 5).map(e => [e.type, e.vx, e.facing, e.curAnim])")
        for t, vx, f, an in r:
            n += 1
            if (1 if vx > 0 else -1) != f: bad += 1
        await asyncio.sleep(0.1)
    line = f"{label} live-fight moonwalk check: {n} walking samples, {bad} facing against movement -> {'OK' if bad == 0 and n > 0 else 'FAIL'}"
    print(line); return bad == 0 and n > 0, [line]
CHARS_BY_CH = {1: [('chain', 0), ('lathi', 0), ('knife', 0), ('pappu', 1)], 2: [('dacoit', 0), ('kesar', 1)], 3: [('bouncer', 0), ('rani', 1)],
               4: [('gunman', 0), ('lohar', 1)], 5: [('aghori', 1)], 6: [('vikram', 1)]}
async def main():
    async with async_playwright() as pw:
        allok = True; lines = []
        for ch, chars in CHARS_BY_CH.items():
            P = await open_page(pw, 1280, 720, f'chapter={ch}&test')
            await wait_scene(P, 'Game'); await asyncio.sleep(0.8)
            if ch == 1:
                ok, o = await run_hero_facing(P, 'ch1'); allok = allok and bool(ok); lines += o
                ok, o = await run_moonwalk(P, 'ch1'); allok = allok and bool(ok); lines += o
            ok, o = await run_facing(P, chars, f'ch{ch}'); allok = allok and bool(ok); lines += o
            if P.errors: print('ERRORS', P.errors); allok = False
            await P.browser.close()
        print('\nFACING PLAY TEST:', 'PASS' if allok else 'FAIL')
        open('/workspace/rudra-game/tests/results_facing.txt', 'w').write('\n'.join(lines) + '\nRESULT ' + ('PASS' if allok else 'FAIL') + '\n')
        sys.exit(0 if allok else 1)
if __name__ == '__main__': asyncio.run(main())
