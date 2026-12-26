// The ceiling cut along the box, true to scale, once with cables for E3 and once with pipes for P7. Heights as in rooms.ts and warm.ts.
import { Draw, IN, INCH } from './base.ts';
import { CEIL, JOIST, ON, OVER } from './rooms.ts';
import { ATTIC, RULE } from './warm.ts';

const K8 = IN / INCH / 8, TOP = 2.896, y = (h: number) => TOP - h, LOW = y(JOIST[0] + ATTIC); // lowest ribs of the roof sheet, below its upper face
/** Foam of the first day, under the ribs; all of it. */ const FOAM = [LOW + 0.0254, LOW + RULE.foam * 0.0254];
/** 2 ft of it at 1 1/2 in to the foot, with numbers: `n` = [steel, foam, joist, cable or pipe across, along, board]. */
export function ceilingCut(what: 'cables' | 'pipes', n: { steel: number; first: number; foam: number; joist: number; across: number; along: number; board: number }): Draw {
  const w = 0.6, d = new Draw(w * K8 + 8, y(CEIL) * K8 + (what === 'pipes' ? 22 : 16), K8, 4, 8, -1), R: number[][] = [], X = (a: number) => Math.min(w, Math.max(0, a)); for (let x = -0.23; x < w + 0.278; x += 0.278) for (const [e, h] of [[0, 0], [0.072, 0], [0.14, LOW], [0.21, LOW]]) R.push([X(x + e), h]); const J = [0.075, 0.481], pipes = what === 'pipes', mid = 0.297, q = (l: number[][]) => l.map(([a, b]) => [d.X(a), d.Y(b)]);
  const low = FOAM[1], strip = [mid - 0.1016, mid + 0.1016], over = y(ON) + 0.0241; d.poly(q([...R, [w, low], ...(pipes ? [[strip[1], low], [strip[1], over], [strip[0], over], [strip[0], low]] : []), [0, low]]), 'grey', true).poly(q(R), 'cut').l(0, FOAM[0], w, FOAM[0], 'main dash');
  for (const x of J) d.r(x, y(JOIST[1]), x + 0.038, y(JOIST[0]), 'main white').l(x, y(JOIST[1]), x + 0.038, y(JOIST[0]), 'far').l(x, y(JOIST[0]), x + 0.038, y(JOIST[1]), 'far'); d.r(0, y(JOIST[0]), w, y(CEIL), 'main white');
  const nut = (x: number, h: number) => d.raw(`<ellipse class="solid" cx="${d.X(x)}" cy="${d.Y(h)}" rx="${0.003 * K8}" ry="${0.0055 * K8}"/>`), tag = (x: number, h: number, t: number) => d.tag(d.X(x), d.Y(h), String(t), 6.5);
  if (pipes) { d.r(0, y(ON) - 0.0241, w, y(ON) + 0.0241, 'cut white'); d.ring(d.X(mid - 0.03), d.Y(y(OVER) + 0.012), 0.008 * K8, 'main white').ring(d.X(mid + 0.045), d.Y(y(OVER) + 0.012), 0.008 * K8, 'solid').ring(d.X(mid + 0.045), d.Y(y(OVER) + 0.012), 0.02 * K8, 'main'); } else { nut(J[0] + 0.043, 0.15); nut(J[0] + 0.043, 0.168); d.r(0, y(JOIST[1]) - 0.0085, w, y(JOIST[1]) - 0.0025, 'solid'); }
  tag(0.55, 0.011, n.steel); tag(0.31, (LOW + FOAM[0]) / 2 + 0.001, n.first); tag(pipes ? 0.15 : 0.3, 0.148, n.foam); tag(J[1] + 0.019, 0.163, n.joist); if (pipes) { tag(mid - 0.072, y(OVER) + 0.012, n.across); tag(0.03, y(ON), n.along); } else { tag(J[0] + 0.075, 0.192, n.across); tag(0.42, y(JOIST[1]) - 0.022, n.along); } tag(0.4, y(CEIL) - 0.0065, n.board); d.dimX(pipes ? strip : [J[0], J[1]], pipes ? d.Y(y(CEIL)) + 9 : d.Y(0.2), { say: () => pipes ? '8″' : '16″', size: 7.5 }); return d;
}
