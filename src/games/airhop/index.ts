import { clamp } from '../../core/math';
import type { GameDef } from '../types';
import { COLORS, drawPip, roundRect, skyGradient } from '../draw';
import { AIRHOP, AirHopLogic } from './logic';

export const airhopDef: GameDef = {
  id: 'airhop',
  name: 'AirHop',
  tagline: 'Raise and lower your hand to fly Pip through the sky gates.',
  color: '#2ec4b6',
  controls: 'position',
  steps: ['Hold your open hand up to the camera', 'Move it up and down — Pip follows', 'Fly through the gaps, grab sparks ✦'],
  scoreLabel: 'gates',
  partyRule: 'Everyone flies the same course. Most gates wins.',
  create(opts) {
    const vw = window.innerWidth / Math.max(1, window.innerHeight);
    const logic = new AirHopLogic(opts, vw);
    // Deterministic decorative clouds.
    const clouds = Array.from({ length: 7 }, (_, i) => ({ x: i * 0.55 + ((i * 37) % 10) / 20, y: 0.1 + ((i * 53) % 70) / 100, s: 0.6 + ((i * 29) % 10) / 15 }));
    return {
      logic,
      draw(ctx, w, h, hand, o) {
        const S = h; // px per world unit
        const cam = logic.distance;
        if (!o.cameraBg) {
          skyGradient(ctx, w, h, '#4cc9f0', '#b8f2e6');
          ctx.fillStyle = 'rgba(255,255,255,0.75)';
          for (const c of clouds) {
            const span = Math.max(w / S, 1) + 1;
            const cx = ((((c.x - cam * 0.3) % span) + span) % span) * S - 0.2 * S;
            ctx.beginPath();
            ctx.ellipse(cx, c.y * h, 70 * c.s, 26 * c.s, 0, 0, Math.PI * 2);
            ctx.ellipse(cx + 40 * c.s, c.y * h - 14 * c.s, 46 * c.s, 24 * c.s, 0, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        // Gates: solid fill + thick dark outline + light rim = readable on any background.
        const gw = logic.gateW * S;
        for (const g of logic.gates) {
          const x = (g.x - cam) * S;
          if (x > w + 10 || x + gw < -10) continue;
          const top = (g.gapY - g.gap / 2) * h;
          const bot = (g.gapY + g.gap / 2) * h;
          const fill = o.highContrast ? '#ffffff' : '#6c4cd1';
          const rim = o.highContrast ? '#000000' : '#c3b5ff';
          for (const [y0, y1] of [[-20, top], [bot, h + 20]] as const) {
            roundRect(ctx, x, y0, gw, y1 - y0, Math.min(16, gw / 3));
            ctx.fillStyle = fill;
            ctx.fill();
            ctx.lineWidth = o.cameraBg ? 6 : 4;
            ctx.strokeStyle = COLORS.ink;
            ctx.stroke();
            ctx.fillStyle = rim;
            ctx.fillRect(x + gw * 0.18, y0 === -20 ? top - 16 : bot + 6, gw * 0.64, 10);
          }
        }
        // Sparks
        for (const s of logic.sparks) {
          const x = (s.x - cam) * S;
          if (x < -20 || x > w + 20) continue;
          const r = 0.022 * S * (o.reducedMotion ? 1 : 1 + Math.sin(o.time * 6 + s.x * 9) * 0.12);
          ctx.save();
          ctx.translate(x, s.y * h);
          ctx.rotate(o.reducedMotion ? 0 : o.time * 2);
          ctx.beginPath();
          for (let i = 0; i < 8; i++) {
            const rr = i % 2 ? r * 0.45 : r;
            ctx.lineTo(Math.cos((i * Math.PI) / 4) * rr, Math.sin((i * Math.PI) / 4) * rr);
          }
          ctx.closePath();
          ctx.fillStyle = COLORS.sun;
          ctx.fill();
          ctx.lineWidth = 3;
          ctx.strokeStyle = COLORS.ink;
          ctx.stroke();
          ctx.restore();
        }
        // Hand-target marker on the left edge: shows where your hand is aiming.
        if (hand.present) {
          const ty = clamp(hand.y, 0, 1) * h;
          ctx.fillStyle = 'rgba(255,255,255,0.9)';
          ctx.beginPath();
          ctx.moveTo(4, ty - 10);
          ctx.lineTo(18, ty);
          ctx.lineTo(4, ty + 10);
          ctx.fill();
        }
        // Pip
        const blink = logic.invuln > 0 && Math.floor(o.time * 10) % 2 === 0;
        drawPip(ctx, logic.playerX * S, logic.y * h, AIRHOP.radius * S * 1.15, {
          skin: o.skin,
          opacity: o.charOpacity * (blink ? 0.35 : 1),
          tilt: clamp(logic.vy * 0.25, -0.5, 0.5) + (logic.crashed ? o.time * 6 : 0),
          t: o.reducedMotion ? 0 : o.time,
        });
      },
    };
  },
};
