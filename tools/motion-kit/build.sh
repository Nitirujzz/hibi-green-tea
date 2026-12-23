#!/bin/sh
# Render every clip, make the sound, join them, and zip the kit (two parts).
set -e; cd "$(dirname "$0")"
node render.mjs & R=$!; python3 audio.py; wait $R
cd out/4_full_mp4
aac="-c:v copy -c:a aac -b:a 192k -ar 48000 -movflags +faststart"
ffmpeg -y -v error -i demo.mp4 -i ../demo_audio.wav $aac -af loudnorm=I=-14:TP=-1 hibi-motion-demo.mp4 && rm demo.mp4
for k in 01_logo-sting 09_end-card; do ffmpeg -y -v error -i $k.mp4 -i ../5_sound/$k.wav $aac tmp.mp4 && mv tmp.mp4 $k.mp4; done
cd .. && cp ../README.md . && rm -f *.zip
zip -qr hibi-motion-kit_1-main.zip README.md 1_* 3_* 4_* 5_*
zip -qr hibi-motion-kit_2-blank.zip README.md 2_*
