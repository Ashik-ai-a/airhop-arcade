import { clamp, lerp } from '../../core/math';
import type { GameDef } from '../types';
import { COLORS, skyGradient, text } from '../draw';
import { KeeperLogic, shotAt } from './logic';

export const keeperDef: GameDef = {
  id: 'keeper',
  name: 'Super Save',
  tagline: 'Move your glove to wherever the ball is heading. Stop the shots!',
  color: '#ff6b6b',
  controls: 'position',
  steps: ['Your hand is the goalkeeper glove 🧤', 'Watch the kicker — the ball flies at the goal', 'Be in the right spot when it arrives'],
  scoreLabel: 'saves',
  partyRule: '10 shots each, same shots for everyone. Most saves wins.',
  create(opts) {
    const logic = new KeeperLogic(opts);
    let shake = 0;
    return {
      logic,
      draw(ctx, w, h, _hand, o) {
        // Goal mouth occupies most of the screen: we are the keeper on the goal line.
        const gx0 = w * 0.05, gx1 = w * 0.95, gy0 = h * 0.16, gy1 = h * 0.9;
        const gw = gx1 - gx0, gh = gy1 - gy0;
        logic.aspect = gh / gw;
        const toScreen = (x: number, y: number) => ({ x: gx0 + x * gw, y: gy0 + y * gh });

        if (!o.cameraBg) {
          skyGradient(ctx, w, h, '#0b1a3a', '#1d3b6e');
          // crowd
          for (let i = 0; i < 70; i++) {
            ctx.fillStyle = ['#ff6b6b', '#ffd166', '#2ec4b6', '#9d8cff', '#ffffff'][i % 5];
            ctx.globalAlpha = 0.35;
            ctx.beginPath();
            ctx.arc(((i * 97) % 100) / 100 * w, h * (0.04 + ((i * 41) % 12) / 100), 4, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.globalAlpha = 1;
          const pitchTop = h * 0.55;
          const g = ctx.createLinearGradient(0, pitchTop, 0, h);
          g.addColorStop(0, '#2f9e44');
          g.addColorStop(1, '#40c057');
          ctx.fillStyle = g;
          ctx.fillRect(0, pitchTop, w, h - pitchTop);
          ctx.fillStyle = 'rgba(255,255,255,0.08)';
          for (let i = 0; i < 6; i += 2) ctx.fillRect(0, pitchTop + ((h - pitchTop) / 6) * i, w, (h - pitchTop) / 6);
          // penalty spot
          ctx.fillStyle = '#fff';
          ctx.beginPath();
          ctx.ellipse(w / 2, h * 0.67, 6, 3, 0, 0, Math.PI * 2);
          ctx.fill();
        }

        // Net
        ctx.save();
        if (shake > 0 && !o.reducedMotion) ctx.translate(Math.sin(o.time * 60) * shake * 6, 0);
        ctx.strokeStyle = o.cameraBg ? 'rgba(255,255,255,0.18)' : 'rgba(255,255,255,0.25)';
        ctx.lineWidth = 1;
        for (let x = gx0; x <= gx1; x += gw / 14) { ctx.beginPath(); ctx.moveTo(x, gy0); ctx.lineTo(x, gy1); ctx.stroke(); }
        for (let y = gy0; y <= gy1; y += gh / 10) { ctx.beginPath(); ctx.moveTo(gx0, y); ctx.lineTo(gx1, y); ctx.stroke(); }
        ctx.restore();
        // Posts + crossbar
        ctx.lineCap = 'round';
        ctx.strokeStyle = COLORS.ink;
        ctx.lineWidth = 16;
        ctx.beginPath(); ctx.moveTo(gx0, gy1); ctx.lineTo(gx0, gy0); ctx.lineTo(gx1, gy0); ctx.lineTo(gx1, gy1); ctx.stroke();
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 10;
        ctx.stroke();
        shake = Math.max(0, shake - 0.05);

        // Kicker (simple, original figure) far away at the penalty spot.
        const kx = w / 2, ky = h * 0.62;
        const wind = logic.phase === 'windup' ? 1 : 0;
        ctx.fillStyle = COLORS.coral;
        ctx.strokeStyle = COLORS.ink;
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(kx, ky - 34, 9, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.roundRect?.(kx - 9, ky - 25, 18, 24, 6); ctx.fill(); ctx.stroke();
        ctx.strokeStyle = COLORS.ink;
        ctx.lineWidth = 5;
        ctx.beginPath(); ctx.moveTo(kx - 4, ky); ctx.lineTo(kx - 6, ky + 14); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(kx + 4, ky); ctx.lineTo(kx + 4 + wind * 12, ky + 14 - wind * 6); ctx.stroke();

        // Ball + telegraph
        const s = logic.shot;
        if (s && logic.phase === 'windup') {
          const pulse = o.reducedMotion ? 1 : 1 + Math.sin(o.time * 18) * 0.15;
          ctx.fillStyle = '#fff';
          ctx.beginPath(); ctx.arc(kx + 10, ky + 14, 6 * pulse, 0, Math.PI * 2); ctx.fill();
          // direction hint (misleading on 'fake' shots)
          const dir = s.hintX < 0.45 ? -1 : s.hintX > 0.55 ? 1 : 0;
          if (dir) text(ctx, dir < 0 ? '◀' : '▶', kx + dir * 46, ky - 30, 26, 'rgba(255,255,255,0.75)');
        }
        if (s && (logic.phase === 'flight' || logic.phase === 'outcome')) {
          const p = logic.progress;
          const pos = shotAt(p, s);
          const end = toScreen(pos.x, pos.y);
          let bx = lerp(kx + 10, end.x, p);
          let by = lerp(ky + 14, end.y, p) - Math.sin(p * Math.PI) * h * 0.06;
          if (logic.phase === 'outcome' && logic.lastOutcome === 'save') {
            const k = 1 - logic.timer / 0.55;
            bx += (bx < w / 2 ? -1 : 1) * k * w * 0.3;
            by -= k * h * 0.25;
          }
          const r = lerp(6, gw * 0.06, p * p);
          ctx.fillStyle = 'rgba(0,0,0,0.25)';
          ctx.beginPath(); ctx.ellipse(bx, Math.min(gy1, by + r * 1.6), r, r * 0.3, 0, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#fff';
          ctx.strokeStyle = COLORS.ink;
          ctx.lineWidth = 3;
          ctx.beginPath(); ctx.arc(bx, by, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          ctx.fillStyle = COLORS.ink;
          ctx.beginPath(); ctx.arc(bx, by, r * 0.35, 0, Math.PI * 2); ctx.fill();
        }

        // Glove: circle radius equals the actual save radius, so what you see is what counts.
        const gp = toScreen(clamp(logic.gloveX, 0, 1), clamp(logic.gloveY, 0, 1));
        const gr = logic.gloveRadius * gw;
        ctx.save();
        ctx.globalAlpha = o.charOpacity;
        ctx.fillStyle = 'rgba(255,209,102,0.35)';
        ctx.strokeStyle = COLORS.sun;
        ctx.lineWidth = 5;
        ctx.beginPath(); ctx.arc(gp.x, gp.y, gr, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.font = `${Math.round(gr * 1.1)}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('🧤', gp.x, gp.y);
        ctx.restore();

        if (logic.phase === 'outcome') {
          if (logic.lastOutcome === 'goal') shake = Math.max(shake, 1);
          text(ctx, logic.lastOutcome === 'save' ? 'SAVE!' : 'GOAL', w / 2, h * 0.36, Math.min(w, h) * 0.13,
            logic.lastOutcome === 'save' ? COLORS.mint : COLORS.coral);
        }
      },
    };
  },
};
