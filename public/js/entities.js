'use strict';
// ---------- shared physics + fighters ----------
const GY = 900;            // ground top (walking surface) in world units
const GRAV = 2800;
const M = {};              // sprite manifest (assets/sprites.json), filled in preload

function makeAnims(scene, key) {
  const man = M[key]; if (!man) return;
  for (const [a, d] of Object.entries(man.anims)) {
    const k = key + '_' + a;
    if (scene.anims.exists(k)) continue;
    scene.anims.create({ key: k, frames: d.frames.map(f => ({ key, frame: f })), frameRate: d.fps, repeat: d.loop ? -1 : 0 });
  }
}

function stepBody(sc, b, dt) {
  const wasY = b.y;
  if (!b.noGrav) { b.vy += GRAV * dt * (b.gmul || 1); if (b.vy > 2600) b.vy = 2600; }
  b.x += b.vx * dt; b.y += b.vy * dt;
  b.onGround = false;
  if (b.dropT > 0) b.dropT -= dt;
  if (b.vy >= 0) {
    if (wasY <= GY + 3 && b.y >= GY && sc.overFloor(b.x, 22)) { b.y = GY; b.vy = 0; b.onGround = true; b.plat = null; }
    else if (!(b.dropT > 0)) {
      for (const p of sc.L.plats) {
        if (b.x > p[0] + 8 && b.x < p[1] - 8 && wasY <= p[2] + 3 && b.y >= p[2]) { b.y = p[2]; b.vy = 0; b.onGround = true; b.plat = p; break; }
      }
    }
  }
  // inside a pit: the pit walls stop sideways motion
  if (b.y > GY + 6) { const pit = sc.pitAt(b.x); if (pit) b.x = clamp(b.x, pit[0] + 20, pit[1] - 20); }
}

// ---------- base fighter ----------
class Fighter {
  constructor(sc, key, x, y) {
    this.sc = sc; this.key = key; this.man = M[key];
    this.sp = sc.add.sprite(x, y, key, this.man.anims.idle.frames[0]).setOrigin(0.5, this.man.oy).setScale(RT.ts);
    this.x = x; this.y = y; this.vx = 0; this.vy = 0; this.facing = -1; this.onGround = false; this.dropT = 0;
    this.H = this.man.H; this.hw = Math.round(this.H * 0.2);
    this.state = 'idle'; this.st = 0; this.dead = false; this.inv = 0; this.hitFlash = 0; this.curAnim = '';
    this.shadow = sc.add.ellipse(x, GY, this.H * 0.55, 26, 0x000000, 0.35).setDepth(6);
  }
  play(a, force = false) {
    const k = this.key + '_' + a;
    if (!force && this.curAnim === k) return;
    this.curAnim = k; this.sp.play(k);
  }
  animIdx() { const c = this.sp.anims.currentFrame; return c ? c.index - 1 : 0; }    // 0-based frame index
  animDone() { return !this.sp.anims.isPlaying; }
  face(dir) { if (dir) this.facing = dir > 0 ? 1 : -1; }
  hurtbox() { return [this.x - this.hw, this.y - this.H * 0.92, this.x + this.hw, this.y]; }
  sync() {
    this.sp.setPosition(this.x, this.y);
    this.sp.setFlipX(this.facing < 0);          // every atlas frame faces RIGHT
    this.sp.setDepth(20 + this.y * 0.01 + (this.depthBias || 0));
    const gy = this.sc.groundAt(this.x, this.y);
    if (gy != null && !this.hidden) {
      const h = Math.max(0, gy - this.y); const s = clamp(1 - h / 600, 0.3, 1);
      this.shadow.setVisible(true).setPosition(this.x, gy + 4).setScale(s).setAlpha(0.35 * s);
    } else this.shadow.setVisible(false);
    if (this.hitFlash > 0) { this.hitFlash -= 1; this.sp.setTintFill(0xffffff); if (this.hitFlash <= 0) this.sp.clearTint(); }
  }
  destroy() { this.sp.destroy(); this.shadow.destroy(); }
}
function overlap(a, b) { return a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1]; }

// ---------- hero ----------
const HATK = {
  atk1:  { anim: 'atk1', dur: 0.26, hit: [0.07, 0.18], r: [-10, 282], h: [38, 338], dmg: 11, kb: 200, stun: 12, sfx: 'slash1', next: 'atk2', vfx: 0 },
  atk2:  { anim: 'atk2', dur: 0.28, hit: [0.07, 0.19], r: [-10, 294], h: [38, 338], dmg: 13, kb: 230, stun: 14, sfx: 'slash2', next: 'atk3', vfx: 1 },
  atk3:  { anim: 'atk3', dur: 0.40, hit: [0.09, 0.24], r: [-10, 318], h: [25, 350], dmg: 19, kb: 560, stun: 22, sfx: 'slash3', knock: true, vfx: 2 },
  heavy: { anim: 'heavy', dur: 0.52, hit: [0.20, 0.34], r: [0, 282], h: [0, 375], dmg: 25, kb: 320, launch: 1150, stun: 34, sfx: 'hit3', knock: true, vfx: 2, claw: true },
  air:   { anim: 'air', dur: 0.34, hit: [0.03, 0.26], r: [-10, 258], h: [-50, 375], dmg: 13, kb: 260, stun: 12, sfx: 'slash2', vfx: 1, airOk: true },
  slam:  { anim: 'heavy', dur: 0.50, hit: [0.0, 0.5], r: [-120, 264], h: [-75, 400], dmg: 22, kb: 480, stun: 30, sfx: 'hit3', knock: true, vfx: 2, airOk: true },
};
const HANIM_DUR = { atk1: 260, atk2: 280, atk3: 400, heavy: 520, shoot: 300, roll: 450, hurt: 300, death: 1100, land: 120, lift: 500, grab: 500 };

class Hero extends Fighter {
  constructor(sc, x, y) {
    super(sc, 'hero', x, y);
    this.facing = 1; this.depthBias = 0.5;
    this.hpMax = 100; this.hp = 100; this.rage = 0; this.ammo = 12; this.lives = 3;
    this.buf = {}; this.combo = 0; this.comboT = 0; this.score = 0; this.lastSafe = x; this.cool = {};
    for (const [a, d] of Object.entries(HANIM_DUR)) {
      const k = 'hero_' + a; const man = M.hero.anims[a]; if (!man) continue;
      if (sc.anims.exists(k)) sc.anims.remove(k);
      sc.anims.create({ key: k, frames: man.frames.map(f => ({ key: 'hero', frame: f })), duration: d, repeat: man.loop ? -1 : 0 });
    }
    this.hw = 68;
  }
  get busy() { return !['idle', 'move', 'air'].includes(this.state); }
  setState(s) { if (this.state === 'grab' && s !== 'grab') this.pairHide(); this.state = s; this.st = 0; this.hitSet = new Set(); }
  sync() { super.sync(); this.syncPair(); }
  input() {
    const sc = this.sc; const C = Ctl;
    const now = sc.simT;
    for (const k of ['jump', 'light', 'heavy', 'shoot', 'dodge', 'grab', 'rage']) if (C.was(k)) this.buf[k] = now;
    if (C.was('jumpUp')) this.buf.jump = now;
    this.inAx = sc.frozen ? 0 : C.axis();
    this.inDown = !sc.frozen && C.isDown('down');
  }
  want(k, win = 0.18) { const t = this.buf[k]; if (t != null && this.sc.simT - t <= win) { delete this.buf[k]; return true; } return false; }
  update(dt) {
    const sc = this.sc; this.st += dt;
    if (this.inv > 0) this.inv -= dt;
    if (this.comboT > 0) { this.comboT -= dt; if (this.comboT <= 0) this.combo = 0; }
    if (sc.frozen && !['dead', 'fallen'].includes(this.state)) { this.buf = {}; if (this.onGround) { this.vx = 0; if (!this.busy) this.play('idle'); } }
    const ax = this.inAx || 0;
    switch (this.state) {
      case 'idle': case 'move': case 'air': this.updMove(dt, ax); break;
      case 'attack': this.updAttack(dt, ax); break;
      case 'shoot': this.vx *= 0.8; if (this.st > 0.3) this.setState('idle'); break;
      case 'roll':
        this.vx = this.facing * (this.st < 0.36 ? 950 : 300);
        if (this.st > 0.45) this.setState('idle'); break;
      case 'hurt': this.vx *= 0.88; if (this.st > 0.32 && this.onGround) this.setState('idle'); break;
      case 'grab': this.updGrab(dt); break;
      case 'throw': this.vx = 0; if (this.st > 0.32) this.setState('idle'); break;
      case 'finisher': this.vx = 0; this.updFinisher(dt); break;
      case 'rage': this.vx = 0; this.updRage(dt); break;
      case 'dead': this.vx *= 0.9; if (this.st > 1.6 && !this.reported) { this.reported = true; sc.onHeroDead(); } break;
      case 'fallen': break;
    }
    if (this.state !== 'fallen') {
      stepBody(sc, this, dt);
      const [mn, mx] = sc.heroBounds(); if (this.x < mn) { this.x = mn; } if (this.x > mx) { this.x = mx; }
    }
    if (this.onGround && !this.plat && sc.overFloor(this.x, -90)) this.lastSafe = this.x;
    if (this.y > GY + 520 && this.state !== 'fallen' && this.state !== 'dead') sc.onHeroFell();
    if (this.inv > 0 && this.inv < 5 && !['dead', 'rage', 'finisher'].includes(this.state)) this.sp.setAlpha(Math.floor(this.inv * 16) % 2 ? 0.45 : 1); else this.sp.setAlpha(1);
    this.sync();
  }
  updMove(dt, ax) {
    const sc = this.sc; const ground = this.onGround;
    const sp = 540;
    if (ax) { this.face(ax); this.vx = lerp(this.vx, ax * sp, ground ? 0.35 : 0.12); }
    else this.vx = lerp(this.vx, 0, ground ? 0.4 : 0.05);
    if (ground) {
      if (this.wasAir) { this.wasAir = false; Snd.sfx('land', 0.6); sc.fx.dust(this.x, this.y); }
      if (this.want('jump')) {
        if (this.inDown && this.plat) { this.dropT = 0.25; this.y += 4; }
        else { this.vy = -1420; this.onGround = false; Snd.sfx('jump', 0.6); sc.fx.dust(this.x, this.y); }
      }
    } else this.wasAir = true;
    // actions
    if (this.want('rage') && this.rage >= 100) return this.startRage();
    if (this.want('grab')) { if (this.tryFinisher() || this.tryGrab()) return; }
    if (this.want('dodge') && ground && !(this.cool.roll > sc.simT)) { this.cool.roll = sc.simT + 0.55; if (ax) this.face(ax); Snd.sfx('roll', 0.7); this.inv = Math.max(this.inv, 0.42); this.setState('roll'); this.play('roll', true); return; }
    if (this.want('shoot')) return this.shoot();
    if (this.want('heavy')) {
      if (ground && this.tryFinisher()) return;
      return this.attack(ground ? 'heavy' : 'slam');
    }
    if (this.want('light')) {
      if (ground && this.tryFinisher(true)) return;
      return this.attack(ground ? 'atk1' : 'air');
    }
    if (ground) this.play(Math.abs(this.vx) > 60 ? 'run' : 'idle');
    else this.play(this.vy < -350 ? 'jump' : this.vy < 250 ? 'tuck' : 'fall');
    this.state = ground ? (Math.abs(this.vx) > 60 ? 'move' : 'idle') : 'air';
  }
  attack(name) {
    const a = HATK[name]; this.setState('attack'); this.atk = a; this.atkName = name; this.chain = false;
    this.play(a.anim, true); Snd.sfx(a.claw ? 'whip' : 'slash' + (1 + (Math.random() * 3 | 0)), 0.55, a.claw ? 0.8 : 1);
    if (name === 'slam') { this.vy = Math.max(this.vy, 900); }
    if (name === 'heavy') this.vx = this.facing * 160;
    else if (name.startsWith('atk')) this.vx = this.facing * 120;
  }
  updAttack(dt, ax) {
    const a = this.atk; const sc = this.sc;
    if (this.onGround) this.vx *= 0.82;
    if (this.st >= a.hit[0] && this.st <= a.hit[1]) {
      if (!this.slashed) { this.slashed = true; sc.fx.slash(this.x, this.y - 210, this.facing, a.vfx, a.claw ? 0xffd0a0 : null); }
      sc.heroStrike(this, a);
    }
    if (a.next && this.st > a.hit[0] && this.want('light', 0.3)) this.chain = true;
    if (this.atkName === 'slam' && this.onGround && !this.slamLanded) { this.slamLanded = true; sc.fx.dust(this.x, this.y, true); sc.fx.shake(0.008, 160); sc.heroStrike(this, Object.assign({}, a, { r: [-200, 260] })); }
    if (this.st >= a.dur || (this.atkName === 'air' && this.onGround) || (this.atkName === 'slam' && this.onGround && this.st > 0.18)) {
      this.slashed = false; this.slamLanded = false;
      if (this.chain && a.next && this.onGround) { if (ax) this.face(ax); this.attack(a.next); }
      else this.setState(this.onGround ? 'idle' : 'air');
    }
  }
  shoot() {
    const sc = this.sc; this.setState('shoot'); this.play('shoot', true);
    if (this.ammo <= 0) { Snd.sfx('empty', 0.8); return; }
    this.ammo--; Snd.sfx('gun', 0.8); sc.fx.muzzle(this.x + this.facing * 185, this.y - 245, this.facing); sc.fx.shake(0.004, 80);
    sc.heroShot(this);
  }
  // ---- grab & throw: Rudra + victim play as ONE combined sprite from the victim's atlas (p0-p5, pt) ----
  tryGrab() {
    const sc = this.sc;
    if (!this.onGround) return false;
    const e = sc.nearestEnemy(this, 235, true, x => !x.boss || x.grabbable());
    if (!e || e.state === 'thrown' || e.state === 'down' || !e.onGround) return false;
    this.face(e.x - this.x); this.victim = e; e.grabbed(this);
    this.setState('grab'); this.punches = 0; this.gStep = 'grab'; this.gT = 0;
    Snd.sfx('grab', 0.9); Snd.sfx('grunt_hero', 0.6);
    if (!this.pairShow(e, 'pgrab')) this.play('grab', true);
    return true;
  }
  pairShow(e, a) {
    const sc = this.sc, man = M[e.key];
    if (!man || !man.anims[a]) { this.pairHide(); return false; }
    makeAnims(sc, e.key);
    if (!this.pair) this.pair = sc.add.sprite(this.x, this.y, e.key, man.anims[a].frames[0]).setScale(RT.ts);
    else this.pair.setTexture(e.key, man.anims[a].frames[0]);
    this.pair.setOrigin(0.5, man.oy).setVisible(true).play(e.key + '_' + a);
    this.pairAnim = a; this.sp.setVisible(false); this.syncPair();
    return true;
  }
  pairHide() { if (this.pair) this.pair.setVisible(false); this.pairAnim = null; if (this.state !== 'fallen') this.sp.setVisible(true); }
  syncPair() {
    const p = this.pair; if (!p || !p.visible) return;
    p.setPosition(this.x, this.y).setFlipX(this.facing < 0).setDepth(this.sp.depth);      // pair frames face RIGHT like every atlas frame
    if (this.hitFlash > 0) p.setTintFill(0xffffff); else p.clearTint();
  }
  updGrab(dt) {
    const e = this.victim, sc = this.sc; this.vx = 0; this.gT += dt;
    if (this.gStep === 'release') { if (this.gT > 0.3) { this.setState('idle'); this.play('idle', true); } return; }
    if (!e || e.dead) { this.victim = null; this.setState('idle'); return; }
    if (this.gStep === 'grab' || this.gStep === 'hold') {
      if (this.pairAnim === 'pgrab' && !this.pair.anims.isPlaying) { this.pairShow(e, 'phold'); this.gStep = 'hold'; }
      if (this.want('light') && this.punches < 3) {
        this.punches++; Snd.sfx('hit' + (1 + this.punches % 3), 0.8); sc.fx.blood(this.x + this.facing * 120, this.y - 230, this.facing, 0.5); sc.fx.stop(0.05);
        e.hp = e.boss ? Math.max(1, e.hp - 7) : e.hp - 7; sc.addCombo();
      }
      const thr = this.want('grab') || this.want('heavy') || this.st > 1.7 || (this.punches >= 3 && this.st > 0.9) || e.hp <= 0;
      if (thr && this.st > 0.15) {
        if (this.inAx) this.face(this.inAx);
        this.gStep = 'lift'; this.gT = 0; Snd.sfx('grunt_hero2', 0.7);
        if (!this.pairShow(e, 'plift')) this.play('lift', true);
      }
    } else if (this.gStep === 'lift') {
      if ((this.pair && this.pairAnim === 'plift' && !this.pair.anims.isPlaying) || this.gT > 0.42) {
        this.gStep = 'release'; this.gT = 0;
        if (!this.pairShow(e, 'pthrow')) this.play('throw', true);
        Snd.sfx('throw', 1); sc.fx.dust(this.x + this.facing * 70, this.y); sc.fx.shake(0.006, 110);
        e.thrown(this, this.facing); this.victim = null;
      }
    }
  }
  tryFinisher(lightOnly) {
    const e = this.sc.nearestEnemy(this, 300, true, x => x.state === 'stunned');
    if (!e) return false;
    if (lightOnly && Math.abs(e.x - this.x) > 250) return false;
    this.face(e.x - this.x); this.fin = e; e.finished(this);
    this.setState('finisher'); this.play('atk3', true); this.finStep = 0;
    this.sc.fx.slowmo(0.9, 0.28); Snd.sfx('heartbeat', 0.8); Snd.sfx('slash3', 0.9, 0.85);
    this.inv = Math.max(this.inv, 1.2);
    return true;
  }
  updFinisher(dt) {
    const e = this.fin; const sc = this.sc;
    if (this.finStep === 0 && this.st > 0.16) { this.finStep = 1; sc.fx.slash(this.x, this.y - 210, this.facing, 2); sc.fx.blood(e.x, e.y - 210, this.facing, 1.2); sc.fx.stop(0.08); Snd.sfx('hit2'); }
    if (this.finStep === 1 && this.st > 0.32) { this.finStep = 2; this.play('heavy', true); Snd.sfx('whip', 0.9, 0.7); }
    if (this.finStep === 2 && this.st > 0.52) {
      this.finStep = 3; Snd.sfx('finisher', 1); Snd.sfx('bone', 1); sc.fx.burst(e.x, e.y - 210, this.facing); sc.fx.shake(0.016, 260); sc.fx.stop(0.12);
      sc.cameras.main.flash(120, 140, 10, 10);
      e.die(this.facing, true); this.score += 300; this.rage = Math.min(100, this.rage + 22); sc.addCombo(3); sc.popText(e.x, e.y - 330, 'BRUTAL!', '#ff3b1f');
    }
    if (this.st > 0.85) this.setState('idle');
  }
  startRage() {
    const sc = this.sc; this.rage = 0; this.setState('rage'); this.play('atk3', true); this.inv = 2.0; this.rageStep = 0;
    Snd.sfx('rage', 1); Snd.sfx('roar', 0.7, 1.3); sc.fx.slowmo(1.3, 0.35); sc.cameras.main.flash(200, 200, 20, 10);
    if (!this.aura) this.aura = sc.add.image(this.x, this.y, 'ui', 'glow').setBlendMode(Phaser.BlendModes.ADD).setTint(0xff2a10);
    this.aura.setVisible(true).setScale(RT.ts * 4).setAlpha(0.5);
  }
  updRage(dt) {
    const sc = this.sc;
    this.aura.setPosition(this.x, this.y - 150).setDepth(this.sp.depth - 0.01).setAlpha(0.35 + 0.15 * Math.sin(this.st * 30));
    this.sp.setTint(Math.floor(this.st * 12) % 2 ? 0xffb0a0 : 0xffffff);
    const steps = [0.1, 0.35, 0.6, 0.85];
    if (this.rageStep < steps.length && this.st > steps[this.rageStep]) {
      this.rageStep++; this.facing *= -1; this.play(this.rageStep % 2 ? 'heavy' : 'atk3', true);
      Snd.sfx('slash3', 0.9); sc.fx.slash(this.x, this.y - 210, this.facing, 2); sc.fx.slash(this.x, this.y - 120, -this.facing, 1, 0xff4020);
      sc.rageWave(this, this.rageStep === steps.length);
    }
    if (this.st > 1.15) { this.aura.setVisible(false); this.sp.clearTint(); this.setState('idle'); }
  }
  hurt(dmg, dir, src) {
    if (this.inv > 0 || this.state === 'dead' || this.state === 'fallen' || this.sc.god) return false;
    if (this.state === 'grab') { if (this.victim) this.victim.thrown(this, this.facing, true); this.victim = null; this.pairHide(); }
    this.hp -= dmg; this.rage = Math.min(100, this.rage + dmg * 0.5); this.hitFlash = 3; this.combo = 0;
    this.sc.fx.blood(this.x, this.y - 210, dir, 0.7); Snd.sfx(Math.random() < 0.5 ? 'grunt_hero' : 'grunt_hero2', 0.8); Snd.sfx('hit1', 0.7);
    this.sc.fx.shake(0.007, 140); this.sc.fx.stop(0.05);
    if (this.hp <= 0) { this.hp = 0; this.setState('dead'); this.play('death', true); this.vx = dir * 200; this.vy = -400; Snd.sfx('scream', 0.8); this.sc.fx.slowmo(0.8, 0.35); return true; }
    this.vx = dir * 380; this.vy = this.onGround ? -200 : this.vy; this.face(-dir);
    this.setState('hurt'); this.play('hurt', true); this.inv = 0.7;
    return true;
  }
  respawn(x) {
    this.x = x; this.y = GY - 420; this.vx = 0; this.vy = 0; this.inv = 2.2; this.reported = false; this.victim = null; this.fin = null;
    this.setState('air'); this.pairHide(); this.play('fall', true); this.sp.setVisible(true);
    if (this.aura) this.aura.setVisible(false);
  }
}

// ---------- regular enemy ----------
let ENEMY_ID = 0;
class Enemy extends Fighter {
  constructor(sc, type, x, y, opts = {}) {
    super(sc, type, x, y);
    this.type = type; this.id = ++ENEMY_ID; this.d = Object.assign({}, ENEMY[type]);
    const hpMul = 1 + (sc.chapter - 1) * 0.12;
    this.hpMax = Math.round(this.d.hp * hpMul); this.hp = this.hpMax;
    this.speed = this.d.speed * rnd(0.9, 1.1); this.cd = rnd(0.6, 1.4); this.stun = 0; this.stunT = 0;
    this.facing = x > sc.hero.x ? -1 : 1;
    this.state = 'enter'; this.enterT = opts.enter || 0; this.arena = opts.arena || null;
    this.prefD = this.d.ranged ? rnd(480, 700) : this.d.range * rnd(0.6, 0.85);
    this.play('walk');
  }
  setState(s) { this.state = s; this.st = 0; this.didHit = false; }
  bounds() {
    if (this.arena) return [this.arena.x0 + 60, this.arena.x1 - 60];
    const f = this.sc.floorAt(this.x) || [this.x - 300, this.x + 300]; return [f[0] + 50, f[1] - 50];
  }
  update(dt) {
    const sc = this.sc, h = sc.hero; this.st += dt;
    if (this.inv > 0) this.inv -= dt;
    const dx = h.x - this.x, adx = Math.abs(dx);
    const heroOk = !['dead', 'fallen'].includes(h.state) && !sc.frozen;
    switch (this.state) {
      case 'enter': {
        // walk into the arena from off-screen, facing the way we move
        const tx = clamp(this.x, sc.camL() + 160, sc.camL() + W - 160);
        const d = tx - this.x;
        if (Math.abs(d) < 20 || this.st > 3) this.setState('idle');
        else { this.vx = Math.sign(d) * this.speed; this.face(this.vx); this.play('walk'); }
        break;
      }
      case 'idle': case 'walk': {
        this.cd -= dt;
        if (!heroOk) { this.vx = 0; this.play('idle'); break; }
        const want = this.d.ranged ? this.prefD : this.prefD;
        let mv = 0;
        if (this.d.ranged) {
          if (adx > want + 120) mv = Math.sign(dx);
          else if (adx < want - 220 && this.st > 0.4) mv = -Math.sign(dx);      // back off: turn and walk away
        } else if (adx > want) mv = Math.sign(dx);
        // spacing from other enemies
        for (const o of sc.enemies) if (o !== this && !o.dead && Math.abs(o.x - this.x) < 90 && o.state !== 'grabbed') { const s = Math.sign(this.x - o.x) || (this.id % 2 ? 1 : -1); if (!mv) this.x += s * 60 * dt; }
        const [mn, mx] = this.bounds();
        if ((mv < 0 && this.x <= mn) || (mv > 0 && this.x >= mx)) mv = 0;
        if (mv) {
          this.vx = mv * this.speed * (mv === -Math.sign(dx) ? 0.7 : 1);
          this.face(this.vx); this.play('walk'); this.state = 'walk';
        } else {
          this.vx = 0; this.face(dx); this.play('idle'); this.state = 'idle';
          const inRange = adx <= this.d.range && Math.abs(h.y - this.y) < 200;
          if (inRange && this.cd <= 0 && (this.d.ranged || sc.takeToken(this))) this.startAttack();
        }
        break;
      }
      case 'attack': this.updAttack(dt); break;
      case 'hurt':
        this.vx *= 0.86;
        if (this.knock && this.has('kfly')) {          // knockdown: airborne tumble -> land -> lie -> get up
          if (!this.onGround) this.play('kfly');
          else if (this.st > 0.1) { this.knock = false; this.goDown(false); }
          break;
        }
        if (this.st > (this.knock ? 0.7 : 0.38) && this.onGround) { this.knock = false; this.setState(this.stun >= 100 ? 'stunned' : 'idle'); if (this.state === 'stunned') this.enterStun(); }
        break;
      case 'down':
        this.vx *= 0.82;
        if (this.st > 0.16 && this.curAnim === this.key + '_kland') this.play('klie');
        if (this.st > this.downT) { this.inv = 0.25; this.setState(this.stun >= 100 ? 'stunned' : 'idle'); if (this.state === 'stunned') this.enterStun(); }
        break;
      case 'stunned':
        this.vx = 0; this.stunT -= dt;
        if (this.stars) this.stars.setPosition(this.x, this.y - this.H - 10).setRotation(this.st * 4);
        if (this.stunT <= 0) { this.stun = 0; this.clearStars(); this.setState('idle'); }
        break;
      case 'grabbed': this.vx = 0; this.vy = 0; if (this.holder) { this.x = this.holder.x + this.holder.facing * 90; this.y = this.holder.y; } break;
      case 'thrown':
        if (!this.has('kfly')) this.sp.setRotation(this.sp.rotation + dt * 9 * this.thrownDir);
        sc.thrownHits(this);
        if (this.onGround && this.st > 0.15) {
          this.sp.setRotation(0); this.slamFx(); this.landed = true;
          this.damage(26, -this.thrownDir, { knock: true, noAnim: true });
          if (!this.dead) { if (this.has('kland')) this.goDown(true); else { this.setState('hurt'); this.knock = true; this.play('hurt', true); } }
          this.landed = false;
        }
        break;
      case 'finished': this.vx = 0; break;
      case 'dead':
        this.vx *= 0.9;
        if (this.st > 2.4) { this.sp.setAlpha(Math.max(0, 1 - (this.st - 2.4) * 2)); if (this.st > 2.9) this.gone = true; }
        break;
    }
    if (this.state !== 'grabbed') {
      stepBody(sc, this, dt);
      if (this.state !== 'thrown' && this.state !== 'dead' && this.state !== 'enter') { const [mn, mx] = this.bounds(); this.x = clamp(this.x, mn - 40, mx + 40); }
    }
    if (this.y > GY + 600 && !this.gone) { this.dead = true; this.gone = true; sc.onEnemyKilled(this, true); }
    this.sync();
  }
  startAttack() {
    const h = this.sc.hero; this.face(h.x - this.x); this.setState('attack'); this.play('attack', true); this.vx = 0;
    this.sp.setTint(0xff9a8a); this.sc.time.delayedCall(90, () => { if (this.sp.active && this.state === 'attack') this.sp.clearTint(); });
  }
  updAttack(dt) {
    const sc = this.sc, h = sc.hero, d = this.d; const i = this.animIdx();
    if (d.active.includes(i) && !this.didHit) {
      this.didHit = true;
      if (d.ranged) {
        Snd.sfx(d.sfx, 0.7); sc.fx.muzzle(this.x + this.facing * 185, this.y - this.H * 0.62, this.facing);
        sc.spawnProj({ kind: 'bullet', x: this.x + this.facing * 185, y: this.y - this.H * 0.62, vx: this.facing * 1500, dmg: d.dmg, from: this });
      } else {
        Snd.sfx(d.sfx, 0.6);
        const hb = this.facing > 0 ? [this.x, this.y - 350, this.x + d.range + 30, this.y - 20] : [this.x - d.range - 30, this.y - 350, this.x, this.y - 20];
        if (overlap(hb, h.hurtbox())) h.hurt(d.dmg, this.facing, this);
      }
    }
    if (this.animDone()) { this.cd = d.cd * rnd(0.8, 1.3) / (1 + (sc.chapter - 1) * 0.05); this.sc.dropToken(this); this.setState('idle'); }
  }
  damage(dmg, dir, a = {}) {
    if (this.dead) return;
    this.hp -= dmg; this.hitFlash = 2;
    if (this.state === 'attack') this.sc.dropToken(this);
    if (this.hp <= 0) { this.die(dir); return; }
    if (this.state === 'stunned' || this.state === 'grabbed') return;
    this.stun += (a.stun || 10) * this.d.stagger;
    if (this.stun >= 100 && !a.knock && !a.launch) { this.enterStun(); return; }
    if (!a.noAnim) {
      this.face(-dir); this.vx = dir * (a.kb || 200) * this.d.stagger + dir * 40;
      if (a.launch) { this.vy = -a.launch * (this.d.stagger < 1 ? 0.6 : 1); this.knock = true; }
      if (a.knock) this.knock = true;
      this.setState('hurt'); this.play('hurt', true);
    }
  }
  enterStun() {
    this.setState('stunned'); this.play('stun', true); this.stunT = 3.2; this.vx = 0;
    if (!this.stars) this.stars = this.sc.add.image(this.x, this.y - this.H, 'vfx', 'flash0').setScale(RT.ts * 0.35).setTint(0xffe080).setDepth(900).setBlendMode(Phaser.BlendModes.ADD);
    this.stars.setVisible(true);
  }
  clearStars() { if (this.stars) this.stars.setVisible(false); }
  has(a) { return !!(this.man.anims[a]); }
  goDown(hard) {             // land + lie on the ground (new knockdown frames), then get up
    this.setState('down'); this.play('kland', true); this.downT = hard ? 1.0 : 0.8; this.vy = 0;
    if (!hard) { this.sc.fx.dust(this.x, this.y); Snd.sfx('land', 0.5); }
  }
  slamFx() {
    const sc = this.sc; Snd.sfx('slam', 1); Snd.sfx('bone', 0.6);
    sc.fx.dust(this.x, this.y, true); sc.fx.dust(this.x - 90, this.y); sc.fx.dust(this.x + 90, this.y); sc.fx.debris(this.x, this.y - 20, 8);
    sc.fx.shake(this.boss ? 0.016 : 0.011, this.boss ? 300 : 200);
  }
  grabbed(h) { this.clearStars(); this.setState('grabbed'); this.holder = h; this.hidden = true; this.sp.setVisible(false); this.sc.dropToken(this); }
  thrown(h, dir, weak) {
    this.hidden = false; this.sp.setVisible(true); this.holder = null; this.x = h.x + dir * 160; this.y = h.y - 90;
    this.vx = dir * (weak ? 400 : 1150); this.vy = weak ? -300 : -620; this.thrownDir = dir; this.face(-dir);   // faces the thrower, flies away backwards
    this.setState('thrown'); this.play(this.has('kfly') ? 'kfly' : 'hurt', true); this.hitList = new Set();
  }
  finished(h) { this.clearStars(); this.setState('finished'); this.play('hurt', true); this.face(h.x - this.x); this.sc.dropToken(this); }
  die(dir, brutal) {
    if (this.dead) return;
    this.dead = true; this.clearStars(); this.sp.setRotation(0); this.hidden = false; this.sp.setVisible(true);
    const lying = (this.landed || this.state === 'down') && this.has('klie');
    this.setState('dead'); this.play(lying ? 'klie' : 'death', true); this.face(-dir); this.vx = lying ? 0 : dir * (brutal ? 120 : 320); if (!this.onGround) this.vy = Math.min(this.vy, -200);
    Snd.sfx(Math.random() < 0.5 ? 'grunt_enemy' : 'grunt_enemy2', 0.8);
    this.sc.fx.blood(this.x, this.y - 150, dir, brutal ? 1.6 : 1.1);
    this.sc.dropToken(this); this.sc.onEnemyKilled(this);
  }
  destroy() { super.destroy(); if (this.stars) this.stars.destroy(); }
}
