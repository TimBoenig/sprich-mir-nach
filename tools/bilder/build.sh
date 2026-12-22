#!/usr/bin/env bash
# Macht aus den Rohbildern (webp oder png, Namen wie in public/bilder) kleine WebP-Dateien für das Spiel. Braucht ImageMagick.
#   tools/bilder/build.sh <Ordner mit Rohbildern> [Name ...]
set -euo pipefail
ROH="$1"; shift
ZIEL="$(cd "$(dirname "$0")/../.." && pwd)/public/bilder"
mkdir -p "$ZIEL"
roh() { ls "$ROH/$1".{png,webp,jpg} 2>/dev/null | head -1 || true; }
klein() { # Name, größte Kante, Güte
  convert "$(roh "$1")" -strip -resize "$2x$2>" -quality "$3" -define webp:method=6 "$ZIEL/$1.webp"
}
if [ $# -eq 0 ]; then set -- $(ls "$ROH" | sed 's/\.[a-z]*$//' | sort -u) kontaktbogen; fi
for n in "$@"; do
  case "$n" in
    stimmen_schlaf|titelbild) ;; # nur Vorlage für den Kontaktbogen; Titelbild liegt in docs/art
    kontaktbogen) # 0409 bis 0416 und ein leeres Feld für 0417, mit Nummern wie auf einem Filmstreifen
      t=$(mktemp -d); q=$(roh stimmen_schlaf); w=$(identify -format %w "$q"); h=$(identify -format %h "$q")
      for i in 1 2 3 4 5 6 7 8; do convert "$q" -crop "$((w/3-12))x$((h/3-12))+$((i%3*w/3+6))+$((i/3*h/3+6))" +repage -resize 200x250! "$t/$i.png"; done
      convert "$t/8.png" -fill '#0b0a08' -colorize 97 "$t/9.png"
      for i in 1 2 3 4 5 6 7 8 9; do convert "$t/$i.png" -bordercolor '#14110d' -border 6x4 -gravity south -background '#14110d' -splice 0x20 -fill '#d8b56a' -pointsize 15 -annotate +0+3 "04$(printf %02d $((i+8)))" "$t/f$i.png"; done
      montage "$t"/f[1-9].png -tile 3x3 -geometry +0+0 "$t/bogen.png"
      convert "$t/bogen.png" -strip -quality 62 -define webp:method=6 "$ZIEL/$n.webp"; rm -r "$t" ;;
    stimmen*|gaeste*) klein "$n" 960 62 ;;
    kinder|kinder_2) klein "$n" 960 55 ;;
    *) klein "$n" 720 60 ;;
  esac
done
du -ch "$ZIEL"/*.webp | tail -1
