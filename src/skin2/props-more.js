// More hand props for props.js: frying pan, first-aid case. props.js hands over its own building blocks, as to props-everyday.js; the grips are
// made of the ways in ways.js. Same units and rules as there: a prop is a few closed solids, in its own terms [x sideways, y upright,
// z = x cross y] round its grip. 2.4 units print as 0.8 mm: nothing that stands free is thinner. The order of the solids is the order
// of the colours in colours.js. Solids of one prop overlap by 0.4 or more and never end in the same plane.
import { ALONG, fist, held, hugged, hung, OUT, pinch, THUMB, tray, V } from './ways.js';

export function more({ loft, round }) {
  // --- solids ---------------------------------------------------------------------------------------------------------------
  /** A solid round an upright axis at `x`: [height, radius] from ring to ring. */
  const spun = (n, x, profile) => loft(profile.map(([y, r]) => round(n, r, y).map((p) => p.setX(p.x + x))));
  /** A round bar along a bent line in the x-y plane, with mitred corners. Where it runs along x it is just like `tube` in props.js. */
  function hose(line, r) {
    const at = line.map(([x, y]) => V(x, y));
    return loft(at.map((p, i) => {
      const a = (at[i - 1] ? p.clone().sub(at[i - 1]) : at[1].clone().sub(p)).normalize(), b = (at[i + 1] ? at[i + 1].clone().sub(p) : a.clone()).normalize(), m = a.clone().add(b).normalize(), side = V(-m.y, m.x).divideScalar(m.dot(a));
      return round(8, r, 0).map((q) => p.clone().addScaledVector(side, q.x).setZ(q.z));
    }));
  }
  /** A box with round corners and soft edges, half `x` by half `y` round the middle [cx, cy]; `edges`: [how far along z, how far in from the side], from the back to the front. */
  const cushion = ([cx, cy], x, y, r, edges, turns = 2) => loft(edges.map(([z, d]) => [[1, 1], [-1, 1], [-1, -1], [1, -1]].flatMap(([a, b], k) => Array.from({ length: turns + 1 }, (_, i) => {
    const t = (k + i / turns) * Math.PI / 2, c = Math.max(0.3, r - d); return V(cx + a * (x - d - c) + Math.cos(t) * c, cy + b * (y - d - c) + Math.sin(t) * c, z);
  }))));

  // --- the props ------------------------------------------------------------------------------------------------------------
  // Frying pan: open upwards, its handle along x with the hand at the origin and the pan towards +x. The handle goes in at the rim, so the pan lies a little lower.
  const PAN = 13.3, RIM = 1, BASE = RIM - 3.5, pan = [
    spun(14, PAN, [[BASE, 6], [BASE + 0.5, 6.5], [RIM - 0.4, 7.4], [RIM, 7.2], [RIM, 4.8], [RIM - 0.4, 4.8], [BASE + 2.4, 4.6]]),
    loft([[-5.8, 0.8], [-5.2, 1.35], [-3.6, 1.3], [3, 1.3], [4.4, 1.45], [4.8, 1.1]].map(([x, r]) => round(8, r, 0).map((p) => V(x, p.x, p.z)))),
    loft([[4, 1.2, 1.2, 0], [5.2, 1.2, 1.2, -0.1], [6.8, 1.3, 2.3, -0.5], [7.4, 1.2, 2.3, -0.6]].map(([x, h, w, y]) => [V(x, y - h, -w), V(x, y - h, w), V(x, y + h, w), V(x, y + h, -w)])),
    spun(14, PAN, [[BASE + 0.3, 4.1], [BASE + 2.5, 4.1], [BASE + 2.65, 3.9]]),
  ];

  // First-aid case: a soft white box that opens like a book, the line between its halves all the way round, a heart on either side. It hangs from its handle, which is at the origin.
  const TOP = -4.3, TALL = 9.8, FOOT = TOP - TALL, WIDE = 7, DEEP = 2.3, MID = [0, TOP - TALL / 2];
  const HEART = [[0, -2.7], [1.5, -1.45], [2.75, 0], [3, 1.2], [2.4, 2.2], [1.4, 2.45], [0.5, 2], [0, 1.35]], heart = [...HEART, ...HEART.slice(1, -1).reverse().map(([x, y]) => [-x, y])];
  const kit = [
    cushion(MID, WIDE, TALL / 2, 2.2, [[-DEEP, 0.9], [-DEEP + 0.3, 0.35], [-DEEP + 0.9, 0], [DEEP - 0.9, 0], [DEEP - 0.3, 0.35], [DEEP, 0.9]]),
    cushion(MID, WIDE + 0.35, TALL / 2 + 0.35, 2.5, [[-0.75, 0.2], [-0.5, 0], [0.5, 0], [0.75, 0.2]]),
    ...[1, -1].map((s) => loft([[DEEP - 1, 1], [DEEP + 0.35, 1], [DEEP + 0.6, 0.9]].map(([z, k]) => heart.map(([x, y]) => V(x * k, MID[1] + y * k, z * s))))),
    hose([[-5.1, TOP - 0.5], [-5.1, -1.3], [-3.8, 0], [3.8, 0], [5.1, -1.3], [5.1, TOP - 0.5]], 1.2),
    ...[-1, 1].map((s) => cushion([s * 5.1, TOP + 0.1], 1.75, 0.95, 0.6, [[-1.7, 0.3], [-1.4, 0], [1.4, 0], [1.7, 0.3]], 1)),
    ...[-1, 1].map((s) => cushion([s * (WIDE - 0.1), MID[1] + 1.4], 1, 1.4, 0.5, [[-1.5, 0.3], [-1.2, 0], [1.2, 0], [1.5, 0.3]], 1)),
  ];
  const axle = () => [hose([[-3.8, 0], [3.8, 0]], 1.2)];

  // --- the grips: see PROPS in props.js -------------------------------------------------------------------------------------
  /** A grip for a prop with another part of it, `c`, where its origin would lie. */
  const at = (c, ways) => (hand) => ways(hand).map((g) => held(g.o.clone().addScaledVector(g.x, -c[0]).addScaledVector(g.y, -c[1]).addScaledVector(g.z, -c[2]), g.y, g.x));
  /** The pan by its handle: `fist`, with the pan where the top of a tool would be. Its open side is towards the wrist with `turn` 180, towards the back of the hand with -90. */
  const panned = (o) => (hand) => fist({ r: 1.3, ...o })(hand).map((g) => held(g.o, g.x, g.y));
  const spread = [12, 4, -4, -12].map((lean) => ({ as: 'flat', lean }));
  return {
    pan: { label: 'Frying pan', upright: true, solids: () => pan, room: 0.2, grips: {
      level: { label: 'Held level', ways: panned({ turn: 180, lie: 8 }), hold: { fingers: 'wrap', thumb: { line: [1, 0, 0] } } },
      bat: { label: 'Like a bat', ways: panned({ turn: -90, lie: 20, at: -1 }), hold: { fingers: 'wrap', thumb: 'lock' } },
      down: { label: 'Hanging down', ways: panned({ turn: -90, lie: 58 }), hold: { fingers: [14, 5, -5, -14].map((lean) => ({ as: 'wrap', lean })), thumb: 'meet' } },
      base: { label: 'Under the base', ways: at([PAN, 0, 0], tray({ foot: -BASE, x: V(-0.5, 0, -0.85), along: 10.2, side: -1.4 })), hold: { fingers: spread, thumb: { on: [PAN - 3.5, RIM - 0.4, -6.3] } } },
    } },
    firstaid: { label: 'First-aid case', upright: true, solids: () => kit, room: 0.2, grips: {
      handle: { label: 'By the handle', ways: hung({ r: 1.2, where: 'palm' }), swings: axle, hold: { fingers: 'curl', thumb: 'lock' } },
      side: { label: 'At the side', ways: hugged({ far: -FOOT, thick: DEEP, y: ALONG.clone().negate(), x: THUMB, side: -4.2 }), hold: { fingers: 'curl', thumb: { line: [0, 1, 0] } } },
      palm: { label: 'On the palm', ways: tray({ foot: -FOOT, x: THUMB.clone().negate() }), hold: { fingers: 'flat', thumb: 'meet' } },
      edge: { label: 'By the edge', ways: at(MID.concat(0), pinch({ thick: DEEP, far: WIDE, deep: 5 })), hold: { fingers: spread, thumb: 'meet' } },
    } },
  };
}
