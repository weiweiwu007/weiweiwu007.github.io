#!/bin/bash
# The Results clip is dense grids of noisy pictures: two-pass at a fixed rate keeps it near 20 MB.
set -e
cd "$(dirname "$0")"
D="$(cd ../../media/clips && pwd)"
E="-an -c:v libx264 -preset slow -pix_fmt yuv420p -profile:v high -colorspace bt709 -color_primaries bt709 -color_trc bt709"
for th in light dark; do
  ffmpeg -nostdin -v error -y -i r_results_$th.mp4 $E -b:v 2500k -pass 1 -passlogfile pl_$th -f mp4 /dev/null
  ffmpeg -nostdin -v error -y -i r_results_$th.mp4 $E -b:v 2500k -pass 2 -passlogfile pl_$th -movflags +faststart $D/results_$th.mp4
done
rm -f pl_*
echo encoded
