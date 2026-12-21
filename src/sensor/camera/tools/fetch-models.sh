#!/usr/bin/env bash
# Copies the MediaPipe WASM runtime and downloads the two models into public/mediapipe/
# so the game never loads anything from a CDN at runtime (privacy + offline).
# Run from the project root after `npm install`:  bash src/sensor/camera/tools/fetch-models.sh
set -euo pipefail
ROOT="$(pwd)"
OUT="$ROOT/public/mediapipe"
SRC="$ROOT/node_modules/@mediapipe/tasks-vision/wasm"
mkdir -p "$OUT/wasm"
if [ ! -d "$SRC" ]; then echo "missing $SRC - run npm install first" >&2; exit 1; fi
cp "$SRC"/vision_wasm_internal.js "$SRC"/vision_wasm_internal.wasm "$OUT/wasm/"
BASE=https://storage.googleapis.com/mediapipe-models
[ -s "$OUT/face_landmarker.task" ] || curl -fL -o "$OUT/face_landmarker.task" "$BASE/face_landmarker/face_landmarker/float16/1/face_landmarker.task"
[ -s "$OUT/gesture_recognizer.task" ] || curl -fL -o "$OUT/gesture_recognizer.task" "$BASE/gesture_recognizer/gesture_recognizer/float16/1/gesture_recognizer.task"
ls -la "$OUT" "$OUT/wasm"
