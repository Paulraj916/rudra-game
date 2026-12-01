'use strict';
// ---------- loading bar helper ----------
const Loading = {
  show(scene) {
    if (!scene.load.totalToLoad && !scene.load.list.size) return;
    const cam = setupCam(scene);
    const bg = scene.add.rectangle(W / 2, H / 2, W, H, 0x0b0504);
    const t = txt(scene, W / 2, H / 2 - 60, 'LOADING', 64, { font: FONT_T, color: '#c9341f' });
    const bar = scene.add.rectangle(W / 2 - 400, H / 2 + 30, 2, 18, 0xc9341f).setOrigin(0, 0.5);
    const fr = scene.add.rectangle(W / 2, H / 2 + 30, 806, 26).setStrokeStyle(3, 0x6a2a1a);
    scene.load.on('progress', v => bar.width = Math.max(2, 800 * v));
    scene.load.once('complete', () => { [bg, t, bar, fr].forEach(o => o.destroy()); });
  },
};
// ---------- generic vertical menu (keyboard + mouse/touch) ----------
function makeMenu(scene, items, x, y0, gap = 110, size = 72) {
  const m = { idx: 0, items: [], scene };
  const hl = scene.add.image(x, y0, 'ui', 'stroke').setScale(RT.ts * 0.9, RT.ts * 0.75).setAlpha(0.95);
  items.forEach((it, i) => {
    const t = txt(scene, x, y0 + i * gap, it.label, size, { font: FONT_T, color: it.disabled ? '#6a5a4a' : '#f3e3c3' });
    t.setInteractive({ useHandCursor: true });
    t.on('pointerover', () => { if (!it.disabled) { m.idx = i; m.refresh(); } });
    t.on('pointerdown', () => { if (!it.disabled) { m.idx = i; m.refresh(); m.fire(); } });
    m.items.push({ t, it });
  });
  m.refresh = () => { const c = m.items[m.idx]; hl.setPosition(c.t.x, c.t.y + 6); m.items.forEach((o, i) => o.t.setScale(i === m.idx ? 1.08 : 1)); };
  m.fire = () => { const c = m.items[m.idx].it; Snd.sfx('ui_ok', 0.8); c.go(); };
  m.update = () => {
    const n = m.items.length; let moved = false;
    if (Ctl.take('up') || Ctl.take('jumpUp')) { do { m.idx = (m.idx + n - 1) % n; } while (m.items[m.idx].it.disabled); moved = true; }
    if (Ctl.take('down')) { do { m.idx = (m.idx + 1) % n; } while (m.items[m.idx].it.disabled); moved = true; }
    if (moved) { Snd.sfx('ui_move', 0.6); m.refresh(); }
    const c = m.items[m.idx].it;
    if (c.lr) { if (Ctl.take('left')) { c.lr(-1); Snd.sfx('ui_move', 0.6); } if (Ctl.take('right')) { c.lr(1); Snd.sfx('ui_move', 0.6); } }
    if (Ctl.take('enter') || Ctl.take('light') || Ctl.take('jump')) m.fire();
  };
  m.refresh();
  return m;
}
function screenBg(scene, key, dark = 0.45) {
  scene.add.image(0, 0, key).setOrigin(0, 0).setScale(RT.ts * (1920 / (scene.textures.get(key).getSourceImage().width * RT.ts)));
  scene.add.rectangle(W / 2, H / 2, W, H, 0x000000, dark);
}
function backKey(scene, fn) { if (Ctl.take('back') || Ctl.take('pause')) { Snd.sfx('ui_back', 0.7); fn(); } }

// ---------- boot: fonts then preload ----------
class BootScene extends Phaser.Scene {
  constructor() { super('Boot'); }
  create() { this.scene.start('Preload'); }
}
class PreloadScene extends Phaser.Scene {
  constructor() { super('Preload'); }
  preload() {
    const T = RT.tier;
    Loading.show(this);
    this.load.json('sprites', 'assets/sprites.json');
    this.load.json('slots', 'assets/slots.json');
    this.load.multiatlas('hero', `assets/${T}/chars/hero.json`, `assets/${T}/chars/`);
    for (const k of ['ui', 'vfx', 'items', 'tiles']) this.load.multiatlas(k, `assets/${T}/${k}/${k}.json`, `assets/${T}/${k}/`);
    for (const k of ['title_bg', 'title_plain']) this.load.image(k, `assets/${T}/img/${k}.webp`);
    for (let i = 1; i <= 6; i++) this.load.image('thumb' + i, `assets/thumb_bg${i}.jpg`);
    const ext = this.sys.game.device.audio.ogg ? 'ogg' : 'm4a';
    for (const k of [...SFX_KEYS, ...MUSIC_KEYS]) this.load.audio(k, `audio/${k}.${ext}`);
  }
  create() {
    Object.assign(M, this.cache.json.get('sprites'));
    makeAnims(this, 'hero');
    const slots = this.cache.json.get('slots') || {};
    // optional art dropped into the asset slots (see README): load only what the manifest lists
    const list = Object.entries(slots.images || {});
    Snd.init(this.game);
    if (list.length) {
      for (const [k, p] of list) this.load.image(k, String(p).replace('{T}', RT.tier));
      this.load.once('complete', () => this.go()); this.load.start();
    } else this.go();
  }
  go() {
    const b = document.getElementById('boot'); if (b) b.remove();
    window.RUDRA_READY = true;
    if (RT.chapter) { Save.unlock(RT.chapter); this.scene.start('Game', { chapter: RT.chapter }); }
    else this.scene.start('Title');
  }
}
// ---------- title ----------
class TitleScene extends Phaser.Scene {
  constructor() { super('Title'); }
  create() {
    setupCam(this); Ctl.clear();
    this.add.image(0, 0, 'title_bg').setOrigin(0, 0).setScale(RT.ts);
    const em = this.add.particles(0, 0, 'ui', { frame: 'dot', x: { min: 0, max: W }, y: H + 10, speedY: { min: -160, max: -50 }, speedX: { min: -30, max: 30 },
      lifespan: 6000, frequency: 60, scale: { start: 0.2 * RT.ts * 2, end: 0 }, tint: [0xff7020, 0xffa040], blendMode: 'ADD' });
    const cont = Save.d.unlocked > 1;
    this.menu = makeMenu(this, [
      { label: cont ? 'CONTINUE' : 'PLAY', go: () => this.play() },
      { label: 'CHAPTERS', go: () => this.scene.start('ChapterSelect') },
      { label: 'SETTINGS', go: () => this.scene.start('Settings', { from: 'Title' }) },
    ], W * 0.64, H * 0.70, 100, 70);
    txt(this, W - 24, H - 20, Touch.enabled() ? 'v1.0.0' : 'v1.0.0   ·   ↑↓ select   ENTER confirm', 24, { ox: 1, oy: 1, color: '#b49070' });
    Snd.music('music_menu');
  }
  play() {
    const n = Save.d.unlocked;
    if (!Save.d.seenIntro && n === 1) { Save.d.seenIntro = true; Save.save(); this.scene.start('Story', { key: 'intro', next: { scene: 'Story', data: { key: 1, next: { scene: 'Game', data: { chapter: 1 } } } } }); }
    else this.scene.start('Story', { key: n, next: { scene: 'Game', data: { chapter: n } } });
  }
  update() { this.menu.update(); if (Ctl.take('mute')) Snd.toggleMute(); }
}
// ---------- chapter select ----------
class ChapterSelectScene extends Phaser.Scene {
  constructor() { super('ChapterSelect'); }
  create() {
    setupCam(this); Ctl.clear(); screenBg(this, 'title_plain', 0.6);
    txt(this, W / 2, 110, 'CHAPTERS', 110, { font: FONT_T, color: '#ff3b1f' });
    this.cards = []; this.idx = Math.min(Save.d.unlocked, 6) - 1;
    for (let i = 0; i < 6; i++) {
      const n = i + 1, C = CHAPTERS[n], lock = n > Save.d.unlocked;
      const cx = W / 2 + ((i % 3) - 1) * 560, cy = 400 + Math.floor(i / 3) * 380;
      const sh = this.add.rectangle(cx + 8, cy + 10, 500, 282, 0x000000, 0.6);
      const im = this.add.image(cx, cy, 'thumb' + n).setDisplaySize(500, 282);
      if (lock) im.setTint(0x333333);
      const fr = this.add.rectangle(cx, cy, 506, 288).setStrokeStyle(6, 0x2a120a);
      const t1 = txt(this, cx - 230, cy + 100, n + '. ' + C.name, 40, { ox: 0, font: FONT_U });
      const best = Save.d.best[n];
      const t2 = txt(this, cx - 230, cy - 110, lock ? 'LOCKED' : best ? 'BEST ' + best : C.place.toUpperCase(), 28, { ox: 0, color: lock ? '#888' : '#ffcf8a' });
      im.setInteractive({ useHandCursor: !lock }).on('pointerdown', () => { this.idx = i; this.refresh(); this.go(); });
      this.cards.push({ im, fr, lock, n });
    }
    this.backB = txt(this, 120, H - 70, '◀ BACK', 52, { font: FONT_T }).setInteractive({ useHandCursor: true }).on('pointerdown', () => this.back());
    txt(this, W - 40, H - 50, '←→↑↓ choose · ENTER play · ESC back', 26, { ox: 1, color: '#b49070' }).setVisible(!Touch.enabled());
    this.refresh(); Snd.music('music_menu');
  }
  refresh() { this.cards.forEach((c, i) => { c.fr.setStrokeStyle(i === this.idx ? 10 : 6, i === this.idx ? 0xd8361f : 0x2a120a); c.im.setScale(c.im.scaleX, c.im.scaleY); }); }
  go() {
    const c = this.cards[this.idx]; if (c.lock) { Snd.sfx('empty', 0.7); return; }
    Snd.sfx('ui_ok', 0.8); this.scene.start('Story', { key: c.n, next: { scene: 'Game', data: { chapter: c.n } } });
  }
  back() { Snd.sfx('ui_back', 0.7); this.scene.start('Title'); }
  update() {
    let d = 0; if (Ctl.take('left')) d = -1; if (Ctl.take('right')) d = 1; if (Ctl.take('up') || Ctl.take('jumpUp')) d = -3; if (Ctl.take('down')) d = 3;
    if (d) { this.idx = clamp(this.idx + d, 0, 5); Snd.sfx('ui_move', 0.6); this.refresh(); }
    if (Ctl.take('enter') || Ctl.take('light')) this.go();
    backKey(this, () => this.scene.start('Title'));
  }
}
// ---------- settings ----------
class SettingsScene extends Phaser.Scene {
  constructor() { super('Settings'); }
  init(d) { this.from = d.from || 'Title'; this.fromData = d.data; }
  create() {
    setupCam(this); Ctl.clear(); screenBg(this, 'title_plain', 0.7);
    txt(this, W / 2, 130, 'SETTINGS', 110, { font: FONT_T, color: '#ff3b1f' });
    const pct = v => Math.round(v * 100) + '%';
    const D = Save.d;
    const items = [
      { label: '', key: 'music', lr: d => { D.music = clamp(Math.round((D.music + d * 0.1) * 10) / 10, 0, 1); Snd.setMusicVol(); this.upd(); }, go: () => { } },
      { label: '', key: 'sfx', lr: d => { D.sfx = clamp(Math.round((D.sfx + d * 0.1) * 10) / 10, 0, 1); Snd.sfx('hit2'); this.upd(); }, go: () => { } },
      { label: '', key: 'shake', lr: () => { D.shake = !D.shake; this.upd(); }, go: () => { D.shake = !D.shake; this.upd(); } },
      { label: '', key: 'touch', lr: d => { const o = ['auto', 'on', 'off']; D.touch = o[(o.indexOf(D.touch) + (d || 1) + 3) % 3]; this.upd(); }, go: () => { const o = ['auto', 'on', 'off']; D.touch = o[(o.indexOf(D.touch) + 1) % 3]; this.upd(); } },
      { label: 'BACK', go: () => this.back() },
    ];
    this.menu = makeMenu(this, items, W / 2, 330, 120, 62);
    this.items = items; this.pct = pct;
    // click left/right halves to adjust sliders
    this.menu.items.forEach((o, i) => { if (items[i].lr) o.t.on('pointerdown', p => { const q = p.x / RT.rs; items[i].lr(q < W / 2 ? -1 : 1); }); });
    txt(this, W / 2, H - 70, Touch.enabled() ? 'tap left / right side of an option to change it' : '↑↓ choose · ←→ change · ESC back', 28, { color: '#b49070' });
    this.upd();
  }
  upd() {
    const D = Save.d, L = this.menu.items;
    const bar = v => '■'.repeat(Math.round(v * 10)) + '□'.repeat(10 - Math.round(v * 10));
    L[0].t.setText('MUSIC   ' + bar(D.music)); L[1].t.setText('SFX   ' + bar(D.sfx));
    L[2].t.setText('SCREEN SHAKE   ' + (D.shake ? 'ON' : 'OFF')); L[3].t.setText('TOUCH CONTROLS   ' + D.touch.toUpperCase());
    Save.save();
  }
  back() { Save.save(); if (this.from === 'Pause') { this.scene.stop(); this.scene.wake('Pause'); } else this.scene.start(this.from, this.fromData); }
  update() { this.menu.update(); backKey(this, () => this.back()); }
}
// ---------- story / cutscenes (Ken Burns + subtitles, skippable) ----------
class StoryScene extends Phaser.Scene {
  constructor() { super('Story'); }
  init(d) { this.key = d.key; this.next = d.next; this.finished = false; this.lineT = null; this.typer = null; }
  preload() {
    const P = STORY[this.key] || []; const T = RT.tier;
    const slot = storySlot(this.key);
    for (const p of P) {
      if (p === P[0] && slot && this.textures.exists(slot)) continue;
      if (!this.textures.exists(p.img) && p.img !== 'title_bg') this.load.image(p.img, `assets/${T}/img/${p.img}.webp`);
      if (p.char && !this.textures.exists(p.char[0])) this.load.multiatlas(p.char[0], `assets/${T}/chars/${p.char[0]}.json`, `assets/${T}/chars/`);
    }
    Loading.show(this);
  }
  create() {
    setupCam(this); Ctl.clear();
    this.P = STORY[this.key] || [];
    if (RT.noCut || !this.P.length) { this.done(); return; }
    this.i = -1; this.layer = this.add.container(0, 0);
    this.add.rectangle(W / 2, 60, W, 120, 0x000000, 1).setDepth(5); this.add.rectangle(W / 2, H - 60, W, 120, 0x000000, 1).setDepth(5);
    this.sub = txt(this, W / 2, H - 175, '', 46, { wrap: 1500, color: '#f6ead6' }).setDepth(6);
    this.skip = txt(this, W - 40, 60, Touch.enabled() ? 'SKIP ▶▶' : 'SKIP [ESC] ▶▶', 34, { ox: 1, color: '#c9a070' }).setDepth(6).setInteractive({ useHandCursor: true }).on('pointerdown', () => this.done());
    this.input.on('pointerdown', (p) => { if (p.y / RT.rs < H - 150 || p.x / RT.rs < W - 400) this.advance(); });
    Snd.music(this.key === 'ending' ? 'music_menu' : 'music_menu');
    this.advance();
  }
  advance() {
    if (this.lineT) this.lineT.remove();
    const p = this.P[this.i];
    if (p && this.li < p.lines.length - 1) { this.li++; this.showLine(); return; }
    this.i++; if (this.i >= this.P.length) { this.done(); return; }
    this.panel(this.P[this.i]);
  }
  panel(p) {
    const old = this.layer; this.tweens.add({ targets: old, alpha: 0, duration: 400, onComplete: () => old.destroy() });
    const c = this.add.container(0, 0).setAlpha(0); this.layer = c; c.setDepth(1);
    const slot = storySlot(this.key); const useSlot = this.i === 0 && slot && this.textures.exists(slot);
    const img = this.add.image(W / 2 + (p.kb[2] || 0), H / 2 + (p.kb[3] || 0), useSlot ? slot : p.img);
    const base = 1920 / img.width; img.setScale(base * p.kb[0]);
    c.add(img);
    if (p.char && !useSlot) {
      const [k, f, fx, fy] = p.char; const man = M[k];
      if (!this.anims.exists(k + '_idle')) makeAnims(this, k);
      const sp = this.add.sprite(W * fx, H * 0.97, k, f).setOrigin(0.5, man ? man.oy : 1).setScale(RT.ts * 2.2).setFlipX(fx > 0.5);
      c.add(sp);
      this.tweens.add({ targets: sp, x: sp.x + (fx > 0.5 ? -40 : 40), duration: 5000 });
    }
    // comic panel border + grain
    const g = this.add.graphics(); g.lineStyle(14, 0x0a0503, 1); g.strokeRect(40, 130, W - 80, H - 260); c.add(g);
    this.tweens.add({ targets: c, alpha: 1, duration: 450 });
    this.tweens.add({ targets: img, scale: base * p.kb[1], x: W / 2 - (p.kb[2] || 0), y: H / 2 - (p.kb[3] || 0), duration: 6500, ease: 'Sine.easeInOut' });
    if (p.flash) { this.cameras.main.flash(300, 255, 240, 220); Snd.sfx('gun', 1); this.time.delayedCall(250, () => Snd.sfx('gun', 1)); this.time.delayedCall(500, () => Snd.sfx('gun', 1)); }
    this.li = 0; this.showLine();
  }
  showLine() {
    const s = this.P[this.i].lines[this.li]; this.sub.setText(''); let n = 0;
    this.typer && this.typer.remove();
    this.typer = this.time.addEvent({ delay: 22, repeat: s.length - 1, callback: () => { n++; this.sub.setText(s.slice(0, n)); } });
    this.lineT = this.time.delayedCall(800 + s.length * 45, () => this.advance());
  }
  done() { if (this.finished) return; this.finished = true; const n = this.next || { scene: 'Title' }; this.scene.start(n.scene, n.data); }
  update() {
    if (this.finished) return;
    if (Ctl.take('pause') || Ctl.take('back')) { Snd.sfx('ui_back', 0.7); this.done(); return; }
    if (Ctl.take('enter') || Ctl.take('light') || Ctl.take('jump')) this.advance();
  }
}
// ---------- pause ----------
class PauseScene extends Phaser.Scene {
  constructor() { super('Pause'); }
  init(d) { this.chapter = d.chapter; }
  create() {
    setupCam(this); Ctl.clear();
    this.add.rectangle(W / 2, H / 2, W, H, 0x000000, 0.65);
    txt(this, W / 2, 220, 'PAUSED', 130, { font: FONT_T, color: '#ff3b1f' });
    this.menu = makeMenu(this, [
      { label: 'RESUME', go: () => this.resume() },
      { label: 'RESTART CHAPTER', go: () => { this.scene.stop(); this.scene.stop('Game'); this.scene.start('Game', { chapter: this.chapter }); } },
      { label: 'SETTINGS', go: () => { this.scene.sleep(); this.scene.launch('Settings', { from: 'Pause' }); } },
      { label: 'QUIT TO TITLE', go: () => { this.scene.stop('Game'); Snd.stopMusic(); this.scene.start('Title'); } },
    ], W / 2, 430, 115, 64);
    if (!Touch.enabled()) txt(this, W / 2, H - 80, 'J light · K heavy · L shoot · E grab · SHIFT roll · SPACE jump · Q rage · M mute', 30, { color: '#c9a885' });
    this.events.on('wake', () => Ctl.clear());
    if (Snd.cur) Snd.cur.pause();
  }
  resume() { Ctl.clear(); if (Snd.cur) Snd.cur.resume(); this.scene.stop(); this.scene.resume('Game'); }
  update() { this.menu.update(); if (Ctl.take('pause') || Ctl.take('back')) this.resume(); }
}
// ---------- end screens ----------
class GameOverScene extends Phaser.Scene {
  constructor() { super('GameOver'); }
  init(d) { this.chapter = d.chapter || 1; }
  create() {
    setupCam(this); Ctl.clear(); screenBg(this, CHAPTERS[this.chapter].bg && this.textures.exists(CHAPTERS[this.chapter].bg) ? CHAPTERS[this.chapter].bg : 'title_plain', 0.55);
    this.add.rectangle(W / 2, H / 2, W, H, 0x5a0000, 0.35);
    const rain = this.add.particles(0, 0, 'ui', { frame: 'dot', x: { min: -100, max: W + 100 }, y: -20, speedY: { min: 1600, max: 2000 }, speedX: -200, lifespan: 800, frequency: 8, scaleX: 0.06 * RT.ts * 2, scaleY: 0.8 * RT.ts * 2, tint: 0x9aaac0, alpha: 0.4 });
    const h = this.add.sprite(W / 2, H * 0.80, 'hero', M.hero.anims.death.frames[3]).setOrigin(0.5, M.hero.oy).setScale(RT.ts * 1.6);
    txt(this, W / 2, 220, 'RUDRA HAS FALLEN', 120, { font: FONT_T, color: '#ff2a10' });
    txt(this, W / 2, 330, 'The storm is not over. Get up.', 40, { color: '#e8d2b0' });
    this.menu = makeMenu(this, [
      { label: 'RETRY CHAPTER', go: () => this.scene.start('Game', { chapter: this.chapter }) },
      { label: 'CHAPTERS', go: () => this.scene.start('ChapterSelect') },
      { label: 'TITLE', go: () => this.scene.start('Title') },
    ], W / 2, 560, 105, 62);
  }
  update() { this.menu.update(); }
}
class ChapterCompleteScene extends Phaser.Scene {
  constructor() { super('ChapterComplete'); }
  init(d) { this.d = d; }
  create() {
    setupCam(this); Ctl.clear(); const d = this.d, C = CHAPTERS[d.chapter];
    screenBg(this, this.textures.exists(C.bg) ? C.bg : 'title_plain', 0.5);
    const h = this.add.sprite(W * 0.22, H * 0.93, 'hero', 'f0').setOrigin(0.5, M.hero.oy).setScale(RT.ts * 1.9);
    txt(this, W * 0.6, 200, 'CHAPTER ' + d.chapter + ' COMPLETE', 104, { font: FONT_T, color: '#ff3b1f' });
    txt(this, W * 0.6, 300, C.name, 52, { color: '#f3dcb8', ls: 4 });
    const mm = Math.floor(d.time / 60), ss = Math.floor(d.time % 60);
    txt(this, W * 0.6, 420, `SCORE  ${d.score}\nKILLS  ${d.kills}\nTIME  ${mm}:${String(ss).padStart(2, '0')}`, 50, { color: '#ffd9a0', style: { lineSpacing: 16 } });
    this.menu = makeMenu(this, [
      { label: 'NEXT CHAPTER', go: () => this.scene.start('Story', { key: d.chapter + 1, next: { scene: 'Game', data: { chapter: d.chapter + 1 } } }) },
      { label: 'CHAPTERS', go: () => this.scene.start('ChapterSelect') },
      { label: 'TITLE', go: () => this.scene.start('Title') },
    ], W * 0.6, 720, 100, 60);
    Snd.sfx('sting_victory', 0.9); Snd.music('music_menu');
  }
  update() { this.menu.update(); }
}
class VictoryScene extends Phaser.Scene {
  constructor() { super('Victory'); }
  init(d) { this.d = d || {}; }
  create() {
    setupCam(this); Ctl.clear(); screenBg(this, 'title_plain', 0.35);
    const h = this.add.sprite(W * 0.25, H * 0.95, 'hero', 'f0').setOrigin(0.5, M.hero.oy).setScale(RT.ts * 2.2);
    txt(this, W * 0.62, 230, 'VICTORY', 170, { font: FONT_T, color: '#ff2a10' });
    txt(this, W * 0.62, 380, 'Vikram Malhotra is dead.\nThe Syndicate burns.', 52, { color: '#f3dcb8' });
    const total = Object.values(Save.d.best).reduce((a, b) => a + b, 0);
    txt(this, W * 0.62, 520, 'TOTAL BEST SCORE  ' + total, 44, { color: '#ffd9a0' });
    this.menu = makeMenu(this, [
      { label: 'CHAPTERS', go: () => this.scene.start('ChapterSelect') },
      { label: 'TITLE', go: () => this.scene.start('Title') },
    ], W * 0.62, 720, 105, 64);
    Snd.sfx('sting_victory', 1); Snd.music('music_menu');
  }
  update() { this.menu.update(); }
}
