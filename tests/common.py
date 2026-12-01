import asyncio, os, json, time
from playwright.async_api import async_playwright
BASE = os.environ.get('RUDRA_URL', 'http://127.0.0.1:8130/')
SHOTS = '/workspace/rudra-game/screenshots/'
os.makedirs(SHOTS, exist_ok=True)
LAUNCH = dict(executable_path='/usr/bin/google-chrome',
              args=['--headless=new', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox',
                    '--autoplay-policy=no-user-gesture-required', '--ignore-gpu-blocklist'])
IGNORE = ['favicon']
class Page:
    def __init__(self, page): self.p = page; self.errors = []
async def open_page(pw, w, h, query='', mobile=False, dpr=1):
    b = await pw.chromium.launch(**LAUNCH)
    ctx = await b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=dpr, is_mobile=mobile, has_touch=mobile)
    page = await ctx.new_page()
    P = Page(page); P.browser = b
    page.on('console', lambda m: P.errors.append('console: ' + m.text) if m.type == 'error' and not any(i in m.text for i in IGNORE) else None)
    page.on('pageerror', lambda e: P.errors.append('pageerror: ' + str(e)))
    page.on('requestfailed', lambda r: P.errors.append('reqfail: ' + r.url))
    page.on('response', lambda r: P.errors.append('http %d: %s' % (r.status, r.url)) if r.status >= 400 else None)
    await page.goto(BASE + ('?' + query if query else ''))
    await page.wait_for_function('window.RUDRA_READY === true', timeout=120000)
    return P
async def wait_scene(P, key, timeout=60):
    t = time.time()
    while time.time() - t < timeout:
        ok = await P.p.evaluate("k => { const g = window.RUDRA && RUDRA.game; return !!(g && g.scene.isActive(k)); }", key)
        if ok: return True
        await asyncio.sleep(0.25)
    raise Exception('timeout waiting for scene ' + key)
async def key(P, k, hold=0.08):
    await P.p.keyboard.down(k); await asyncio.sleep(hold); await P.p.keyboard.up(k)
