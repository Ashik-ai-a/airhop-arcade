import type { GameDef } from '../types';
import { COLORS, drawGestureBadge, drawPip, GESTURE_COLOR, roundRect, skyGradient, text } from '../draw';
import { GESTURES } from '../../tracking/types';
import { EchoLogic } from './logic';

export const echoDef: GameDef = {
  id: 'echo',
  name: 'Echo Hands',
  tagline: 'Watch Pip’s chain of hand signs, then repeat it from memory.',
  color: '#9d8cff',
  controls: 'gesture',
  steps: ['Watch the signs light up in order', 'When it says YOUR TURN, make each sign', 'Hold each sign until the ring fills'],
  scoreLabel: 'chain',
  partyRule: 'Same chain for everyone. Longest chain wins.',
  create(opts) {
    const logic = new EchoLogic(opts);
    return {
      logic,
      draw(ctx, w, h, hand, o) {
        if (!o.cameraBg) skyGradient(ctx, w, h, '#0f3057', '#00587a');
        const m = Math.min(w, h);
        const pad = m * 0.36;
        const gap = m * 0.06;
        const cx = w / 2;
        const cy = h * 0.5;
        const lit = logic.phase === 'show' && logic.showLit ? logic.seq[logic.step] : null;
        const inputG = logic.phase === 'input' && hand.gesture !== 'none' && hand.gesture !== logic.lastAccepted ? hand.gesture : null;
        GESTURES.forEach((g, i) => {
          const px = cx + (i % 2 === 0 ? -1 : 1) * (pad / 2 + gap / 2);
          const py = cy + (i < 2 ? -1 : 1) * (pad / 2 + gap / 2);
          const on = lit === g || inputG === g;
          roundRect(ctx, px - pad / 2, py - pad / 2, pad, pad, 24);
          ctx.fillStyle = on ? GESTURE_COLOR[g] : 'rgba(255,255,255,0.12)';
          ctx.fill();
          ctx.lineWidth = on ? 8 : 4;
          ctx.strokeStyle = on ? '#fff' : 'rgba(255,255,255,0.35)';
          ctx.stroke();
          drawGestureBadge(ctx, g, px, py, pad * 0.62, on ? 1 : 0.55);
          if (inputG === g && logic.confirmProgress > 0) {
            ctx.strokeStyle = '#fff';
            ctx.lineWidth = 8;
            ctx.beginPath();
            ctx.arc(px, py, pad * 0.42, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * logic.confirmProgress);
            ctx.stroke();
          }
        });
        // Pip host in the middle
        drawPip(ctx, cx, cy, m * 0.06, { skin: o.skin, opacity: o.charOpacity, t: o.reducedMotion ? 0 : o.time, flap: logic.phase === 'show' });
        // Progress dots
        const n = logic.seq.length;
        const dot = Math.min(22, (w * 0.8) / n / 1.6);
        for (let i = 0; i < n; i++) {
          const dx = cx + (i - (n - 1) / 2) * dot * 1.6;
          const done = logic.phase === 'input' ? i < logic.step : logic.phase === 'show' ? i < logic.step || (i === logic.step && logic.showLit) : logic.phase === 'success';
          ctx.fillStyle = done ? COLORS.sun : 'rgba(255,255,255,0.3)';
          ctx.beginPath(); ctx.arc(dx, h * 0.13, dot / 2, 0, Math.PI * 2); ctx.fill();
        }
        const msg = {
          intro: 'Get ready…', show: 'Watch…', input: 'Your turn!', success: 'Great memory!', fail: 'Watch again…',
        }[logic.phase];
        text(ctx, msg, cx, h * 0.2, m * 0.075, logic.phase === 'input' ? COLORS.mint : '#fff');
        if (logic.phase === 'input' && !hand.present) text(ctx, 'Show your hand to the camera', cx, h * 0.88, m * 0.05, COLORS.sun);
      },
    };
  },
};
