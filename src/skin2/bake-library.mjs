// BODY=Male|Female|Heavy node src/skin2/bake-library.mjs: the pose library of one body, for build.mjs to put in the app. Working it out takes a good
// part of a second, and it is the same every time. Printed as JSON; `at` is every pose (the standing one first) as 64-bit numbers: root, then the bones in order.
import { Body } from './body.js';
import { Poser } from './pose.js';
import { library } from './retarget.js';

const body = new Body(), { list, stand } = library(new Poser(body));
const at = Float64Array.from([stand, ...list.map((p) => p.pose)].flatMap((p) => [...p.root, ...body.names.flatMap((n) => p.q[n])]));
console.log(JSON.stringify({ list: list.map(({ id, name, group, pose }) => ({ id, name, group, hands: pose.hands })), at: Buffer.from(at.buffer).toString('base64') }));
