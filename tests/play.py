#!/usr/bin/env python3
"""Automated playthrough: every chapter loads, arenas are fought with real key input, falls and deaths respawn
(no hangs), every boss fights (3 distinct attacks, phases) and dies, pause/resume, title/story/game-over/victory flow.
usage: play.py <label> <width> <height> [mobile] [shots]"""
import asyncio, sys, json, time, os
from common import *
LABEL = sys.argv[1] if len(sys.argv) > 1 else 'desktop'
VW, VH = int(sys.argv[2]) if len(sys.argv) > 2 else 1920, int(sys.argv[3]) if len(sys.argv) > 3 else 1080
MOBILE = 'mobile' in sys.argv; SHOTS_ON = 'shots' in sys.argv
RES = []; FPS = []; SLOW = 1.0   # wall-clock stretch for slow software rendering (game dt is capped at 1/20 s)
def rec(name, ok, info=''):
    RES.append((name, bool(ok), info)); print(('PASS ' if ok else 'FAIL ') + name + ('  ' + str(info) if info else ''), flush=True)
async def ev(P, js): return await P.p.evaluate(js)
async def shot(P, name):
    if SHOTS_ON: await P.p.screenshot(path=SHOTS + name + '.jpg', type='jpeg', quality=90)
async def fps(P):
    global SLOW
    f = await ev(P, 'RUDRA.game.loop.actualFps'); FPS.append(f); SLOW = max(SLOW, min(5.0, 22.0 / max(f, 1))); return f
async def nap(x): await asyncio.sleep(x * SLOW)
async def skey(P, k, hold=0.06): await key(P, k, hold * SLOW)
async def calib(P):
    global SLOW
    await asyncio.sleep(1.5); f = await ev(P, 'RUDRA.game.loop.actualFps') or 20
    SLOW = max(1.0, min(5.0, 22.0 / f)); return f
async def until(P, js, timeout=20, step=0.2):
    t = time.time()
    while time.time() - t < timeout * SLOW:
        if await ev(P, js): return True
        await nap(step)
    return False
async def tap_button(P, k):
    """tap an on-screen touch button by its name (coordinates read from the Touch scene)"""
    pos = await ev(P, f"""(() => {{ const t = RUDRA.game.scene.getScene('Touch'); const b = t.btns.find(b => b.k === '{k}'); const c = RUDRA.game.canvas.getBoundingClientRect();
        return [c.left + b.x * RUDRA.RT.rs * c.width / RUDRA.game.canvas.width, c.top + b.y * RUDRA.RT.rs * c.height / RUDRA.game.canvas.height]; }})()""")
    await P.p.touchscreen.tap(pos[0], pos[1])
async def fight_bot(P, secs):
    """real input: face the nearest enemy, walk to it and use light/heavy/shoot/grab"""
    t = time.time(); i = 0; g0 = await ev(P, 'RUDRA_SCENE.simT')
    while time.time() - t < secs * 8 and (await ev(P, 'RUDRA_SCENE.simT')) - g0 < secs:   # game-time budget
        d = await ev(P, "(() => { const s = RUDRA_SCENE; if (!s) return null; const h = s.hero; let b = null, bd = 1e9; for (const e of s.enemies) { if (e.dead || e.state === 'grabbed') continue; const dd = Math.abs(e.x - h.x); if (dd < bd) { bd = dd; b = e; } } return b ? b.x - h.x : null; })()")
        if d is None: await nap(0.15); continue
        kdir = 'd' if d > 0 else 'a'
        if abs(d) > 230:
            if MOBILE: await ev(P, f"Ctl.touchHeld.ax = {1 if d > 0 else -1}"); await nap(0.25); await ev(P, "Ctl.touchHeld.ax = 0")
            else: await skey(P, kdir, 0.25)
        else:
            if MOBILE:
                await ev(P, f"RUDRA_SCENE.hero.facing = {1 if d > 0 else -1}")
                await tap_button(P, ['light', 'light', 'light', 'heavy', 'shoot', 'grab'][i % 6])
            else:
                await skey(P, kdir, 0.03); await skey(P, ['j', 'j', 'j', 'k', 'l', 'e'][i % 6], 0.04)
            i += 1; await nap(0.12)
async def clear_arena(P, secs_fight=4):
    await fight_bot(P, secs_fight)
    hits = await ev(P, 'RUDRA_SCENE.hero.score')
    for _ in range(12):
        done = await ev(P, '!RUDRA_SCENE.arena')
        if done: break
        await ev(P, "RUDRA_SCENE.enemies.forEach(e => { if (!e.dead && e.state !== 'enter') e.die(1); })")
        await nap(1.2)
    return await ev(P, '!RUDRA_SCENE.arena'), hits
async def chapter(P, ch):
    await P.p.goto(BASE + f'?chapter={ch}&test'); await P.p.wait_for_function('window.RUDRA_READY === true', timeout=180000)
    ok = await until(P, "!!(window.RUDRA_SCENE && RUDRA_SCENE.hero && !RUDRA_SCENE.frozen)", 60)
    await calib(P)
    rec(f'{LABEL} ch{ch} loads', ok, await ev(P, "RUDRA_SCENE ? RUDRA_SCENE.C.name : ''"))
    await nap(0.5); await shot(P, f'chapter{ch}_{LABEL}')
    # arena 1 with real input
    await ev(P, "(() => { const s = RUDRA_SCENE; s.god = true; s.hero.x = s.L.arenas[0].x0 + 1000; })()")
    await nap(1.0)
    spawned = await ev(P, 'RUDRA_SCENE.enemies.length')
    if ch == 1: await shot(P, f'fight_{LABEL}')
    cleared, score = await clear_arena(P, 5)
    rec(f'{LABEL} ch{ch} arena 1 (spawned {spawned}, real-input score {score})', cleared and spawned > 0 and score > 0)
    await fps(P)
    # fall into a pit -> respawn (no hang)
    pit = await ev(P, "(() => { const F = RUDRA_SCENE.L.floors; return F.length > 1 ? [F[0][1], F[1][0]] : null; })()")
    if pit:
        await ev(P, f"(() => {{ const s = RUDRA_SCENE, h = s.hero; s.god = false; h.inv = 0; h.hp = 100; h.lastSafe = {pit[0]} - 300; h.x = {(pit[0] + pit[1]) / 2}; h.y = GY - 60; h.vx = 0; h.vy = 0; h.setState('air'); }})()")
        fell = await until(P, "RUDRA_SCENE.hero.state === 'fallen'", 6, 0.05)
        back = await until(P, "(() => { const h = RUDRA_SCENE.hero; return h.state !== 'fallen' && h.onGround && h.y === GY && !RUDRA_SCENE.pitAt(h.x); })()", 6, 0.1)
        hp = await ev(P, 'RUDRA_SCENE.hero.hp')
        rec(f'{LABEL} ch{ch} fall into pit -> respawn on safe ground', fell and back, f'hp={hp}')
    # boss
    await ev(P, "(() => { const s = RUDRA_SCENE; s.god = true; s.enemies.forEach(e => e.destroy()); s.enemies = []; s.L.arenas.forEach(a => { if (!a.boss) a.done = true; }); s.arena = null; s.arenaIdx = s.L.arenas.length - 1; s.hero.x = s.L.bossArena.x0 + 1000; s.hero.y = GY; s.camX = s.L.bossArena.x0; })()")
    intro = await until(P, "!!(RUDRA_SCENE.boss)", 8)
    await nap(0.25); await shot(P, f'bossintro{ch}_{LABEL}') if ch in (1, 6) else None
    go = await until(P, "RUDRA_SCENE.boss && RUDRA_SCENE.boss.state !== 'intro' && !RUDRA_SCENE.frozen", 15)
    rec(f'{LABEL} ch{ch} boss intro card -> fight', intro and go, await ev(P, 'RUDRA_SCENE.boss && RUDRA_SCENE.boss.type'))
    seen = set(); phases = set(); t = time.time(); shot_done = False; g0 = await ev(P, 'RUDRA_SCENE.simT')
    while time.time() - t < 26 * 8:
        st = await ev(P, "(() => { const b = RUDRA_SCENE.boss; const h = RUDRA_SCENE.hero; if (Math.abs(h.x - b.x) > 500) h.x = b.x + (h.x < b.x ? -380 : 380); return [b.state, b.atk ? b.atk.name : '', b.phase, b.hp / b.hpMax]; })()")
        if st[0] == 'attack': seen.add(st[1])
        phases.add(st[2])
        el = (await ev(P, 'RUDRA_SCENE.simT')) - g0   # game seconds
        if el > 26: break
        if not shot_done and st[0] == 'attack' and el > 2: await shot(P, f'boss{ch}_{LABEL}'); shot_done = True
        if el > 5 and st[2] == 0: await ev(P, "RUDRA_SCENE.boss.damage(RUDRA_SCENE.boss.hpMax * 0.36, 1)")
        if el > 13 and st[2] == 1: await ev(P, "RUDRA_SCENE.boss.damage(RUDRA_SCENE.boss.hpMax * 0.33, 1)")
        if len(seen) >= 3 and 2 in phases and el > 16: break
        await nap(0.15)
    if not shot_done: await shot(P, f'boss{ch}_{LABEL}')
    await fps(P)
    rec(f'{LABEL} ch{ch} boss uses 3 distinct attacks + 3 phases', len(seen) >= 3 and phases >= {0, 1, 2}, sorted(seen))
    # finish the boss with real hits
    await ev(P, "(() => { const b = RUDRA_SCENE.boss; b.hp = Math.min(b.hp, 30); b.inv = 0; b.setState('idle'); b.cd = 5; const h = RUDRA_SCENE.hero; h.x = b.x - 200; h.facing = 1; h.setState('idle'); })()")
    for k in ['j', 'j', 'j', 'k', 'l', 'l']:
        if await ev(P, '!window.RUDRA_SCENE || !RUDRA_SCENE.boss || RUDRA_SCENE.boss.dead'): break
        if MOBILE: await tap_button(P, {'j': 'light', 'k': 'heavy', 'l': 'shoot'}[k])
        else: await skey(P, k, 0.05)
        await nap(0.45)
    real = await ev(P, '!window.RUDRA_SCENE || !RUDRA_SCENE.boss || RUDRA_SCENE.boss.dead')
    if not real: await ev(P, 'RUDRA_SCENE.boss.damage(99999, 1)')
    nxt = 'Victory' if ch == 6 else 'ChapterComplete'
    done = await until(P, f"RUDRA.game.scene.isActive('{nxt}')", 25)
    rec(f'{LABEL} ch{ch} boss dies ({"real hits" if real else "forced"}) -> {nxt}', done)
    if done and ch == 6: await nap(0.8); await shot(P, f'victory_{LABEL}')
    if done and ch == 1: await nap(0.8); await shot(P, f'chaptercomplete_{LABEL}')
async def flows(P):
    # title -> new game -> story (intro) -> skip -> chapter 1 story -> skip -> game
    await P.p.goto(BASE); await P.p.wait_for_function('window.RUDRA_READY === true', timeout=180000)
    await ev(P, "localStorage.clear()"); await P.p.reload(); await P.p.wait_for_function('window.RUDRA_READY === true', timeout=180000)
    ok = await until(P, "RUDRA.game.scene.isActive('Title')", 30); await nap(1.2); await shot(P, f'title_{LABEL}')
    rec(f'{LABEL} title screen', ok)
    if MOBILE: await P.p.touchscreen.tap(VW * 0.64, VH * 0.70)
    else: await skey(P, 'Enter')
    ok = await until(P, "RUDRA.game.scene.isActive('Story')", 20); await nap(2.5); await shot(P, f'cutscene_{LABEL}')
    rec(f'{LABEL} story cutscene plays', ok)
    if MOBILE:
        for _ in range(2):
            await nap(0.6); await P.p.touchscreen.tap(VW - 60, VH * 0.06)
    else:
        await skey(P, 'Escape'); await nap(0.8); await skey(P, 'Escape')
    ok = await until(P, "!!(window.RUDRA_SCENE && RUDRA.game.scene.isActive('Game'))", 40)
    await calib(P)
    rec(f'{LABEL} skip cutscenes -> chapter 1', ok)
    await until(P, "!!window.RUDRA_SCENE && !RUDRA_SCENE.frozen", 10)
    if MOBILE:
        tok = await ev(P, "RUDRA.game.scene.isActive('Touch')"); rec(f'{LABEL} touch controls shown on touch device', tok)
        await nap(0.5); await shot(P, f'hud_{LABEL}')
        # joystick drag moves the hero right
        x0 = await ev(P, 'RUDRA_SCENE.hero.x')
        c = await ev(P, "(() => { const r = RUDRA.game.canvas.getBoundingClientRect(); return [r.left, r.top, r.width / 1920, r.height / 1080]; })()")
        cdp = await P.p.context.new_cdp_session(P.p)
        sx, sy = c[0] + 250 * c[2], c[1] + 830 * c[3]
        await cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': sx, 'y': sy, 'id': 1}]})
        for k in range(8):
            await cdp.send('Input.dispatchTouchEvent', {'type': 'touchMove', 'touchPoints': [{'x': sx + 15 * (k + 1), 'y': sy, 'id': 1}]}); await nap(0.05)
        await nap(0.8)
        await cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []})
        x1 = await ev(P, 'RUDRA_SCENE.hero.x')
        rec(f'{LABEL} joystick moves hero', x1 > x0 + 100, f'{x0:.0f}->{x1:.0f}')
        await tap_button(P, 'light'); await nap(0.05)
        st = await ev(P, 'RUDRA_SCENE.hero.state'); rec(f'{LABEL} attack button', st == 'attack', st)
    else:
        tok = await ev(P, "RUDRA.game.scene.isActive('Touch')"); rec(f'{LABEL} no on-screen buttons on desktop', not tok)
        await shot(P, f'desktop_{LABEL}')
    # pause / resume
    t0 = await ev(P, 'RUDRA_SCENE.simT')
    if MOBILE: 
        pp = await ev(P, "(() => { const t = RUDRA.game.scene.getScene('Touch'); const c = RUDRA.game.canvas.getBoundingClientRect(); return [c.left + t.pauseB.x * c.width / 1920, c.top + t.pauseB.y * c.height / 1080]; })()")
        await P.p.touchscreen.tap(pp[0], pp[1])
    else: await skey(P, 'Escape')
    paused = await until(P, "RUDRA.game.scene.isActive('Pause') && RUDRA.game.scene.isPaused('Game')", 5)
    t0 = await ev(P, 'RUDRA_SCENE.simT'); await nap(0.6); t1 = await ev(P, 'RUDRA_SCENE.simT'); await shot(P, f'pause_{LABEL}')
    if MOBILE: await P.p.touchscreen.tap(VW / 2, VH * 430 / 1080)
    else: await skey(P, 'Escape')
    resumed = await until(P, "!RUDRA.game.scene.isActive('Pause') && RUDRA.game.scene.isActive('Game') && !RUDRA.game.scene.isPaused('Game')", 5)
    await nap(0.5); t2 = await ev(P, 'RUDRA_SCENE.simT')
    rec(f'{LABEL} pause freezes the game and resume continues it', paused and resumed and abs(t1 - t0) < 0.05 and t2 > t1, f'{t0:.2f} {t1:.2f} {t2:.2f}')
    # death -> respawn, then last life -> game over -> retry
    await ev(P, "(() => { const h = RUDRA_SCENE.hero; RUDRA_SCENE.god = false; h.inv = 0; h.hp = 5; h.hurt(20, 1, null); })()")
    dead = await ev(P, "RUDRA_SCENE.hero.state === 'dead'")
    back = await until(P, "(() => { const h = RUDRA_SCENE.hero; return h.state !== 'dead' && h.hp === h.hpMax && h.lives === 2 && h.onGround; })()", 8)
    rec(f'{LABEL} death -> respawn with a life lost', dead and back)
    await ev(P, "(() => { const h = RUDRA_SCENE.hero; h.lives = 1; h.inv = 0; h.hp = 5; h.hurt(20, 1, null); })()")
    go = await until(P, "RUDRA.game.scene.isActive('GameOver')", 8); await nap(1.0); await shot(P, f'gameover_{LABEL}')
    rec(f'{LABEL} last life -> game over screen', go)
    if MOBILE: await P.p.touchscreen.tap(VW / 2, VH * 560 / 1080)
    else: await skey(P, 'Enter')
    rt = await until(P, "!!(window.RUDRA_SCENE && RUDRA.game.scene.isActive('Game') && RUDRA_SCENE.hero.lives === 3)", 30)
    rec(f'{LABEL} retry from game over', rt)
    # chapter select + settings screens
    await P.p.goto(BASE); await P.p.wait_for_function('window.RUDRA_READY === true', timeout=180000)
    await until(P, "RUDRA.game.scene.isActive('Title')", 20)
    await ev(P, "RUDRA.game.scene.getScene('Title').scene.start('ChapterSelect')"); ok1 = await until(P, "RUDRA.game.scene.isActive('ChapterSelect')", 10)
    await nap(0.8); await shot(P, f'chapterselect_{LABEL}')
    await ev(P, "RUDRA.game.scene.getScene('ChapterSelect').scene.start('Settings', {from: 'Title'})"); ok2 = await until(P, "RUDRA.game.scene.isActive('Settings')", 10)
    if not MOBILE:
        v0 = await ev(P, 'RUDRA.Save.d.music'); await skey(P, 'ArrowLeft'); await nap(0.2); v1 = await ev(P, 'RUDRA.Save.d.music')
        ok2 = ok2 and v1 < v0
    await nap(0.5); await shot(P, f'settings_{LABEL}')
    rec(f'{LABEL} chapter select + settings (volume)', ok1 and ok2)
async def main():
    async with async_playwright() as pw:
        P = await open_page(pw, VW, VH, '', mobile=MOBILE, dpr=3 if MOBILE else 1)
        import os
        only = [int(c) for c in os.environ.get('CHAPTERS', '').split(',') if c]
        if not only: await flows(P)
        for ch in (only or range(1, 7)): await chapter(P, ch)
        errs = P.errors
        rec(f'{LABEL} zero console errors', not errs, errs[:5])
        await P.browser.close()
    tier = ''
    fail = [r for r in RES if not r[1]]
    summ = f"{LABEL} {VW}x{VH}: {len(RES) - len(fail)}/{len(RES)} passed; fps samples {[round(f) for f in FPS]}; wall-clock stretch x{SLOW:.1f}"
    print('\n' + summ)
    if os.environ.get('CHAPTERS'): LABEL_F = LABEL + '_partial'
    else: LABEL_F = LABEL
    with open(f'/workspace/rudra-game/tests/results_{LABEL_F}.txt', 'w') as f:
        for n, ok, info in RES: f.write(('PASS ' if ok else 'FAIL ') + n + ('  ' + str(info) if info else '') + '\n')
        f.write(summ + '\n')
    sys.exit(1 if fail else 0)
asyncio.run(main())
