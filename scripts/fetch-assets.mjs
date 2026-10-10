// Copies MediaPipe WASM runtime into public/ and downloads the official hand
// landmarker model, so the app never loads code or models from a CDN at
// runtime (offline play + no third-party requests during gameplay).
import { cpSync, existsSync, mkdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const wasmSrc = join(root, 'node_modules/@mediapipe/tasks-vision/wasm');
const wasmDst = join(root, 'public/mediapipe/wasm');
mkdirSync(wasmDst, { recursive: true });
for (const f of ['vision_wasm_internal.js', 'vision_wasm_internal.wasm',
  'vision_wasm_nosimd_internal.js', 'vision_wasm_nosimd_internal.wasm']) {
  cpSync(join(wasmSrc, f), join(wasmDst, f));
}
console.log('WASM runtime copied ->', wasmDst);

const MODEL_URL = 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';
const modelDst = join(root, 'public/models/hand_landmarker.task');
if (existsSync(modelDst) && statSync(modelDst).size > 1_000_000) {
  console.log('Model already present ->', modelDst);
} else {
  mkdirSync(dirname(modelDst), { recursive: true });
  const res = await fetch(MODEL_URL);
  if (!res.ok) throw new Error(`Model download failed: HTTP ${res.status}`);
  const buf = Buffer.from(await res.arrayBuffer());
  writeFileSync(modelDst, buf);
  console.log(`Model downloaded (${(buf.length / 1e6).toFixed(1)} MB) ->`, modelDst);
}
