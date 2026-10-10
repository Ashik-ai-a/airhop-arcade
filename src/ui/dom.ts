/** Tiny DOM helpers — no framework needed for a handful of menu screens. */
export function el<T extends HTMLElement = HTMLElement>(html: string): T {
  const t = document.createElement('template');
  t.innerHTML = html.trim();
  return t.content.firstElementChild as T;
}

const ESC: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
/** Escape any user-provided text (e.g. player names) before putting it in HTML. */
export const esc = (s: string) => String(s).replace(/[&<>"']/g, (c) => ESC[c]);

export function on(root: ParentNode, selector: string, ev: string, fn: (e: Event, target: HTMLElement) => void): void {
  root.querySelectorAll<HTMLElement>(selector).forEach((n) => n.addEventListener(ev, (e) => fn(e, n)));
}

export function toast(parent: HTMLElement, msg: string, ms = 1600): void {
  const t = el(`<div class="toast">${esc(msg)}</div>`);
  parent.appendChild(t);
  setTimeout(() => t.remove(), ms);
}

export function sheet(html: string): { root: HTMLElement; close: () => void } {
  const root = el(`<div class="sheet-backdrop"><div class="sheet">${html}</div></div>`);
  const close = () => root.remove();
  root.addEventListener('click', (e) => { if (e.target === root) close(); });
  document.body.appendChild(root);
  return { root, close };
}

/** Sets up a HiDPI canvas (DPR capped at 2 to protect low-end GPUs). */
export function fitCanvas(c: HTMLCanvasElement): { ctx: CanvasRenderingContext2D; w: number; h: number } {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const r = c.getBoundingClientRect();
  const w = Math.max(1, r.width);
  const h = Math.max(1, r.height);
  if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) {
    c.width = Math.round(w * dpr);
    c.height = Math.round(h * dpr);
  }
  const ctx = c.getContext('2d')!;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { ctx, w, h };
}
