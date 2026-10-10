import type { Gesture, HandSample, HandSource } from './types';

/**
 * Touch / mouse alternative to the camera. It exists for accessibility
 * (players who can't or don't want to use the camera) and for development
 * testing. Position = finger/pointer position; gestures come from on-screen
 * buttons or keys 1-4.
 */
export class TouchHandSource implements HandSource {
  readonly kind = 'touch' as const;
  readonly stats = { detectMs: 0, trackHz: 60 };
  private x = 0.5;
  private y = 0.5;
  gesture: Gesture = 'none';
  private target: HTMLElement | null = null;
  private onMove = (e: PointerEvent) => {
    if (!this.target) return;
    const r = this.target.getBoundingClientRect();
    this.x = (e.clientX - r.left) / r.width;
    this.y = (e.clientY - r.top) / r.height;
  };
  private onKey = (e: KeyboardEvent) => {
    const map: Record<string, Gesture> = { '1': 'palm', '2': 'fist', '3': 'point', '4': 'peace', '0': 'none' };
    if (e.key in map) this.gesture = map[e.key];
  };

  attach(el: HTMLElement): void {
    this.detach();
    this.target = el;
    el.addEventListener('pointermove', this.onMove);
    el.addEventListener('pointerdown', this.onMove);
  }

  detach(): void {
    this.target?.removeEventListener('pointermove', this.onMove);
    this.target?.removeEventListener('pointerdown', this.onMove);
    this.target = null;
  }

  async start(): Promise<void> {
    window.addEventListener('keydown', this.onKey);
  }

  stop(): void {
    window.removeEventListener('keydown', this.onKey);
    this.detach();
  }

  poll(now: number): HandSample {
    return { t: now, present: true, x: this.x, y: this.y, size: 0.3, rawGesture: this.gesture };
  }
}
