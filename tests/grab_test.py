#!/usr/bin/env python3
"""Grab & throw for all 12 characters (6 gang + 6 bosses), both directions, with real input (E key / touch GRAB button).
Checks: combined Rudra+victim sprite from the victim's atlas is shown and the victim + hero sprites are hidden;
pixel-read facing of the pair sprite matches the hero's facing; bosses refuse the grab unless staggered / low phase;
the throw launches the victim in the facing direction using its own airborne frames (pixel facing = toward the thrower),
lands with the slam SFX + dust + shake into its land/lying frames; the hero returns to normal.
usage: grab_test.py <label> <w> <h> [mobile] [shots]"""
import asyncio, sys, json, time
from common import *
from facing_play import JS_LIB
LABEL = sys.argv[1] if len(sys.argv) > 1 else 'desktop'
VW, VH = (int(sys.argv[2]), int(sys.argv[3])) if len(sys.argv) > 3 else (1920, 1080)
MOBILE = 'mobile' in sys.argv; SHOTS_ON = 'shots' in sys.argv
CH = {1: [('chain', 0), ('lathi', 0), ('knife', 0), ('pappu', 1)], 2: [('dacoit', 0), ('kesar', 1)], 3: [('bouncer', 0), ('rani', 1)],
      4: [('gunman', 0), ('lohar', 1)], 5: [('aghori', 1)], 6: [('vikram', 1)]}
SHOT_AT = {('chain', 1, 'hold'), ('bouncer', -1, 'lift'), ('dacoit', 1, 'fly'), ('pappu', 1, 'hold'), ('lohar', -1, 'lift'), ('vikram', 1, 'fly'), ('rani', 1, 'down')}
LIB2 = r'''
window.__sfxLog = []; window.__shakes = 0;
if (!Snd.__wrapped) { const o = Snd.sfx.bind(Snd); Snd.sfx = (k, ...a) => { window.__sfxLog.push(k); return o(k, ...a); }; Snd.__wrapped = true; }
(() => { const fx = RUDRA_SCENE.fx; if (!fx.__w) { const o = fx.shake.bind(fx); fx.shake = (...a) => { window.__shakes++; return o(...a); }; fx.__w = true; } })();
window.__gspawn = (type, side, boss) => {
  const s = RUDRA_SCENE, h = s.hero, ar = s.arena;
  const e = boss ? new Boss(s, type, h.x + side * 190, GY, ar) : new Enemy(s, type, h.x + side * 170, GY, { arena: ar });
  e.setState('idle'); e.cd = 99; e.facing = -side; e.onGround = true; e.y = GY; if (!boss) e.prefD = 9999; else { e.phase = 0; }
  e.update = ((u) => function (dt) { if (this.state === 'idle' || this.state === 'walk') { this.vx = 0; this.cd = 99; this.sync(); stepBody(this.sc, this, dt); return; } return u.call(this, dt); })(e.update);
  s.enemies.push(e); window.__e = e; s.camX = h.x - W / 2; s.cameras.main.scrollX = s.camX; h.face(side); h.buf = {}; window.__sfxLog = []; window.__shakes = 0; return true;
};
true;
'''
async def ev(P, js): return await P.p.evaluate(js)
async def press_grab(P):
    if MOBILE:
        pos = await ev(P, """(() => { const t = RUDRA.game.scene.getScene('Touch'); const b = t.btns.find(b => b.k === 'grab'); const c = RUDRA.game.canvas.getBoundingClientRect();
            return [c.left + b.x * RUDRA.RT.rs * c.width / RUDRA.game.canvas.width, c.top + b.y * RUDRA.RT.rs * c.height / RUDRA.game.canvas.height]; })()""")
        await P.p.touchscreen.tap(pos[0], pos[1])
    else: await key(P, 'e', 0.05)
async def orient(P, which):
    return await ev(P, f"(async () => {{ const o = await __orient({which}); return o.o; }})()")
async def shot(P, name):
    if SHOTS_ON: await P.p.screenshot(path=SHOTS + name + '.jpg', type='jpeg', quality=90)
async def gsleep(P, secs):
    """wait for `secs` of GAME time (robust on slow software-rendered 4K runs)"""
    t0 = await ev(P, 'RUDRA_SCENE.simT'); w = time.time()
    while time.time() - w < secs * 12 + 0.05:
        await asyncio.sleep(0.02)
        if (await ev(P, 'RUDRA_SCENE.simT')) - t0 >= secs: break
async def one(P, typ, boss, side, lines):
    await ev(P, '__prep()'); await ev(P, f'__gspawn({json.dumps(typ)}, {side}, {str(boss).lower()})'); await gsleep(P, 0.35)
    ok = True; info = []
    if boss:   # fair: no grab in phase 0 unless staggered
        await press_grab(P); await gsleep(P, 0.25)
        refused = await ev(P, "RUDRA_SCENE.hero.state !== 'grab' && __e.state !== 'grabbed'")
        info.append(f"refused-unstaggered={'yes' if refused else 'NO'}"); ok &= refused
        await ev(P, "(() => { const e = __e, h = RUDRA_SCENE.hero; h.setState('idle'); h.buf = {}; e.setState('hurt'); e.staggerT = RUDRA_SCENE.simT; e.x = h.x + %d * 190; e.vx = 0; h.face(%d); })()" % (side, side))
        await gsleep(P, 0.05)
    await press_grab(P); await gsleep(P, 0.22)
    r = await ev(P, "(() => { const h = RUDRA_SCENE.hero, e = __e; return { st: h.state, pv: !!(h.pair && h.pair.visible), tex: h.pair ? h.pair.texture.key : '', hv: h.sp.visible, ev: e.sp.visible, es: e.state, f: h.facing, anim: h.pair && h.pair.anims.currentAnim ? h.pair.anims.currentAnim.key : '' }; })()")
    po = await orient(P, 'RUDRA_SCENE.hero.pair') if r['pv'] else 0
    g_ok = r['st'] == 'grab' and r['pv'] and r['tex'] == typ and not r['hv'] and not r['ev'] and r['es'] == 'grabbed' and r['f'] == side and po == side
    info.append(f"grab {r['anim']} pair-pixels={po:+d} hidden(hero,victim)={not r['hv']},{not r['ev']} {'OK' if g_ok else 'FAIL'}"); ok &= g_ok
    if (typ, side, 'hold') in SHOT_AT: await gsleep(P, 0.15); await shot(P, f'grab_{typ}_hold_{LABEL}')
    await gsleep(P, 0.25); await press_grab(P)
    lifted = False
    for _ in range(30):
        await gsleep(P, 0.03)
        a = await ev(P, "(() => { const h = RUDRA_SCENE.hero; return h.pair && h.pair.visible && h.pair.anims.currentAnim ? h.pair.anims.currentAnim.key : ''; })()")
        if a.endswith('_plift'):
            lifted = True
            if (typ, side, 'lift') in SHOT_AT: await gsleep(P, 0.12); await shot(P, f'grab_{typ}_lift_{LABEL}')
            break
    t_ok = False; fo = 0; rr = {}
    for _ in range(40):
        await gsleep(P, 0.04)
        rr = await ev(P, "(() => { const e = __e, h = RUDRA_SCENE.hero; return { es: e.state, vx: e.vx, td: e.thrownDir, f: e.facing, vis: e.sp.visible, anim: e.curAnim, hp: h.pair && h.pair.visible && h.pair.anims.currentAnim ? h.pair.anims.currentAnim.key : '' }; })()")
        if rr['es'] == 'thrown':
            fo = await orient(P, '__e.sp'); po2 = await orient(P, 'RUDRA_SCENE.hero.pair') if rr['hp'] else side
            t_ok = rr['td'] == side and (rr['vx'] > 0) == (side > 0) and rr['f'] == -side and rr['vis'] and rr['anim'].endswith('_kfly') and fo == -side and po2 == side and rr['hp'].endswith('_pthrow')
            if (typ, side, 'fly') in SHOT_AT: await shot(P, f'grab_{typ}_throw_{LABEL}')
            break
    info.append(f"lift={'yes' if lifted else 'NO'} throw dir={rr.get('td')} victim {rr.get('anim')} pixels={fo:+d} (toward thrower {-side:+d}) {'OK' if t_ok else 'FAIL'}"); ok &= lifted and t_ok
    l_ok = False; la = ''
    for _ in range(60):
        await gsleep(P, 0.05)
        s = await ev(P, "[__e.state, __e.curAnim, __e.dead]")
        if s[0] in ('down', 'dead', 'taunt'): la = s[1]; l_ok = s[0] == 'taunt' or s[1].endswith(('_kland', '_klie', '_death')) ; break
    if (typ, side, 'down') in SHOT_AT: await gsleep(P, 0.2); await shot(P, f'grab_{typ}_down_{LABEL}')
    fx = await ev(P, "[__sfxLog.includes('grab'), __sfxLog.includes('throw'), __sfxLog.includes('slam'), __shakes]")
    l_ok = l_ok and fx[0] and fx[1] and fx[2] and fx[3] >= 2
    info.append(f"land {la} sfx(grab,throw,slam)={fx[0]},{fx[1]},{fx[2]} shakes={fx[3]} {'OK' if l_ok else 'FAIL'}"); ok &= l_ok
    await gsleep(P, 0.4)
    back = await ev(P, "(() => { const h = RUDRA_SCENE.hero; return h.state !== 'grab' && h.sp.visible && !(h.pair && h.pair.visible); })()")
    info.append(f"hero-restored={'yes' if back else 'NO'}"); ok &= back
    line = f"{LABEL} {typ:8s} {'boss ' if boss else 'gang '} from {'right' if side > 0 else 'left '}: " + ' | '.join(info) + ('  => OK' if ok else '  => FAIL')
    print(line, flush=True); lines.append(line); return ok
async def main():
    lines = []; allok = True
    async with async_playwright() as pw:
        for ch, chars in CH.items():
            P = await open_page(pw, VW, VH, f'chapter={ch}&test', mobile=MOBILE, dpr=3 if MOBILE else 1)
            await wait_scene(P, 'Game'); await P.p.wait_for_function('!!(window.RUDRA_SCENE && RUDRA_SCENE.hero && !RUDRA_SCENE.frozen)', timeout=90000)
            await asyncio.sleep(0.8); await ev(P, JS_LIB); await ev(P, '__prep()'); await ev(P, LIB2)
            for typ, boss in chars:
                for side in (1, -1): allok &= await one(P, typ, boss, side, lines)
            if P.errors: print('ERRORS', P.errors[:5]); lines.append(f'{LABEL} ch{ch} console errors: {P.errors[:3]}'); allok = False
            await P.browser.close()
    res = f"GRAB/THROW TEST {LABEL}: {'PASS' if allok else 'FAIL'} ({sum(1 for l in lines if l.endswith('OK'))}/24 cases)"
    print('\n' + res); open(f'/workspace/rudra-game/tests/results_grab_{LABEL}.txt', 'w').write('\n'.join(lines) + '\n' + res + '\n')
    sys.exit(0 if allok else 1)
if __name__ == '__main__': asyncio.run(main())
