#!/bin/bash
# Renders the page's clips from the supplementary video's canvas scenes (the paper repository's video folder, read only)
# and encodes them into ../../media/clips, light and dark. Usage: ./render.sh [CLIP...]   (default: all)
#   problem  index.html    Abstract: image/video generation to the O(N^2) cost        1920x540
#   final    final.html    Abstract: spectra, then Coarse / Sparse                     1920x580
#   method   strip.html    Method: one denoising pass, image and video                 1920x400
#   sched    sched.html    Method: coarse and sparse schedules                         1920x610
#   results  results.html  Results: image race, video race, distillation, caching      1920x1080
#   wam      wam.html      World-action chart (cropped by encode_crops.sh)
#   post     post.html     Post-training (JPEG frames: PNG frames of its photos stall the render; cropped)
#   pre      pre.html      Pre-training plot (cropped)
# Each render runs headless Chrome through export_wide.py and takes a few minutes per theme.
set -e
cd "$(dirname "$0")"
D="$(cd ../../media/clips && pwd)"
E="-an -c:v libx264 -preset slow -crf 20 -pix_fmt yuv420p -profile:v high -colorspace bt709 -color_primaries bt709 -color_trc bt709 -movflags +faststart"
page() { case $1 in problem) echo index.html;; final) echo final.html;; method) echo strip.html;; sched) echo sched.html;;
  results) echo results.html;; wam) echo wam.html;; post) echo post.html;; pre) echo pre.html;; esac; }
poster_at() { case $1 in problem) echo 0.8;; final) echo 0.3;; method) echo 0.6;; sched) echo 1.5;; esac; }
names=${*:-"problem final method sched results wam post pre"}
for n in $names; do
  for th in light dark; do
    frames=png; [ $n = post ] && frames=mjpeg
    FRAMES=$frames python3 export_wide.py "$PWD/r_${n}_$th.mp4" $th $(page $n) 2>&1 | grep -E '^(wrote|export)'
    case $n in problem|final|method|sched)
      ffmpeg -nostdin -v error -y -i r_${n}_$th.mp4 $E $D/${n}_$th.mp4
      ffmpeg -nostdin -v error -y -ss $(poster_at $n) -i r_${n}_$th.mp4 -frames:v 1 -vf scale=1280:-1 -q:v 4 $D/${n}_$th.jpg;;
    esac
  done
  case $n in results) ./encode_results.sh;; wam|post|pre) ./encode_crops.sh $n;; esac
done
rm -f r_*.mp4
echo done: $names
