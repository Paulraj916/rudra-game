#!/usr/bin/env python3
"""Smoke-test the exact web payload packaged in the APK (rudra-game-app/www, lo tier only, ogg only):
served on :8131, phone viewport with touch. Title -> chapter 1..6 load -> zero errors / no 404s."""
import asyncio, sys
from common import *
B = 'http://127.0.0.1:8131/'
async def main():
    async with async_playwright() as pw:
        P = await open_page(pw, 844, 390, '', mobile=True, dpr=3)
        await P.p.goto(B); await P.p.wait_for_function('window.RUDRA_READY === true', timeout=180000)
        tier = await P.p.evaluate('RUDRA.RT.tier'); ok = [tier == 'lo']
        print('tier', tier)
        for ch in range(1, 7):
            await P.p.goto(B + f'?chapter={ch}&test'); await P.p.wait_for_function('window.RUDRA_READY === true', timeout=180000)
            await P.p.wait_for_function('!!(window.RUDRA_SCENE && RUDRA_SCENE.hero && !RUDRA_SCENE.frozen)', timeout=60000)
            touch = await P.p.evaluate("RUDRA.game.scene.isActive('Touch')"); print('ch', ch, 'loaded, touch', touch); ok.append(touch)
        print('errors', P.errors[:5]); ok.append(not P.errors)
        await P.browser.close()
    print('APK PAYLOAD SMOKE:', 'PASS' if all(ok) else 'FAIL'); sys.exit(0 if all(ok) else 1)
asyncio.run(main())
