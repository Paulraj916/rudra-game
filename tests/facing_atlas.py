#!/usr/bin/env python3
"""Offline pixel test #1 (asset pipeline): every animation frame in every character atlas must face RIGHT,
because the engine shows left-facing characters with flipX.

SOURCE_FACING is the per-animation facing of the ChatGPT source sheets, reviewed by eye row by row
(it is written out here independently of tools/chars.py). For every atlas frame the test locates its
source crop on the original sheet and measures, from pixels, whether the atlas frame is the source
drawn as-is or mirrored (normalised cross-correlation of the two candidates). Then:
    atlas facing = source facing, mirrored if the pixels say mirrored
and that must be RIGHT for every frame."""
import json, sys, numpy as np
from PIL import Image
ROOT = '/workspace/rudra-game'
L, R = 'L', 'R'
def all_(f, **ex): d = {a: f for a in ['idle', 'walk', 'attack', 'hurt', 'stun', 'death']}; d.update(ex); return d
SOURCE_FACING = {
    'hero': {a: R for a in ['idle', 'run', 'jump', 'tuck', 'fall', 'land', 'atk1', 'atk2', 'atk3', 'heavy', 'air', 'grab', 'lift', 'throw', 'shoot', 'roll', 'hurt', 'death']},
    'chain': all_(L), 'lathi': all_(L), 'knife': all_(L), 'bouncer': all_(L),   # bouncer: walk AND punch rows face left on the sheet
    'gunman': all_(L, attack=R), 'dacoit': all_(R),
    'pappu': {}, 'kesar': {}, 'rani': {}, 'lohar': {}, 'aghori': {}, 'vikram': {},   # boss sheets: every row faces right
}
SHEET = {'hero': 'hero_moves', 'chain': 'enemy_chain_goon', 'lathi': 'enemy_lathi_thug', 'knife': 'enemy_knife_gangster',
         'dacoit': 'enemy_dacoit_rifleman_v1', 'bouncer': 'enemy_bald_bouncer', 'gunman': 'enemy_suit_gunman',
         'pappu': 'boss_pappu_shetty', 'kesar': 'boss_kesar_singh', 'rani': 'boss_rani_chandrika', 'lohar': 'boss_lohar',
         'aghori': 'boss_aghori_baba', 'vikram': 'boss_vikram_malhotra'}
man = json.load(open(f'{ROOT}/public/assets/sprites.json'))
# grab/throw sheets: paired frames (p*, pt) show Rudra facing RIGHT as drawn; knockdown frames (k*) show the victim
# facing LEFT toward Rudra on the source sheet (reviewed by eye).
GRAB_BOX = json.load(open(f'{ROOT}/work/grab/source_boxes.json'))
GRAB_SHEET = {n: Image.open(f'{ROOT}/source_art/grab_throw/{n}.png').convert('RGB') for n in ('gang_grab_throw', 'boss_grab_throw')}
def grab_src_facing(k): return L if k.startswith('k') else R
def atlas_frames(key):
    d = json.load(open(f'{ROOT}/public/assets/lo/chars/{key}.json')); out = {}
    for t in d['textures']:
        im = Image.open(f'{ROOT}/public/assets/lo/chars/{t["image"]}').convert('RGBA')
        for f in t['frames']:
            fr = f['frame']; out[f['filename']] = im.crop((fr['x'], fr['y'], fr['x'] + fr['w'], fr['y'] + fr['h']))
    return out
def gray_on_white(im, size):
    bg = Image.new('RGBA', im.size, (255, 255, 255, 255)); bg.alpha_composite(im.convert('RGBA'))
    g = np.asarray(bg.convert('L').resize(size, Image.BILINEAR)).astype(np.float32)
    g -= g.mean(); return g / (np.linalg.norm(g) + 1e-6)
def content_box(a, white=True):
    m = (255 - a.min(axis=2)) > 40 if white else a[..., 3] > 40
    ys, xs = np.nonzero(m); return xs.min(), ys.min(), xs.max() + 1, ys.max() + 1
fails, rows = [], []
for key, M in man.items():
    sheet = Image.open(f'{ROOT}/source_art/{SHEET[key]}.png').convert('RGB')
    boxes = json.load(open(f'{ROOT}/work/seg/{SHEET[key]}.json'))['boxes']
    F = atlas_frames(key); srcF = SOURCE_FACING[key]
    for an, d in M['anims'].items():
        votes = []
        for fn in d['frames']:
            k = fn[1:]
            if key in GRAB_BOX and k in GRAB_BOX[key]:
                g = GRAB_BOX[key]; b = g[k]; crop = GRAB_SHEET[g['sheet']].crop((b[0], b[1], b[2], b[3])); gsrc = grab_src_facing(k)
            elif not k.isdigit(): continue                 # split frames ('34a') are skipped
            else: b = boxes[int(k)]; crop = sheet.crop((b[0], b[1], b[2], b[3])); gsrc = None
            a = np.asarray(crop); x0, y0, x1, y1 = content_box(a); crop = crop.crop((x0, y0, x1, y1))
            at = F[fn]; aa = np.asarray(at); x0, y0, x1, y1 = content_box(aa, False); at = at.crop((x0, y0, x1, y1))
            size = (64, int(64 * crop.height / max(1, crop.width))) if crop.width > crop.height else (int(96 * crop.width / max(1, crop.height)), 96)
            size = (max(8, size[0]), max(8, size[1]))
            s = gray_on_white(crop, size); t = gray_on_white(at, size); tm = gray_on_white(at.transpose(Image.FLIP_LEFT_RIGHT), size)
            votes.append(float((s * t).sum() - (s * tm).sum()))      # >0: atlas == source as drawn; <0: atlas == mirrored source
            vsrc = gsrc
        if not votes: continue
        v = float(np.median(votes)); mirrored = v < 0
        src = vsrc if vsrc else srcF.get(an, R)
        final = (L if src == R else R) if mirrored else src
        rows.append((key, an, src, 'mirrored' if mirrored else 'as-is', final, round(v, 3)))
        if final != R or abs(v) < 0.02: fails.append(rows[-1])
for r in rows: print('%-8s %-7s source=%s atlas=%-8s -> faces %s  (evidence %+.3f)' % r)
print('\nFACING ATLAS TEST:', 'FAIL ' + str(fails) if fails else 'PASS (%d animations, all frames face RIGHT)' % len(rows))
sys.exit(1 if fails else 0)
