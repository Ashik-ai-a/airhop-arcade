// Weighted concept scorecard. Edit scores/weights here and re-run:
//   node scripts/score-concepts.mjs
// Scores are subjective team estimates (0-10), NOT measured data.

export const WEIGHTS = {
  fun: 25, replay: 20, reliability: 15, ease: 10,
  ages: 10, feasibility: 10, monetization: 5, distinct: 5,
};

// [name, family, fun, replay, reliability, ease, ages, feasibility, monetization, distinct]
export const CONCEPTS = [
  ['AirHop (hand-height flight)',        'steer-1D',   8, 8, 8, 9, 9, 9, 8, 7],
  ['Bubble Burst (pop targets, dodge bombs)', 'point-2D', 8, 7, 8, 10, 10, 9, 7, 5],
  ['Super Save (goalkeeper)',            'point-2D',   8, 7, 8, 9, 9, 8, 7, 7],
  ['Catch & Sort (basket catch, sort sides)', 'point-2D', 6, 6, 8, 9, 9, 9, 6, 4],
  ['Reflex Rush (gesture reaction + traps)', 'gesture-react', 7, 7, 6, 8, 7, 8, 7, 7],
  ['Echo Hands (gesture memory)',        'gesture-memory', 6, 7, 6, 8, 9, 9, 6, 6],
  ['Palm Pong (paddle vs AI/friend)',    'point-1D',   6, 6, 8, 9, 8, 8, 6, 5],
  ['Dodge the Chaos (open-field dodge)', 'point-2D',   6, 6, 8, 9, 8, 8, 6, 4],
  ['Shape Shift (match pose to wall cut-out)', 'gesture-pose', 7, 6, 5, 7, 8, 6, 6, 8],
  ['Hot Potato (pass-and-play gesture bomb)', 'party', 6, 5, 6, 8, 8, 8, 5, 6],
  ['Rhythm Hands (gestures on the beat)', 'rhythm',    7, 7, 5, 6, 7, 5, 6, 7],
  ['Stack Tower (pinch-grab and drop)',  'pinch',      7, 7, 4, 6, 8, 5, 6, 6],
  ['Spell Spark (gesture spells)',       'gesture-combo', 7, 6, 4, 5, 6, 5, 6, 8],
  ['Two-Hand Glider (two hands tilt)',   'two-hand',   6, 6, 5, 5, 6, 6, 6, 8],
  ['Finger Math (show answer w/ fingers)', 'edu',      5, 5, 5, 7, 6, 7, 4, 6],
  ['Mirror Match (copy partner)',        'party',      5, 5, 5, 6, 7, 6, 5, 7],
  ['Rock-Paper-Scissors Showdown',       'gesture',    5, 4, 7, 10, 9, 10, 4, 3],
  ['Cooperative Escape (2P puzzles)',    'coop',       6, 4, 4, 5, 7, 4, 4, 8],
  ['Air Draw & Guess (party drawing)',   'party',      6, 5, 3, 5, 7, 4, 4, 6],
];

const keys = Object.keys(WEIGHTS);
export function weighted(scores) {
  return keys.reduce((s, k, i) => s + scores[i] * WEIGHTS[k], 0) / 10;
}

if (import.meta.url === `file://${process.argv[1].replace(/\\/g, '/')}` || process.argv[1]?.endsWith('score-concepts.mjs')) {
  const rows = CONCEPTS.map(([name, fam, ...s]) => ({ name, fam, s, total: weighted(s) }))
    .sort((a, b) => b.total - a.total);
  console.log('| # | Concept | Family | Fun 25 | Replay 20 | Reliab. 15 | Ease 10 | Ages 10 | Feas. 10 | Monet. 5 | Distinct 5 | **Score /100** |');
  console.log('|--:|---|---|--:|--:|--:|--:|--:|--:|--:|--:|--:|');
  rows.forEach((r, i) => console.log(`| ${i + 1} | ${r.name} | ${r.fam} | ${r.s.join(' | ')} | **${r.total.toFixed(1)}** |`));
}
