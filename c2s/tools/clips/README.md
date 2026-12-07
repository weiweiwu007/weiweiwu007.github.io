# Clips of the project page

These scripts render the page's video clips (`../../media/clips/*_light.mp4` and `*_dark.mp4`) from the canvas scenes of
the supplementary video in the paper repository's `video` folder, which they only read. Set `C2S_VIDEO_DIR` to that
folder's path before running them.

- `render.sh [CLIP...]` renders and encodes clips, both themes; see its header for the list. Needs Google Chrome,
  ffmpeg and python3.
- `export_wide.py OUT light|dark PAGE` renders one page: it serves this folder under `/wide/` and everything else from
  the video folder, opens the page headless with `?export`, and pipes the frames into ffmpeg.
- `*.html` are the pages, one per clip; `problem_wide.js`, `final_wide.js`, `method_strip.js`, `sched_strip.js` and the
  `res_*.js` files are copies of the video's scenes with a new layout for the page's shorter frames and the page's
  section background (`#fff` / `#f5f5f7` light, `#090d12` dark); `*_cut.js` pick the stretch of a scene to keep.
- `export.js` posts lossless PNG frames, so flat backgrounds keep their exact colour; `export_jpg.js` posts JPEG frames
  for the post-training clip, whose photos stall a PNG render (`encode_crops.sh` nudges its background back).
- `assets/12_pretrain/*_dark.svg`: the pre-training plot's dark layers with the page's dark background in place of black.
