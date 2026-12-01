'use strict';
// ---------- chapters ----------
const CHAPTERS = [
  null,
  { n: 1, name: 'DHARAVI ROOFTOPS', place: 'Mumbai', bg: 'bg1', ground: 'g1', boss: 'pappu', enemies: ['chain', 'lathi', 'knife'],
    tint: 0xffffff, weather: 'embers', pits: 3, plats: 2, music: 'music_chapter' },
  { n: 2, name: 'FREIGHT TRAIN', place: 'Rajasthan', bg: 'bg2', ground: 'g2', boss: 'kesar', enemies: ['knife', 'dacoit', 'chain', 'lathi'],
    tint: 0xffffff, weather: 'dust', pits: 0, plats: 1, train: true, music: 'music_chapter' },
  { n: 3, name: 'THAR DESERT FORT', place: 'Rajasthan', bg: 'bg3', ground: 'g3', boss: 'rani', enemies: ['dacoit', 'lathi', 'bouncer', 'knife'],
    tint: 0xffffff, weather: 'dust', pits: 3, plats: 3, music: 'music_chapter' },
  { n: 4, name: 'SHIPBREAKING YARD', place: 'Kolkata', bg: 'bg4', ground: 'g4', boss: 'lohar', enemies: ['bouncer', 'chain', 'gunman', 'knife'],
    tint: 0xffffff, weather: 'sparks', pits: 4, plats: 3, music: 'music_chapter' },
  { n: 5, name: 'GHATS OF VARANASI', place: 'Varanasi, night', bg: 'bg5', ground: 'g5', boss: 'aghori', enemies: ['lathi', 'knife', 'dacoit', 'bouncer', 'chain'],
    tint: 0xffffff, weather: 'ash', pits: 3, plats: 2, music: 'music_chapter' },
  { n: 6, name: 'SYNDICATE TOWER', place: 'Delhi', bg: 'bg6', ground: 'g6', boss: 'vikram', enemies: ['gunman', 'bouncer', 'knife', 'dacoit'],
    tint: 0xffffff, weather: 'rain', pits: 2, plats: 3, music: 'music_chapter' },
];
const BOSSES = {
  pappu: { name: 'PAPPU "DABBA" SHETTY', title: 'The Butcher of Dharavi', line: '"I carve goats all day. You\'re just a bigger goat."', hp: 900, speed: 230 },
  kesar: { name: 'KESAR SINGH', title: 'Bandit King of the Thar Rails', line: '"This train has one stop for you, Rudra. Hell."', hp: 1000, speed: 240 },
  rani: { name: 'RANI CHANDRIKA', title: 'The Desert Queen', line: '"Kneel, dog. My blades are thirsty."', hp: 1100, speed: 300 },
  lohar: { name: 'LOHAR', title: 'The Shipbreaker', line: '"I break ships. You are smaller."', hp: 1350, speed: 210 },
  aghori: { name: 'AGHORI BABA', title: 'Priest of the Burning Ghats', line: '"Death is my temple. Step inside."', hp: 1200, speed: 220 },
  vikram: { name: 'VIKRAM "SETH" MALHOTRA', title: 'Head of the Syndicate', line: '"You should have stayed dead, Rudra."', hp: 1500, speed: 260 },
};
// ---------- enemies ----------
const ENEMY = {
  chain:   { hp: 60,  speed: 215, range: 282, dmg: 10, windup: 0.40, active: [3, 4], cd: 1.5, stagger: 1.0, score: 100, sfx: 'chain' },
  lathi:   { hp: 85,  speed: 175, range: 258, dmg: 13, windup: 0.45, active: [4, 5], cd: 1.7, stagger: 1.0, score: 120, sfx: 'slash3' },
  knife:   { hp: 50,  speed: 285, range: 192, dmg: 9,  windup: 0.25, active: [3, 4], cd: 1.1, stagger: 1.0, score: 110, sfx: 'slash1' },
  dacoit:  { hp: 55,  speed: 185, range: 820, dmg: 10, windup: 0.55, active: [3], cd: 2.2, stagger: 1.0, ranged: true, score: 130, sfx: 'rifle' },
  bouncer: { hp: 160, speed: 150, range: 222, dmg: 17, windup: 0.5, active: [3, 4], cd: 1.9, stagger: 0.4, score: 200, sfx: 'hit3' },
  gunman:  { hp: 65,  speed: 230, range: 780, dmg: 11, windup: 0.45, active: [3], cd: 1.8, ranged: true, stagger: 1.0, score: 150, sfx: 'gun' },
};
// ---------- story (cutscenes). Each panel: bg texture, optional character sprite, subtitle lines ----------
const STORY = {
  intro: [
    { img: 'cut_dock', kb: [1.0, 1.12, -40, 0], lines: ['Bombay docks. Monsoon night.', 'Eleven years I bled for Vikram Malhotra.'] },
    { img: 'bg6', char: ['vikram', 'f15', 0.62, 1.0], kb: [1.05, 1.15, 30, 0], lines: ['VIKRAM: Loyalty is a beautiful word, Rudra.', 'VIKRAM: Pity it is worth nothing.'] },
    { img: 'cut_dock', flash: true, kb: [1.15, 1.0, 0, 20], lines: ['Three bullets.', 'The black water took the rest of me.'] },
    { img: 'cut_p1', char: ['hero', 'f0', 0.3, 1.0], kb: [1.0, 1.1, 0, -20], lines: ['Dharavi stitched me back together.', 'Now I am here to collect.'] },
  ],
  // chapter intros (shown before each chapter). Slot: cut_ch<N>_start replaces the first panel's image.
  1: [
    { img: 'cut_p2', char: ['pappu', 'f0', 0.7, 1.0], kb: [1.0, 1.12, 20, 0], lines: ['Pappu Shetty. The Butcher of Dharavi.', 'He held me down while Vikram pulled the trigger.'] },
    { img: 'bg1', char: ['hero', 'f16', 0.3, 1.0], kb: [1.1, 1.0, 0, 0], lines: ['First, his rooftops.', 'Then his throat.'] },
  ],
  2: [
    { img: 'bg2', char: ['kesar', 'f0', 0.72, 1.0], kb: [1.05, 1.15, 40, 0], lines: ['The guns ride the night freight to Jaisalmer.', 'So do I.'] },
  ],
  3: [
    { img: 'bg3', char: ['rani', 'f0', 0.7, 1.0], kb: [1.05, 1.15, 30, 0], lines: ['Rani Chandrika guards the fort. Vikram\'s queen.', 'They say no man has left her fort with his head.'] },
  ],
  4: [
    { img: 'bg4', char: ['lohar', 'f0', 0.7, 1.0], kb: [1.05, 1.15, 30, 0], lines: ['Kolkata. The yard where ships are torn apart.', 'Vikram\'s enemies go there to disappear. Lohar makes sure of it.'] },
  ],
  5: [
    { img: 'cut_p5', kb: [1.0, 1.15, 0, -30], lines: ['Varanasi. The dead burn on the river all night.', 'Vikram\'s priest blesses his crimes in the smoke.'] },
    { img: 'bg5', char: ['aghori', 'f0', 0.7, 1.0], kb: [1.05, 1.15, 30, 0], lines: ['AGHORI: Your death is already written, Rudra.', 'Then I will tear out the page.'] },
  ],
  6: [
    { img: 'bg6', char: ['vikram', 'f12', 0.7, 1.0], kb: [1.05, 1.15, 30, 0], lines: ['Delhi. Malhotra Tower. Ninety floors of stolen gold.', 'VIKRAM: Come up, then, Rudra. I kept a bullet warm for you.'] },
  ],
  // chapter outros (after the boss). Slot: cut_ch<N>_end replaces the first panel's image.
  end1: [
    { img: 'cut_p3', char: ['pappu', 'f31', 0.7, 1.0], kb: [1.0, 1.15, -30, 0], lines: ['PAPPU: Kesar... Kesar Singh moves the guns...', 'The butcher squealed like his goats. Then he stopped.'] },
  ],
  end2: [
    { img: 'bg2', char: ['kesar', 'f45', 0.68, 1.0], kb: [1.0, 1.12, 0, -20], lines: ['Kesar talked before the desert swallowed him.', 'The money sleeps in an old fort in the Thar.'] },
  ],
  end3: [
    { img: 'bg3', char: ['rani', 'f45', 0.68, 1.0], kb: [1.0, 1.12, -30, 0], lines: ['The Desert Queen bled out on her own stones.', 'Her ledgers pointed east. Kolkata.'] },
  ],
  end4: [
    { img: 'bg4', char: ['lohar', 'f50', 0.68, 1.0], kb: [1.0, 1.12, -30, 0], lines: ['Lohar broke ships for thirty years.', 'Tonight the yard broke him. Next stop: the burning ghats.'] },
  ],
  end5: [
    { img: 'bg5', char: ['aghori', 'f45', 0.68, 1.0], kb: [1.0, 1.15, -20, 0], lines: ['The priest burned on his own pyre.', 'Only one name left on my list.'] },
  ],
  ending: [
    { img: 'bg6', char: ['vikram', 'f50', 0.6, 1.0], kb: [1.0, 1.12, 0, 0], lines: ['The golden gun hit the street ninety floors down.', 'Vikram followed it.'] },
    { img: 'title_bg', kb: [1.1, 1.0, 0, 0], lines: ['Bombay is quiet tonight. Not peaceful. Quiet.', 'They named me after the storm.'] },
    { img: 'cut_p1', char: ['hero', 'f0', 0.5, 1.0], kb: [1.0, 1.1, 0, 0], lines: ['RUDRA', 'The storm has passed.'] },
  ],
};
// asset slot ids for dedicated cutscene art (see README)
function storySlot(key) { if (typeof key === 'number') return 'cut_ch' + key + '_start'; if (/^end\d$/.test(key)) return 'cut_ch' + key.slice(3) + '_end'; if (key === 'ending') return 'cut_ch6_end'; return null; }
