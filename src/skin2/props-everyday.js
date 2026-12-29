// Everyday props and tools for props.js: hammer, wrench, book, torch, toolbox, umbrella. props.js hands over its own building
// blocks, so both files share one set; the grips are made of the ways in ways.js. Same units and rules as there: a prop is a few closed
// solids, given in its own terms [x sideways, y upright, z = x cross y] round its grip. 2.4 units print as 0.8 mm: nothing that
// stands free is thinner. The order of the solids is the order of the colours in colours.js.
import * as THREE from 'three';
import { about, ALONG, backed, capped, crook, fist, hugged, hung, OUT, pinch, THUMB, tray, V } from './ways.js';

export function everyday({ loft, round, bar, tube }) {
  // --- solids ---------------------------------------------------------------------------------------------------------------
  /** A flat piece cut to an outline in the x-y plane (any shape, anticlockwise, with holes if need be), `t` thick, its edges bevelled. */
  function slab(outline, t, bevel = 0.4, holes = []) {
    const loops = [outline, ...holes.map((h) => h.toReversed())].map((l) => l.map(([x, y]) => new THREE.Vector2(x, y)));
    const inset = (l) => l.map((p, i) => {
      const a = p.clone().sub(l.at(i - 1)).normalize(), b = l[(i + 1) % l.length].clone().sub(p).normalize(), m = new THREE.Vector2(-a.y - b.y, a.x + b.x).normalize();
      return p.clone().addScaledVector(m, bevel / Math.max(0.5, m.x * -a.y + m.y * a.x));
    });
    const small = loops.map(inset), n = loops.flat().length, at = (ls, z) => ls.flat().map((p) => V(p.x, p.y, z)), idx = [];
    const pts = [...at(small, -t / 2), ...at(loops, -t / 2 + bevel), ...at(loops, t / 2 - bevel), ...at(small, t / 2)];
    for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(small[0], small.slice(1))) idx.push(a, c, b, a + 3 * n, b + 3 * n, c + 3 * n);
    let o = 0; for (const l of loops) { for (let i = 0; i < l.length; i++) for (let r = 0; r < 3; r++) { const a = r * n + o + i, b = r * n + o + (i + 1) % l.length; idx.push(a, b, b + n, a, b + n, a + n); } o += l.length; }
    return { pts, idx };
  }
  /** An oblong with its corners cut, half `x` by half `z`, at height y. */
  const plate = (x, z, y, cut = 0.8) => [[-x + cut, -z], [x - cut, -z], [x, -z + cut], [x, z - cut], [x - cut, z], [-x + cut, z], [-x, z - cut], [-x, -z + cut]].map(([a, b]) => V(a, y, b));
  /** The same across the x axis: half `h` high round height y, half `w` wide. */
  const end = (x, h, w, y, cut) => plate(h, w, 0, cut).map((p) => V(x, y - p.x, p.z));

  // --- the props ------------------------------------------------------------------------------------------------------------
  // Hammer: the face of its head towards +x, the claw towards -x.
  const hammer = [
    loft([round(8, 1.15, -5.4), round(8, 1.6, -4.8), round(8, 1.25, -2.6), round(8, 1.25, 11.5)]),
    loft([end(-5.6, 1.1, 1.7, 9.1, 0.5), end(-3.6, 1.35, 1.8, 10.4, 0.6), end(-1.8, 1.8, 1.8, 10.8, 0.6), end(1.5, 1.8, 1.8, 10.8, 0.6), end(2.3, 1.4, 1.4, 10.8, 0.6), end(3, 2.2, 2.2, 10.8, 1.1), end(4.7, 2.2, 2.2, 10.8, 1.1), end(5.1, 1.8, 1.8, 10.8, 0.9)]),
  ];

  // Wrench: an open jaw at the top, a ring at the bottom, flat in the palm.
  const turned = (list, deg, y) => list.map(([a, b]) => { const p = V(a, b).applyAxisAngle(V(0, 0, 1), THREE.MathUtils.degToRad(deg)); return [p.x, p.y + y]; });
  const JAW = turned([[1.6, -3.6], [3.8, -1.5], [4.2, 1.2], [3.7, 3.6], [1.3, 3.6], [1.3, 0.3], [-1.3, 0.3], [-1.3, 3.6], [-3.7, 3.6], [-4.2, 1.2], [-3.8, -1.5], [-1.6, -3.6]], -15, 10.6);
  const ring = (n, r, y, from = 0) => Array.from({ length: n }, (_, i) => { const a = ((i + from) / n) * 2 * Math.PI; return [Math.cos(a) * r, y + Math.sin(a) * r]; });
  const RING = -7.6, wrench = [slab([...JAW, [-1.35, 6], [-1.35, RING + 2.9], ...ring(10, 3.6, RING, 3.5).slice(0, 9), [1.35, RING + 2.9], [1.35, 6]], 2.6, 0.45, [ring(6, 1.45, RING)])];

  // Book: spine towards -x, upright along y. A cover round a block of pages that stands back a little on three sides.
  const BW = 4.5, BH = 6.2, BT = 1.4;
  const cover = slab([[BW, -BT], [BW, -BT + 0.8], [-BW + 1, -BT + 0.8], [-BW + 1, BT - 0.8], [BW, BT - 0.8], [BW, BT], [-BW + 0.6, BT], [-BW, BT - 0.7], [-BW, -BT + 0.7], [-BW + 0.6, -BT]], 2 * BH, 0.2);
  const book = [
    { pts: cover.pts.map((p) => V(p.x, p.z, -p.y)), idx: cover.idx },
    loft([-BH + 0.7, BH - 0.7].map((y) => [V(-BW + 0.6, y, -BT + 0.6), V(BW - 0.7, y, -BT + 0.6), V(BW - 0.7, y, BT - 0.6), V(-BW + 0.6, y, BT - 0.6)])),
  ];

  // Torch: the light at the top.
  const torch = [
    loft([round(12, 1.2, -6.4), round(12, 1.6, -5.9), round(12, 1.6, 4.6)]),
    loft([round(12, 1.65, 4.2), round(12, 2.8, 6.8), round(12, 2.8, 9), round(12, 2.5, 9.3)]),
    loft([round(12, 2.1, 8.6), round(12, 2.1, 9.8)]),
    loft([-1.1, 1.1].map((y) => [V(-0.75, y, -2.3), V(0.75, y, -2.3), V(0.75, y, -1), V(-0.75, y, -1)])),      // the switch, for the thumb
  ];

  // Toolbox: hangs from the bar of its handle, which is at the origin, like the bag.
  const side = (x, z) => loft([plate(1, 0.6, -10.7, 0.3), plate(1, 0.6, -7.9, 0.3)].map((r) => r.map((p) => p.add(V(x, 0, z)))));
  const toolbox = [
    loft([plate(6.6, 3, -15.6), plate(7, 3.4, -15), plate(7, 3.4, -8.8)]),
    loft([plate(7.5, 3.9, -9.3), plate(7.5, 3.9, -7.8), plate(6.7, 2, -5.4)]),
    tube(1.2, 6.2),
    ...[-4.4, 4.4].flatMap((x) => [side(x, 3.8), side(x, -3.8)]),
    ...[-1, 1].map((s) => bar([[5.4 * s, -6.6], [5.2 * s, 0.9]], 2.1, 2.4)),
  ];

  // Umbrella, rolled up: a hooked handle on the shaft of the walking stick. A short one is smaller in all its parts, or the cloth would fold up into its strap.
  // The folds run straight down: twisted ones break up into splinters.
  const star = (r, y) => Array.from({ length: 10 }, (_, i) => { const a = ((i + 0.5) / 10) * 2 * Math.PI, k = i % 2 ? 0.7 * r : r; return V(Math.cos(a) * k, y, Math.sin(a) * k); });
  const umbrella = ({ length: l }) => {
    const k = Math.min(1, l / 32), NECK = Math.min(-4, -9.2 * k);
    const mid = (NECK - l + 5 * k) / 2;
    return [
      loft([round(10, 1.15, NECK + 0.6), star(3.1, NECK), star(1.9, -l + 5.6 * k), round(10, 1.15, -l + 4.6 * k)]),
      bar([[0, NECK - 1], [0, -1.6], [1.6, 0], [8.7, 0], [10.3, -1.6], [10.3, -4.6]], 2.6, 2.6),
      loft([round(10, 2.65, mid + 1.2 * k), round(10, 2.65, mid - 1.2 * k)]),
      loft([round(6, 1.2, -l), round(6, 1.2, -l + 6 * k)]),
    ];
  };

  // --- the grips: see PROPS in props.js -------------------------------------------------------------------------------------
  const flat = [10, 3, -4, -12].map((lean) => ({ as: 'flat', lean })), spread = [14, 5, -5, -14].map((lean) => ({ as: 'wrap', lean }));
  return {
    hammer: { label: 'Hammer', solids: () => hammer, room: 0.25, grips: {
      ready: { label: 'Ready', ways: fist({ r: 1.25, at: -0.5, lie: 20 }), hold: { fingers: 'wrap', thumb: 'meet' } },
      choked: { label: 'Choked up', ways: fist({ r: 1.25, at: 4, lie: 2 }), hold: { fingers: 'wrap', thumb: { line: [0, 1, 0] } } },
      claw: { label: 'Claw first', ways: fist({ r: 1.25, at: -0.5, lie: 35, turn: 180 }), hold: { fingers: 'wrap', thumb: 'lock' } },
      head: { label: 'By the head', ways: capped({ end: 12.6 }), hold: { fingers: spread, thumb: 'meet' } },
    } },
    wrench: { label: 'Wrench', solids: () => wrench, room: 0.25, grips: {
      ready: { label: 'Ready', ways: fist({ r: 1.3, lie: 20 }), hold: { fingers: ['flat', 'wrap', 'wrap', 'wrap'], thumb: { line: [0, 1, 0] } } },
      end: { label: 'By the end', ways: fist({ r: 1.3, at: -3, lie: 5, turn: 90 }), hold: { fingers: 'wrap', thumb: 'lock' } },
      ring: { label: 'Ring first', ways: fist({ r: 1.3, at: 2, lie: 25, flip: true }), hold: { fingers: 'wrap', thumb: 'meet' } },
      open: { label: 'On the palm', ways: pinch({ thick: 1.3, far: 1.6, y: about(THUMB, OUT, 25), x: about(ALONG, OUT, 25) }), hold: { fingers: flat, thumb: 'meet' } },
    } },
    book: { label: 'Book', solids: () => book, room: 0.25, grips: {
      edge: { label: 'By the edge', ways: pinch({ thick: BT, far: BW }), hold: { fingers: flat, thumb: 'meet' } },
      hugged: { label: 'At the side', ways: hugged({ far: BW, thick: BT, y: THUMB, x: ALONG.clone().negate(), side: -3.4 }), hold: { fingers: 'curl', thumb: { line: [1, 0, 0] } } },
      spine: { label: 'By the spine', ways: backed({ end: BW }), hold: { fingers: spread, thumb: 'meet' } },
      tray: { label: 'On the palm', ways: pinch({ thick: BT, far: 1.4 }), hold: { fingers: 'flat', thumb: 'meet' } },
    } },
    torch: { label: 'Torch', solids: () => torch, room: 0.25, grips: {
      point: { label: 'Pointing it', ways: fist({ r: 1.6, at: -1.5, lie: 45 }), hold: { fingers: [{ as: 'flat', lean: 14 }, 'wrap', 'wrap', 'wrap'], thumb: { on: [0, 0, -2.3] } } },
      over: { label: 'Overhand', ways: fist({ r: 1.6, at: -2.4, turn: 180, flip: true }), hold: { fingers: 'wrap', thumb: { on: [0, -6.4, 0] } } },
      head: { label: 'By the head', ways: fist({ r: 1.6, at: 1.5, lie: 10 }), hold: { fingers: 'wrap', thumb: 'lock' } },
      candle: { label: 'Like a candle', ways: capped({ end: 6.4, up: -1, along: 1.5 }), hold: { fingers: spread, thumb: 'meet' } },
    } },
    toolbox: { label: 'Toolbox', upright: true, solids: () => toolbox, room: 0.2, grips: {
      fist: { label: 'In the fist', ways: hung({ r: 1.2, where: 'palm' }), swings: () => [tube(1.2, 6.2)], hold: { fingers: 'curl', thumb: 'lock' } },
      fingers: { label: 'In the fingers', ways: hung({ r: 1.2, where: 'root' }), swings: () => [tube(1.2, 6.2)], hold: { fingers: 'hook', thumb: 'meet' } },
      hugged: { label: 'At the side', ways: hugged({ far: 15.6, thick: 3.4, y: ALONG.clone().negate(), x: THUMB, side: -4.4 }), hold: { fingers: 'curl', thumb: { line: [0, 1, 0] } } },
      under: { label: 'From below', ways: tray({ foot: 15.6, x: THUMB }), hold: { fingers: 'flat', thumb: 'meet' } },
    } },
    umbrella: { label: 'Umbrella', upright: true, solids: umbrella, room: 0.4, grips: {
      down: { label: 'By the crook', stands: 'length', ways: crook({ r: 1.3, lean: 5 }), hold: { fingers: 'wrap', thumb: { line: [1, 0, 0] } } },
      lean: { label: 'Leaning on it', stands: 'length', ways: crook({ r: 1.3, lean: 80 }), hold: { fingers: [{ lay: [0, -1, 0] }, 'wrap', 'wrap', 'wrap'], thumb: 'meet' } },
      point: { label: 'Pointing it', ways: fist({ r: 1.3, at: -5.4, lie: 30, flip: true, more: { length: 0.95, least: 36 } }), hold: { fingers: 'wrap', thumb: 'lock' } },
      middle: { label: 'By the middle', ways: fist({ r: 2.1, at: -19, lie: 5, more: { length: 0.95, least: 36 } }), hold: { fingers: spread, thumb: 'meet' } },
    } },
  };
}
