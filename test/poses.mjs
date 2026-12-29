// The poses of the library on the body these clothes are made for: some modes bring a build of their own (`frame`, see src/skin2/modes.js).
import { Body } from '../src/skin2/body.js';
import { Poser } from '../src/skin2/pose.js';
import { library } from '../src/skin2/retarget.js';

const made = new Map();
/** { standing, id: pose, ... } for a body with `wear` on. */
export function posesFor(wear = []) {
  const body = new Body(undefined, wear); if (made.has(body.base)) return made.get(body.base);
  const lib = library(new Poser(body)), all = { standing: lib.stand, ...Object.fromEntries(lib.list.map((p) => [p.id, p.pose])) }; made.set(body.base, all); return all;
}
