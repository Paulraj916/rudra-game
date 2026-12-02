'use strict';
// ---------- HUD overlay (own camera: unaffected by shake / scroll) ----------
class HUDScene extends Phaser.Scene {
  constructor() { super('HUD'); }
  init(d) { this.g = d.game; }
  create() {
    setupCam(this); const s = RT.ts;
    const pad = 34;
    this.pframe = this.add.image(pad + 95, pad + 95, 'ui', 'pframe').setScale(s);
    this.portrait = this.add.image(pad + 95, pad + 95, 'ui', 'portrait').setScale(s * 0.98);
    this.pframe.setDepth(2);
    // health bar: dark copy + bright cropped copy
    this.hpBack = this.add.image(pad + 205, pad + 58, 'ui', 'hpbar').setOrigin(0, 0.5).setScale(s).setTint(0x3a2020);
    this.hpFill = this.add.image(pad + 205, pad + 58, 'ui', 'hpbar').setOrigin(0, 0.5).setScale(s);
    this.rageBack = this.add.image(pad + 196, pad + 140, 'ui', 'ragebar').setOrigin(0, 0.5).setScale(s * 0.8).setTint(0x302010);
    this.rageFill = this.add.image(pad + 196, pad + 140, 'ui', 'ragebar').setOrigin(0, 0.5).setScale(s * 0.8);
    this.rageTxt = txt(this, pad + 196 + 430, pad + 140, 'RAGE [Q]', 30, { ox: 0, color: '#ffcf6a' }).setVisible(false);
    this.ammoIcon = this.add.image(pad + 85, pad + 262, 'ui', 'ammo').setScale(s * 0.6);
    this.ammoTxt = txt(this, pad + 165, pad + 264, '12', 46, { ox: 0 });
    this.lives = txt(this, pad + 260, pad + 212, '', 40, { ox: 0, color: '#e9c9a0' });
    this.score = txt(this, W - pad, pad + 30, '0', 54, { ox: 1, oy: 0, font: FONT_T, color: '#f5d9a8' });
    this.combo = txt(this, W - pad, pad + 120, '', 70, { ox: 1, oy: 0, font: FONT_T, color: '#ff3b1f' }).setAlpha(0);
    this.chTxt = txt(this, W / 2, pad + 20, '', 30, { oy: 0, color: '#cdb08a' });
    this.goTxt = txt(this, W - 220, H / 2 - 40, 'GO  ▶', 96, { font: FONT_T, color: '#ff3b1f' }).setAlpha(0);
    this.bossCont = this.add.container(0, 0).setVisible(false);
    const bb = this.add.image(W / 2, H - 70, 'ui', 'bossbar').setScale(s * 0.95).setTint(0x302020);
    this.bossFill = this.add.image(W / 2, H - 70, 'ui', 'bossbar').setScale(s * 0.95);
    this.bossName = txt(this, W / 2 + 40, H - 128, '', 40, { color: '#f0d4a0' });
    // boss portrait (from the grab/throw sheet, no name plate) left of the bar
    const bw = bb.displayWidth; this.bossPorX = W / 2 - bw / 2 - 105;
    this.bossPor = this.add.image(this.bossPorX, H - 92, 'ui', 'portrait').setVisible(false);
    this.bossPorF = this.add.image(this.bossPorX, H - 92, 'ui', 'pframe').setScale(s * 0.62).setVisible(false);
    this.bossCont.add([bb, this.bossFill, this.bossName, this.bossPor, this.bossPorF]);
    this.atkTxt = txt(this, W / 2, H - 180, '', 34, { color: '#ffb080' }).setAlpha(0);
    this.cardC = this.add.container(0, 0).setVisible(false).setDepth(10);
    this.fps = RT.fps || RT.test ? txt(this, W - 20, H - 20, '', 22, { ox: 1, oy: 1, color: '#9f9' }) : null;
    const ev = this.g.events;
    const on = (n, f) => { ev.on(n, f, this); this.events.once('shutdown', () => ev.off(n, f, this)); };
    on('card', d => this.showCard(d)); on('bossIntro', k => this.bossIntro(k)); on('bossIntroEnd', () => this.endIntro());
    on('go', () => this.go()); on('wave', (i, n) => this.flashMsg(n > 1 ? 'WAVE ' + i + ' / ' + n : 'FIGHT!'));
    on('bossAtk', n => { this.atkTxt.setText(n).setAlpha(1); this.tweens.add({ targets: this.atkTxt, alpha: 0, delay: 700, duration: 400 }); });
    on('bossPhase', p => this.flashMsg(p >= 2 ? 'HE IS ENRAGED!' : 'PHASE ' + (p + 1), '#ff4a2a'));
    on('bossDead', () => { this.flashMsg('K.O.', '#ff2a10', 140); this.bossCont.setVisible(false); });
    this.chTxt.setText('');
    this.hpW = this.hpFill.frame.realWidth; this.rageW = this.rageFill.frame.realWidth; this.bossW = this.bossFill.frame.realWidth;
  }
  crop(img, frac, fullW, x0f = 0.0) {
    const f = img.frame; const w = f.realWidth, hh = f.realHeight;
    img.setCrop(0, 0, Math.max(1, w * (x0f + (1 - x0f) * clamp(frac, 0, 1))), hh);
  }
  update() {
    const g = this.g; if (!g || !g.hero) return; const h = g.hero;
    this.crop(this.hpFill, h.hp / h.hpMax, this.hpW, 0.03);
    this.crop(this.rageFill, h.rage / 100, this.rageW, 0.27);
    const full = h.rage >= 100; this.rageTxt.setVisible(full); if (full) this.rageFill.setTint(Math.floor(this.time.now / 120) % 2 ? 0xffffff : 0xff8040); else this.rageFill.clearTint();
    if (full) this.rageTxt.setText(Touch.on ? 'RAGE!' : 'RAGE [Q]');
    this.ammoTxt.setText(String(h.ammo)); this.lives.setText('LIVES x' + h.lives);
    this.score.setText(String(h.score));
    if (h.combo >= 2) this.combo.setText('COMBO x' + h.combo).setAlpha(1).setScale(1 + Math.min(0.4, h.combo * 0.02)); else this.combo.setAlpha(Math.max(0, this.combo.alpha - 0.05));
    if (g.boss && this.bossPorKey !== g.boss.type) this.setBossPortrait(g.boss.type);
    if (g.boss && !g.boss.dead && g.boss.state !== 'intro') { this.bossCont.setVisible(true); this.crop(this.bossFill, g.boss.hp / g.boss.hpMax, this.bossW, 0.16); }
    if (this.fps) this.fps.setText(Math.round(this.game.loop.actualFps) + ' fps');
  }
  flashMsg(s, col = '#f3e3c3', size = 90) {
    const t = txt(this, W / 2, H * 0.36, s, size, { font: FONT_T, color: col }).setAlpha(0).setScale(1.6);
    this.tweens.add({ targets: t, alpha: 1, scale: 1, duration: 180, ease: 'Back.easeOut' });
    this.tweens.add({ targets: t, alpha: 0, delay: 1000, duration: 300, onComplete: () => t.destroy() });
  }
  go() { this.goTxt.setAlpha(1); this.tweens.add({ targets: this.goTxt, x: W - 180, alpha: { from: 1, to: 0 }, duration: 600, repeat: 2, yoyo: false, onComplete: () => this.goTxt.setAlpha(0).setX(W - 220) }); }
  showCard(d) {
    const c = this.cardC; c.removeAll(true); c.setVisible(true).setAlpha(1);
    const band = this.add.rectangle(W / 2, H * 0.45, W, 300, 0x000000, 0.55);
    const st = this.add.image(W / 2, H * 0.45, 'ui', 'stroke').setScale(RT.ts * 1.5).setAlpha(0.9);
    const t1 = txt(this, W / 2, H * 0.40, d.title, 64, { color: '#e8c9a0', ls: 8 });
    const t2 = txt(this, W / 2, H * 0.49, d.sub, 120, { font: FONT_T, color: '#fff1dc' });
    const t3 = txt(this, W / 2, H * 0.57, d.place.toUpperCase(), 34, { color: '#d0a070', ls: 6 });
    c.add([band, st, t1, t2, t3]);
    this.tweens.add({ targets: c, alpha: 0, delay: RT.test ? 200 : 1800, duration: 500, onComplete: () => c.setVisible(false) });
  }
  bossIntro(k) {
    this.setBossPortrait(k);
    const B = BOSSES[k]; const c = this.cardC; c.removeAll(true); c.setVisible(true).setAlpha(1);
    const dim = this.add.rectangle(W / 2, H / 2, W, H, 0x000000, 0.55);
    const st = this.add.image(W * 0.6, H * 0.5, 'ui', 'stroke').setScale(RT.ts * 2.1, RT.ts * 2.6).setAlpha(0.95);
    const slot = 'portrait_' + k;      // asset slot: drop a dedicated portrait in later
    let por;
    if (this.textures.exists(slot)) por = this.add.image(W * 0.24, H * 0.5, slot).setDisplaySize(560, 560);
    else por = this.add.sprite(W * 0.24, H * 0.86, k, M[k].anims.idle.frames[0]).setOrigin(0.5, M[k].oy).setScale(RT.ts * 2.0).setFlipX(true);
    const fr = this.add.image(W * 0.24, H * 0.5, 'ui', 'pframe').setScale(RT.ts * 3.1);
    const n = txt(this, W * 0.62, H * 0.40, B.name, 92, { font: FONT_T, color: '#fff0d8', wrap: 1100 });
    const t = txt(this, W * 0.62, H * 0.52, B.title.toUpperCase(), 40, { color: '#ffb070', ls: 4 });
    const l = txt(this, W * 0.62, H * 0.64, B.line, 38, { color: '#f0d8b8', wrap: 1000, style: { fontStyle: 'italic' } });
    const b = txt(this, W * 0.62, H * 0.26, 'BOSS', 56, { color: '#ff3b1f', ls: 14 });
    c.add([dim, st, por, fr, b, n, t, l]);
    c.x = 300; this.tweens.add({ targets: c, x: 0, duration: 300, ease: 'Cubic.easeOut' });
  }
  setBossPortrait(k) {
    this.bossPorKey = k;
    const slot = 'portrait_' + k;
    if (!this.textures.exists(slot)) { this.bossPor.setVisible(false); this.bossPorF.setVisible(false); return; }
    this.bossPor.setTexture(slot).setDisplaySize(150, 150).setVisible(true);
    this.bossPorF.setDisplaySize(186, 186).setVisible(true);
  }
  endIntro() { this.tweens.add({ targets: this.cardC, alpha: 0, duration: 300, onComplete: () => this.cardC.setVisible(false) }); }
}
