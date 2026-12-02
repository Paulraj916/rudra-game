# RUDRA — The Kukri of Vengeance

A brutal 2D side-scrolling beat-'em-up set across India, inspired by Shank. Built with Phaser 3 (HTML5) and packaged for Android.

**Play:** https://rudra-game.onrender.com · **Android APK:** [RUDRA-1.0.0.apk](https://github.com/Paulraj916/rudra-game/releases/download/v1.0.0/RUDRA-1.0.0.apk) (release `v1.0.0`)

## Story / chapters
| # | Chapter | Boss | Boss attacks |
|---|---------|------|--------------|
| 1 | Dharavi Rooftops, Mumbai | Pappu "Dabba" Shetty | Cleaver Chop · Overhead Smash (shockwave) · Belly Rush |
| 2 | Freight train, Rajasthan | Kesar Singh | Rifle Shot · Rifle Butt · Dynamite lob |
| 3 | Thar Desert Fort | Rani Chandrika | Twin Talwars · Whirlwind charge · Whip Crack |
| 4 | Shipbreaking Yard, Kolkata | Lohar | Chainsaw Sweep · Bull Charge · Ground Breaker waves |
| 5 | Ghats of Varanasi | Aghori Baba | Fire Trident · Skull Spirits (homing) · Pyre Eruption |
| 6 | Syndicate Tower, Delhi | Vikram "Seth" Malhotra | Golden Revolver · Sword Cane charge · Grenade |

Every boss has an intro card with its portrait, a health bar with the portrait beside it, and 3 phases (it enrages at 67% and 34%, attacking faster and harder).

**Grab & throw** works on all 12 characters (6 gang types + 6 bosses), using the dedicated grab/throw sheets. While Rudra holds someone, both are drawn as ONE combined sprite taken from the victim's atlas (reach → clinch → lift → overhead → carry → throw follow-through), and the victim's own sprite is hidden. The thrown victim then uses its own airborne, tumble, land and lying frames. It lands with a body-slam SFX, dust, debris and screen shake, and damages anyone it hits on the way. The same frames are the general knockdown for every enemy and the death animation for gang members. To keep fights fair, a boss can only be grabbed while staggered (within 1 s of a poise break) or in its last, enraged phase, with a 7 s cooldown between throws.

Enemy types are chain thug, lathi goon, knife man, dacoit rifleman, bouncer brute and gunman, in mixed waves with arena lock-ins, attack tokens (at most 2 attack at once) and ranged enemies that keep their distance.

## Controls
**Keyboard (desktop has no on-screen buttons)**

| Action | Keys |
|---|---|
| Move | A / D or ← / → |
| Jump | Space or W / ↑ |
| Light kukri combo (3 hits; in the air = jump slash) | J |
| Heavy claw uppercut (in the air = ground slam) | K |
| Pistol (limited ammo, pick up more) | L |
| Dodge roll (invulnerable) | Shift |
| Grab: Rudra and the enemy play one paired clinch animation. Then J to knee them (×3), and E or K to lift them overhead and throw (hold a direction to pick the side) | E |
| Rage special (when the meter is full) | Q |
| Finisher | J or K next to a **stunned** (dazed) enemy |
| Pause | Esc / P · Mute: M · Menus: arrows + Enter, Backspace = back |

**Gamepad (standard mapping):** stick/D-pad move · A jump · X light · Y heavy · B dodge · RB/RT shoot · LB grab · LT rage · Start pause.

**Touch** (shown only on touch devices, or forced via Settings → Touch controls): floating joystick on the left half, and LIGHT / HEAVY / JUMP / SHOOT / ROLL / GRAB / RAGE buttons on the right.

## Tech
- Phaser 3.90, plain JS, no build step. `public/` is the whole static site.
- 1920×1080 logical resolution with `Scale.FIT`. The canvas renders at device resolution, up to 4K, with camera zoom.
- Two texture tiers: `assets/hi` (2×, used when the render scale is >1.1, e.g. 1440p/4K screens) and `assets/lo` (1×, phones and 1080p). Force one with `?tier=lo|hi`.
- Each chapter loads only its own characters and background, and the previous chapter's textures are freed.
- Download size: about 28 MB on mobile/1080p (lo tier, one audio format) and about 65 MB on 4K (hi tier).
- All character frames face RIGHT in the atlases. The engine flips for left. Facing is checked by pixel tests (see below).
- Audio (music and SFX) is synthesized by `tools/make_audio.py`, with music and SFX volume in Settings. Fonts are Knewave and Bangers (SIL OFL).
- URL params: `?chapter=N` jumps straight into a chapter, `?test=1` turns on the test hooks and FPS counter.

## Project layout
```
public/            static site (index.html, js/, lib/phaser.min.js, assets/, audio/, fonts/)
tools/             asset pipeline (Python: Real-ESRGAN upscale, segmentation, matting, atlas packing, audio)
tests/             Playwright tests (python) + offline atlas facing test
source_art/        original generated art + MANIFEST.md
screenshots/       captured by tests/play.py
```

### Asset pipeline
```
python3 tools/upscale_all.py         # Real-ESRGAN x4plus_anime_6B (ONNX, CPU) -> work/up
python3 tools/segment.py / chars.py  # cut sprite sheets into frames, matte white backgrounds, normalise height/facing
python3 tools/pack_chars.py          # pack WebP multiatlases for both tiers + assets/sprites.json
python3 tools/build_assets.py        # backgrounds, title, cutscene stills, UI, VFX, items, tiles
python3 tools/grab_build.py          # grab/throw sheets -> paired grab frames, knockdown frames, boss portrait slots (run AFTER build_sprites.py, then pack_chars.py)
python3 tools/make_audio.py          # generate all SFX + music (ogg + m4a)
```
Text and labels on character sheets (dacoit banners, boss line-up name plates) are never used. Six-in-one chapter composites and the vertical train image are not used. Only the single-scene backgrounds are.

## Asset slots (drop-in art)
Optional art is listed in `public/assets/slots.json`. Only listed files are loaded, so a missing slot never causes a 404. `{T}` is replaced with the texture tier (`hi`/`lo`).

```json
{ "images": {
  "cut_ch1_start": "assets/{T}/img/cut_ch1_start.webp",
  "portrait_pappu": "assets/lo/img/portrait_pappu.webp"
} }
```

| Slot key | Used for | Notes |
|---|---|---|
| `cut_ch<N>_start` (N=1..6) | First panel of chapter N's intro cutscene | 16:9, no text. Subtitles are drawn by the game. |
| `cut_ch<N>_end` (N=1..6) | First panel of chapter N's outro (ch6 = final ending) | same |
| `portrait_<boss>` (pappu, kesar, rani, lohar, aghori, vikram) | Boss intro card + boss health bar portrait | **Filled** from `source_art/grab_throw/boss_grab_throw.png` (square, no name plate). Replace the webp files to change them. |

Cutscene panels: put `cut_ch<N>_start.png` / `cut_ch<N>_end.png` in `source_art/cutscenes/` and run `python3 tools/build_assets.py cutscenes`. It upscales them 4× with Real-ESRGAN, writes both tiers and registers them in `slots.json`.

Character sheets for new enemies or bosses go through `tools/chars.py`. Add a row spec (frame count, source facing) and repack.

## Tests
Serve `public/` on port 8130 (`python3 -m http.server 8130 --directory public`) and run:

```
python3 tests/facing_atlas.py                        # offline: every atlas frame faces RIGHT vs its source sheet (97 animations)
python3 tests/facing_play.py                         # runtime pixel test: hero + every enemy/boss walk & attack facing from both sides, moonwalk check
python3 tests/grab_test.py desktop 1920 1080 shots   # grab & throw for all 12 characters, both directions (pixel facing, hidden victim, boss fairness, slam FX)
python3 tests/play.py desktop 1920 1080 shots        # full playthrough
python3 tests/play.py desktop4k 3840 2160 shots
python3 tests/play.py mobile 844 390 mobile shots
```
`play.py` covers title → story (skip) → every chapter (load, arena wave with real input, pit fall → respawn, boss intro, all 3 attacks + 3 phases, boss death via real hits → next scene). It also covers death → respawn → game over → retry, pause/resume, chapter select, settings, touch controls on mobile (none on desktop), and zero console errors, page errors or failed requests.

### Latest results (headless Chrome, SwiftShader software GL)
| Suite | Result |
|---|---|
| facing_atlas.py | PASS (97 animations) |
| facing_play.py | PASS |
| play.py desktop 1920×1080 | 45/45, 0 console errors, ~20–25 FPS (software GL) |
| play.py desktop4k 3840×2160 | 45/45, 0 console errors, ~6 FPS (software GL at 8.3 MP; the test runs on game time) |
| play.py mobile 844×390 @3x, touch | 47/47, 0 console errors, ~24 FPS |
| apk_payload_smoke.py (the APK's www, lo tier) | PASS |

The headless FPS numbers come from CPU software rendering. Real GPUs run the game at the display refresh rate.

## Android
The Capacitor wrapper lives in a separate folder (`rudra-game-app`): appId `com.madhainteriors.rudra`, landscape-locked and immersive. The signed APK is attached to release v1.0.0.
