import type { Gesture } from '../tracking/types';
import { skinById } from '../progress/progression';

export const COLORS = {
  sky1: '#1b1f4b',
  sky2: '#3a2f7a',
  ink: '#0e1030',
  sun: '#ffd166',
  coral: '#ff6b6b',
  teal: '#2ec4b6',
  mint: '#8ef6c4',
  violet: '#9d8cff',
  white: '#ffffff',
};

export const GESTURE_EMOJI: Record<Gesture, string> = { palm: '✋', fist: '✊', point: '☝️', peace: '✌️', none: '·' };
/** Each gesture also has a distinct colour AND shape badge so it is never
 *  communicated by colour alone (colour-blind friendly). */
export const GESTURE_COLOR: Record<Gesture, string> = { palm: '#ffd166', fist: '#ff6b6b', point: '#2ec4b6', peace: '#9d8cff', none: '#888' };
export const GESTURE_SHAPE: Record<Gesture, 'circle' | 'square' | 'triangle' | 'diamond' | 'none'> = {
  palm: 'circle', fist: 'square', point: 'triangle', peace: 'diamond', none: 'none',
};

/** Live camera feed drawn mirrored with "cover" fit, then darkened so game
 *  objects always keep strong contrast against a busy background. */
export function drawCameraBg(ctx: CanvasRenderingContext2D, video: HTMLVideoElement | undefined, w: number, h: number, dim: number): boolean {
  if (!video || video.readyState < 2 || !video.videoWidth) return false;
  const vw = video.videoWidth;
  const vh = video.videoHeight;
  const s = Math.max(w / vw, h / vh);
  const dw = vw * s;
  const dh = vh * s;
  ctx.save();
  ctx.translate(w, 0);
  ctx.scale(-1, 1);
  ctx.drawImage(video, (w - dw) / 2, (h - dh) / 2, dw, dh);
  ctx.restore();
  ctx.fillStyle = `rgba(14,16,48,${dim})`;
  ctx.fillRect(0, 0, w, h);
  return true;
}

export function skyGradient(ctx: CanvasRenderingContext2D, w: number, h: number, top = COLORS.sky1, bottom = COLORS.sky2): void {
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, top);
  g.addColorStop(1, bottom);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
}

export function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  const rr = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

/** Pip — the AirHop Arcade mascot: a round seed-puff with leaf wings. */
export function drawPip(
  ctx: CanvasRenderingContext2D, x: number, y: number, r: number,
  opts: { skin?: string; opacity?: number; tilt?: number; t?: number; flap?: boolean; outline?: boolean } = {},
): void {
  const skin = skinById(opts.skin ?? 'pip');
  const t = opts.t ?? 0;
  const flap = opts.flap === false ? 0 : Math.sin(t * 14) * 0.5;
  ctx.save();
  ctx.globalAlpha = opts.opacity ?? 1;
  ctx.translate(x, y);
  ctx.rotate(opts.tilt ?? 0);
  // wings (behind the body, flapping)
  ctx.fillStyle = skin.wing;
  ctx.strokeStyle = COLORS.ink;
  ctx.lineWidth = Math.max(1.5, r * 0.08);
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.translate(-r * 0.2, -r * 0.35);
    ctx.rotate(-0.6 + side * 0.35 + flap * 0.7);
    ctx.beginPath();
    ctx.ellipse(-r * 0.55, 0, r * 0.7, r * 0.3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
  // body
  ctx.fillStyle = skin.body;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  // White outline guarantees visibility over the live camera image.
  ctx.lineWidth = Math.max(2, r * 0.14);
  ctx.strokeStyle = opts.outline === false ? 'transparent' : COLORS.ink;
  ctx.stroke();
  // belly
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.beginPath();
  ctx.ellipse(-r * 0.15, r * 0.35, r * 0.5, r * 0.35, 0, 0, Math.PI * 2);
  ctx.fill();
  // eye + beak
  ctx.fillStyle = COLORS.ink;
  ctx.beginPath();
  ctx.arc(r * 0.38, -r * 0.2, r * 0.16, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(r * 0.43, -r * 0.26, r * 0.06, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = COLORS.coral;
  ctx.beginPath();
  ctx.moveTo(r * 0.85, -r * 0.02);
  ctx.lineTo(r * 1.25, r * 0.1);
  ctx.lineTo(r * 0.82, r * 0.25);
  ctx.fill();
  // sprout
  ctx.strokeStyle = '#3ddc84';
  ctx.lineWidth = Math.max(1.5, r * 0.1);
  ctx.beginPath();
  ctx.moveTo(-r * 0.1, -r * 0.95);
  ctx.quadraticCurveTo(-r * 0.05, -r * 1.35, r * 0.25, -r * 1.4);
  ctx.stroke();
  ctx.restore();
}

export function drawShape(ctx: CanvasRenderingContext2D, shape: string, x: number, y: number, r: number): void {
  ctx.beginPath();
  if (shape === 'circle') ctx.arc(x, y, r, 0, Math.PI * 2);
  else if (shape === 'square') ctx.rect(x - r * 0.85, y - r * 0.85, r * 1.7, r * 1.7);
  else if (shape === 'triangle') { ctx.moveTo(x, y - r); ctx.lineTo(x + r, y + r * 0.8); ctx.lineTo(x - r, y + r * 0.8); ctx.closePath(); }
  else if (shape === 'diamond') { ctx.moveTo(x, y - r); ctx.lineTo(x + r, y); ctx.lineTo(x, y + r); ctx.lineTo(x - r, y); ctx.closePath(); }
}

/** Gesture card: shape badge + emoji + text label. */
export function drawGestureBadge(ctx: CanvasRenderingContext2D, g: Gesture, x: number, y: number, size: number, alpha = 1): void {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = GESTURE_COLOR[g];
  drawShape(ctx, GESTURE_SHAPE[g], x, y, size * 0.5);
  ctx.fill();
  ctx.lineWidth = Math.max(3, size * 0.04);
  ctx.strokeStyle = COLORS.ink;
  ctx.stroke();
  ctx.font = `${Math.round(size * 0.5)}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(GESTURE_EMOJI[g], x, y + size * 0.03);
  ctx.restore();
}

export function text(
  ctx: CanvasRenderingContext2D, s: string, x: number, y: number, size: number,
  color = '#fff', align: CanvasTextAlign = 'center', weight = 800,
): void {
  ctx.font = `${weight} ${Math.round(size)}px "Baloo 2", system-ui, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.lineWidth = Math.max(3, size * 0.16);
  ctx.strokeStyle = 'rgba(14,16,48,0.85)';
  ctx.lineJoin = 'round';
  ctx.strokeText(s, x, y);
  ctx.fillStyle = color;
  ctx.fillText(s, x, y);
}

/** Small mirrored camera preview so gesture players can see their own hand. */
export function drawCameraPip(ctx: CanvasRenderingContext2D, video: HTMLVideoElement | undefined, x: number, y: number, w: number, h: number): void {
  if (!video || video.readyState < 2) return;
  ctx.save();
  ctx.translate(x, y);
  roundRect(ctx, 0, 0, w, h, 14);
  ctx.clip();
  drawCameraBg(ctx, video, w, h, 0.05);
  ctx.restore();
  ctx.save();
  roundRect(ctx, x, y, w, h, 14);
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(255,255,255,0.8)';
  ctx.stroke();
  ctx.restore();
}
