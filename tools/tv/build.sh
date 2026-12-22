#!/usr/bin/env bash
# Baut public/tv/*.webm und *.mp4 aus den Rohvideos. Aufruf: tools/tv/build.sh <Ordner mit Rohvideos> [Sendung ...]
# Schneidet auf 1,3:1, macht das Bild weich wie VHS (schmale Farbe, Farbsaum) und lässt den Ton weg.
# Bildzeilen, Rauschen und Wölbung kommen im Spiel vom Röhrenbild (makeScreen), hier also nicht doppelt.
set -euo pipefail
raw=$(realpath "$1"); shift
out=$(realpath "$(dirname "$0")/../../public/tv")
only=" $* "

# id | Rohvideo | Zuschnitt | Bearbeitung
fit="scale=416:320:force_original_aspect_ratio=increase:flags=area,crop=416:320"
film="crop=iw*0.72:ih*0.9" # schneidet den schwarzen Filmrand weg
warm="eq=saturation=0.85:contrast=0.95:brightness=0.02:gamma_r=1.04"
sick="eq=saturation=0.4:contrast=1.18:brightness=-0.05:gamma_g=1.06"
vhs="gblur=sigma=0.5,chromashift=cbh=2:crh=-2"

make() {
  local id=$1 src=$2 cut=$3 fx=$4
  [[ "$only" != "  " && "$only" != *" $id "* ]] && return 0
  [[ -f "$raw/$src.mp4" ]] || { echo "fehlt: $src.mp4"; return 0; }
  ffmpeg -v error -y -i "$raw/$src.mp4" -an -vf "$cut,$fit,$fx,$vhs,fps=25,format=yuv420p" \
    -c:v libx264 -preset medium -crf 25 -profile:v main -movflags +faststart "$out/$id.mp4" \
    -an -vf "$cut,$fit,$fx,$vhs,fps=25,format=yuv420p" \
    -c:v libvpx-vp9 -b:v 0 -crf 36 -deadline good -cpu-used 4 -row-mt 1 -g 50 "$out/$id.webm"
  echo "$id"
}
mkdir -p "$out"
full="null"
pillar="crop=iw*0.74:ih*0.95" # schneidet schwarze Ränder links und rechts weg
# Das Rohvideo „sonnenaufgang“ ist ein Untergang: rückwärts geht die Sonne auf
boom="split[a][b];[b]reverse[r];[a][r]concat" # vor und zurück, damit die Schleife keinen Sprung hat
zoom() { # langsam heranfahren: Stärke, Zielpunkt x, y (0 bis 1)
  local k="$1*min(t,8)/6"
  echo "scale=w='2*trunc(208*(1+$k))':h='2*trunc(160*(1+$k))':eval=frame,crop=416:320:x='416*$k*$2':y='320*$k*$3':exact=1"
}

make sonnenaufgang    sonnenaufgang "$pillar" "reverse,setpts=2*PTS,$warm"
make fruehstueck      fruehstueck   "$film" "$warm"
make aufnahme         aufnahme      "crop=iw*0.74:ih*0.88" "$warm"
make fernsehabend     fernsehabend  "crop=iw*0.7:ih*0.86:iw*0.17:ih*0.07" "$warm"
make schlafbild       schlafbild    "crop=iw*0.74:ih*0.96" "$warm"
make zeiger           zeiger        "$full" "$warm"
make abgleich         abgleich      "crop=iw*0.74:ih*0.9" "$warm"
make sonni            sonni         "$pillar" "$boom,$warm"

make fruehstueck_417  fruehstueck_417 "$film" "$sick,$(zoom 0.35 0.5 0.4)"
make aufnahme_417     aufnahme      "crop=iw*0.74:ih*0.88" "reverse,setpts=1.4*PTS,$sick,$(zoom 0.8 0.5 0.42)"
make unterwegs        unterwegs     "$pillar" "$sick"
make sonnenuntergang  sonnenaufgang "$pillar" "setpts=2*PTS,$sick"
make sonni_417        sonni         "crop=iw*0.6:ih*0.6" "setpts=2.5*PTS,$boom,$sick"
make abgleich_417     abgleich      "crop=iw*0.38:ih*0.52:iw*0.49:ih*0.12" "$sick,$(zoom 0.6 0.7 0.35)"
# Die Augen gehen wieder auf
make schlafbild_417   schlafbild    "crop=iw*0.74:ih*0.96" "reverse,trim=start=1.2,setpts=PTS-STARTPTS,$sick,$(zoom 1.1 0.5 0.33)"
