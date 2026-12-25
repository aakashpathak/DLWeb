#!/usr/bin/env bash
# ./make.sh                      every video, start to finish
# ./make.sh 01 07                just these
# STEPS="sound join" ./make.sh   redo the music only (steps: sound picture join)
# AVATAR=/path/to/photo.png      puts the photo on the end card
set -euo pipefail
cd "$(dirname "$0")"
export OMP_NUM_THREADS=1 OPENBLAS_NUM_THREADS=1 STEPS="${STEPS:-sound picture join}"
one() {
  set -euo pipefail
  local id=$1 f name title; f=$(basename "$(ls scenes/"$id"-*.mjs)" .mjs)
  node render.mjs trace "$id" > /dev/null
  [[ $STEPS != *sound* ]] || python3 audio/synth.py "out/trace/$f.json" "out/audio/$f.wav"
  [[ $STEPS != *picture* ]] || node render.mjs video "$id"
  [[ $STEPS == *join* ]] || return 0
  title=$(python3 -c "import json,sys; print(json.load(open(sys.argv[1]))['title'])" "out/trace/$f.json")
  name="$id - $(python3 -c "import re,sys; print(re.sub(r'[^A-Za-z0-9 -]', '', sys.argv[1].replace('&', 'and')).strip())" "$title")"
  mkdir -p out/final
  ffmpeg -y -loglevel error -i "out/silent/$f.mp4" -i "out/audio/$f.wav" -map 0:v -map 1:a -c:v copy -c:a aac -b:a 256k -ar 48000 -t 30 \
    -metadata title="$title" -metadata artist="Aakash Pathak" -movflags +faststart "out/final/$name.mp4"
  echo "$name.mp4"
}
export -f one
if [ $# -gt 0 ]; then ids=("$@"); else mapfile -t ids < <(ls scenes | cut -c1-2); fi
printf '%s\n' "${ids[@]}" | xargs -P "${JOBS:-4}" -I{} bash -c 'one {}'
