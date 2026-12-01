'use strict';
// ---------- runtime config: render scale + texture tier ----------
const Q = new URLSearchParams(location.search);
const W = 1920, H = 1080;            // logical resolution (16:9)
const RT = (() => {
  const dpr = Math.min(window.devicePixelRatio || 1, 3);
  const touch = matchMedia('(pointer:coarse)').matches || ('ontouchstart' in window && navigator.maxTouchPoints > 0);
  const fit = Math.min(window.innerWidth * dpr / W, window.innerHeight * dpr / H);
  const scr = Math.min(Math.max(screen.width, screen.height) * dpr / W, Math.min(screen.width, screen.height) * dpr / H);
  let rs = Math.max(fit, Math.min(scr, fit * 1.5));   // allow growing into fullscreen a bit
  rs = Math.max(0.75, Math.min(2, Math.round(rs * 4) / 4));
  if (touch) rs = Math.min(rs, 1);              // phones/tablets: cap fill-rate
  if (Q.get('rs')) rs = parseFloat(Q.get('rs'));
  let tier = rs > 1.1 ? 'hi' : 'lo';
  if (window.RUDRA_TIER) tier = window.RUDRA_TIER;   // the Android app ships only the lo tier
  if (Q.get('tier')) tier = Q.get('tier');
  return {
    dpr, touch, rs, tier, ts: tier === 'hi' ? 0.5 : 1,   // ts: world units per texture pixel
    test: Q.has('test'), god: Q.has('god'), chapter: parseInt(Q.get('chapter') || '0', 10),
    noCut: Q.has('nocut') || Q.has('test'), mute: Q.has('mute'), fps: Q.has('fps'),
  };
})();
// ---------- persistent save ----------
const Save = {
  key: 'rudra_save_v1',
  d: null,
  load() {
    try { this.d = JSON.parse(localStorage.getItem(this.key)) || null; } catch (e) { this.d = null; }
    const def = { unlocked: 1, music: 0.7, sfx: 0.9, shake: true, touch: 'auto', best: {}, seenIntro: false };
    this.d = Object.assign(def, this.d || {});
    return this.d;
  },
  save() { try { localStorage.setItem(this.key, JSON.stringify(this.d)); } catch (e) {} },
  unlock(n) { if (n > this.d.unlocked) { this.d.unlocked = Math.min(6, n); this.save(); } },
};
Save.load();
// ---------- unified controls (keyboard / touch / gamepad) ----------
const Ctl = {
  held: { left: false, right: false, up: false, down: false, jump: false, light: false, heavy: false, shoot: false, dodge: false, grab: false, rage: false },
  touchHeld: {}, padHeld: {},
  pressed: new Set(),
  press(k) { this.pressed.add(k); },
  was(k) { return this.pressed.has(k); },
  take(k) { const h = this.pressed.has(k); this.pressed.delete(k); return h; },
  clear() { this.pressed.clear(); this.touchHeld = {}; },
  endFrame() { this.pressed.clear(); },
  isDown(k) { return !!(this.held[k] || this.touchHeld[k] || this.padHeld[k]); },
  axis() { let x = 0; if (this.isDown('left')) x -= 1; if (this.isDown('right')) x += 1; if (this.touchHeld.ax) x = this.touchHeld.ax; return x; },
};
const KEYMAP = {
  ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down',
  Space: 'jump', KeyJ: 'light', KeyK: 'heavy', KeyL: 'shoot', ShiftLeft: 'dodge', ShiftRight: 'dodge', KeyE: 'grab', KeyQ: 'rage',
  Escape: 'pause', KeyP: 'pause', KeyM: 'mute', Enter: 'enter', NumpadEnter: 'enter', Backspace: 'back',
};
window.addEventListener('keydown', e => {
  const k = KEYMAP[e.code]; if (!k) return;
  if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space', 'Backspace'].includes(e.code)) e.preventDefault();
  if (!e.repeat) Ctl.press(k);
  if (k === 'up' && !e.repeat) Ctl.press('jumpUp');
  Ctl.held[k] = true;
});
window.addEventListener('keyup', e => { const k = KEYMAP[e.code]; if (k) Ctl.held[k] = false; });
window.addEventListener('blur', () => { for (const k in Ctl.held) Ctl.held[k] = false; Ctl.touchHeld = {}; });
// ---------- helpers ----------
const FONT_T = 'Knewave', FONT_U = 'Bangers';
function txt(scene, x, y, s, size, opt = {}) {
  const st = Object.assign({
    fontFamily: opt.font || FONT_U, fontSize: size + 'px', color: opt.color || '#f3e3c3',
    stroke: opt.stroke || '#1a0905', strokeThickness: opt.st != null ? opt.st : Math.max(2, size / 9),
    align: opt.align || 'center', resolution: RT.rs,
  }, opt.style || {});
  if (opt.shadow !== false) st.shadow = { offsetX: 0, offsetY: Math.max(2, size / 14), color: '#000', blur: size / 6, fill: true, stroke: true };
  if (opt.wrap) st.wordWrap = { width: opt.wrap, useAdvancedWrap: true };
  const t = scene.add.text(x, y, s, st).setOrigin(opt.ox != null ? opt.ox : 0.5, opt.oy != null ? opt.oy : 0.5);
  if (opt.ls) t.setLetterSpacing(opt.ls);
  return t;
}
function setupCam(scene) {
  const cam = scene.cameras.main;
  cam.setZoom(RT.rs); cam.setOrigin(0, 0);
  cam.setRoundPixels(false);
  return cam;
}
function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
function lerp(a, b, t) { return a + (b - a) * t; }
function rnd(a, b) { return a + Math.random() * (b - a); }
function pick(arr) { return arr[(Math.random() * arr.length) | 0]; }
const LOG = [];
function log(...a) { LOG.push(a.join(' ')); if (LOG.length > 200) LOG.shift(); }
