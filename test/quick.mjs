// npm test   (or node test/quick.mjs; --no-commands leaves out test/muster.mjs, for where that runs by itself)
// The app as people use it, in about a minute, on each of the three bodies: a few outfits, poses and props export as one closed piece, and so do some shuffled
// figures; and every command of the app works (test/muster.mjs). The last two need Chrome or Edge and are skipped without. It only runs the other tests on a few
// things each, side by side: after a change to one part, run the test of that part in full (see DEVELOPMENT.md). Exit code 1 if anything is wrong.
import { spawn } from 'node:child_process';
import { availableParallelism } from 'node:os';
import { fileURLToPath } from 'node:url';

const BODIES = ['Male', 'Female', 'Heavy'], POSES = ['standing', 'walk', 'sit', 'kneel'], SEEDS = [1, 2, 3, 4], LIMIT = 5;      // LIMIT: minutes one test may take
// something out of every file with clothes or costumes in it
const OUTFITS = ['tshirt+trousers+shoes+crop', 'jacket+longsleeve+skirt+boots+wizard', 'hoodie+shorts+hardhat+backpack+fullbeard', 'hazmat', 'clown+tshirt+trousers', 'mascot', 'shark', 'zombie+tshirt+shorts', 'gnome', 'waifu'];
const HOLDS = ['mug/stick', 'sword/'], DRESSED = 'tshirt+trousers';
const shuffles = (body) => [{ body }, ...SEEDS.flatMap((seed) => [{ seed }, 'shuffle', 'export', { expect: { last: { solid: true, pieces: 1 } } }])];

/** `input`: what it reads from a pipe. `says`: what must be in its answer, as test/costumes.mjs leaves out clothes it does not know. `browser`: skipped if there is none. */
const tests = [
  ...(process.argv.includes('--no-commands') ? [] : [{ what: 'every command of the app', run: ['test/muster.mjs'], browser: true }]),
  ...BODIES.map((b) => ({ what: `${b}: ${OUTFITS.length} outfits in ${POSES.length} poses`, body: b, run: ['test/costumes.mjs', `--wear=${OUTFITS}`, `--poses=${POSES}`], says: OUTFITS.map((o) => `${b} ${o}: `) })),
  ...BODIES.map((b) => ({ what: `${b}: props in 2 poses`, body: b, run: ['test/props.mjs', `--wear=${DRESSED}`, `--hold=${HOLDS}`, '--poses=standing,walk'] })),
  ...BODIES.map((b) => ({ what: `${b}: ${SEEDS.length} shuffled figures`, run: ['muster.mjs', '-'], input: JSON.stringify(shuffles(b)), browser: true })),
];

const { SHAPE: _, ...env } = process.env, seconds = (from) => `${((performance.now() - from) / 1000).toFixed(0)} s`, indent = (text) => text.trim().replaceAll('\r', '').replace(/^/gm, '    ');
/** Runs one test and says how it went: 'fine', 'skipped' or 'bad'. */
const go = ({ what, body, run, input = '', says = [], browser }) => new Promise((done) => {
  const t = performance.now(), child = spawn(process.execPath, run, { cwd: fileURLToPath(new URL('..', import.meta.url)), env: { ...env, ...(body && { BODY: body }) }, timeout: LIMIT * 60000, windowsHide: true }); let out = '';
  for (const s of [child.stdout, child.stderr]) s.setEncoding('utf8').on('data', (x) => { out += x; });
  child.stdin.on('error', () => {}).end(input);      // it may be gone before it has read this
  child.once('error', (e) => { out += e.message; }).once('close', (code, signal) => {
    const none = browser && code && /No Chrome or Edge found[^"\n]*/.exec(out), missing = says.filter((x) => !out.includes(x));
    if (none) { console.log(`skipped  ${what}: ${none[0]}`); return done('skipped'); }
    if (!code && !signal && !missing.length) { console.log(`fine     ${what} (${seconds(t)})`); return done('fine'); }
    console.log(`PROBLEM  ${what}: ${signal ? `stopped after ${seconds(t)}` : code ? `exit code ${code}` : `it did not test ${missing.join(', ')}`}\n${indent(out)}`); done('bad');
  });
});

const start = performance.now(), todo = [...tests], results = [], count = (x) => results.filter((r) => r === x).length;
await Promise.all(Array.from({ length: Math.max(2, availableParallelism() >> 1) }, async () => { while (todo.length) results.push(await go(todo.shift())); }));
console.log(`${count('bad') ? `${count('bad')} of ${tests.length} tests found PROBLEMS` : `all ${count('fine')} tests are fine`}${count('skipped') ? `, ${count('skipped')} skipped` : ''} (${seconds(start)})`);
process.exitCode = count('bad') ? 1 : 0;
