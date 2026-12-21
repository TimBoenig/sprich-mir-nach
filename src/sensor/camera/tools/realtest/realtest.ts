/**
 * Dev-only check of the real MediaPipe pipeline with ground truth:
 * a textured 3D face (MediaPipe canonical mesh + a test portrait) is rendered
 * at known yaw/pitch/roll and fed to FaceLandmarker. Results go to window.__results.
 * Needs test assets in public/__camtest/ (not shipped).
 */
import * as THREE from 'three';
import { FaceLandmarker, FilesetResolver, GestureRecognizer } from '@mediapipe/tasks-vision';
import { headPoseFromLandmarks, reduceFace } from '../../analysis/face';
import { reduceHand } from '../../analysis/hand';

const out = document.getElementById('out')!;
const log = (s: string) => (out.textContent += s + '\n');
const w = window as unknown as { __results: unknown; __done: boolean; __error?: string };

async function img(url: string): Promise<HTMLImageElement> {
  const i = new Image();
  i.src = url;
  await i.decode();
  return i;
}

async function main() {
  const fs = await FilesetResolver.forVisionTasks('/mediapipe/wasm');
  const lmk = await FaceLandmarker.createFromOptions(fs, {
    baseOptions: { modelAssetPath: '/mediapipe/face_landmarker.task', delegate: 'CPU' },
    runningMode: 'IMAGE', numFaces: 3, outputFaceBlendshapes: true, outputFacialTransformationMatrixes: true,
  });
  const results: Record<string, unknown> = {};

  // 1. the portrait itself
  const portrait = await img('/__camtest/portrait.jpg');
  const r0 = lmk.detect(portrait);
  const f0 = reduceFace(r0.faceLandmarks[0], r0.faceBlendshapes[0].categories, r0.facialTransformationMatrixes[0].data, portrait.width / portrait.height);
  results.portrait = { faces: r0.faceLandmarks.length, ...f0 };
  log('portrait ' + JSON.stringify(results.portrait));

  // 2. textured canonical mesh at known poses
  const objText = await (await fetch('/__camtest/canonical_face_model.obj')).text();
  const pos: number[] = [];
  const idx: number[] = [];
  for (const line of objText.split('\n')) {
    const p = line.trim().split(/\s+/);
    if (p[0] === 'v') pos.push(+p[1], +p[2], +p[3]);
    if (p[0] === 'f') idx.push(+p[1].split('/')[0] - 1, +p[2].split('/')[0] - 1, +p[3].split('/')[0] - 1);
  }
  const lm0 = r0.faceLandmarks[0];
  const uv: number[] = [];
  for (let i = 0; i < pos.length / 3; i++) uv.push(lm0[i].x, 1 - lm0[i].y);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  const tex = new THREE.Texture(portrait);
  tex.flipY = true;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide }));
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x6b5a4a);
  scene.add(mesh);
  const cam = new THREE.PerspectiveCamera(50, 640 / 480, 1, 1000);
  cam.position.set(0, 0, 38);
  const canvas = document.getElementById('c') as HTMLCanvasElement;
  const renderer = new THREE.WebGLRenderer({ canvas, preserveDrawingBuffer: true });
  renderer.setSize(640, 480, false);

  const D = Math.PI / 180;
  const poses: { name: string; yaw: number; pitch: number; roll: number }[] = [
    { name: 'front', yaw: 0, pitch: 0, roll: 0 },
    { name: 'yawRight25', yaw: 25, pitch: 0, roll: 0 },
    { name: 'yawLeft25', yaw: -25, pitch: 0, roll: 0 },
    { name: 'yawRight45', yaw: 45, pitch: 0, roll: 0 },
    { name: 'pitchUp20', yaw: 0, pitch: 20, roll: 0 },
    { name: 'pitchDown20', yaw: 0, pitch: -20, roll: 0 },
    { name: 'rollRight15', yaw: 0, pitch: 0, roll: 15 },
    { name: 'combo', yaw: 15, pitch: -10, roll: 8 },
  ];
  const poseRes: unknown[] = [];
  for (const p of poses) {
    // Player perspective -> three.js rotation (see analysis/face.ts for the derivation).
    mesh.rotation.set(-p.pitch * D, -p.yaw * D, p.roll * D, 'YXZ');
    renderer.render(scene, cam);
    const r = lmk.detect(canvas);
    if (!r.faceLandmarks.length) {
      poseRes.push({ ...p, found: false });
      log(p.name + ' no face');
      continue;
    }
    const f = reduceFace(r.faceLandmarks[0], r.faceBlendshapes[0].categories, r.facialTransformationMatrixes[0].data, 640 / 480);
    const lmPose = headPoseFromLandmarks(r.faceLandmarks[0], 640 / 480);
    const row = { ...p, found: true, mYaw: f.yaw, mPitch: f.pitch, mRoll: f.roll, lYaw: lmPose.yaw, lPitch: lmPose.pitch, lRoll: lmPose.roll, gazeX: f.gazeX, gazeY: f.gazeY, blink: (f.blinkL + f.blinkR) / 2 };
    poseRes.push(row);
    log(JSON.stringify(row, (_k, v) => (typeof v === 'number' ? Math.round(v * 10) / 10 : v)));
  }
  results.poses = poseRes;

  // 3. no face in a plain image
  const ctx2 = document.createElement('canvas');
  ctx2.width = 320; ctx2.height = 240;
  const g = ctx2.getContext('2d')!;
  g.fillStyle = '#334'; g.fillRect(0, 0, 320, 240);
  results.empty = lmk.detect(ctx2).faceLandmarks.length;

  // 4. hand gestures
  const gr = await GestureRecognizer.createFromOptions(fs, {
    baseOptions: { modelAssetPath: '/mediapipe/gesture_recognizer.task', delegate: 'CPU' }, runningMode: 'IMAGE', numHands: 2,
  });
  const hands: Record<string, unknown> = {};
  for (const name of ['thumb_up', 'pointing_up', 'victory', 'fist']) {
    const im = await img(`/__camtest/${name}.jpg`);
    const r = gr.recognize(im);
    hands[name] = r.landmarks.map((l, i) => {
      const h = reduceHand(l, r.gestures[i]?.[0]);
      const geo = reduceHand(l);
      return { recognizer: r.gestures[i]?.[0]?.categoryName, gesture: h.gesture, geometryOnly: geo.gesture, fingers: h.fingers };
    });
    log(name + ' ' + JSON.stringify(hands[name]));
  }
  results.hands = hands;
  w.__results = results;
  w.__done = true;
}

main().catch((e) => {
  w.__error = String(e?.stack ?? e);
  w.__done = true;
  log('ERROR ' + w.__error);
});
