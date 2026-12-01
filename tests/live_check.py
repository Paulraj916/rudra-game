#!/usr/bin/env python3
"""Live deployment check: RUDRA_URL=https://rudra-game.onrender.com/ python3 live_check.py <desktop|mobile>
Title loads, every chapter loads, touch controls only on mobile, a boss spawns and fights, zero console errors / failed requests."""
import asyncio, sys
from common import *
MODE = sys.argv[1] if len(sys.argv) > 1 else 'desktop'
async def main():
    mob = MODE == 'mobile'
    async with async_playwright() as pw:
        P = await open_page(pw, 844 if mob else 1920, 390 if mob else 1080, '', mobile=mob, dpr=3 if mob else 1)
        ok = []
        await P.p.wait_for_function("RUDRA.game.scene.isActive('Title')", timeout=60000)
        tier = await P.p.evaluate('RUDRA.RT.tier'); print(MODE, 'title ok, tier', tier)
        await asyncio.sleep(1.5); await P.p.screenshot(path=SHOTS + f'live_title_{MODE}.jpg', type='jpeg', quality=88)
        for ch in range(1, 7):
            await P.p.goto(BASE + f'?chapter={ch}&test'); await P.p.wait_for_function('window.RUDRA_READY === true', timeout=180000)
            await P.p.wait_for_function('!!(window.RUDRA_SCENE && RUDRA_SCENE.hero && !RUDRA_SCENE.frozen)', timeout=90000)
            touch = await P.p.evaluate("RUDRA.game.scene.isActive('Touch')"); ok.append(touch == mob)
            print(MODE, 'ch', ch, 'loaded; touch controls', touch)
        await P.p.evaluate("(() => { const s = RUDRA_SCENE; s.god = true; s.enemies.forEach(e => e.destroy()); s.enemies = []; s.L.arenas.forEach(a => { if (!a.boss) a.done = true; }); s.arena = null; s.arenaIdx = s.L.arenas.length - 1; s.hero.x = s.L.bossArena.x0 + 1000; s.camX = s.L.bossArena.x0; })()")
        await P.p.wait_for_function("RUDRA_SCENE.boss && RUDRA_SCENE.boss.state !== 'intro' && !RUDRA_SCENE.frozen", timeout=60000)
        await asyncio.sleep(4); await P.p.screenshot(path=SHOTS + f'live_boss6_{MODE}.jpg', type='jpeg', quality=88)
        print(MODE, 'boss', await P.p.evaluate('RUDRA_SCENE.boss.type'), 'fighting'); ok.append(True)
        print(MODE, 'errors', P.errors[:5]); ok.append(not P.errors)
        await P.browser.close()
    print('LIVE', MODE, 'PASS' if all(ok) else 'FAIL'); sys.exit(0 if all(ok) else 1)
asyncio.run(main())
