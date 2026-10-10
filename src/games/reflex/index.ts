import type { GameDef } from '../types';
import { COLORS, drawGestureBadge, roundRect, skyGradient, text } from '../draw';
import { GESTURE_LABEL, OPPOSITE } from '../../tracking/gestures';
import { ReflexLogic } from './logic';

const KIND_STYLE = {
  go: { fill: '#1f9d6b', label: 'DO IT!' },
  trap: { fill: '#d64545', label: 'DON’T!' },
  flip: { fill: '#7048e8', label: 'OPPOSITE!' },
};

export const reflexDef: GameDef = {
  id: 'reflex',
  name: 'Reflex Rush',
  tagline: 'Copy the sign on the card — fast. But never copy a red card!',
  color: '#ffd166',
  controls: 'gesture',
  steps: ['Green card: make that hand sign fast', 'Red card: DON’T make it — wait it out', 'Later, purple: make the OPPOSITE sign'],
  scoreLabel: 'points',
  partyRule: '20 cards each, same cards for everyone. Highest score wins.',
  create(opts) {
    const logic = new ReflexLogic(opts);
    return {
      logic,
      draw(ctx, w, h, hand, o) {
        if (!o.cameraBg) skyGradient(ctx, w, h, '#2b1055', '#7597de');
        const m = Math.min(w, h);
        const c = logic.card;
        const cx = w / 2;
        const cy = h * 0.42;
        if (logic.phase === 'card' && c) {
          const st = KIND_STYLE[c.kind];
          const cw = m * 0.62;
          const ch = cw * 1.15;
          roundRect(ctx, cx - cw / 2, cy - ch / 2, cw, ch, 26);
          ctx.fillStyle = st.fill;
          ctx.fill();
          ctx.lineWidth = 8;
          ctx.strokeStyle = COLORS.ink;
          ctx.stroke();
          if (c.kind === 'trap') {
            // diagonal stripes: "danger" is shown by pattern, not only colour
            ctx.save();
            roundRect(ctx, cx - cw / 2, cy - ch / 2, cw, ch, 26);
            ctx.clip();
            ctx.strokeStyle = 'rgba(0,0,0,0.18)';
            ctx.lineWidth = 14;
            for (let k = -ch; k < cw + ch; k += 40) {
              ctx.beginPath(); ctx.moveTo(cx - cw / 2 + k, cy - ch / 2); ctx.lineTo(cx - cw / 2 + k - ch, cy + ch / 2); ctx.stroke();
            }
            ctx.restore();
          }
          text(ctx, st.label, cx, cy - ch * 0.36, cw * 0.15);
          drawGestureBadge(ctx, c.gesture, cx, cy + ch * 0.02, cw * 0.55);
          if (c.kind === 'trap') {
            ctx.strokeStyle = '#fff';
            ctx.lineWidth = 10;
            ctx.beginPath(); ctx.moveTo(cx - cw * 0.3, cy - ch * 0.25); ctx.lineTo(cx + cw * 0.3, cy + ch * 0.29); ctx.stroke();
          }
          const sub = c.kind === 'flip' ? `Show: ${GESTURE_LABEL[OPPOSITE[c.gesture]]}` : c.kind === 'trap' ? 'Keep still…' : GESTURE_LABEL[c.gesture];
          text(ctx, sub, cx, cy + ch * 0.38, cw * 0.09);
          // timer bar
          const frac = Math.max(0, logic.timer / c.windowMs);
          roundRect(ctx, cx - cw / 2, cy + ch / 2 + 14, cw, 14, 7);
          ctx.fillStyle = 'rgba(255,255,255,0.25)';
          ctx.fill();
          roundRect(ctx, cx - cw / 2, cy + ch / 2 + 14, cw * frac, 14, 7);
          ctx.fillStyle = frac > 0.3 ? '#fff' : COLORS.coral;
          ctx.fill();
        } else if (logic.phase === 'feedback' && logic.lastFeedback) {
          const f = logic.lastFeedback;
          text(ctx, f.ok ? '✓' : '✗', cx, cy - m * 0.08, m * 0.3, f.ok ? COLORS.mint : COLORS.coral);
          text(ctx, f.text, cx, cy + m * 0.16, m * 0.075);
        } else {
          text(ctx, 'Get ready…', cx, cy, m * 0.08, 'rgba(255,255,255,0.8)');
        }
        // Your current sign — immediate feedback that the camera sees you.
        const by = h * 0.86;
        text(ctx, 'You:', cx - m * 0.16, by, m * 0.06, '#fff', 'right');
        if (hand.gesture !== 'none') drawGestureBadge(ctx, hand.gesture, cx, by, m * 0.16);
        else text(ctx, hand.present ? '?' : 'no hand', cx, by, m * 0.06, 'rgba(255,255,255,0.7)');
      },
    };
  },
};
