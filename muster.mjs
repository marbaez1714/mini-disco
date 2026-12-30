// node muster.mjs script.json | '["shuffle", "state"]' | -     (- reads the commands from a pipe; see AGENTS.md)
// Drives the real app by JSON in a browser of its own, without a window, and prints what came of it as JSON. The app is bundled from the sources as they are now, so there
// is nothing to build first; it starts empty and leaves the figures you saved in your own browser alone. Exit code 1 if a step failed or the page reported an error.
//   --help       every command          --dist       the built page in dist/ instead of the sources
//   --out=dir    where files go (test/tmp/agent)     --size=1280x800   the window     --show   with a window     --timeout=60   seconds a step may take
// For tests: import { open } from './muster.mjs'; const app = await open(); await app.run([...]); await app.close();
// `evaluate` runs code in the page and `send` talks to the browser itself (DevTools protocol), for what is not a command: damaged storage, no 3D graphics.
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { page } from './bundle.mjs';

const at = (file) => fileURLToPath(new URL(file, import.meta.url)), sleep = (ms) => new Promise((r) => setTimeout(r, ms)), fail = (text) => { throw new Error(text); };
const list = (x) => (Array.isArray(x) ? x : [x]), nameOf = (c) => (typeof c === 'string' ? c : c && typeof c === 'object' ? Object.keys(c)[0] : undefined);

/** What this file adds to the commands of the page (HELP in src/skin2/control.js): things that take a browser. */
export const OUTSIDE = {
  screenshot: 'The whole page as it looks now: {"screenshot": "a.png"}.',
  mouse: 'The real mouse: {"mouse": [[640, 300]]} clicks, more points drag: {"mouse": ["hand_l", [700, 200]]}. A dot can go by its name. Or {"mouse": {"path": [...], "button": "right"}}, {"mouse": {"path": [[640, 300]], "wheel": 200}}.',
  key: 'A real key: {"key": "ctrl+z"}, {"key": "Escape"}.',
  viewport: 'The size of the window: {"viewport": [390, 844]}.',
  reload: 'Load the page again, as F5 does: what is stored should still be there.',
  reset: 'Load the page again with nothing stored, as on the first visit.',
};

function browser() {
  const { CHROME, PROGRAMFILES: a = 'C:/Program Files', 'PROGRAMFILES(X86)': b = 'C:/Program Files (x86)', LOCALAPPDATA: c = '' } = process.env;
  const all = [CHROME, ...[a, b, c].map((d) => `${d}/Google/Chrome/Application/chrome.exe`), ...[b, a].map((d) => `${d}/Microsoft/Edge/Application/msedge.exe`), '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
    '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/usr/bin/chromium-browser', '/snap/bin/chromium', '/usr/bin/microsoft-edge'];
  return all.find((f) => f && existsSync(f)) ?? fail('No Chrome or Edge found. Put the path of one in the environment variable CHROME');
}
const KEYS = { Escape: 27, Enter: 13, Tab: 9, Backspace: 8, Delete: 46, ArrowLeft: 37, ArrowUp: 38, ArrowRight: 39, ArrowDown: 40, Home: 36, End: 35, ' ': 32 }, MODS = { alt: 1, ctrl: 2, meta: 4, shift: 8 };

/** Cleans up by itself, also when this program is killed halfway: once it or its browser is gone, the browser is ended and its folder deleted. Chrome takes seconds to let go of its files, and nobody has to wait for that here. */
const WATCH = `const [parent, child, dir] = process.argv.slice(1), alive = (p) => { try { process.kill(+p, 0); return true; } catch { return false; } }; let tries = 0;
const t = setInterval(() => { if (!tries && alive(parent) && alive(child)) return; if (!tries++) try { process.kill(+child); } catch {} try { require('fs').rmSync(dir, { recursive: true, force: true }); clearInterval(t); } catch { if (tries > 240) clearInterval(t); } }, 250);`;

/** Start the app. Gives { run, close, errors, url, evaluate, send }. `scale`: how finely it draws. The page is laid out the same with 0.25, and without a graphics card that takes a fifth of the time; screenshots are as much smaller. */
export async function open({ dist = false, out = at('test/tmp/agent'), size = [1280, 800], show = false, timeout = 60, scale = 1 } = {}) {
  let html; const undo = [];
  if (dist) html = readFileSync(at('dist/mini-muster.html')); else {
    let pictures; try { pictures = JSON.parse(readFileSync(at('test/tmp/pictures.json'), 'utf8')); } catch { /* not built here yet: buttons without pictures */ }
    html = await page({ pictures, minify: false });
  }
  const close = async () => { while (undo.length) await undo.pop()(); };
  try {
    const server = createServer((q, r) => { const main = q.url.split('?')[0] === '/'; r.writeHead(main ? 200 : 204, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' }); r.end(main ? html : undefined); });
    await new Promise((r, no) => server.once('error', no).listen(0, '127.0.0.1', r)); undo.push(() => { server.closeAllConnections(); server.close(); });
    const url = `http://127.0.0.1:${server.address().port}/`;

    // a browser with a profile of its own, thrown away afterwards
    const profile = mkdtempSync(join(tmpdir(), 'muster-'));
    const child = spawn(browser(), [...(show ? [] : ['--headless=new']), '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--no-first-run', '--no-default-browser-check', '--disable-extensions', '--disable-background-networking', '--disable-sync', '--mute-audio', '--force-prefers-reduced-motion',
      '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--enable-unsafe-swiftshader', '--force-device-scale-factor=1', `--window-size=${size}`, 'about:blank'], { stdio: 'ignore' });
    let over = false; for (const e of ['exit', 'error']) child.once(e, () => { over = true; });
    undo.push(() => { child.kill(); child.unref(); });      // not waited for: on a busy computer Windows can take minutes to let go of it
    if (child.pid) spawn(process.execPath, ['-e', WATCH, process.pid, child.pid, profile], { detached: true, stdio: 'ignore', windowsHide: true }).unref();
    let port; for (let i = 0; i < 300 && !port; i++) { if (over) fail('The browser stopped before it was ready'); try { port = +readFileSync(join(profile, 'DevToolsActivePort'), 'utf8').split('\n')[0]; } catch { await sleep(50); } }
    if (!port) fail('The browser did not start in 15 seconds');
    let target; for (let i = 0; i < 100 && !target; i++) { target = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find((t) => t.type === 'page'); if (!target) await sleep(50); }
    const socket = new WebSocket(target?.webSocketDebuggerUrl ?? fail('The browser has no page')); await new Promise((r, no) => { socket.onopen = r; socket.onerror = () => no(new Error('No connection to the browser')); });

    // talking to it
    const waiting = new Map(), errors = []; let count = 0, loads = 0;
    const send = (method, params = {}) => new Promise((r, no) => {
      const id = ++count, t = setTimeout(() => { waiting.delete(id); no(new Error(`No answer in ${timeout} seconds`)); }, timeout * 1000); waiting.set(id, (m) => { clearTimeout(t); waiting.delete(id); if (m.error) no(new Error(m.error.message)); else r(m.result); }); socket.send(JSON.stringify({ id, method, params }));
    });
    socket.onclose = () => { for (const f of [...waiting.values()]) f({ error: { message: 'The browser is gone' } }); };
    socket.onmessage = ({ data }) => {
      const m = JSON.parse(data), p = m.params; if (m.id) return waiting.get(m.id)?.(m);
      if (m.method === 'Page.loadEventFired') loads++;
      else if (m.method === 'Runtime.exceptionThrown') errors.push(p.exceptionDetails.exception?.description ?? p.exceptionDetails.text);
      else if (m.method === 'Runtime.consoleAPICalled' && p.type === 'error') errors.push(p.args.map((a) => a.description ?? a.value).join(' '));
      else if (m.method === 'Log.entryAdded' && p.entry.level === 'error') errors.push(p.entry.text);
    };
    const evaluate = async (expression) => { const { result, exceptionDetails: e } = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }); return e ? fail(e.exception?.description ?? e.text) : result.value; };
    /** Wait until the page has loaded once more than `n` times and the app is there. */
    async function ready(n) {
      for (const end = Date.now() + timeout * 1000; loads <= n; await sleep(10)) if (Date.now() > end || over) fail(over ? 'The browser is gone' : `The page did not load in ${timeout} seconds`);
      if (!(await evaluate('!!window.muster'))) fail(`The app did not start: ${errors.join('\n') || 'no error was reported'}`);
    }
    const load = async (go) => { const n = loads; await go(); await ready(n); };
    const viewport = ([width, height]) => send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: scale, mobile: false });
    await Promise.all(['Page', 'Runtime', 'Log'].map((d) => send(`${d}.enable`))); await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] }); await viewport(size);
    await load(() => send('Page.navigate', { url }));

    /** Keep a file that a step made. Gives where it is. */
    function keep(file, data) { if (typeof file !== 'string' || !file) fail('A file needs a name'); const to = resolve(out, file); mkdirSync(dirname(to), { recursive: true }); const b = Buffer.from(data, 'base64'); writeFileSync(to, b); return { file: to.replaceAll('\\', '/'), bytes: b.length }; }
    const DO = {
      async screenshot(x = 'screenshot.png') { await evaluate('muster.settle()'); return keep(x, (await send('Page.captureScreenshot', { format: 'png' })).data); },
      async mouse(x) {
        const { path, button = 'left', wheel } = Array.isArray(x) ? { path: x } : x ?? {}; if (!Array.isArray(path) || !path.length) fail('mouse needs a list of points');
        const { steps: [{ do: _, ok, ...dots }] } = await evaluate('muster.run("where")'), points = path.map((p) => (typeof p === 'string' ? dots[p]?.page ?? fail(`No dot "${p}". There is: ${Object.keys(dots).join(', ')}`) : Array.isArray(p) && p.length === 2 && p.every(Number.isFinite) ? p : fail(`A point is [x, y] or the name of a dot, not ${JSON.stringify(p)}`)));
        const go = (type, [px, py], more) => send('Input.dispatchMouseEvent', { type, x: px, y: py, button: 'none', ...more }), down = { left: 1, right: 2, middle: 4 }[button] ?? fail(`No mouse button "${button}"`);
        let [now] = points; await go('mouseMoved', now); if (wheel) { await go('mouseWheel', now, { deltaX: 0, deltaY: wheel * scale }); await evaluate('muster.settle()'); return { at: now }; }      // Chrome divides it by the scale
        await go('mousePressed', now, { button, clickCount: 1 });
        for (const p of points.slice(1)) { for (let i = 1; i <= 8; i++) await go('mouseMoved', now.map((v, k) => v + ((p[k] - v) * i) / 8), { button, buttons: down }); now = p; }
        await go('mouseReleased', now, { button, clickCount: 1 }); await evaluate('muster.settle()'); return { at: now };
      },
      async key(x) {
        if (typeof x !== 'string' || !x) fail('key needs the name of one'); const parts = x === '+' ? ['+'] : x.split('+'), key = parts.pop(), modifiers = parts.reduce((n, m) => n | (MODS[m.toLowerCase()] ?? fail(`No key "${m}" to hold down: ${Object.keys(MODS).join(', ')}`)), 0);
        if (key.length !== 1 && !KEYS[key]) fail(`No key "${key}". There is: ${Object.keys(KEYS).filter((k) => k !== ' ').join(', ')}, or one letter`);
        const how = { key, modifiers, windowsVirtualKeyCode: KEYS[key] ?? key.toUpperCase().charCodeAt(0) }; await send('Input.dispatchKeyEvent', { type: 'keyDown', ...how, ...(key.length === 1 && !(modifiers & 7) && { text: key }) }); await send('Input.dispatchKeyEvent', { type: 'keyUp', ...how }); await evaluate('muster.settle()');
      },
      async viewport(x) { if (!Array.isArray(x) || x.length !== 2 || !x.every((v) => Number.isInteger(v) && v >= 100 && v <= 4000)) fail('viewport needs [width, height], from 100 to 4000'); await viewport(x); await evaluate('muster.settle()'); },
      async reload() { await load(() => send('Page.reload')); },
      async reset() { await evaluate('localStorage.clear()'); await load(() => send('Page.reload')); },
    };

    /** Do these commands, up to the first that fails: { ok, steps, errors }. `errors`: what the page itself reported meanwhile. */
    async function run(commands) {
      const todo = [...list(commands)], steps = [], first = errors.length; let ok = true;
      while (todo.length && ok) {
        const name = nameOf(todo[0]);
        if (Object.hasOwn(OUTSIDE, name ?? '')) {
          const c = todo.shift(), step = { do: name, ok: true };
          try { if (typeof c === 'object' && Object.keys(c).length !== 1) fail(`A command is a name or { name: what it needs }, not ${JSON.stringify(c)}`); Object.assign(step, await DO[name](typeof c === 'string' ? undefined : c[name])); } catch (e) { Object.assign(step, { ok: false, error: e.message }); }
          steps.push(step); ok = step.ok; continue;
        }
        const n = todo.findIndex((c) => Object.hasOwn(OUTSIDE, nameOf(c) ?? '')), batch = todo.splice(0, n < 0 ? todo.length : n);
        try {
          const before = loads, r = await evaluate(`muster.run(${JSON.stringify(batch)}, { files: true })`);
          for (const { data, ...s } of r.steps) steps.push(data ? { ...s, ...keep(s.file, data) } : s);
          ok = r.ok; if (r.left) { await ready(before); todo.unshift(...r.left); }      // that step starts the page again: the rest is for when it is back
        } catch (e) { steps.push({ do: name ?? String(name), ok: false, error: e.message }); ok = false; }
      }
      const reported = errors.slice(first); return { ok: ok && !reported.length, steps, ...(reported.length && { errors: reported }) };
    }
    return { run, close, errors, url, evaluate, send };
  } catch (e) { await close(); throw e; }
}

/** End this program once all it said is out. It would end by itself, but on a busy computer a browser that was told to stop can hold it for minutes. */
export const end = () => process.stdout.write('', () => process.exit());

/** The answer as JSON, with one step a line. */
export const print = ({ steps, ...r }) => `{"ok":${r.ok},"steps":[\n${steps.map((s) => `  ${JSON.stringify(s)}`).join(',\n')}\n]${r.errors ? `,"errors":${JSON.stringify(r.errors, null, 2)}` : ''}}`;

async function cli() {
  const args = process.argv.slice(2), known = ['help', 'dist', 'show', 'out', 'size', 'timeout'], flags = Object.fromEntries(args.filter((a) => a.startsWith('--')).map((a) => { const [k, ...v] = a.slice(2).split('='); return known.includes(k) ? [k, v.length ? v.join('=') : true] : fail(`No option --${k}. There is: ${known.map((x) => `--${x}`).join(' ')}`); }));
  if (flags.help) { const { HELP } = await import('./src/skin2/control.js'); for (const [k, text] of Object.entries({ ...HELP, ...OUTSIDE })) console.log(`${k.padEnd(11)} ${text}`); return; }
  const [what] = args.filter((a) => !a.startsWith('--')), inline = what && /^\s*[[{"]/.test(what), text = what === undefined ? fail('What should the app do? Give a file with commands, - to read them from a pipe, or --help') : what === '-' ? readFileSync(0, 'utf8') : inline ? what : readFileSync(what, 'utf8');
  let commands; try { commands = JSON.parse(text.replace(/^\uFEFF/, '')); } catch (e) { fail(`This is not JSON: ${e.message}${inline ? '. PowerShell takes the quotes out of what it hands to a program: use a file or a pipe there' : ''}`); }
  const size = flags.size === undefined ? undefined : /^\d+x\d+$/.test(flags.size) ? flags.size.split('x').map(Number) : fail('--size needs something like 1280x800'), timeout = flags.timeout === undefined ? undefined : +flags.timeout > 0 ? +flags.timeout : fail('--timeout needs a number of seconds');
  const app = await open({ dist: !!flags.dist, show: !!flags.show, size, timeout, ...(typeof flags.out === 'string' && { out: resolve(flags.out) }) });
  try { const r = await app.run(commands); console.log(print(r)); if (!r.ok) process.exitCode = 1; } finally { await app.close(); }
}
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) cli().catch((e) => { console.log(JSON.stringify({ ok: false, error: e.message }, null, 2)); process.exitCode = 1; }).finally(end);
