#!/usr/bin/env bash
# Schneidet die Filmsequenzen (public/film/*.webm und *.mp4) aus den Rohaufnahmen. Aufruf: tools/tv/filme.sh <Ordner> [Film ...]
# Breitbild 960×408, mit Ton. Schrift steht nie im Bild: Titel und Untertitel kommen vom Spiel (deutsch und englisch).
# Korn, Bildzeilen und Lichtschein legt der Abspieler darüber (src/film), sie würden die Dateien nur groß machen.
# Die Musik ist auf diese Schnitte komponiert und kommt aus: python3 tools/sound/musik.py <Ordner>
set -euo pipefail
raw=$(realpath "$1"); shift
out=$(realpath "$(dirname "$0")/../..")/public/film
only=" $* "
mkdir -p "$out"

grade="eq=saturation=0.82:contrast=1.06:gamma_r=1.03:gamma_b=0.97,gblur=sigma=0.4,chromashift=cbh=1:crh=-1"
# Einstellung: Eingang, Name, von, bis, Höhe des Ausschnitts (0 oben, 1 unten), Zusatz
shot() { echo "[$1:v]trim=$3:$4,setpts=PTS-STARTPTS,crop=iw:iw/2.353:0:(ih-oh)*$5,scale=960:408:flags=area${6:+,$6},$grade,fps=25,setsar=1,format=yuv420p[$2]"; }
black() { echo "color=c=black:s=960x408:r=25:d=$2,setsar=1,format=yuv420p[$1]"; }

# film <Name> <Filter> <Eingänge ...>: Ergebnis liegt in [v] und [a]
film() {
  local id=$1 graph=$2; shift 2
  [[ "$only" != "  " && "$only" != *" $id "* ]] && return 0
  local in=(); for f in "$@"; do in+=(-i "$raw/$f"); done
  ffmpeg -v error -y "${in[@]}" -filter_complex "$graph;[v]split[v1][v2];[a]alimiter=limit=0.7:level=0,aresample=48000,asplit[a1][a2]" \
    -map '[v1]' -map '[a1]' -c:v libx264 -preset medium -crf 25 -profile:v main -c:a aac -b:a 96k -ac 2 -movflags +faststart "$out/$id.mp4" \
    -map '[v2]' -map '[a2]' -c:v libvpx-vp9 -b:v 0 -crf 35 -deadline good -cpu-used 4 -row-mt 1 -g 100 -c:a libopus -b:a 80k -ac 2 "$out/$id.webm"
  echo "$id"
}

# Vorspann: Fahrt, Einladung auf dem Beifahrersitz, rote Lampe, Schwarz für den Titel. Die Schnitte sitzen auf den Schlägen der Musik.
push="scale=w='2*trunc(480*(1+0.035*t))':h='2*trunc(204*(1+0.035*t))':eval=frame,crop=960:408:x='(iw-960)*0.55':y='(ih-408)*0.7'"
film vorspann "$(shot 0 a 0 5 0.75 "fade=in:0:30");[1:v]loop=74:1,setpts=N/25/TB,trim=0:3,crop=iw:iw/2.353:0:(ih-oh)*0.8,scale=1920:816,scale=960:408,$push,$grade,fps=25,setsar=1,format=yuv420p[b];$(shot 2 c 0 5.5 0.05);$(black d 4.5);[a][b][c][d]concat=n=4,fade=out:st=17.6:d=0.4[v];
[3:a]atrim=0:18,volume=0.63[m];
[0:a]atrim=0:5,afade=in:d=1.2,afade=out:st=4.6:d=0.4,apad=whole_dur=18[car];[2:a]atrim=0:5.5,volume=2,afade=out:st=5:d=0.5,adelay=8000:all=1,apad=whole_dur=18[hum];[m][car][hum]amix=inputs=3:normalize=0,atrim=0:18[a]" \
  fahrt.mp4 umschlag.png kabine.mp4 musik_vorspann.wav

# Junas letzter Tag: Abschied, Nebel, der Vater wartet. Kein Unfall im Bild.
film juna "$(shot 0 a 0.2 7.4 0.3 "fade=in:0:12");$(shot 1 b 0 6.1 0.6);$(shot 2 c 0 6.1 0.3);[a][b][c]concat=n=3,fade=out:st=18.2:d=1.2[v];
[3:a]atrim=0:19.4,volume=1[m];[1:a]atrim=0:6.1,afade=in:d=0.3,afade=out:st=4:d=2.1,volume=0.8,adelay=7200:all=1[car];[m][car]amix=inputs=2:normalize=0:duration=longest,apad=whole_dur=19.4,atrim=0:19.4[a]" \
  juna.mp4 nebel.mp4 vater.mp4 musik_juna.wav

# Ende B: Das Andenken klingelt. Schnitt auf Schwarz, bevor man durch die Scheibe ein Gesicht erkennt.
film klingel "$(shot 0 a 0 4.7 0.4 "setpts=1.2*PTS,fade=in:0:15");$(black b 1.4);[a][b]concat=n=2[v];
[1:a]atrim=0:7.04,volume=9,afade=in:d=0.6,afade=out:st=6.2:d=0.8[r];[2:a]volume=0.9,adelay=700:all=1,apad=whole_dur=7.04[k];[r][k]amix=inputs=2:normalize=0,atrim=0:7.04[a]" \
  klingel.mp4 regen.mp3 klingelton.mp3

# Ende A mit Brief im Drucker: Er fällt bei jemand anderem durch die Tür.
film brief "$(shot 0 a 0 6 1 "fade=in:0:15,fade=out:st=5.2:d=0.8")$(echo ';[a]null[v]');[0:a]atrim=0:6,volume=1.2,afade=out:st=5.2:d=0.8[a]" schlitz.mp4

# Ende A ohne Haken: Heimweg im Morgenlicht.
film heimweg "$(shot 0 a 0 6 0.75 "eq=gamma=1.35:contrast=1.12:saturation=1.5,colorbalance=rm=.10:rh=.22:gh=.08:bh=-.18:bs=.02,fade=in:0:20,fade=out:st=5:d=1:color=white")$(echo ';[a]null[v]');[0:a]atrim=0:6,afade=in:d=0.8,afade=out:st=4.8:d=1.2[a]" fahrt.mp4

# Ende A: Hinter der Scheibe bleibt jemand stehen und legt die Hand ans Glas.
film scheibe "$(shot 0 a 0 6 0.35 "fade=in:0:20,fade=out:st=5.3:d=0.7")$(echo ';[a]null[v]');[0:a]atrim=0:6,volume=6,afade=in:d=0.5,afade=out:st=5:d=1[a]" scheibe.mp4

# Ende B: Es geht. Von innen gesehen. Draußen läuft der Motor des Wagens, der das Andenken zustellt.
film fortgehen "$(shot 0 a 0 6 0 "setpts=1.166*PTS,fade=in:0:15,fade=out:st=6.6:d=0.4")$(echo ';[a]null[v]');[0:a]atrim=0:6,atempo=0.8575,volume=10[s];[1:a]atrim=0:6,atempo=0.8575,lowpass=f=700,volume=1.2[car];[s][car]amix=inputs=2:normalize=0,atrim=0:7,afade=in:d=0.4,afade=out:st=6.2:d=0.8[a]" fortgehen.mp4 nebel.mp4

# Ende C: Juna kommt an. Nur bis zur Umarmung, dann Weiß.
film ankunft "$(shot 0 a 0 4 0.35 "setpts=1.75*PTS,fade=in:0:25,fade=out:st=5.4:d=1.6:color=0xfff0d0")$(echo ';[a]null[v]');[0:a]atrim=0:6,volume=9,apad=whole_dur=7,afade=in:d=0.8,afade=out:st=4.6:d=1.4[r];[1:a]atrim=9.5:16.5,volume=0.8,afade=in:d=1.2,afade=out:st=5.5:d=1.5[m];[r][m]amix=inputs=2:normalize=0,atrim=0:7[a]" ankunft.mp4 musik_wand_still.wav

# Ende D: Der freie Platz.
film sessel "$(shot 0 a 0 6 0.75 "setpts=1.166*PTS,fade=in:0:20,fade=out:st=6.2:d=0.8")$(echo ';[a]null[v]');[0:a]atrim=0:6,atempo=0.8575,volume=1.6,afade=in:d=0.8,afade=out:st=6:d=1[a]" sessel.mp4

# Gemalte Filme (src/film/wand.ts): Hier entsteht nur der Ton, das Bild zeichnet das Spiel dazu.
sound() {
  [[ "$only" != "  " && "$only" != *" $1 "* ]] && return 0
  ffmpeg -v error -y -i "$raw/musik_$1.wav" -c:a aac -b:a 128k -movflags +faststart "$out/$1.mp4" -c:a libopus -b:a 96k "$out/$1.webm"
  echo "$1"
}
sound wand; sound wand_still; sound nachspiel
