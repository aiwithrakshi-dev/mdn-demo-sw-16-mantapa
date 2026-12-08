#!/usr/bin/env bash
# Mantapa · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
# mydesignnexus
set -euo pipefail
cd "$(dirname "$0")/.."
inputs=()
filter=""
for number in $(seq 1 9); do
  id=$(printf '%02d' "$number")
  inputs+=(-i "film/audio/$id.wav")
  index=$((number - 1))
  filter+="[$index:a]aresample=48000,aformat=channel_layouts=mono"
  if [ "$number" -lt 9 ]; then filter+=",apad=pad_dur=0.65"; fi
  filter+="[a$index];"
done
filter+="[a0][a1][a2][a3][a4][a5][a6][a7][a8]concat=n=9:v=0:a=1[aout]"
ffmpeg -hide_banner -loglevel warning -y "${inputs[@]}" -filter_complex "$filter" -map '[aout]' -ar 48000 film/audio/narration.wav
manus-speech-to-text film/audio/narration.wav --granularity word
