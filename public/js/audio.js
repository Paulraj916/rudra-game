'use strict';
// ---------- audio: music + sfx with volume settings ----------
const SFX_KEYS = ['blade_clang', 'bone', 'chain', 'chainsaw', 'empty', 'explosion', 'finisher', 'fire', 'grunt_enemy', 'grunt_enemy2',
  'grunt_hero', 'grunt_hero2', 'gun', 'heartbeat', 'hit1', 'hit2', 'hit3', 'jump', 'land', 'pickup', 'pickup_hp', 'rage', 'revolver',
  'rifle', 'roar', 'roll', 'scream', 'slash1', 'slash2', 'slash3', 'sting_gameover', 'sting_victory', 'throw', 'slam', 'grab', 'ui_back', 'ui_move', 'ui_ok', 'whip'];
const MUSIC_KEYS = ['music_menu', 'music_chapter', 'music_boss'];
const Snd = {
  game: null, cur: null, curKey: null, last: {},
  init(game) { this.game = game; game.sound.mute = !!(RT.mute || Save.d.muted); game.sound.pauseOnBlur = true; },
  music(key) {
    if (!this.game) return;
    if (this.curKey === key && this.cur) return;
    this.stopMusic();
    if (!this.game.cache.audio.exists(key)) return;
    this.cur = this.game.sound.add(key, { loop: true, volume: Save.d.music * 0.55 });
    this.curKey = key;
    try { this.cur.play(); } catch (e) { /* locked until first input: Phaser retries on unlock */ }
  },
  stopMusic() { if (this.cur) { try { this.cur.stop(); this.cur.destroy(); } catch (e) {} } this.cur = null; this.curKey = null; },
  setMusicVol() { if (this.cur) this.cur.setVolume(Save.d.music * 0.55); },
  sfx(key, v = 1, rate = 1, jitter = 0.06) {
    if (!this.game || !this.game.cache.audio.exists(key)) return;
    const now = this.game.loop.time;
    if (this.last[key] && now - this.last[key] < 35) return;      // de-dupe same-frame spam
    this.last[key] = now;
    try {
      this.game.sound.play(key, { volume: Math.min(1, v * Save.d.sfx), rate: rate * (1 + (Math.random() * 2 - 1) * jitter) });
    } catch (e) {}
  },
  toggleMute() { Save.d.muted = !Save.d.muted; Save.save(); this.game.sound.mute = Save.d.muted; return Save.d.muted; },
};
