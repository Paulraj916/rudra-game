# RUDRA source art manifest

Source: public ChatGPT share https://chatgpt.com/share/6b0ea314-5cfc-83ee-8f59-141a8fbb644e (title: "Save RUDRA Style Guide").

Downloaded 2026-12-01 from the share page at full resolution (signed `oaiusercontent.com` `/raw` URLs). **39 generated game images** are in this folder, plus `_contact_sheet.jpg`. Two unrelated citation thumbnails from the page were discarded.

**Build rule:** text and name labels on character sheets must never be used in-game. Crop or mask every region flagged under **Has text/labels** below before slicing sprites. HUD numerals, the title-screen word "RUDRA", and in-world prop markings (rupee notes, helipad "H") are called out separately.

None of these sheets is a tight engine-ready atlas. Frames are hand-placed with uneven gaps, so they need slicing and baseline alignment (same pipeline as Captain Marlow).

---

## Images (conversation order)

### 01. `hero_turnaround.png` — 1774×887 — 2.58 MB
- **Checklist:** Hero turnaround
- **File ID:** `file_00000000c6048211b6a7ed4f9eb6f56a`
- **Prompt:** `RUDRA style: Hero turnaround sheet of Rudra Bhairav, front, side, back and 3/4 views.`
- **What it is:** Five full-body views (3/4 front, front, side, 3/4 back, back) on a plain white background. Matches the brief: red bandana, torn khaki kurta, red sash, bandaged forearms, rudraksha beads, bagh nakh, kukri on the back, cargo dhoti-pants, strap sandals, moustache and stubble, scar on the left eye.
- **Has text/labels:** No.
- **Quality:** Strong. Clean white background. No labels. Use this as the hero design source of truth.

### 02. `hero_moves.png` — 1536×1024 — 1.92 MB
- **Checklist:** Hero moves (requested as one combined sheet in this chat, not separate A / B / finisher sheets)
- **File ID:** `file_0000000084d881fa9acdeb9bd877407a`
- **Prompt:** Hero sprite sheet with rows: idle 4, run 8, jump/fall 4, kukri slash combo 6, claw uppercut 4, grab and throw 5, pistol shot 3, dodge roll 5, hurt 2, death 4.
- **What it is:** Combined animation concept sheet. Hero faces **RIGHT** (correct). Includes idle, run, jump, kukri slashes, claw uppercut, grab-and-throw (with a victim figure), pistol, roll/hurt, death.
- **Has text/labels:** No.
- **Quality:** Design is close to the turnaround (same clothes and weapons). Frames are not on an even grid and some requested counts are loose. Grab frames include a second character that must be separated or omitted when slicing. No dedicated finishers sheet was generated.

### 03. `enemy_lineup.png` — 1536×1024 — 2.35 MB
- **Checklist:** Enemy line-up (all 6, front and side)
- **File ID:** `file_00000000915081f88cbb4fb2418a7124`
- **Prompt:** Character sheet of 6 gang enemies, front and side view (chain goon, lathi thug, knife gangster, dacoit, bald bouncer, suit gunman).
- **What it is:** Clean front + side portraits of all six regular enemies on white. No names.
- **Has text/labels:** No.
- **Quality:** Good. **Side views all face RIGHT**, but in-game enemies should face LEFT — flipX when using these. Suit gunman here is in a closed dark suit; his animation sheet uses an open jacket and red shirt.

### 04. `enemy_chain_goon.png` — 1536×1024 — 1.74 MB
- **Checklist:** Enemy sheet: chain goon
- **File ID:** `file_000000002c7c8211a12b6e4af6878a86`
- **Prompt:** “create one by one” (Enemy 1). Rows: idle, walk, attack, hurt, death.
- **Has text/labels:** No.
- **Quality:** Faces LEFT (correct). White background. Uneven spacing. Good match to the line-up.

### 05. `enemy_lathi_thug.png` — 1536×1024 — 1.99 MB
- **Checklist:** Enemy sheet: lathi thug
- **File ID:** `file_00000000387881fa85f73efbacac765c`
- **Prompt:** “next” (Enemy 2).
- **Has text/labels:** No.
- **Quality:** Walk and attack face LEFT. White background. Clean.

### 06. `enemy_knife_gangster.png` — 1536×1024 — 1.65 MB
- **Checklist:** Enemy sheet: knife gangster
- **File ID:** `file_00000000104481f8a9c2a4ac79f2e065`
- **Prompt:** “next” (Enemy 3).
- **Has text/labels:** No.
- **Quality:** Faces LEFT. White background. Clean.

### 07. `enemy_dacoit_rifleman_v1.png` — 1536×1024 — 1.76 MB
- **Checklist:** Enemy sheet: dacoit rifleman (first attempt)
- **File ID:** `file_00000000cdb0821180b0985885870ad6`
- **Prompt:** Generated after “this is just for the game not real” (Enemy 4). User later said “remove the text.”
- **Has text/labels: YES — do not use in sprites.**
  - Top-left red banner: **“TURBANED DACOIT (RIFLEMAN)”** and **“ENEMY SPRITE SHEET”**
  - Left column row labels on beige tags: **IDLE (4 FRAMES)**, **WALK (8 FRAMES)**, **ATTACK (RIFLE SHOT) (6 FRAMES)**, **HURT (4 FRAMES)**, **DEATH (6 FRAMES)**
  - Crop: drop the entire left label column (~first 18% of the width) and the top-left title banner. Frames themselves are clean and face LEFT.
- **Quality:** Usable after cropping labels. No clean text-free regeneration is in this share (ChatGPT offered a sandbox “clean PNG” that was not a new public image).

### 08. `enemy_dacoit_rifleman_v2.png` — 1536×1024 — 1.99 MB
- **Checklist:** Enemy sheet: dacoit rifleman (second attempt; still has labels)
- **File ID:** `file_00000000ebb881faa9bbb50bd42e41bb`
- **Has text/labels: YES — do not use in sprites. This version has more text than v1.**
  - Top-left portrait plus large title **“TURBANED DACOIT”** and subtitle **“Rifle Gunner (Enemy)”**
  - Top-right 5-view turnaround (usable if the title is cropped away)
  - Left column: **IDLE (4 Frames)**, **WALK (8 Frames)**, **ATTACK (SHOOT) (6 Frames)**, **HURT (4 Frames)**, **DEATH (5 Frames)**
  - Horizontal rule lines across the sheet
  - Crop: remove the title block and left label column; keep the animation rows (face LEFT) and optionally the unlabeled turnaround at top right.
- **Quality:** Prefer v1 or v2 frames after masking text. There is no label-free dacoit sheet in this download.

### 09. `enemy_bald_bouncer.png` — 1536×1024 — 1.97 MB
- **Checklist:** Enemy sheet: bald bouncer
- **File ID:** `file_00000000f7708211bfc73784b4c31ef7`
- **Prompt:** “Next: Huge Bald Bouncer with Brass Knuckles.”
- **Has text/labels:** No.
- **Quality:** White background. Idle is front-facing; walk faces LEFT (correct). **Punch/attack row faces RIGHT** (wrong — flip those frames or regenerate).

### 10. `enemy_suit_gunman.png` — 1536×1024 — 1.65 MB
- **Checklist:** Enemy sheet: suit gunman
- **File ID:** `file_0000000035fc8211b111e4e851fa65e2`
- **Prompt:** “next Black Suit Gunman”
- **Has text/labels:** No.
- **Quality:** Faces LEFT. White background. Outfit drifts from the line-up (open jacket, red shirt vs closed brown suit).

### 11. `boss_lineup_v1.png` — 1536×1024 — 3.54 MB
- **Checklist:** Boss line-up v1 (also includes a Pappu animation block)
- **File ID:** `file_0000000013bc81f8bdee27d61c771bbd`
- **Prompt:** Combined “boss sheet of 6 bosses, front and side” plus “sprite sheet for boss [name]”.
- **Has text/labels: YES — lower half only.**
  - Top row: six close-up portraits and front/side bodies — **no name captions** (best source if you crop boss portraits from this share).
  - Cream / paper background, not white.
  - Lower half is a Pappu Shetty animation with left-side labels: **IDLE**, **WALK**, **ATTACK 1 CLEAVER SWING**, **ATTACK 2 BELLY CHARGE**, **ATTACK 3 FLESH-HOOK THROW**, **HURT**, **DEATH**.
  - Crop: use the top portrait + body strip for the line-up; do not use the labelled lower rows (prefer `boss_pappu_shetty.png` instead).
- **Quality:** Useful as a line-up / portrait source. Background is beige, not white.

### 12. `boss_lineup_v2.png` — 1536×1024 — 3.32 MB
- **Checklist:** Boss line-up v2
- **File ID:** `file_0000000088b881faaba5acecc64a8902`
- **Has text/labels: YES — heavy. Do not use name plates in-game.**
  - Name plates on each portrait: **PAPPU SHETTY**, **KESAR SINGH**, **RANI CHANDRIKA**, **LOHAR**, **AGHORI BABA**, **VIKRAM MALHOTRA**
  - Bottom-left large **“PAPPU SHETTY”**
  - Lower animation labels: **IDLE**, **WALK**, **SPECIAL 1 CLEAVER SLASH**, **SPECIAL 2 HOOK THROW**, **SPECIAL 3 CHARGE**, **HURT**, **DEATH**
  - Crop: if you use the portraits, cut off the name bars under each head. Prefer v1 portraits (no names) or the individual boss sheets.
- **Quality:** Also shows weapons under each boss (cleaver/hook, rifle, talwars/whip, chainsaw/mask, trident/skulls, revolver/cane) — handy reference. Beige background. User then asked for one-by-one sheets “without any text in a white bg png.”

### 13. `boss_pappu_shetty.png` — 1536×1024 — 2.13 MB
- **Checklist:** Boss sheet: Pappu Shetty
- **File ID:** `file_00000000fc9881faa2a5f9ababd49ca0`
- **Prompt:** “give me one by one like without any text in a white bg png”
- **Has text/labels:** No.
- **Quality:** Faces LEFT. White background. Idle, walk, cleaver attacks, hurt, death. Clean. Use this over the labelled Pappu blocks on the line-up sheets.

### 14. `boss_kesar_singh.png` — 1536×1024 — 1.88 MB
- **Checklist:** Boss sheet: Kesar Singh
- **File ID:** `file_00000000212881fa8d205a0df81d72f6`
- **Has text/labels:** No.
- **Quality:** Faces LEFT. White background. Rifle, melee, grenade/explosion, hurt, death. Clean.

### 15. `boss_rani_chandrika.png` — 1536×1024 — 1.89 MB
- **Checklist:** Boss sheet: Rani Chandrika
- **File ID:** `file_00000000f2a081fa8592350e031c333f`
- **Has text/labels:** No.
- **Quality:** White background, no labels. **Walk, sword, and whip attacks all face RIGHT** (wrong — bosses should face LEFT; flipX the side-view rows). Idle is mostly front-facing.

### 16. `boss_lohar.png` — 1536×1024 — 2.19 MB
- **Checklist:** Boss sheet: Lohar
- **File ID:** `file_000000007d288211919c3f5aff8f564a`
- **Has text/labels:** No.
- **Quality:** Faces LEFT. White background. Chainsaw swings, charge, hurt, death. Clean.

### 17. `boss_aghori_baba.png` — 1536×1024 — 2.14 MB
- **Checklist:** Boss sheet: Aghori Baba
- **File ID:** `file_00000000faf081fa8e75685cb1687f83`
- **Has text/labels:** No.
- **Quality:** Faces LEFT. White background. Trident, skull/fire specials, ground ritual, hurt, death. Clean.

### 18. `boss_vikram_malhotra.png` — 1536×1024 — 2.00 MB
- **Checklist:** Boss sheet: Vikram Malhotra
- **File ID:** `file_0000000088c881f8a078660a74208daf`
- **Has text/labels:** No.
- **Quality:** Faces LEFT. White background. Walk with cape, revolver, sword-cane, explosive throw, hurt, death. Clean. Cape is missing from some idle frames.

### 19. `chapters_composite_v1.png` — 1672×941 — 3.18 MB
- **Checklist:** Not a level background (6-up story composite)
- **File ID:** `file_0000000085d48211aab8a63f6c7ab902`
- **Prompt:** “Give me single image for each story in 16:9” plus the 6-chapter synopsis. ChatGPT first produced multi-panel composites.
- **Has text/labels:** No.
- **Quality:** 2×3 grid of all six locations. Mood reference only — too small if cropped (each panel is about 836×313). Not layered.

### 20. `bg_dharavi_v1.png` — 1672×941 — 3.09 MB
- **Checklist:** Background: Dharavi (alt)
- **File ID:** `file_00000000e87c8211ae1cfd1242d0c53a`
- **Has text/labels:** No.
- **Quality:** Single 16:9 Mumbai slum-rooftop sunset, Sea Link in the distance. Not split into far/mid/near layers.

### 21. `chapters_composite_v2.png` — 1672×941 — 3.22 MB
- **Checklist:** Not a level background (6-up composite)
- **File ID:** `file_00000000f1e882119f2cb765f55a6718`
- **Has text/labels:** No.
- **Quality:** Another 2×3 grid of the six locations. Reference only.

### 22. `bg_dharavi_v2.png` — 1672×941 — 2.90 MB
- **Checklist:** Background: Dharavi (alt)
- **File ID:** `file_000000003ab082119e827231795b7d7b`
- **Has text/labels:** No.
- **Quality:** Single 16:9 rooftop sunset (not a composite, despite an early thumbnail that looked split). Strong alternate to `bg_dharavi.png`. Not layered.

### 23–25. `chapters_composite_v3.png` … `chapters_composite_v5.png` — each 1672×941
- **Checklist:** Not level backgrounds (more 6-up composites)
- **File IDs:**
  - v3 `file_000000004ccc82119f7073736758061f` (3.27 MB)
  - v4 `file_000000007acc81fa9022fce0dd3377a4` (3.35 MB)
  - v5 `file_000000001ac482119b15c0ab9cdc9b92` (3.20 MB)
- **Has text/labels:** No.
- **Quality:** Same 2×3 chapter grid, slightly different paintings. Reference only.

### 26. `bg_dharavi_v3.png` — 1672×941 — 3.18 MB
- **Checklist:** Background: Dharavi (alt)
- **File ID:** `file_00000000411c81fa800d907fd75edecf`
- **Has text/labels:** No.
- **Quality:** Another single Dharavi rooftop sunset. Not layered.

### 27. `bg_dharavi.png` — 1672×941 — 2.89 MB
- **Checklist:** Background: Dharavi (preferred start of the one-by-one series)
- **File ID:** `file_000000000a888211b562a68a2dd1b88b`
- **Prompt:** “give me single single image one by one”
- **Has text/labels:** No (a satellite dish has tiny unreadable markings only).
- **Quality:** Strong playable-looking rooftop: laundry, water tank, Sea Link, tiled terrace in the foreground. Still a single flat painting, not far/mid/near layers. `bg_dharavi_v1` / `_v2` / `_v3` are good alternates.

### 28. `bg_train_v1.png` — 1672×941 — 2.85 MB
- **Checklist:** Background: train v1 (not side-on)
- **File ID:** `file_000000007e4c8211bcd506c1af513d14`
- **Has text/labels:** No.
- **Quality:** Shot from on top of a wagon looking along a curving train — cinematic, not a side-scroller. Superseded by `bg_train.png`. Could be a cutscene still.

### 29. `bg_thar_fort.png` — 1672×941 — 3.00 MB
- **Checklist:** Background: Thar desert fort
- **File ID:** `file_0000000082648211ad639e70f286dbc8`
- **Has text/labels:** No.
- **Quality:** Single ruined-fort sunset. Not layered.

### 30. `bg_kolkata_shipyard.png` — 1672×941 — 2.94 MB
- **Checklist:** Background: Kolkata shipbreaking yard
- **File ID:** `file_000000003a4481fa804bc852bf1351a8`
- **Has text/labels:** No.
- **Quality:** Single shipyard sunset with hulls and cranes. Not layered.

### 31. `bg_varanasi_ghats_v1.png` — 1672×941 — 2.94 MB
- **Checklist:** Background: Varanasi ghats (first)
- **File ID:** `file_000000001dc08211b526a1f4c6856126`
- **Has text/labels:** No.
- **Quality:** Night ghats, fires, moon. Not layered.

### 32. `bg_varanasi_ghats.png` — 1672×941 — 3.02 MB
- **Checklist:** Background: Varanasi ghats (later attempt)
- **File ID:** `file_00000000c560821198f61a19733ac6df`
- **Has text/labels:** No.
- **Quality:** Similar night ghats, slightly different composition. Not layered. Either v1 or this is usable.

### 33. `bg_delhi_penthouse.png` — 1672×941 — 2.74 MB
- **Checklist:** Background: Delhi penthouse / rooftop
- **File ID:** `file_000000009ddc8211ae6afdc8e5f9d8d5`
- **Has text/labels:** No name labels. The helipad has a standard **“H”** marking (in-world, fine to keep or paint out).
- **Quality:** Rainy luxury rooftop, helipad, India Gate in the distance. Matches the brief well. Not layered. Night/moon rather than heavy rain, but wet ground is there.

### 34. `bg_train.png` — 1672×941 — 2.75 MB
- **Checklist:** Background: train (preferred, horizontal redo)
- **File ID:** `file_0000000025288211bb36cbece0f06a1c`
- **Prompt:** “the train should be horizontal goiny”
- **Has text/labels:** No.
- **Quality:** True side-on freight wagons, desert, fort on the ridge. Best train background for a side-scroller. Still not split into layers, and it is a short 3-car crop rather than a long looping train.

### 35. `tileset_a.png` — 1536×1024 — 2.74 MB
- **Checklist:** Tileset A (this chat used one combined tileset prompt that also asked for ghat steps, marble, spikes and chains)
- **File ID:** `file_000000005ea482118becd5e5f4a61cdb`
- **Has text/labels:** No.
- **Quality:** Strong painted set: tin shacks, train roof, sandstone, girders, ghat steps, marble floor, ladders, crates, drums, pots, spikes, chains, banners. **Black background** (good for extraction). Not a uniform tile grid — many pieces are whole wall chunks that need to be sliced. No separate tileset B.

### 36. `items.png` — 1774×887 — 3.44 MB
- **Checklist:** Items / weapons
- **File ID:** `file_000000003124821187233235c42ef31f`
- **Has text/labels:** No sheet labels. In-world markings only: **₹** on coins, **₹500** / note typography on the rupee bundle, red cross on the medkit. Fine as icon art; do not treat those as UI fonts.
- **Quality:** Clean 5×3 icon grid on dark red tiles: kukri, bagh nakh, chain, pistol, shotgun, molotov, grenade, chainsaw, roti, chai, medkit, ammo box, coins, rupee bundle, key. All requested items are present.

### 37. `vfx_a.png` — 1536×1024 — 1.55 MB
- **Checklist:** VFX sheet A
- **File ID:** `file_000000003e408211ade3b4bb1e2f22d2`
- **Has text/labels:** No.
- **Quality:** Black background. Blood splatters, slash trails, impact flashes, muzzle flash, explosion, dust, fire loop, ink-splash finisher. **The finisher portrait uses the bun-and-beard hero, not turnaround Rudra.** No VFX B sheet (bone-crack, gore chunks, rage aura, etc.).

### 38. `hud.png` — 1672×941 — 1.87 MB
- **Checklist:** HUD and touch controls
- **File ID:** `file_000000009a4c8211ad42eb9d15f272c5`
- **Has text/labels:** Yes, but this is **UI art**, not character-name labels: **“5 HITS”**, **“10 HITS”**, **“25 COMBO”**, ammo **“6 / 24”**, pause icon. Use or replace with a bitmap font; do not treat it as a complete number set.
- **Quality:** Bars, joystick, and action buttons are usable. **Hero portrait does not match turnaround Rudra** (topknot, full beard, red cloak — same off-model as the title screen).

### 39. `screen_title.png` — 1672×941 — 2.88 MB
- **Checklist:** Title screen
- **File ID:** `file_000000001ee481f883d30b9efa1acff1`
- **Prompt:** 16:9 title screen, Rudra with a bloody kukri, burning Mumbai skyline, brush title “RUDRA”.
- **Has text/labels:** **“RUDRA”** in large red brush letters — this is intentional title lettering, not a sprite label.
- **Quality:** Strong poster, Gateway of India and the Taj hotel burning. **Hero is off-model:** hair in a bun, full beard, white shirt and red cloak, no bandana, no bagh nakh. Does not match `hero_turnaround.png`. Chat ended after this image; Game Over / Chapter Complete / Victory / Loading were never generated.

---

## Text/label summary (crop or mask before use in sprites)

| File | Where the text is | Action |
|---|---|---|
| `enemy_dacoit_rifleman_v1.png` | Top-left title banner; left row tags IDLE/WALK/ATTACK/HURT/DEATH | Crop left column + title |
| `enemy_dacoit_rifleman_v2.png` | “TURBANED DACOIT” / “Rifle Gunner (Enemy)”; left row tags | Crop title block + left column |
| `boss_lineup_v1.png` | Lower-half Pappu row labels (IDLE, WALK, ATTACK 1–3, HURT, DEATH) | Use top strip only; ignore labelled rows |
| `boss_lineup_v2.png` | Name plates on all 6 portraits; “PAPPU SHETTY” at bottom left; animation row labels | Crop names; prefer individual boss sheets |
| `hud.png` | Combo / hits / ammo numerals (UI) | OK as HUD art; not a font sheet |
| `screen_title.png` | Word “RUDRA” (title) | Keep on the title screen only |
| `items.png` | ₹ / ₹500 on currency icons | In-world prop art, OK |
| `bg_delhi_penthouse.png` | Helipad “H” | In-world marking, optional |

All other character sheets in this folder are label-free.

---

## Still missing from the ~50-item checklist

Generated in this share: hero turnaround; one combined hero moves sheet; enemy line-up; all 6 enemy sheets (dacoit only with labels); boss line-up (two versions, both mixed with Pappu anim + labels); all 6 individual boss sheets; 6 level locations (plus extras/composites); one combined tileset; items; VFX A; HUD; title screen.

**Not generated (still needed):**

- Hero moves sheet B (chain, shotgun, molotov, etc.) and hero finishers
- 6 dedicated square boss portraits (can temporarily crop the unlabelled heads from `boss_lineup_v1.png`)
- Tileset B as its own sheet
- Vehicles sheet (jeep, train car, bike, crane hook, boat)
- 4 prop sheets (Mumbai, desert fort, shipyard, Varanasi)
- VFX sheet B
- Menu UI sheet (Play, Continue, Chapters, Settings, etc.)
- Brush number / font sheet (0–9, COMBO, K.O., CHAPTER, BOSS)
- Screens: Game Over, Chapter Complete, Victory, Loading
- All 18 story cutscene panels (3 per chapter). The chat stopped after the title screen and asked which cutscene to do first.

Also not in the share: a **label-free dacoit sheet**, and **layered** (far / mid / near) versions of the six backgrounds.

---

## Quality issues to watch in the build

- **Wrong facing:** Rani Chandrika’s walk and attacks face RIGHT. The bouncer’s punch row faces RIGHT. Enemy line-up side views face RIGHT. Everything else that should be side-on is correct (hero RIGHT, other enemies/bosses LEFT).
- **Hero inconsistency:** `hero_turnaround.png` and `hero_moves.png` are the real Rudra (bandana, khaki kurta, bagh nakh). `screen_title.png`, the HUD portrait, and the VFX finisher head are a different man (topknot, full beard, white shirt, red cloak). Prefer the turnaround design; regenerate title/HUD/VFX portrait to match.
- **Not production atlases:** Uneven spacing, mixed front/side idle, white or cream or black grounds depending on the sheet.
- **Backgrounds are single paintings**, not parallax layer sheets.
- **Style is on brief:** hand-drawn comic ink, thick outlines, dusty orange/blood-red, not 3D, not anime, not cute.
- Composites v1–v5 are duplicates of the same six-chapter idea; keep them as art reference only.

---

## Contact sheet

`_contact_sheet.jpg` — 1960×2676, thumbnails of all 39 images with filenames and pixel sizes.

---

## Added 2026-12-02: grab & throw sheets (`grab_throw/`)

| File | Size | Contents |
|---|---|---|
| `grab_throw/gang_grab_throw.png` | 1536×1024, white bg | 6 rows (chain goon, lathi thug, knife gangster, dacoit rifleman, bald bouncer, suit gunman). Each row has the enemy idle, Rudra's grab sequence with the enemy (reach, clinch ×2, lift, overhead, carry), Rudra's throw follow-through, then the enemy airborne, tumbling, landing and lying. No text. |
| `grab_throw/boss_grab_throw.png` | 1536×1024, cream paper bg, thin row dividers | 6 rows (Pappu, Kesar, Rani, Lohar, Aghori, Vikram). Each row has a square boss portrait with no name plate, the boss idle, the same grab/throw sequence with Rudra, then the boss airborne, tumbling, landing and lying. No text. |

The game uses all of it. `tools/grab_seg.py` and `tools/grab_build.py` segment and matte the frames (white or cream paper, divider lines and ground-shadow strokes removed), apply a 4× Real-ESRGAN upscale, and normalise the scale (Rudra matches the existing hero sprite, and victims match their own idle). They write `p0`–`p5`, `pt` and `k0`–`k3` into each character's atlas, and save the six portraits as `portrait_<boss>.webp`. The idle column is used only as a scale reference.
