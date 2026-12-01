'use strict';
// ---------- boot the game once fonts are ready ----------
(function start() {
  const fontsReady = Promise.all([document.fonts.load('64px Knewave'), document.fonts.load('64px Bangers')]).catch(() => {});
  const timeout = new Promise(r => setTimeout(r, 4000));
  Promise.race([fontsReady, timeout]).then(() => {
    const game = new Phaser.Game({
      type: Phaser.AUTO, parent: 'game', width: Math.round(W * RT.rs), height: Math.round(H * RT.rs), backgroundColor: '#0b0504',
      scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
      render: { antialias: true, roundPixels: false, powerPreference: 'high-performance', mipmapFilter: 'LINEAR_MIPMAP_LINEAR' },
      input: { activePointers: 6, gamepad: true },
      fps: { target: 60, smoothStep: true },
      banner: false,
      audio: { disableWebAudio: false },
      scene: [BootScene, PreloadScene, TitleScene, ChapterSelectScene, SettingsScene, StoryScene, GameScene, HUDScene, TouchScene, PauseScene, GameOverScene, ChapterCompleteScene, VictoryScene],
    });
    window.RUDRA = { game, RT, Save, Ctl, LOG, scene: () => window.RUDRA_SCENE };
    // lock to landscape where supported (Android WebView / PWA)
    try { if (screen.orientation && screen.orientation.lock) screen.orientation.lock('landscape').catch(() => {}); } catch (e) {}
  });
})();
