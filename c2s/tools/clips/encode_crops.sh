#!/bin/bash
# Crops and encodes the World-Action chart, pre-training and post-training clips for the page. Usage: encode_crops.sh NAME...
set -e
cd "$(dirname "$0")"
D="$(cd ../../media/clips && pwd)"
E="-an -c:v libx264 -preset slow -crf 20 -pix_fmt yuv420p -profile:v high -colorspace bt709 -color_primaries bt709 -color_trc bt709 -movflags +faststart"
# The post-training clip is rendered from JPEG frames, which land its flat background one code value off in YUV:
# nudge those values back so it decodes like the other clips.
fix() { case $1:$2 in post:light) echo ",lutyuv=v=val+1";; post:dark) echo ",lutyuv=y=val+1:u=val+1";; esac; }
crop() { case $1 in wam) echo 910:600:950:290;; pre) echo 1340:880:280:130;; post) echo 1920:990:0:90;; esac; }
for n in "$@"; do for th in light dark; do
  ffmpeg -nostdin -v error -y -i r_${n}_$th.mp4 -vf crop=$(crop $n)$(fix $n $th) $E $D/${n}_$th.mp4
  ffmpeg -nostdin -v error -y -sseof -0.3 -i $D/${n}_$th.mp4 -frames:v 1 -q:v 4 $D/${n}_$th.jpg
done; done
echo encoded "$@"
