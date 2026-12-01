'use strict';
// ---------- touch controls (only on touch devices / after first touch) ----------
const Touch = {
  on: false,
  enabled() {
    const m = Save.d.touch;
    if (m === 'on') return true; if (m === 'off') return false;
    return RT.touch || this.on;
  },
  armFirstTouch(scene) {
    const f = () => { window.removeEventListener('touchstart', f); if (Save.d.touch === 'off') return; this.on = true; const s = window.RUDRA_SCENE; if (s && s.sys.isActive() && !s.scene.isActive('Touch')) s.scene.launch('Touch'); };
    window.addEventListener('touchstart', f, { passive: true });
  },
};
class TouchScene extends Phaser.Scene {
  constructor() { super('Touch'); }
  create() {
    Touch.on = true; setupCam(this); this.input.addPointer(5);
    const s = RT.ts;
    this.joyBase = this.add.image(250, H - 250, 'ui', 'joy').setScale(s * 1.15).setAlpha(0.8);
    this.knob = this.add.image(250, H - 250, 'ui', 'knob').setScale(s * 1.15).setAlpha(0.9);
    this.joyId = null; this.btns = [];
    const B = (k, frame, x, y, sc = 1) => {
      const im = this.add.image(x, y, 'ui', frame).setScale(s * sc).setAlpha(0.82);
      this.btns.push({ k, im, x, y, r: im.displayWidth * 0.55, id: null });
    };
    B('light', 'b_light', W - 300, H - 170, 1.25);
    B('heavy', 'b_heavy', W - 120, H - 330, 1.0);
    B('jump', 'b_jump', W - 120, H - 140, 1.05);
    B('shoot', 'b_shoot', W - 300, H - 380, 0.95);
    B('dodge', 'b_dodge', W - 480, H - 120, 0.95);
    B('grab', 'b_grab', W - 470, H - 310, 0.95);
    B('rage', 'b_rage', W - 120, H - 520, 0.95);
    this.pauseB = this.add.image(W / 2 + 560, 70, 'ui', 'pause').setScale(s * 0.9).setAlpha(0.85);
    this.input.on('pointerdown', p => this.down(p)); this.input.on('pointermove', p => this.move(p));
    this.input.on('pointerup', p => this.up(p)); this.input.on('pointerupoutside', p => this.up(p));
    this.events.on('shutdown', () => { Ctl.touchHeld = {}; });
  }
  wp(p) { return { x: p.x / RT.rs, y: p.y / RT.rs }; }
  down(p) {
    const q = this.wp(p);
    if (Math.hypot(q.x - this.pauseB.x, q.y - this.pauseB.y) < 70) { Ctl.press('pause'); return; }
    for (const b of this.btns) if (Math.hypot(q.x - b.x, q.y - b.y) < b.r) { b.id = p.id; Ctl.press(b.k); Ctl.touchHeld[b.k] = true; b.im.setScale(b.im.scale * 0.9).setAlpha(1); return; }
    if (q.x < W * 0.45 && this.joyId == null) { this.joyId = p.id; this.joyBase.setPosition(clamp(q.x, 180, W * 0.4), clamp(q.y, H * 0.45, H - 170)); this.knob.setPosition(this.joyBase.x, this.joyBase.y); this.move(p); }
  }
  move(p) {
    if (p.id !== this.joyId) return;
    const q = this.wp(p); const dx = q.x - this.joyBase.x, dy = q.y - this.joyBase.y; const R = 120;
    const d = Math.hypot(dx, dy) || 1; const k = Math.min(1, d / R);
    this.knob.setPosition(this.joyBase.x + dx / d * R * k, this.joyBase.y + dy / d * R * k);
    const ax = dx / R; Ctl.touchHeld.ax = Math.abs(ax) < 0.22 ? 0 : clamp(ax * 1.3, -1, 1);
    const wasUp = Ctl.touchHeld.up; Ctl.touchHeld.down = dy / R > 0.6; Ctl.touchHeld.up = dy / R < -0.75;
    if (Ctl.touchHeld.up && !wasUp) Ctl.press('jumpUp');
  }
  up(p) {
    if (p.id === this.joyId) { this.joyId = null; Ctl.touchHeld.ax = 0; Ctl.touchHeld.down = false; Ctl.touchHeld.up = false; this.knob.setPosition(this.joyBase.x, this.joyBase.y); }
    for (const b of this.btns) if (b.id === p.id) { b.id = null; Ctl.touchHeld[b.k] = false; b.im.setScale(b.im.scale / 0.9).setAlpha(0.82); }
  }
  update() {
    const g = window.RUDRA_SCENE; const rb = this.btns.find(b => b.k === 'rage');
    if (g && g.hero && rb) rb.im.setAlpha(g.hero.rage >= 100 ? 0.75 + 0.25 * Math.sin(this.time.now / 90) : 0.35);
  }
}
