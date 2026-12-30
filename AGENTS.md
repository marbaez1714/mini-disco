# For agents working on Mini Muster

Do not click through the app to test it. Drive it by JSON: `muster.mjs` starts the real app in a hidden browser, does what you list, and prints what came of it.

```
node muster.mjs script.json        # commands from a file (the sure way in PowerShell)
echo '["shuffle", "state"]' | node muster.mjs -
node muster.mjs --help             # every command
```

- It bundles the sources as they are now, so there is nothing to build first. `--dist` takes the built page instead.
- It takes about 5 seconds to start and most steps take milliseconds, so put many steps in one script.
- It starts empty in a profile of its own. The user's saved figures are never touched.
- Needs Chrome or Edge (`CHROME` holds the path if it is not found).

## Scripts

A list of steps: the name of a command, or `{ name: what it needs }`.

```json
[
  { "wear": ["tshirt", "trousers"] }, { "hold": { "r": "mug:rim" } }, { "pose": "walk" },
  { "drag": { "handle": "hand_l", "by": [5, 20, 0] } },
  { "expect": { "pose": "custom", "undo": 4, "notes": [] } },
  { "screenshot": "walk.png" },
  { "export": { "file": "walk.stl" } }, { "expect": { "last": { "solid": true, "pieces": 1 } } }
]
```

The answer is `{ ok, steps, errors }`. It stops at the first step that fails and says why; `errors` is what the page itself reported. The exit code is 1 for either.
Files go to `test/tmp/agent/` (`--out=` for elsewhere).

- `catalogue` gives every id: poses, garments, props with their grips, looks, handles, body parts. `{"catalogue": "props"}` gives one list. Wrong ids are refused, with a suggestion.
- `state` is the short version of everything on screen. `figure` is the whole figure; give that JSON back as `{"figure": ...}` to get the same figure again, for example to repeat a bug.
- `wear`, `limbs` and `figure` set things in one undo step. `add` and `remove` click the buttons, so a costume also strikes its pose.
- `{"seed": 7}` makes `shuffle`, `vary` and `eyes` repeatable from the same figure.
- `drag` and `turn` call the posing code directly. To test the pointer itself, use `mouse` and `key`; `where` says where the dots are on the page.
- `screenshot` is the whole page in the chosen look; `picture` is the figure alone in plain colours, from any side.
- `click` presses any button that has no command of its own.
- To judge shapes, `node test/contact.mjs sheet.json out.png` puts many close views on one picture, in grey under a low light, as a print shows its facets. The head of that file explains the JSON.

In a browser that is already open, such as `npm start`, the same commands work in the page: `await muster.run(["shuffle", "state"])`. Not there: `screenshot`, `mouse`, `key`, `viewport`, `reload`, `reset`.
Changing the body starts the page again; the answer then has what is `left` to send. That browser holds the user's own figures, so save and delete with care.

In a test: `import { open } from '../muster.mjs'; const app = await open(); await app.run([...]); await app.close();`

## When you change the app

- A new garment, prop, pose, look or slider is in the commands by itself. A new kind of button needs a command in `src/skin2/control.js`: an entry in `HELP` and one in `DO`, and a try in `test/muster.mjs`, which fails for commands it does not use.
- Run `npm test` after every change: about a minute, on all three bodies. It exports a few outfits, poses, props and shuffled figures and runs `test/muster.mjs`, which tries every command (alone: `node test/muster.mjs`, about 40 seconds). If it says `skipped`, it found no Chrome or Edge, so only the shapes were tested, not the buttons and commands.
- It is a sample. After a change to one part, also run the test of that part in full: DEVELOPMENT.md names it. Those check the shapes without a browser.
- After adding or changing a garment, costume or prop, look at it with `test/contact.mjs` in a few poses on all three bodies, and run `node test/thin.mjs --only=<its id>` with `BODY=Male`, `Female` and `Heavy`: it names the pieces that are too thin to print. It is not part of `npm test`.
- `npm run build` before handing over: it makes `dist/mini-muster.html`, which is in git, and the pictures on the buttons (without them the buttons in a screenshot are empty).
- The classic app (`?classic=1`) is not covered by any of this. `npm run test:classic` checks its shapes and takes 10 to 20 minutes; run it after a change to `src/solid.js`, which both apps use, or to the classic files.
