import type { HandLandmarker } from '@mediapipe/tasks-vision';
import { classifyGesture, handSize, palmCenter } from './gestures';
import type { HandSample, HandSource } from './types';

const BASE = import.meta.env.BASE_URL;

export type CameraErrorKind = 'denied' | 'no-camera' | 'unsupported' | 'model' | 'unknown';
export class CameraError extends Error {
  constructor(public kind: CameraErrorKind, msg: string) {
    super(msg);
  }
}

let landmarkerPromise: Promise<HandLandmarker> | null = null;

/** Loads the on-device hand model once and reuses it across games.
 *  Tries GPU first and falls back to CPU. Model + WASM are bundled with the
 *  app (see scripts/fetch-assets.mjs) — nothing is fetched from the internet. */
export function loadLandmarker(): Promise<HandLandmarker> {
  if (!landmarkerPromise) {
    landmarkerPromise = (async () => {
      // Lazy-loaded: keeps ~155 KB of vision code out of app startup.
      const { FilesetResolver, HandLandmarker } = await import('@mediapipe/tasks-vision');
      const fileset = await FilesetResolver.forVisionTasks(`${BASE}mediapipe/wasm`);
      const opts = (delegate: 'GPU' | 'CPU') => ({
        baseOptions: { modelAssetPath: `${BASE}models/hand_landmarker.task`, delegate },
        runningMode: 'VIDEO' as const,
        numHands: 1,
        minHandDetectionConfidence: 0.5,
        minHandPresenceConfidence: 0.5,
        minTrackingConfidence: 0.5,
      });
      try {
        return await HandLandmarker.createFromOptions(fileset, opts('GPU'));
      } catch {
        return await HandLandmarker.createFromOptions(fileset, opts('CPU'));
      }
    })().catch((e) => {
      landmarkerPromise = null;
      throw new CameraError('model', `Hand model failed to load: ${e?.message ?? e}`);
    });
  }
  return landmarkerPromise;
}

/**
 * Front camera + MediaPipe Hand Landmarker.
 * Privacy: frames go from the camera straight into the on-device model.
 * Nothing is recorded, stored or transmitted. stop() releases the camera.
 */
export class CameraHandSource implements HandSource {
  readonly kind = 'camera' as const;
  readonly video: HTMLVideoElement;
  readonly stats = { detectMs: 0, trackHz: 0 };
  private stream: MediaStream | null = null;
  private landmarker: HandLandmarker | null = null;
  private lastVideoTime = -1;
  private lastDetectAt = 0;
  private detections: number[] = [];
  /** Adaptive throttle: if inference is slow we skip frames instead of
   *  stalling the renderer. */
  private minIntervalMs = 0;

  constructor() {
    this.video = document.createElement('video');
    this.video.playsInline = true;
    this.video.muted = true;
    this.video.setAttribute('playsinline', '');
  }

  async start(): Promise<void> {
    if (!navigator.mediaDevices?.getUserMedia) {
      throw new CameraError('unsupported', 'Camera API not available on this device/browser.');
    }
    const modelP = loadLandmarker();
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({
        audio: false, // never request the microphone
        video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 30 } },
      });
    } catch (e: unknown) {
      const name = (e as { name?: string })?.name;
      if (name === 'NotAllowedError' || name === 'SecurityError') throw new CameraError('denied', 'Camera permission was denied.');
      if (name === 'NotFoundError' || name === 'OverconstrainedError') throw new CameraError('no-camera', 'No front camera found.');
      throw new CameraError('unknown', String(e));
    }
    this.video.srcObject = this.stream;
    await this.video.play().catch(() => undefined);
    this.landmarker = await modelP;
  }

  stop(): void {
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
    this.video.srcObject = null;
    this.lastVideoTime = -1;
  }

  get running(): boolean {
    return !!this.stream;
  }

  poll(now: number): HandSample | null {
    const v = this.video;
    if (!this.landmarker || !this.stream || v.readyState < 2) return null;
    if (v.currentTime === this.lastVideoTime) return null; // no new camera frame
    if (now - this.lastDetectAt < this.minIntervalMs) return null;
    this.lastVideoTime = v.currentTime;
    this.lastDetectAt = now;

    const t0 = performance.now();
    const res = this.landmarker.detectForVideo(v, t0);
    const ms = performance.now() - t0;
    this.stats.detectMs = this.stats.detectMs ? this.stats.detectMs * 0.9 + ms * 0.1 : ms;
    // If inference eats most of a 60 Hz frame, track at ~30 Hz; if it's
    // very slow, ~20 Hz. Rendering stays at display rate either way.
    this.minIntervalMs = this.stats.detectMs > 28 ? 48 : this.stats.detectMs > 14 ? 30 : 0;
    this.detections.push(now);
    while (this.detections.length && now - this.detections[0] > 1000) this.detections.shift();
    this.stats.trackHz = this.detections.length;

    const lm = res.landmarks?.[0];
    if (!lm) return { t: now, present: false, x: 0.5, y: 0.5, size: 0, rawGesture: 'none' };
    const c = palmCenter(lm);
    // Mirror X: the front camera image is shown mirrored, like a mirror.
    const mirrored = lm.map((p) => ({ x: 1 - p.x, y: p.y, z: p.z }));
    return { t: now, present: true, x: 1 - c.x, y: c.y, size: handSize(lm), rawGesture: classifyGesture(lm), landmarks: mirrored };
  }

  /** Average brightness 0..255 of a tiny downscaled frame, for "too dark" hints. */
  brightness(): number | null {
    const v = this.video;
    if (v.readyState < 2) return null;
    const c = document.createElement('canvas');
    c.width = 16;
    c.height = 12;
    const ctx = c.getContext('2d', { willReadFrequently: true });
    if (!ctx) return null;
    ctx.drawImage(v, 0, 0, 16, 12);
    const d = ctx.getImageData(0, 0, 16, 12).data;
    let sum = 0;
    for (let i = 0; i < d.length; i += 4) sum += 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
    return sum / (d.length / 4);
  }

  get aspectHOverW(): number {
    return this.video.videoWidth ? this.video.videoHeight / this.video.videoWidth : 0.75;
  }
}
