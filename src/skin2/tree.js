// The triangles of a mesh sorted into boxes within boxes, so that a search only looks at the few that can matter. It only leaves triangles out:
// what is found, and which of two equals, is the same as going through all of them in order.
const LEAF = 4, PAD = 1e-6;

export class Tree {
  /** `skip(t)`: triangles to leave out. */
  constructor({ idx, pos }, skip = null) {
    const T = idx.length / 3, mid = new Float64Array(T * 3), low = new Float64Array(T * 3), high = new Float64Array(T * 3), list = new Uint32Array(T); let n = 0;
    for (let t = 0; t < T; t++) {
      if (skip?.(t)) continue; list[n++] = t;
      for (let k = 0; k < 3; k++) { const a = pos[idx[t * 3] * 3 + k], b = pos[idx[t * 3 + 1] * 3 + k], c = pos[idx[t * 3 + 2] * 3 + k], lo = Math.min(a, b, c), hi = Math.max(a, b, c); low[t * 3 + k] = lo - PAD; high[t * 3 + k] = hi + PAD; mid[t * 3 + k] = lo + hi; }
    }
    // each box: 6 numbers, and either its two halves (the first is the next box, `next` the second) or, with `count`, its triangles from `next` on
    const box = [], next = [], count = [];
    const build = (from, to) => {
      const at = next.length, b = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity], m = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity]; next.push(from); count.push(to - from);
      for (let i = from; i < to; i++) for (let k = 0, o = list[i] * 3; k < 3; k++, o++) { if (low[o] < b[k]) b[k] = low[o]; if (high[o] > b[k + 3]) b[k + 3] = high[o]; if (mid[o] < m[k]) m[k] = mid[o]; if (mid[o] > m[k + 3]) m[k + 3] = mid[o]; }
      box.push(...b); if (to - from <= LEAF) return;
      let k = 0; for (let j = 1; j < 3; j++) if (m[j + 3] - m[j] > m[k + 3] - m[k]) k = j;
      const half = (from + to) >> 1; let lo = from, hi = to - 1;      // the smaller half to the front
      while (lo < hi) { const p = mid[list[(lo + hi) >> 1] * 3 + k]; let i = lo, j = hi; while (i <= j) { while (mid[list[i] * 3 + k] < p) i++; while (mid[list[j] * 3 + k] > p) j--; if (i <= j) { const x = list[i]; list[i++] = list[j]; list[j--] = x; } } if (half <= j) hi = j; else if (half >= i) lo = i; else break; }
      count[at] = 0; build(from, half); next[at] = next.length; build(half, to);
    };
    if (n) build(0, n);
    this.list = list; this.box = Float64Array.from(box); this.next = Uint32Array.from(next); this.count = Uint32Array.from(count); this.todo = new Uint32Array(64);
  }
  /** Calls test(t) for every triangle that may be nearer to the point than what test last returned: a squared distance. `best`: only those nearer than this. */
  near(x, y, z, test, best = Infinity) {
    const { list, box, next, count, todo } = this; if (!next.length) return; let n = 1; todo[0] = 0;
    const far = (b) => { b *= 6; const dx = Math.max(box[b] - x, 0, x - box[b + 3]), dy = Math.max(box[b + 1] - y, 0, y - box[b + 4]), dz = Math.max(box[b + 2] - z, 0, z - box[b + 5]); return dx * dx + dy * dy + dz * dz; };
    while (n) {
      const b = todo[--n]; if (far(b) > best) continue;
      if (count[b]) { for (let i = next[b], e = i + count[b]; i < e; i++) best = test(list[i]); continue; }
      const p = b + 1, q = next[b]; if (far(p) < far(q)) { todo[n++] = q; todo[n++] = p; } else { todo[n++] = p; todo[n++] = q; }
    }
  }
  /** The same along a line from (x, y, z): test returns how far along it the nearest hit is so far. */
  along(x, y, z, dx, dy, dz, test) {
    const { list, box, next, count, todo } = this; if (!next.length) return; const ix = 1 / dx, iy = 1 / dy, iz = 1 / dz; let best = Infinity, n = 1; todo[0] = 0;
    while (n) {
      const b = todo[--n], o = b * 6; let from = 0, to = best;
      for (let k = 0; k < 3 && from <= to; k++) {
        const s = k === 0 ? x : k === 1 ? y : z, i = k === 0 ? ix : k === 1 ? iy : iz; if (!Number.isFinite(i)) { if (s < box[o + k] || s > box[o + k + 3]) to = -1; continue; }
        const a = (box[o + k] - s) * i, c = (box[o + k + 3] - s) * i; if (a < c) { if (a > from) from = a; if (c < to) to = c; } else { if (c > from) from = c; if (a < to) to = a; }
      }
      if (from > to) continue;
      if (count[b]) for (let i = next[b], e = i + count[b]; i < e; i++) best = test(list[i]); else { todo[n++] = next[b]; todo[n++] = b + 1; }
    }
  }
}
