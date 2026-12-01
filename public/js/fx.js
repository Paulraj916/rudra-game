'use strict';
// ---------- VFX: blood, slashes, flashes, sparks, dust, decals, shake, hit-stop, slow-mo ----------
class FX {
  constructor(sc) {
    this.sc = sc; this.decals = [];
    const P = (cfg) => {
      if (cfg.scale) cfg.scale = { start: cfg.scale.start * RT.ts, end: cfg.scale.end * RT.ts };
      return sc.add.particles(0, 0, 'ui', Object.assign({ frame: 'dot', emitting: false }, cfg)).setDepth(800);
    };
    this.pBlood = P({ speed: { min: 250, max: 900 }, angle: { min: 200, max: 340 }, gravityY: 2200, lifespan: { min: 350, max: 800 },
      scale: { start: 0.55, end: 0.15 }, tint: [0x9a0b0b, 0xc4160f, 0x6e0505], alpha: { start: 1, end: 0.6 } });
    this.pSpark = P({ speed: { min: 400, max: 1100 }, angle: { min: 0, max: 360 }, gravityY: 1600, lifespan: { min: 150, max: 420 },
      scale: { start: 0.32, end: 0 }, tint: [0xffe7a0, 0xffb040, 0xffffff], blendMode: 'ADD' });
    this.pDust = P({ speed: { min: 40, max: 200 }, angle: { min: 180, max: 360 }, gravityY: -40, lifespan: { min: 400, max: 800 },
      scale: { start: 0.9, end: 2.0 }, tint: [0x8a6a4a, 0x6a5038], alpha: { start: 0.45, end: 0 } });
    this.pDebris = P({ speed: { min: 300, max: 800 }, angle: { min: 210, max: 330 }, gravityY: 2400, lifespan: { min: 500, max: 900 },
      scale: { start: 0.45, end: 0.3 }, tint: [0x7a4a24, 0x5a3418, 0x9a6a3a], rotate: { min: 0, max: 360 } });
    this.pFire = P({ speed: { min: 60, max: 220 }, angle: { min: 250, max: 290 }, gravityY: -500, lifespan: { min: 300, max: 700 },
      scale: { start: 1.1, end: 0 }, tint: [0xff5a10, 0xffa020, 0xff2a00], blendMode: 'ADD' });
    this.hitstop = 0; this.slow = 0; this.slowScale = 1;
  }
  img(frame, x, y, o = {}) {
    const im = this.sc.add.image(x, y, o.atlas || 'vfx', frame).setScale((o.s || 1) * RT.ts).setDepth(o.d || 700);
    if (o.flip) im.setFlipX(true);
    if (o.add) im.setBlendMode(Phaser.BlendModes.ADD);
    if (o.rot != null) im.setRotation(o.rot);
    if (o.tint) im.setTint(o.tint);
    if (o.ox != null) im.setOrigin(o.ox, o.oy != null ? o.oy : 0.5);
    const s0 = im.scale;
    this.sc.tweens.add({ targets: im, alpha: 0, scale: s0 * (o.grow || 1.25), duration: o.dur || 260, ease: 'Quad.easeOut', onComplete: () => im.destroy() });
    return im;
  }
  blood(x, y, dir, amt = 1) {
    const n = Math.round(14 * amt);
    this.pBlood.explode(n, x, y);
    this.img(pick(['blood0', 'blood1']), x + dir * 40, y, { s: 0.6 + 0.4 * amt, flip: dir < 0, dur: 320, grow: 1.4 });
    if (amt >= 1 && Math.random() < 0.7) this.decal(x + dir * rnd(40, 160));
  }
  burst(x, y, dir) {      // finisher blood burst
    this.pBlood.explode(60, x, y);
    this.img('bloodburst', x + dir * 80, y, { s: 0.9, flip: dir < 0, dur: 600, grow: 1.3 });
    this.img('blood2', x, y - 40, { s: 1.0, dur: 520, grow: 1.5 });
    for (let i = 0; i < 3; i++) this.decal(x + dir * rnd(0, 260));
  }
  decal(x) {
    const gy = this.sc.groundAt ? this.sc.groundAt(x) : null; if (gy == null) return;
    const d = this.sc.add.image(x, gy + rnd(2, 14), 'vfx', pick(['blood0', 'blood1'])).setScale(RT.ts * rnd(0.35, 0.6), RT.ts * rnd(0.08, 0.14))
      .setDepth(5).setAlpha(0.85).setTint(0x8a0a0a).setRotation(rnd(-0.1, 0.1));
    this.decals.push(d); if (this.decals.length > 45) this.decals.shift().destroy();
  }
  slash(x, y, dir, size = 0, tint) {
    const f = ['slash0', 'slash1', 'slash2'][size];
    this.img(f, x + dir * (60 + size * 30), y, { s: 0.75, flip: dir < 0, dur: 170, grow: 1.12, add: false, tint });
  }
  flash(x, y, size = 0) { this.img(['flash0', 'flash1', 'flash2'][size], x, y, { s: 0.8, dur: 140, grow: 1.5, add: true, rot: rnd(0, 6.28) }); }
  sparks(x, y, n = 12) { this.pSpark.explode(n, x, y); this.img('sparks', x, y, { s: 0.45, dur: 160, add: true, rot: rnd(-0.5, 0.5) }); }
  dust(x, y, big = false) { this.pDust.explode(big ? 14 : 6, x, y); this.img(pick(['dust0', 'dust1', 'dust2', 'dust3']), x, y - 30, { s: big ? 0.8 : 0.5, dur: 420, grow: 1.3, ox: 0.5, oy: 0.9 }); }
  debris(x, y) { this.pDebris.explode(14, x, y); }
  muzzle(x, y, dir) { this.img('muzzle', x + dir * 60, y, { s: 0.55, flip: dir < 0, dur: 90, grow: 1.05, add: true }); this.pSpark.explode(5, x + dir * 40, y); }
  boom(x, y, s = 1) {
    this.img(pick(['boom0', 'boom1', 'xboom0', 'xboom2']), x, y - 120 * s, { s: 0.9 * s, dur: 650, grow: 1.35 });
    this.img('smoke', x, y - 160 * s, { s: 0.8 * s, dur: 1100, grow: 1.6 });
    this.pSpark.explode(30, x, y - 80); this.pFire.explode(30, x, y - 60); this.pDebris.explode(16, x, y - 40);
    this.shake(0.012 * s, 380);
  }
  fire(x, y, n = 6) { this.pFire.explode(n, x, y); }
  shake(i = 0.006, d = 140) { if (Save.d.shake) this.sc.cameras.main.shake(d, i); }
  stop(t) { this.hitstop = Math.max(this.hitstop, t); }
  slowmo(t, scale = 0.3) { this.slow = Math.max(this.slow, t); this.slowScale = scale; }
  // returns sim time multiplier for this frame (0 during hit-stop)
  tick(rdt) {
    let s = 1;
    if (this.hitstop > 0) { this.hitstop -= rdt; s = 0; }
    else if (this.slow > 0) { this.slow -= rdt; s = this.slowScale; }
    const a = this.sc.anims; const want = s === 0 ? 0.0001 : s;
    if (a.globalTimeScale !== want) a.globalTimeScale = want;
    this.sc.tweens.timeScale = s === 0 ? 0.0001 : Math.max(s, 0.35);
    return s;
  }
}
