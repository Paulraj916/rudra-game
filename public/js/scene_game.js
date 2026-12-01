'use strict';
// ---------- the chapter scene ----------
class GameScene extends Phaser.Scene {
  constructor() { super('Game'); }
  init(data) { this.chapter = clamp(data.chapter || 1, 1, 6); this.C = CHAPTERS[this.chapter]; }
  preload() {
    const C = this.C, T = RT.tier;
    const need = new Set([...C.enemies, C.boss]);
    for (const k of need) if (!this.textures.exists(k)) this.load.multiatlas(k, `assets/${T}/chars/${k}.json`, `assets/${T}/chars/`);
    for (const k of [C.bg, C.ground]) if (!this.textures.exists(k)) this.load.image(k, `assets/${T}/img/${k}.webp`);
    Loading.show(this);
  }
  create() {
    const C = this.C; this.L = buildLevel(this.chapter);
    // free GPU memory: drop other chapters' textures
    for (let n = 1; n <= 6; n++) if (n !== this.chapter) {
      const O = CHAPTERS[n];
      for (const k of [O.bg, O.ground, O.boss, ...O.enemies]) if (this.textures.exists(k) && ![C.bg, C.ground, C.boss, ...C.enemies].includes(k)) this.textures.remove(k);
    }
    for (const k of [...C.enemies, C.boss]) makeAnims(this, k);
    setupCam(this); this.anims.globalTimeScale = 1; this.tweens.timeScale = 1;
    this.simT = 0; this.frozen = false; this.god = RT.god; this.tokens = new Set(); this.ended = false;
    this.fx = new FX(this);
    this.enemies = []; this.projs = []; this.items = []; this.brk = []; this.pillars = []; this.texts = [];
    this.buildWorld();
    this.hero = new Hero(this, 260, GY);
    this.arenaIdx = 0; this.arena = null; this.boss = null; this.checkpoint = this.L.checkpoints[0];
    const cam = this.cameras.main; cam.scrollX = 0; cam.scrollY = 0;
    this.camX = 0;
    this.scene.launch('HUD', { game: this });
    if (Touch.enabled()) this.scene.launch('Touch'); else Touch.armFirstTouch(this);
    Snd.music(C.music);
    Ctl.clear();
    this.events.once('shutdown', () => this.cleanup());
    this.chapterCard();
    this.stats = { t0: this.time.now, kills: 0 };
    window.RUDRA_SCENE = this;
    log('chapter', this.chapter, 'len', this.L.len);
  }
  cleanup() {
    this.anims.globalTimeScale = 1; this.tweens.timeScale = 1;
    this.scene.stop('HUD'); this.scene.stop('Touch');
    if (window.RUDRA_SCENE === this) window.RUDRA_SCENE = null;
  }
  // ---------- world ----------
  buildWorld() {
    const C = this.C, L = this.L;
    // painted background: mirrored tiling, slow parallax (train: also drifts)
    this.bgs = [];
    for (let i = 0; i < 3; i++) this.bgs.push(this.add.image(0, 0, C.bg).setOrigin(0, 0).setScale(RT.ts).setScrollFactor(0).setDepth(-100));
    this.bgShift = 0;
    // a dark gradient under the horizon to seat the ground
    // ground strips per floor span (top = walking surface)
    const gtex = this.textures.get(C.ground).getSourceImage();
    const gh = 240;
    for (const f of L.floors) {
      const ts = this.add.tileSprite(f[0], GY - 18, f[1] - f[0], gh + 200, C.ground).setOrigin(0, 0).setDepth(4);
      ts.setTileScale(RT.ts * gh / (gtex.height * RT.ts));
      // edge darkening for pits
      const e1 = this.add.rectangle(f[0], GY - 18, 26, gh + 200, 0x000000, 0.45).setOrigin(0, 0).setDepth(4.1);
      const e2 = this.add.rectangle(f[1] - 26, GY - 18, 26, gh + 200, 0x000000, 0.45).setOrigin(0, 0).setDepth(4.1);
    }
    // pits: black void with a red glow at the bottom
    for (let i = 0; i + 1 < L.floors.length; i++) {
      const x0 = L.floors[i][1], x1 = L.floors[i + 1][0];
      const g = this.add.graphics().setDepth(3.9);
      g.fillGradientStyle(0x000000, 0x000000, 0x000000, 0x000000, 0.0, 0.0, 1, 1); g.fillRect(x0, GY - 120, x1 - x0, 120);
      g.fillStyle(0x050202, 1); g.fillRect(x0, GY, x1 - x0, 400);
    }
    // ledges
    for (const p of L.plats) {
      const k = this.chapter === 3 ? 'wall1' : this.chapter === 6 ? 'marble1' : this.chapter === 5 ? 'ghat1' : 'scaff';
      const im = this.add.image((p[0] + p[1]) / 2, p[2] - 10, 'tiles', k).setOrigin(0.5, 0).setDepth(8);
      im.setDisplaySize(p[1] - p[0] + 40, Math.min(300, (p[1] - p[0] + 40) * im.height / im.width));
    }
    // props
    for (const pr of L.props) {
      if (!this.textures.get('tiles').has(pr.k)) continue;
      if (pr.layer === 'back') {
        const im = this.add.image(pr.x, GY + 8, 'tiles', pr.k).setOrigin(0.5, 1).setScale(RT.ts * 0.9).setDepth(2).setTint(0xb8a898);
        if (pr.k === 'hook' || pr.k === 'chainh' || pr.k === 'lantern') im.setOrigin(0.5, 0).setY(0);
      } else {
        const im = this.add.image(pr.x, H + 40, 'tiles', pr.k).setOrigin(0.5, 1).setScale(RT.ts * 1.6).setDepth(950).setTint(0x2a1a14).setScrollFactor(1.25, 1);
        if (pr.k === 'hook' || pr.k === 'chainh' || pr.k === 'lantern' || pr.k === 'chain1') im.setOrigin(0.5, 0).setY(-40);
      }
    }
    for (const b of L.breakables) this.addBreakable(b.k, b.x);
    for (const p of L.pickups) this.addItem(p.k, p.x, p.y);
    // weather (screen space)
    this.weather();
    // boss arena gate posts (visual lock)
    this.gates = [this.add.rectangle(0, 0, 18, H, 0x9a1a10, 0).setOrigin(0.5, 0).setDepth(940), this.add.rectangle(0, 0, 18, H, 0x9a1a10, 0).setOrigin(0.5, 0).setDepth(940)];
  }
  weather() {
    const w = this.C.weather;
    const cfg = {
      embers: { tint: [0xff7a20, 0xffb040], speedY: { min: -120, max: -40 }, speedX: { min: -40, max: 40 }, scale: { start: 0.18, end: 0 }, blend: 'ADD', freq: 70, life: 4000, from: 'bottom' },
      dust: { tint: [0xc8a070, 0xa88050], speedX: { min: -500, max: -260 }, speedY: { min: -20, max: 30 }, scale: { start: 0.6, end: 1.6 }, alpha: 0.18, freq: 50, life: 3500, from: 'right' },
      sparks: { tint: [0xffd080, 0xff9030], speedY: { min: 80, max: 260 }, speedX: { min: -60, max: 60 }, scale: { start: 0.14, end: 0 }, blend: 'ADD', freq: 90, life: 3000, from: 'top' },
      ash: { tint: [0xbfb0a0, 0x807060], speedY: { min: 30, max: 90 }, speedX: { min: -50, max: 20 }, scale: { start: 0.16, end: 0.1 }, alpha: 0.7, freq: 60, life: 9000, from: 'top' },
      rain: { tint: [0x9fb4d0], speedY: { min: 1700, max: 2100 }, speedX: { min: -300, max: -260 }, scaleX: 0.06, scaleY: 0.9, alpha: 0.45, freq: 6, life: 800, from: 'top' },
    }[w];
    if (!cfg) return;
    const zone = cfg.from === 'bottom' ? { x: 0, y: H, w: W, h: 10 } : cfg.from === 'right' ? { x: W, y: 0, w: 10, h: H } : { x: -200, y: -60, w: W + 400, h: 10 };
    const em = this.add.particles(0, 0, 'ui', {
      frame: 'dot', x: { min: zone.x, max: zone.x + zone.w }, y: { min: zone.y, max: zone.y + zone.h },
      speedX: cfg.speedX, speedY: cfg.speedY, lifespan: cfg.life, frequency: cfg.freq, quantity: 1,
      scaleX: cfg.scaleX ? cfg.scaleX * RT.ts * 2 : undefined, scaleY: cfg.scaleY ? cfg.scaleY * RT.ts * 2 : undefined,
      scale: cfg.scaleX ? undefined : { start: cfg.scale.start * RT.ts * 2, end: cfg.scale.end * RT.ts * 2 },
      tint: cfg.tint, alpha: cfg.alpha != null ? { start: cfg.alpha, end: 0 } : { start: 1, end: 0 },
      blendMode: cfg.blend || 'NORMAL', advance: 2000,
    }).setScrollFactor(0).setDepth(960);
    this.weatherEm = em;
  }
  addBreakable(k, x) {
    if (!this.textures.get('tiles').has(k)) return;
    const im = this.add.image(x, GY + 6, 'tiles', k).setOrigin(0.5, 1).setScale(RT.ts).setDepth(15);
    this.brk.push({ im, x, hp: 2, k, w: im.displayWidth * 0.5, h: im.displayHeight });
  }
  addItem(k, x, y) {
    const im = this.add.image(x, y - 40, 'items', k).setScale(RT.ts * 0.9).setDepth(16);
    const glow = this.add.image(x, y - 40, 'ui', 'glow').setScale(RT.ts * 1.6).setDepth(15.9).setBlendMode(Phaser.BlendModes.ADD).setTint(0xffc060).setAlpha(0.5);
    this.items.push({ im, glow, k, x, y: y - 40, t: Math.random() * 6, vy: 0, falling: y < GY - 1 ? false : false });
  }
  dropItem(x, y, k) {
    this.addItem(k, x, GY); const it = this.items[this.items.length - 1]; it.y = y; it.vy = -700; it.fall = true;
  }
  // ---------- geometry queries ----------
  overFloor(x, m) { for (const f of this.L.floors) if (x > f[0] - m && x < f[1] + m) return true; return false; }
  floorAt(x) { for (const f of this.L.floors) if (x >= f[0] && x <= f[1]) return f; return null; }
  pitAt(x) { const F = this.L.floors; for (let i = 0; i + 1 < F.length; i++) if (x > F[i][1] && x < F[i + 1][0]) return [F[i][1], F[i + 1][0]]; return null; }
  groundAt(x, y) {
    if (y != null) for (const p of this.L.plats) if (x > p[0] && x < p[1] && y <= p[2] + 2) return p[2];
    return this.overFloor(x, 0) ? GY : null;
  }
  camL() { return this.cameras.main.scrollX; }
  heroBounds() {
    if (this.arena && !this.arena.done) return [this.arena.x0 + 50, this.arena.x1 - 50];
    return [40, this.L.len - 40];
  }
  takeToken(e) { if (this.tokens.has(e)) return true; if (this.tokens.size >= 2) return false; this.tokens.add(e); return true; }
  dropToken(e) { this.tokens.delete(e); }
  nearestEnemy(h, maxD, front, filt) {
    let best = null, bd = 1e9;
    for (const e of this.enemies) {
      if (e.dead || e.state === 'grabbed' || e.state === 'enter' && e.boss) continue;
      if (filt && !filt(e)) continue;
      const dx = e.x - h.x; if (front && Math.sign(dx) !== h.facing && Math.abs(dx) > 40) continue;
      const d = Math.abs(dx) + Math.abs(e.y - h.y) * 2; if (Math.abs(dx) < maxD && Math.abs(e.y - h.y) < 120 && d < bd) { bd = d; best = e; }
    }
    return best;
  }
  // ---------- combat resolution ----------
  heroStrike(h, a) {
    const r0 = h.x + h.facing * a.r[0], r1 = h.x + h.facing * a.r[1];
    const hb = [Math.min(r0, r1), h.y - a.h[1], Math.max(r0, r1), h.y - a.h[0]];
    let hitAny = false;
    for (const e of this.enemies) {
      if (e.dead || h.hitSet.has(e) || ['grabbed', 'finished', 'intro'].includes(e.state)) continue;
      if (!overlap(hb, e.hurtbox())) continue;
      h.hitSet.add(e); hitAny = true;
      const dmg = Math.round(a.dmg * (1 + (h.combo > 8 ? 0.2 : 0)));
      const ex = e.x - h.facing * e.hw * 0.4, ey = e.y - e.H * 0.6;
      e.damage(dmg, h.facing, a);
      this.fx.blood(ex, ey, h.facing, e.boss ? 0.8 : 1); this.fx.flash(ex, ey, a.knock ? 2 : 1);
      Snd.sfx('hit' + (1 + (Math.random() * 3 | 0)), 0.8); if (a.knock || a.launch) Snd.sfx('bone', 0.7);
      this.fx.stop(a.knock ? 0.09 : 0.055); this.fx.shake(a.knock ? 0.008 : 0.004, 100);
      h.rage = Math.min(100, h.rage + (e.boss ? 3 : 4)); this.addCombo();
    }
    for (const b of this.brk) {
      if (b.dead || h.hitSet.has(b)) continue;
      if (overlap(hb, [b.x - b.w, GY - b.h, b.x + b.w, GY])) { h.hitSet.add(b); this.hitBreakable(b); hitAny = true; }
    }
    return hitAny;
  }
  heroShot(h) {
    let best = null, bd = 1e9; const y = h.y - 245;
    for (const e of this.enemies) {
      if (e.dead || ['grabbed', 'finished', 'intro'].includes(e.state)) continue;
      const dx = (e.x - h.x) * h.facing; if (dx < 0 || dx > 1500) continue;
      const hb = e.hurtbox(); if (y < hb[1] || y > hb[3]) continue;
      if (dx < bd) { bd = dx; best = e; }
    }
    const endX = best ? best.x : h.x + h.facing * 1500;
    const tr = this.add.rectangle(Math.min(h.x + h.facing * 190, endX), y, Math.abs(endX - (h.x + h.facing * 190)), 4, 0xffe0a0, 0.9).setOrigin(0, 0.5).setDepth(700).setBlendMode(Phaser.BlendModes.ADD);
    this.tweens.add({ targets: tr, alpha: 0, duration: 120, onComplete: () => tr.destroy() });
    if (best) {
      best.damage(best.boss ? 22 : 34, h.facing, { kb: 260, stun: 25 });
      this.fx.blood(best.x, y, h.facing, 1); this.fx.flash(best.x, y, 1); Snd.sfx('hit2', 0.8); this.addCombo(); this.fx.stop(0.04);
    }
  }
  rageWave(h, last) {
    const L = this.camL();
    for (const e of this.enemies) {
      if (e.dead || e.state === 'intro' || e.x < L - 50 || e.x > L + W + 50) continue;
      const dir = Math.sign(e.x - h.x) || 1;
      e.damage(e.boss ? 45 : 32, dir, { kb: 420, stun: 50, knock: last, launch: last && !e.boss ? 900 : 0 });
      this.fx.slash(e.x, e.y - e.H * 0.55, dir, 2, 0xff3020); this.fx.blood(e.x, e.y - e.H * 0.55, dir, 1.2); this.addCombo();
    }
    for (const b of this.brk) if (!b.dead && b.x > L && b.x < L + W) this.hitBreakable(b, true);
    this.fx.shake(0.012, 200); this.fx.stop(0.06);
  }
  thrownHits(t) {
    for (const e of this.enemies) {
      if (e === t || e.dead || t.hitList.has(e) || e.state === 'grabbed' || e.state === 'intro') continue;
      if (overlap([t.x - 110, t.y - 280, t.x + 110, t.y], e.hurtbox())) {
        t.hitList.add(e); e.damage(e.boss ? 30 : 34, t.thrownDir, { knock: true, kb: 500, launch: e.boss ? 0 : 600, stun: 40 });
        this.fx.blood(e.x, e.y - 200, t.thrownDir, 1); Snd.sfx('bone', 0.9); this.fx.shake(0.01, 160); this.addCombo();
      }
    }
    for (const b of this.brk) if (!b.dead && Math.abs(b.x - t.x) < b.w + 60 && t.y > GY - b.h) this.hitBreakable(b, true);
  }
  hitBreakable(b, kill) {
    b.hp -= kill ? 9 : 1; this.fx.debris(b.x, GY - b.h * 0.5); Snd.sfx(b.k.startsWith('pot') ? 'bone' : 'hit3', 0.6, 1.3);
    b.im.setTintFill(0xffffff); this.time.delayedCall(60, () => b.im.active && b.im.clearTint());
    if (b.hp <= 0) {
      b.dead = true; b.im.destroy(); this.fx.dust(b.x, GY, true);
      const k = pick(['roti', 'chai', 'ammo', 'rupees', 'coins', 'roti', 'ammo']); this.dropItem(b.x, GY - 80, k);
    }
  }
  addCombo(n = 1) { const h = this.hero; h.combo += n; h.comboT = 2.0; h.score += 10 * n * Math.min(10, h.combo); }
  popText(x, y, s, col = '#ffd27a') {
    const t = txt(this, x, y, s, 64, { font: FONT_T, color: col }).setDepth(990);
    this.tweens.add({ targets: t, y: y - 90, alpha: 0, duration: 900, ease: 'Cubic.easeOut', onComplete: () => t.destroy() });
  }
  // ---------- projectiles ----------
  spawnProj(p) {
    p.life = p.life || 2.5; p.t = 0; p.vy = p.vy || 0;
    if (p.kind === 'bullet') { p.go = this.add.rectangle(p.x, p.y, 70, 7, p.gold ? 0xffd040 : 0xfff0c0).setDepth(700).setBlendMode(Phaser.BlendModes.ADD); p.hb = [30, 14]; }
    else if (p.kind === 'wave') { p.go = this.add.image(p.x, p.y, 'vfx', 'dust4').setOrigin(0.5, 0.9).setScale(RT.ts * 0.7).setDepth(690).setFlipX(p.vx < 0); p.hb = [70, 120]; p.life = 1.4; }
    else if (p.kind === 'firewave') { p.go = this.add.image(p.x, p.y, 'vfx', 'flame0').setOrigin(0.5, 0.95).setScale(RT.ts * 0.9).setDepth(690); p.hb = [60, 170]; p.life = 2.2; }
    else if (p.kind === 'skull') { p.go = this.add.image(p.x, p.y, 'vfx', 'fire0').setScale(RT.ts * 0.6).setDepth(700).setTint(0xff6080).setBlendMode(Phaser.BlendModes.ADD); p.hb = [45, 45]; }
    else { p.go = this.add.image(p.x, p.y, 'items', p.kind === 'grenade' ? 'grenade' : 'molotov').setScale(RT.ts * 0.7).setDepth(700); p.hb = [30, 30]; p.life = 3; }
    this.projs.push(p);
  }
  updateProjs(dt) {
    const h = this.hero;
    for (const p of this.projs) {
      p.t += dt;
      if (p.kind === 'skull') {           // homing
        const tx = h.x, ty = h.y - 210; const ax = Math.sign(tx - p.x) * 900, ay = Math.sign(ty - p.y) * 700;
        p.vx = clamp(p.vx + ax * dt, -650, 650); p.vy = clamp(p.vy + ay * dt, -450, 450);
        if (Math.random() < 0.5) this.fx.fire(p.x, p.y, 1);
      }
      if (p.grav) p.vy += GRAV * dt;
      p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.kind === 'firewave') { p.go.setFrame('flame' + (Math.floor(p.t * 14) % 5)); if (Math.random() < 0.6) this.fx.fire(p.x, p.y - 60, 1); }
      if (p.kind === 'wave' && Math.random() < 0.5) this.fx.dust(p.x, p.y);
      if (p.grav) p.go.setRotation(p.go.rotation + dt * 10);
      p.go.setPosition(p.x, p.y);
      const box = p.kind === 'wave' || p.kind === 'firewave' ? [p.x - p.hb[0], p.y - p.hb[1], p.x + p.hb[0], p.y] : [p.x - p.hb[0], p.y - p.hb[1], p.x + p.hb[0], p.y + p.hb[1]];
      if (p.grav && p.y >= (this.groundAt(p.x) || GY) && p.vy > 0) { this.explode(p.x, GY, p.dmg, 220); p.dead = true; }
      else if (!p.dead && overlap(box, h.hurtbox())) {
        if (h.hurt(p.dmg, Math.sign(p.vx) || 1, p.from)) { p.dead = true; if (p.kind === 'bullet') this.fx.sparks(p.x, p.y, 6); }
        else if (p.kind === 'bullet' && h.state !== 'roll') p.dead = true;
      }
      if (p.t > p.life) p.dead = true;
      if (p.dead) p.go.destroy();
    }
    this.projs = this.projs.filter(p => !p.dead);
  }
  explode(x, y, dmg, rad) {
    this.fx.boom(x, y, 1); Snd.sfx('explosion', 0.9);
    const h = this.hero; if (Math.abs(h.x - x) < rad && h.y > y - rad * 1.4) h.hurt(dmg, Math.sign(h.x - x) || 1, null);
    for (const e of this.enemies) if (!e.boss && !e.dead && Math.abs(e.x - x) < rad) e.damage(30, Math.sign(e.x - x) || 1, { knock: true, launch: 700, kb: 400 });
  }
  spawnPillar(x, dmg, delay) {
    const mark = this.add.ellipse(x, GY + 4, 220, 34, 0xff3010, 0.0).setDepth(7).setBlendMode(Phaser.BlendModes.ADD);
    this.tweens.add({ targets: mark, fillAlpha: 0.7, duration: delay * 1000, yoyo: false });
    this.pillars.push({ x, dmg, t: 0, delay, mark, fired: false });
  }
  updatePillars(dt) {
    const h = this.hero;
    for (const p of this.pillars) {
      p.t += dt;
      if (!p.fired && p.t >= p.delay) {
        p.fired = true; Snd.sfx('fire', 0.8); this.fx.shake(0.006, 120);
        for (let k = 0; k < 3; k++) this.fx.img('flame' + k, p.x + rnd(-40, 40), GY, { s: 1.5, ox: 0.5, oy: 1, dur: 700, grow: 1.2 });
        this.fx.fire(p.x, GY - 40, 26);
        if (Math.abs(h.x - p.x) < 110 && h.y > GY - 500) h.hurt(p.dmg, Math.sign(h.x - p.x) || 1, null);
      }
      if (p.t > p.delay + 0.5) { p.dead = true; p.mark.destroy(); }
    }
    this.pillars = this.pillars.filter(p => !p.dead);
  }
  // ---------- flow ----------
  chapterCard() {
    this.frozen = true;
    this.events.emit('card', { title: 'CHAPTER ' + this.chapter, sub: this.C.name, place: this.C.place });
    this.time.delayedCall(RT.test ? 300 : 2200, () => { this.frozen = false; });
  }
  bossTelegraph(b, a) { this.events.emit('bossAtk', a.name); }
  onBossPhase(b) { this.events.emit('bossPhase', b.phase); }
  startArena(a) {
    this.arena = a; this.waveIdx = 0; this.checkpoint = a.x0 + 200;
    if (a.boss) return this.startBoss(a);
    this.spawnWave();
    this.events.emit('lock', true);
  }
  spawnWave() {
    const a = this.arena, w = a.waves[this.waveIdx];
    w.forEach((t, i) => {
      const fromRight = i % 2 === 0;
      const x = fromRight ? a.x1 + 80 + i * 90 : a.x0 - 80 - i * 90;
      const e = new Enemy(this, t, x, GY, { arena: a });
      e.facing = fromRight ? -1 : 1;
      this.enemies.push(e);
    });
    this.events.emit('wave', this.waveIdx + 1, a.waves.length);
  }
  startBoss(a) {
    const C = this.C;
    const b = new Boss(this, C.boss, a.x1 + 200, GY, a);
    this.enemies.push(b); this.boss = b; this.frozen = true;
    Snd.stopMusic(); Snd.sfx('roar', 0.9);
    this.events.emit('lock', true);
    this.time.delayedCall(RT.test ? 200 : 1300, () => {
      this.events.emit('bossIntro', C.boss);
      this.time.delayedCall(RT.test ? 300 : 2600, () => this.bossGo());
    });
  }
  bossGo() {
    if (!this.boss || this.boss.dead || this.boss.state !== 'intro') return;
    this.events.emit('bossIntroEnd'); this.frozen = false; this.boss.setState('idle'); this.boss.cd = 0.8; Snd.music('music_boss');
  }
  onEnemyKilled(e, fell) {
    this.stats.kills++; this.hero.score += ENEMY[e.type] ? ENEMY[e.type].score : 1000;
    if (!e.boss && Math.random() < 0.3) this.dropItem(e.x, e.y - 100, pick(['roti', 'ammo', 'rupees', 'chai']));
  }
  onBossDead(b) {
    this.events.emit('bossDead');
    this.hero.inv = 99; this.ended = true; Snd.stopMusic();
    this.time.delayedCall(RT.test ? 600 : 3200, () => this.chapterComplete());
  }
  chapterComplete() {
    Save.unlock(this.chapter + 1);
    const best = Save.d.best[this.chapter] || 0; if (this.hero.score > best) { Save.d.best[this.chapter] = this.hero.score; Save.save(); }
    const data = { chapter: this.chapter, score: this.hero.score, kills: this.stats.kills, time: (this.time.now - this.stats.t0) / 1000 };
    if (this.chapter === 6) this.scene.start('Story', { key: 'ending', next: { scene: 'Victory', data } });
    else this.scene.start('Story', { key: 'end' + this.chapter, next: { scene: 'ChapterComplete', data } });
  }
  onHeroFell() {
    const h = this.hero; if (h.state === 'fallen') return;
    h.setState('fallen'); h.vx = 0; h.vy = 0; h.sp.setVisible(false); Snd.sfx('scream', 0.7);
    this.cameras.main.flash(150, 80, 0, 0);
    this.time.delayedCall(700, () => {
      if (!this.sys.isActive() && !this.sys.isPaused()) return;
      h.hp -= 20;
      if (h.hp <= 0) { h.hp = 0; return this.onHeroDead(); }
      h.respawn(this.safeSpot(h.lastSafe));
    });
    log('fell');
  }
  safeSpot(x) {
    const f = this.floorAt(x) || this.floorAt(this.checkpoint) || this.L.floors[0];
    let sx = clamp(x, f[0] + 120, f[1] - 120);
    const [mn, mx] = this.heroBounds(); return clamp(sx, mn + 20, mx - 20);
  }
  onHeroDead() {
    const h = this.hero; h.lives--;
    log('dead lives', h.lives);
    if (h.lives <= 0) { Snd.stopMusic(); Snd.sfx('sting_gameover', 1); this.scene.start('GameOver', { chapter: this.chapter }); return; }
    this.cameras.main.fadeOut(250, 0, 0, 0);
    this.time.delayedCall(300, () => {
      h.hp = h.hpMax; h.ammo = Math.max(h.ammo, 6);
      const x = this.arena && !this.arena.done ? this.safeSpot(this.arena.x0 + 300) : this.safeSpot(Math.max(this.checkpoint, h.lastSafe));
      h.respawn(x); h.setState('air');
      this.cameras.main.fadeIn(250, 0, 0, 0);
    });
  }
  // ---------- main loop ----------
  update(time, delta) {
    const rdt = Math.min(delta / 1000, 1 / 20);
    // pause / mute
    if (Ctl.take('pause') && !this.ended) { this.openPause(); return; }
    if (Ctl.take('mute')) Snd.toggleMute();
    this.pollPad();
    const s = this.fx.tick(rdt); const dt = rdt * s;
    this.simT += dt;
    const h = this.hero;
    h.input();
    if (dt > 0) {
      h.update(dt);
      for (const e of this.enemies) e.update(dt);
      this.enemies = this.enemies.filter(e => { if (e.gone) { this.dropToken(e); e.destroy(); return false; } return true; });
      this.updateProjs(dt); this.updatePillars(dt);
      this.updateItems(dt);
      this.updateArenas();
    }
    this.updateCamera(rdt);
    Ctl.endFrame();
  }
  updateItems(dt) {
    const h = this.hero;
    for (const it of this.items) {
      it.t += dt;
      if (it.fall) { it.vy += GRAV * dt; it.y += it.vy * dt; const gy = (this.groundAt(it.x) != null ? GY : GY + 900) - 40; if (it.y >= gy && it.vy > 0) { it.y = gy; it.vy = 0; it.fall = false; } if (it.y > GY + 600) it.dead = true; }
      const yy = it.y + Math.sin(it.t * 4) * 6; it.im.setPosition(it.x, yy); it.glow.setPosition(it.x, yy).setAlpha(0.35 + 0.2 * Math.sin(it.t * 5));
      if (!it.dead && h.state !== 'dead' && Math.abs(h.x - it.x) < 80 && h.y - 260 < it.y + 40 && h.y + 20 > it.y) {
        it.dead = true; this.collect(it.k, it.x, it.y);
      }
      if (it.dead) { it.im.destroy(); it.glow.destroy(); }
    }
    this.items = this.items.filter(i => !i.dead);
  }
  collect(k, x, y) {
    const h = this.hero; const hp = { roti: 20, chai: 12, medkit: 50 }[k];
    if (hp) { h.hp = Math.min(h.hpMax, h.hp + hp); Snd.sfx('pickup_hp', 0.8); this.popText(x, y - 40, '+' + hp, '#7dff8a'); }
    else if (k === 'ammo') { h.ammo = Math.min(30, h.ammo + 6); Snd.sfx('pickup', 0.8); this.popText(x, y - 40, '+6 AMMO'); }
    else { const v = k === 'rupees' ? 500 : 200; h.score += v; Snd.sfx('pickup', 0.8); this.popText(x, y - 40, '+' + v); }
  }
  updateArenas() {
    const h = this.hero; const A = this.L.arenas;
    if (!this.arena) {
      const a = A[this.arenaIdx];
      if (a && h.x > a.x0 + W * 0.45 && h.state !== 'fallen') this.startArena(a);
    } else if (!this.arena.boss) {
      const alive = this.enemies.filter(e => !e.dead).length;
      if (alive === 0) {
        if (this.waveIdx + 1 < this.arena.waves.length) { this.waveIdx++; this.spawnWave(); }
        else { this.arena.done = true; this.arena = null; this.arenaIdx++; this.events.emit('lock', false); this.events.emit('go'); }
      }
    }
  }
  updateCamera(rdt) {
    const cam = this.cameras.main, h = this.hero;
    let target;
    if (this.arena) target = this.arena.x0;
    else target = clamp(h.x - W * 0.42 + h.facing * 120, 0, this.L.len - W);
    if (this.arena) this.camX = lerp(this.camX, target, 1 - Math.pow(0.0015, rdt));
    else this.camX = lerp(this.camX, target, 1 - Math.pow(0.02, rdt));
    if (!this.arena && this.L.arenas[this.arenaIdx]) this.camX = Math.min(this.camX, this.L.arenas[this.arenaIdx].x0 + 1);
    cam.scrollX = this.camX;
    // background parallax (mirrored tiles)
    const C = this.C; if (C.train) this.bgShift += rdt * 260;
    const o = this.camX * 0.25 + this.bgShift; const k0 = Math.floor(o / W);
    for (let i = 0; i < 3; i++) { const k = k0 + i; this.bgs[i].setX((k * W - o)).setFlipX(k % 2 !== 0); }
    // arena gate visuals
    const lock = this.arena && !this.arena.done;
    this.gates[0].setPosition(this.arena ? this.arena.x0 + 30 : -999, 0).setFillStyle(0x9a1a10, lock ? 0.35 + 0.15 * Math.sin(this.time.now / 150) : 0);
    this.gates[1].setPosition(this.arena ? this.arena.x1 - 30 : -999, 0).setFillStyle(0x9a1a10, lock ? 0.35 + 0.15 * Math.sin(this.time.now / 150) : 0);
  }
  openPause() {
    if (this.scene.isPaused()) return;
    Ctl.clear(); this.scene.pause(); this.scene.launch('Pause', { chapter: this.chapter }); Snd.sfx('ui_back', 0.7);
  }
  pollPad() {
    const gp = this.input.gamepad; if (!gp || !gp.total) return;
    const p = gp.getPad(0); if (!p) return;
    const prev = this._pad || {}; const cur = {};
    const ax = p.axes.length ? p.axes[0].getValue() : 0;
    cur.left = p.left || ax < -0.4; cur.right = p.right || ax > 0.4; cur.down = p.down || (p.axes.length > 1 && p.axes[1].getValue() > 0.6);
    cur.jump = p.A; cur.light = p.X; cur.heavy = p.Y; cur.dodge = p.B; cur.shoot = p.R1 || p.R2 > 0.5; cur.grab = p.L1; cur.rage = p.L2 > 0.5;
    const st = p.buttons[9] && p.buttons[9].pressed;
    for (const k in cur) { Ctl.padHeld[k] = !!cur[k]; if (cur[k] && !prev[k]) Ctl.press(k); }
    if (st && !prev.start) Ctl.press('pause'); cur.start = st;
    this._pad = cur;
  }
}
