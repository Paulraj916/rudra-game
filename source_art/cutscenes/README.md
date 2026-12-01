# Chapter cutscene art (start / end of each chapter)

Re-fetched the ChatGPT share on 2026-12-01: it still has the same 39 images as MANIFEST.md, so no new
comic cutscene panels came through. ChatGPT share links are snapshots, so to pick up new images the
conversation has to be shared again with a new link.

Drop panels here, then run `python3 tools/build_assets.py cutscenes` (or upscale by hand) and register them in
`public/assets/slots.json` as `cut_ch<N>_start` / `cut_ch<N>_end` (see the main README).
