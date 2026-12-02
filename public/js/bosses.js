'use strict';
// ---------- bosses: 3 attack patterns each, 3 phases ----------
// type: melee | charge | proj | lob | pillars | multi. 'at' = 0-based frame index(es) where the attack becomes active.
const BOSSDEF = {
  pappu: { hw: 95, atks: {
    A: { name: 'Cleaver Chop', type: 'melee', range: 334, dmg: 17, at: [2, 3], kb: 420, sfx: 'blade_clang' },
    B: { name: 'Overhead Smash', type: 'melee', range: 310, dmg: 25, at: [4], kb: 600, wave: true, sfx: 'hit3' },
    C: { name: 'Belly Rush', type: 'charge', range: 1300, dmg: 20, at: [0, 1, 2, 3, 4], speed: 980, sfx: 'roar' } },
    phases: [['A', 'B'], ['A', 'B', 'C'], ['C', 'B', 'A', 'C']] },
  kesar: { hw: 80, atks: {
    A: { name: 'Rifle Shot', type: 'proj', range: 1500, dmg: 14, at: [3], proj: 'bullet', sfx: 'rifle' },
    B: { name: 'Rifle Butt', type: 'melee', range: 288, dmg: 18, at: [3, 4], kb: 520, sfx: 'hit2' },
    C: { name: 'Dynamite', type: 'lob', range: 1400, dmg: 24, at: [3], proj: 'dynamite', sfx: 'throw' } },
    phases: [['A', 'B'], ['A', 'C', 'B'], ['C', 'A', 'A', 'B']] },
  rani: { hw: 75, atks: {
    A: { name: 'Twin Talwars', type: 'melee', range: 345, dmg: 14, at: [2, 4], kb: 360, multi: true, sfx: 'slash3' },
    B: { name: 'Whirlwind', type: 'charge', range: 1100, dmg: 16, at: [1, 2, 3, 4, 5, 6], speed: 760, multi: true, sfx: 'slash2' },
    C: { name: 'Whip Crack', type: 'melee', range: 736, dmg: 18, at: [3, 4], kb: 520, sfx: 'whip' } },
    phases: [['A', 'C'], ['A', 'B', 'C'], ['B', 'C', 'A', 'B']] },
  lohar: { hw: 110, atks: {
    A: { name: 'Chainsaw Sweep', type: 'melee', range: 379, dmg: 22, at: [2, 3, 4], kb: 520, multi: true, sfx: 'chainsaw' },
    B: { name: 'Bull Charge', type: 'charge', range: 1400, dmg: 24, at: [1, 2, 3, 4, 5], speed: 1050, sfx: 'roar' },
    C: { name: 'Ground Breaker', type: 'melee', range: 345, dmg: 26, at: [4], kb: 700, wave: 'both', sfx: 'explosion' } },
    phases: [['A', 'B'], ['A', 'C', 'B'], ['B', 'C', 'A', 'C']] },
  aghori: { hw: 80, atks: {
    A: { name: 'Fire Trident', type: 'proj', range: 1500, dmg: 16, at: [3], proj: 'firewave', sfx: 'fire' },
    B: { name: 'Skull Spirits', type: 'proj', range: 1500, dmg: 13, at: [5], proj: 'skull', count: 3, sfx: 'scream' },
    C: { name: 'Pyre Eruption', type: 'pillars', range: 1600, dmg: 20, at: [2], sfx: 'fire' } },
    phases: [['A', 'B'], ['A', 'C', 'B'], ['C', 'B', 'A', 'C']] },
  vikram: { hw: 75, atks: {
    A: { name: 'Golden Revolver', type: 'proj', range: 1500, dmg: 13, at: [3, 5, 7], proj: 'bullet', sfx: 'revolver' },
    B: { name: 'Sword Cane', type: 'charge', range: 900, dmg: 20, at: [2, 3, 4], speed: 900, sfx: 'slash3' },
    C: { name: 'Grenade', type: 'lob', range: 1400, dmg: 24, at: [3], proj: 'grenade', sfx: 'throw' } },
    phases: [['A', 'B'], ['A', 'B', 'C'], ['C', 'A', 'B', 'A']] },
};

class Boss extends Enemy {
  constructor(sc, type, x, y, arena) {
    super(sc, type, x, y, { arena });
    this.boss = true; this.def = BOSSDEF[type]; this.info = BOSSES[type];
    this.hpMax = this.info.hp * (RT.test ? 0.5 : 1); this.hp = this.hpMax; this.speed = this.info.speed;
    this.hw = this.def.hw; this.phase = 0; this.poise = 0; this.pIdx = 0; this.cd = 1.0; this.state = 'intro'; this.facing = -1;
    this.d = { stagger: 0.25, range: 300 };
  }
  bounds() { return [this.arena.x0 + 90, this.arena.x1 - 90]; }
  update(dt) {
    const sc = this.sc, h = sc.hero; this.st += dt;
    if (this.inv > 0) this.inv -= dt;
    if (this.poiseT > 0) this.poiseT -= dt; else this.poise = 0;
    const dx = h.x - this.x, adx = Math.abs(dx);
    const heroOk = !['dead', 'fallen'].includes(h.state) && !sc.frozen;
    const spd = this.speed * (1 + this.phase * 0.12);
    switch (this.state) {
      case 'intro': {      // walk in from the right edge to the arena
        const tx = this.arena.x1 - 420;
        if (this.x > tx) { this.vx = -spd * 0.7; this.face(-1); this.play('walk'); }
        else { this.vx = 0; this.face(dx); this.play('idle'); }
        break;
      }
      case 'idle': case 'walk': {
        this.cd -= dt;
        if (!heroOk) { this.vx = 0; this.play('idle'); break; }
        const pat = this.def.phases[this.phase]; const key = pat[this.pIdx % pat.length]; const a = this.def.atks[key];
        const need = a.type === 'melee' ? a.range * 0.8 : a.type === 'charge' ? 650 : 1300;
        const [mn, mx] = this.bounds();
        let mv = 0;
        const ranged = a.type === 'proj' || a.type === 'lob' || a.type === 'pillars';
        if (adx > need) mv = Math.sign(dx);
        else if (ranged && adx < 420 && this.cd > 0) mv = -Math.sign(dx);      // ranged boss: turn and back away to firing distance
        if ((mv < 0 && this.x <= mn) || (mv > 0 && this.x >= mx)) mv = 0;
        if (mv) { this.vx = mv * spd * (mv === Math.sign(dx) ? 1 : 0.8); this.face(this.vx); this.play('walk'); this.state = 'walk'; }
        else {
          this.vx = 0; this.face(dx); this.play('idle'); this.state = 'idle';
          if (this.cd <= 0 && (adx <= need + 40 || mv === 0)) { this.pIdx++; this.startBossAttack(a); }
        }
        break;
      }
      case 'attack': this.updBossAttack(dt); break;
      case 'hurt': this.vx *= 0.85; if (this.st > 0.4) this.setState('idle'); break;
      case 'grabbed': this.vx = 0; this.vy = 0; if (this.holder) { this.x = this.holder.x + this.holder.facing * 110; this.y = this.holder.y; } this.sync(); return;
      case 'thrown':
        sc.thrownHits(this);
        if (this.onGround && this.st > 0.15) {
          this.slamFx(); this.landed = true;
          this.damage(Math.round(this.hpMax * 0.08), -this.thrownDir, { thrown: true });
          this.landed = false;
          if (!this.dead && this.state === 'thrown') this.goDown(true);
        }
        break;
      case 'down':
        this.vx *= 0.82;
        if (this.st > 0.16 && this.curAnim === this.key + '_kland') this.play('klie');
        if (this.st > 1.1) { this.setState('idle'); this.cd = 0.6; this.inv = 0.3; }
        break;
      case 'taunt':
        this.vx = 0;
        if (this.st > 1.3) { this.inv = 0; this.setState('idle'); this.cd = 0.4; }
        break;
      case 'dead': this.vx *= 0.92; break;
    }
    stepBody(sc, this, dt);
    if (this.state !== 'dead') { const [mn, mx] = this.bounds(); if (this.state === 'thrown' && (this.x <= mn || this.x >= mx)) this.vx = 0; this.x = clamp(this.x, mn, mx); }
    if (this.state === 'taunt' && this.phase >= 2) this.sp.setTint(Math.floor(this.st * 10) % 2 ? 0xff6050 : 0xffffff);
    this.sync();
  }
  startBossAttack(a) {
    const sc = this.sc; this.face(sc.hero.x - this.x); this.atk = a; this.setState('attack'); this.hits = new Set(); this.fired = new Set();
    const k = { A: 'atkA', B: 'atkB', C: 'atkC' }[Object.keys(this.def.atks).find(q => this.def.atks[q] === a)];
    this.play(k, true); this.chargeDir = this.facing;
    this.sp.setTint(0xff8070); sc.time.delayedCall(140, () => { if (this.sp.active && !this.dead) this.sp.clearTint(); });
    if (a.type === 'charge') Snd.sfx(a.sfx, 0.8);
    sc.bossTelegraph(this, a);
  }
  updBossAttack(dt) {
    const sc = this.sc, h = sc.hero, a = this.atk; const i = this.animIdx(); const act = a.at.includes(i);
    if (a.type === 'charge') {
      if (act) {
        this.vx = this.chargeDir * a.speed * (1 + this.phase * 0.08);
        if (Math.random() < 0.4) sc.fx.dust(this.x - this.chargeDir * 80, this.y);
        const hb = [this.x - this.hw - 40, this.y - this.H * 0.9, this.x + this.hw + 40, this.y];
        if (overlap(hb, h.hurtbox()) && (!this.hits.has('h') || (a.multi && sc.simT - (this.lastMulti || 0) > 0.25))) { this.hits.add('h'); this.lastMulti = sc.simT; h.hurt(a.dmg, this.chargeDir, this); }
        const [mn, mx] = this.bounds(); if ((this.x <= mn && this.chargeDir < 0) || (this.x >= mx && this.chargeDir > 0)) { this.vx = 0; sc.fx.shake(0.01, 200); }
      } else this.vx *= 0.8;
    } else this.vx = 0;
    if (act && !this.fired.has(i)) {
      this.fired.add(i);
      const fx = this.x + this.facing * 170, fy = this.y - this.H * 0.6;
      if (a.type === 'melee') {
        Snd.sfx(a.sfx, 0.8);
        const hb = this.facing > 0 ? [this.x, this.y - this.H, this.x + a.range + 40, this.y + 10] : [this.x - a.range - 40, this.y - this.H, this.x, this.y + 10];
        if (overlap(hb, h.hurtbox()) && (a.multi || !this.hits.has('h'))) { this.hits.add('h'); h.hurt(a.dmg, this.facing, this); }
        if (a.multi) sc.fx.slash(this.x, this.y - this.H * 0.55, this.facing, 2, 0xffe0c0);
        if (a.wave) {
          sc.fx.dust(this.x + this.facing * 200, this.y, true); sc.fx.shake(0.012, 260); sc.fx.sparks(this.x + this.facing * 200, this.y - 20, 16);
          const dirs = a.wave === 'both' ? [-1, 1] : [this.facing];
          for (const d of dirs) sc.spawnProj({ kind: 'wave', x: this.x + d * 260, y: this.y, vx: d * 900, dmg: Math.round(a.dmg * 0.6), from: this });
        }
      } else if (a.type === 'proj') {
        Snd.sfx(a.sfx, 0.8);
        if (a.proj === 'bullet') { sc.fx.muzzle(fx, fy - 20, this.facing); sc.spawnProj({ kind: 'bullet', x: fx, y: fy - 20, vx: this.facing * 1600, dmg: a.dmg, from: this, gold: this.type === 'vikram' }); }
        else if (a.proj === 'firewave') { sc.spawnProj({ kind: 'firewave', x: fx, y: this.y, vx: this.facing * 820, dmg: a.dmg, from: this }); if (this.phase >= 2) sc.spawnProj({ kind: 'firewave', x: fx, y: this.y, vx: this.facing * 520, dmg: a.dmg, from: this }); }
        else if (a.proj === 'skull') { const n = (a.count || 3) + this.phase; for (let k = 0; k < n; k++) sc.spawnProj({ kind: 'skull', x: fx, y: fy - 80 - k * 50, vx: this.facing * (420 + k * 60), vy: -200 + k * 120, dmg: a.dmg, from: this, life: 4 }); }
      } else if (a.type === 'lob') {
        Snd.sfx(a.sfx, 0.8);
        const n = 1 + (this.phase >= 2 ? 1 : 0);
        for (let k = 0; k < n; k++) { const tx = h.x + (k ? rnd(-260, 260) : 0); const T = 0.95; sc.spawnProj({ kind: a.proj, x: fx, y: fy - 60, vx: (tx - fx) / T, vy: -GRAV * 0.5 * T + (this.y - (fy - 60)) / T, dmg: a.dmg, from: this, grav: true }); }
      } else if (a.type === 'pillars') {
        Snd.sfx(a.sfx, 0.8);
        const n = 3 + this.phase; const xs = [h.x];
        for (let k = 1; k < n; k++) xs.push(h.x + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 300);
        xs.forEach((x, k) => sc.spawnPillar(clamp(x, this.arena.x0 + 80, this.arena.x1 - 80), a.dmg, 0.75 + k * 0.08));
      }
    }
    if (this.animDone()) {
      this.vx = 0; const ph = this.def.phases[this.phase];
      this.cd = (this.pIdx % ph.length === 0 ? 1.3 : 0.55) * (1 - this.phase * 0.18);
      this.setState('idle');
    }
  }
  damage(dmg, dir, a = {}) {
    if (this.dead || this.state === 'intro' || this.state === 'taunt') return;
    this.hp -= dmg; this.hitFlash = 2;
    this.poise += dmg; this.poiseT = 2.0;
    const frac = this.hp / this.hpMax;
    if (this.hp <= 0) { this.die(dir); return; }
    const want = frac < 0.34 ? 2 : frac < 0.67 ? 1 : 0;
    if (want > this.phase) { this.sp.setVisible(true); this.hidden = false; this.phase = want; this.pIdx = 0; this.setState('taunt'); this.inv = 1.3; this.play(this.man.anims.taunt ? 'taunt' : 'idle', true); Snd.sfx('roar', 1); this.sc.fx.shake(0.014, 500); this.sc.onBossPhase(this); return; }
    if (this.poise > 70 && !['attack', 'grabbed', 'thrown', 'down'].includes(this.state)) { this.poise = 0; this.face(-dir); this.vx = dir * 260; this.setState('hurt'); this.play('hurt', true); this.staggerT = this.sc.simT; }
  }
  die(dir) {
    if (this.dead) return;
    this.dead = true; this.hp = 0; this.setState('dead'); this.play('death', true); this.face(-dir); this.vx = dir * 200; this.sp.clearTint();
    Snd.sfx('scream', 1, 0.8); Snd.sfx('finisher', 1); this.sc.fx.burst(this.x, this.y - 180, dir); this.sc.fx.slowmo(1.6, 0.25); this.sc.fx.shake(0.02, 600);
    this.sc.cameras.main.flash(250, 200, 30, 20);
    this.sc.onBossDead(this);
  }
  // grab & throw is only allowed while staggered (just after a poise break) or in the last, enraged phase
  grabbable() {
    if (this.dead || this.grabCD > this.sc.simT || ['intro', 'taunt', 'attack', 'thrown', 'down', 'grabbed'].includes(this.state)) return false;
    return this.state === 'hurt' || this.sc.simT - (this.staggerT || -9) < 1.0 || this.phase >= 2;
  }
  grabbed(h) { this.setState('grabbed'); this.holder = h; this.hidden = true; this.sp.setVisible(false); this.vx = 0; }
  thrown(h, dir, weak) {
    this.hidden = false; this.sp.setVisible(true); this.holder = null; this.x = h.x + dir * 170; this.y = h.y - 90;
    this.vx = dir * (weak ? 350 : 900); this.vy = weak ? -280 : -560; this.thrownDir = dir; this.face(-dir);
    this.setState('thrown'); this.play('kfly', true); this.hitList = new Set(); this.grabCD = this.sc.simT + 7;
  }
  finished() {} enterStun() {}
}
