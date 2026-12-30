# Mini Muster

Make low-poly people for 3D printing. Pick a body (male, female or heavyweight), dress it in clothes or a costume, put props in its hands, pose it, then export it as an STL.
The file holds only the figure, with the male 32 mm tall when standing: no base or supports, and any other size is set in the slicer.

**To use it:** open `dist/mini-muster.html` in a browser. It is one file and needs no internet.

The panel has five tabs: Body, Clothes, Costumes, Props and Poses, all with pictures to pick from. Click what is on again, or Remove, to take it off. Save and My figures, under the
name, keep as many figures as you like, each with its name, body, proportions, pose, clothes, props and a small picture. The ? button says how posing works. Figures are kept in the browser's own storage (`mini-muster-figures`), so another browser or device does not have them,
and clearing the browser's data deletes them. Under My figures, Save to file puts them all in one JSON file and Open file adds the figures of such a file to those already there: it never changes or removes any, and what is
there already is not added twice. If the text in the browser is ever damaged it is moved to `mini-muster-figures-damaged` and the app says so; nothing is written over it.

Another body takes the figure along: its pose as it is on that body, its name, clothes and props. Proportions stay with each body. Undo brings back the pose that body had before. A saved figure
that was open stays as it was saved, and the one on the other body starts as a new figure.

Shuffle makes a random figure on the same body: a varied pose (see Vary below), clothes and props. How often each kind of clothing turns up is in `ODDS` in `app.js`. If a saved figure
is open, it stays as it was saved and the shuffled one starts as a new figure. Undo and Redo cover poses, proportions, clothes, props and Shuffle.

Drag the background to go round the figure. Scroll or pinch to zoom in on what the pointer or the fingers are on, and drag with two fingers to move the view. Zoomed out all the way, the figure is back in the
middle. Front view shows all of it, costume and props included, clear of the buttons and of the tip and notes above them (on a phone a long note may cover the feet); it is there when that would change something.
Until you move the camera it goes along by itself: a click, another window size or the Export screen that would leave part of the figure out of view, or the figure much too small, brings the front view back. Once you turn,
zoom or move the view it stays as you left it, until you press Front view. Dragging a dot, a knob or a slider never moves it (`frontView`, `follow` and `bring` in `app.js`).

Click a body part and it gets a ring with a gold knob to turn it by, in the plane you see. The torso turns about the spine. The head, neck and hips turn about axes of their own, picked in the label at the bottom:
Turn, Nod or Tilt (`WAYS` in `app.js`), so a face can look aside while you see it from the front. The knob starts clear of the buttons.

Vary gives another version of the pose the figure is in: a different lean, twist, look, stance and arms, while feet stay on the floor and a hand on a hip stays on the hip. Every click starts from the
same pose, so it does not wander off; dragging a dot, or picking a pose, gives it a new one to start from.

## Changing it

```
npm install
npm run build   # rebuilds dist/mini-muster.html
npm start       # builds, then serves http://localhost:4173
npm test        # a quick check of the whole app, about a minute
```

`npm test` (`test/quick.mjs`) exports a few outfits, poses and props on each of the three bodies, and some shuffled figures; each must come out as one closed piece. It also tries every command of the app
in a hidden browser (`test/muster.mjs`). The shuffled figures and the commands need Chrome or Edge; without one they are skipped, and it says so. It is only a sample: after a change to one part, also run
the test of that part, named in its section below. `npm run test:classic` checks the older clothed figure (`?classic=1`), which `npm test` leaves out, and takes 10 to 20 minutes.

`node muster.mjs script.json` runs the whole app by JSON, for tests and for coding agents: see [AGENTS.md](AGENTS.md).

| File | What it holds |
|---|---|
| `src/skin2/` | The app: `app.js` (screen, posing, export), `app.css` (its looks, on top of `src/style.css`, which it shares with the classic app), `bake-pictures.mjs` (the pictures on the buttons), `body.js` (the bodies and skinning), `shape.js` (body proportions), `bend.js` (joints bend without creases), `tree.js` (finds the nearest bit of skin quickly), `fit.js` (makes room for helmets and knee pads), `colours.js` (one plain colour per part, on screen only), `shaders.js` (the looks: Painted, Comic, Resin and so on), `drag.js` (dragging the dots, and turning a body part with the grip on its ring), `library.js` and `kit.js` (the poses), `vary.js` (variations of a pose), `props.js` (what the hands hold), `ways.js` (where a prop lies in the hand), `grip.js` (works out the fingers and thumb of each hold), `web.js` (the webbing that joins hand and prop), `looks/` (body data) |
| `src/base/bases/` | Where the bodies and their bones are made in Blender, see `src/base/README.md`. The Blender scripts and most working pictures it names are not in the public repository; the finished bodies are in `src/skin2/looks/` |

### Putting it online

Every push to `main` runs `.github/workflows/publish.yml`: it builds the page, runs `npm test` and, if all is fine, puts the page, the preview picture and the licenses on GitHub Pages. In the repository's
settings, Pages must have GitHub Actions as its source.

- The page may only run its own script and load nothing from elsewhere (`policy` in `bundle.mjs`). Something new that needs the internet, `eval` or an inline `onclick` is blocked until it is allowed there; the tests report it as an error.
- The address of the site is in `src/index.html`, for link previews. Saved figures belong to the address: at another one people start with an empty list, unless they use Save to file and Open file.
- `src/preview.png` is the picture that shows when somebody shares a link.

### Proportions

Ten sliders under Body, in percent of the body's own size: `SHAPE` in `src/skin2/shape.js` has their names and ends. Each body keeps its own, and so does each saved figure.

- The bare body is reshaped at rest and everything else (clothes, hair, helmets, grips, poses) is made again on it. While a slider moves, the figure as it is
  dressed is only stretched along (`body.reshape(shape, true)`); it is fitted properly when the slider is let go.
- A pose from the library is worked out again for the new body, so hands stay on hips. A pose made by dragging keeps the turn of every joint instead.
  The same goes for a figure that moves to another body (`handOver` and `arrive` in `app.js`); a version made by Vary gets the same changes there (`way` in `vary.js`).
- A library pose can give each empty hand a shape (`.hands({ l: 'fist', r: 'point' })` in `library.js`: `flat`, `fist` or `point`; relaxed without one). It is kept with the pose (`pose.hands`), and a prop takes its place.
- Poses fit themselves to the body: `lean` puts a hand flat on the floor, `knees` both knees, and `fit` moves one thing until it touches (`kit.js`).
- `BODY=Male node test/turned.mjs` checks that no arm or leg is turned back to front, in the library's poses and in versions that Vary makes. `kick` keeps the kneecap of a straight leg in front by itself.
- `BODY=Male node test/shape.mjs` (also `Female`, `Heavy`; `--part=1/5` to run it in parts) checks every slider at both ends and mixes of them. The other body
  tests take a shape too: `SHAPE='{"legs":120}' BODY=Male node test/costumes.mjs`.

### Vary

`src/skin2/vary.js` works on any pose. `contacts` finds what rests on what (feet, knees, seat or hands on the floor, a hand on the body) and that is kept; `shift` turns and moves the rest. A try that cannot
reach, goes under the floor or runs further into the body than the pose did is dropped for a milder one (`TRIES`). How much each part may change is in `shift`, in degrees. Check a change with
`BODY=Male node test/vary.mjs` (also `Female`, `Heavy`; `--list` says what each pose rests on), and `BODY=Male node test/vary.mjs --export --part=1/4`, which exports the versions dressed.

### Looks

The Look button picks how it is all drawn: Painted (the first choice), Unpainted (everything in one grey, as the STL has no colours), Comic, Resin, Hologram, Neon, Retro or Plain, also `?style=comic`. It is only for the screen: the STL is the
same in every look, and the pictures of saved figures and `skinMuster.snap` are always Plain. The Export screen is always Unpainted. To add one, give it an entry in `STYLES` in `src/skin2/shaders.js` and a
branch in `SURFACE` (how the figure takes the light), `INK` (backdrop, outlines, folds) or `FINISH` (the whole picture). New meshes on the stand go through `painter.paint`.
Only Hologram moves by itself (`moves`), at 30 pictures a second; it stands still for people who ask their system for less motion.

### Pictures on the buttons

`npm run build` draws them from the models (`src/skin2/bake-pictures.mjs`), so a new garment, prop, pose or mode gets one by itself. `node src/skin2/bake-pictures.mjs sheet.png` puts
them all on one sheet to look at. `SEEN` in that file turns the few props that show better from another side. A new clothing slot goes under Legs until it is named in `lists` in `app.js`.

### Speed

- `npm run build` works the library poses out for all three bodies (`src/skin2/bake-library.mjs`) and puts them in the app, so it starts at once. After a
  change to a body, `library.js`, `kit.js` or `bend.js`, build again. `?lbs=1` still works them out in the page.
- Nothing is drawn while nothing changes: whatever changes the picture must set `redraw` in `app.js`, or move the figure or the view.
- The last 24 outfits stay in memory, and so does the last export: opening Export again for the same figure is instant.

### Clothes

Tops, a jacket, bottoms, footwear, hair, helmets and a one-piece hazmat suit (Clothes in the app, the suit under Costumes, or `?wear=jacket,tshirt,trousers,boots`). They are in
`src/skin2/costumes.js`, `patches.js` and `gear.js`; how they work and how to add one is in `src/base/README.md`. `docs/base/costumes-gear.png` shows the newest.

### Clown mode

Under Costumes (or `?wear=clown,tshirt,trousers`), laid over whatever is worn: a red nose, a grin, tufts of hair, a tiny hat with a daisy, a ruff, pom-poms and huge
shoes. It is all in `src/skin2/gear-clown.js` and goes into the STL, except the loud colours (`MOTLEY` in `colours.js`). Click the nose to honk it.

- The pieces look for the outside of the figure, so the nose also goes on the front of a helmet. A real hat replaces the tiny one, and the clown shoes replace the worn ones until it is switched off.
- Switched on from a library pose it strikes Juggling (`pose` in its entry); a pose made by hand stays. Shuffle puts a mode on now and then (`ODDS.mode`).
- Where a big toe would go through the floor it bends at the ball of the foot (`curlToes`).
- Both modes have hands of their own, white gloves and plush paws: the figure's hands grown fatter by the `hands` of the garment (`src/skin2/hands.js`), so they still close round props, which grow along. Only the dressed figure has them (`body.handed`); poses are worked out on the bare body.

### Mascot mode

Next to Clown mode (or `?wear=mascot,tshirt`), one or the other: a plush bear suit with a giant head, a belly, a stub of a tail and huge feet, under whatever is worn. It is in
`src/skin2/gear-mascot.js`. Click its nose for a squeak and a cry (`cries`); switched on from a library pose it strikes the cheer.

- The head is made to the measure of the real one and blown up `SIZE` times. Hats and glasses are blown up with it (`blowUp`), so they fit. Helmets, hair and beards are left out until it is switched off, and so are shoes.
- **Eyes**, next to Vary while such a costume is on, gives the bear, shark, chicken, frog, T. rex and wizard's mistake other eyes (`src/skin2/eyes.js`): where each one looks, its size and that of its pupil. Shuffle does it too. They are worn like garments (`?wear=shark,gaze_l-up,pupil_r-big`), so undo and saved figures keep them; taking the costume off brings its own eyes back. A head opts in with `gaze: true` and `eyes(...)`. Check with `node test/eyes.mjs`.
- It is hard, like a helmet, so `fit.js` keeps hands out of it. `test/gear.mjs` reports the bare hands before they are moved, so its numbers for hands are large here.

### The other modes

Shark, Chicken, Frog, Hot dog and T. rex (`gear-mascots.js`), Zombie, Robot, Astronaut, Skeleton and Werewolf (`gear-monsters.js`), Baby, Garden gnome, Muscle and Wizard's mistake
(`gear-people.js`) and Waifu (`gear-waifu.js`), all in `src/skin2`. `modes.js` lists them and says what an entry can hold: the clothes it hides, how hats fit its head, its hands, build, colours, pose, cries, sound
and what to click. To add one, add an entry; the button, the pose, Shuffle and the tests pick it up. `mode-kit.js` has the shapes (`egg`, `snout`, `rope`, `spike`, `fin`, `crate`) and the places to put them (`onHead`, `trunk`, `onFeet`).

- Baby, gnome, muscle, skeleton, werewolf, waifu and T. rex bring a `frame`: another build for the bare body itself (`framed` in `shape.js`), with the user's own sliders on top. The poses are then those of another body, so the app works them out again (`rebuilt` in `app.js`), and tests take theirs from `test/poses.mjs`.
- The zombie is plain on purpose: green skin, torn clothes and the bones of missing limbs, no added face, sounds or jokes. It can do without any arm or leg: under its picture there is a row for each, Whole, Half or Gone (`limbs` in its entry says what it starts with). A missing limb is worn like a garment (`?wear=zombie,arm_l-whole,leg_r-none`), so undo, saved figures and `--wear` in the tests know it. `limbs.js` cuts the figure after it is dressed, so any clothes will do; a hand that is gone holds nothing, and the figure is let down onto what is left of its legs (`lowest` in `body.js`). `ragged` tears the hems of whatever is worn.
- A suit that bends with the spine (`bend` in `mode-kit.js`; hot dog, T. rex) takes `free: true`, so it hangs on the bones and not on the skin, and says from where it goes with the head alone, so the face stays in its hole. A solid only gives way to hands and shoulders if it has a `least`.
- When things touch, nothing is crushed out of shape: a solid with a `least` moves aside whole, along with the pieces of its part that touch it, by 2 cm at most (`ASIDE` in `costumes.js`), and what is left overlaps. Hair keeps about half its thickness (`THICK`). Only cloth dents point by point.
- Waifu is a grown anime heroine in a maid's dress, on any of the bodies. Her face is a smooth one laid over the figure's own and measured on it (`features`), and her tails are tied lower under a hat.
- Parts with `bare: 'top'` (or `bottom`, `head`, `any`) are only there when nothing of the kind is worn, such as the gnome's hat and tunic.
- `BODY=Male node test/thin.mjs` (also `Female`, `Heavy`; about a minute) finds what is too thin to print: it exports every garment, costume and grip of a prop and names each piece with a place under 0.6 mm. `--only=robot,mug` looks at those alone. What is thin on purpose is listed at its top (`ON_PURPOSE`, for now two pieces of the clown).
- `node test/loose.mjs rex run` says which piece of a figure comes off in a pose. `test/costumes.mjs --all --part=1/3` runs a third of the poses, to run side by side.

### Props

A mug, phone, walking stick, tools, weapons and more in either hand (Props in the app, or `?props=mug:rim,stick` for left, right). They are in `src/skin2/props.js`,
`props-everyday.js`, `props-fantasy.js` and `props-more.js` (frying pan, first-aid case); to add one, add an entry to `PROPS` with its `grips`, and the app's buttons, the pictures and the tests pick it up.

- **Grips.** Every prop has four, picked under Grip once a hand holds it: a mug by the handle, round the side, from above or on the palm. A grip is fixed: the prop lies in one place in the hand, and
  neither it nor the fingers move when the figure is posed. `ways.js` has the places to choose from (`fist`, `capped`, `tray`, `pinch`, `hugged`, `backed`, `hung`, `crook`). What a hand holds is
  written `prop:grip`; a prop alone (as in figures saved before there were grips) is its first one.
- Only this follows the pose: a bag or toolbox hung by its handle swings to hang down while the hand stays shut (`swings`), a stick, umbrella or staff to stand on is up to a quarter shorter or 15%
  longer so that it reaches the floor (`stands`), and what goes through the floor is cut off there, along with any piece the cut leaves loose.
- A newly picked prop starts in the first grip that has room in the pose, and that keeps it upright if it should be (`upright`). After that only the user changes it.

- Every prop has a hold of its own (`hold` in its entry): two fingers go through the mug's handle, the forefinger lies along the umbrella's shaft, the thumb is
  on the torch's switch. A hold says what each finger does on the prop (`wrap`, `hook`, `curl`, `flat`, `lay` along a direction, `on` a point) and the thumb
  (`meet`, `lock`, `lay`, `on`), never at what angles: `src/skin2/grip.js` works those out on the hand as it is. So nothing has to be redone when a
  body, its proportions or a prop changes. A prop without a hold is simply gripped, but the test asks for one. An empty hand stays at rest.
- After a change to the body mesh, run `bake.py`: it finds the points of the hand by name (`HAND`) and says so if one is gone. `node test/grip-model.mjs` checks that
  the grips do not depend on how the points are numbered.
- If a hand of some body cannot close well on a grip, a place right next to it is taken (each way lists a few). That is settled once for the body, not by the pose (`settle` in `props.js`).
- A prop never changes the pose of the body and is never put away. Where more than `room` of it is inside the body, a hard piece of clothing or the floor, it stays where it is and the app says so. In the
  export it is joined to whatever it touches. Cloth gives way and does not count.
- Webbing (`web.js`) fills the corners and narrow slits between the hand and the prop, so they print as one lump without gaps. It is worked out from the shapes for every grip, so a new prop or body needs nothing for it. It lies a little inside the edges of the fingers and the prop, so it does not thicken the outline of the hand; only a hold that would be too weak that way gets more. In that file `ROUND` says how much is filled and `INSET` how far it is drawn in.
- The grip is sunk into the palm (`BED`, and `SINK` for the fingers, in `grip.js`), so hand and prop export as one strong piece. Keep every part at least 2.4 units (0.8 mm) thick; `test/thin.mjs` fails under 0.6 mm. Only the mug, the phone and the bag are thinner, 1.3 to 1.6 units (about 0.5 mm), and may not go under 0.4 mm in the smallest hand (`SMALL` in that test). Keep handles about
  7.5 units long, the width of a hand. `SIZE` in `props.js` makes all props larger or smaller.

Check a change with `BODY=Male node test/grip.mjs` (every grip: three fingers and the thumb on it, nothing too deep, enough of the hand fused to it, no two grips of a prop alike, and nothing moves in the hand in any
pose; also `--wear=clown`, as costumes have hands of their own), `BODY=Male node test/web.mjs` (the webbing is there, closed, joined to both, and leaves no narrow slit), `node test/grip-sheet.mjs out.png --hold=mug
--poses=standing,carry` (close-up pictures of the hands) and `BODY=Male node test/props.mjs --all --part=1/4` (every grip exports as one closed piece in every pose; also `Female`, `Heavy`; `--wear=tshirt+shorts`
dresses the figure).

The older clothed figure is still there with `?classic=1` on the address. These files are its own, except `src/solid.js`, which both use:

| File | What it holds |
|---|---|
| `src/wardrobe.js` | Body, clothes and colours. 96 units is a standing body, so 1 unit is about 0.09 mm at 8 mm scale |
| `src/poses.js` | The pose buttons |
| `src/rig.js` | Skeleton, joint limits, and what happens when you grab a part |
| `src/figure.js` | Wobble, hops and blinking. Display only, never exported |
| `src/solid.js` | Fuses the figure, adds pins, strip or base (sizes in `MOUNT`, in real mm), writes the STL |
| `src/stage.js`, `src/main.js` | Scene and pointer handling; buttons, undo, export |
| `styles/` | Style studies. `node test/styles.mjs current fine smooth sculpt` checks them and builds a comparison page |

In the classic app, scale is measured from the soles to the eyes of a standing figure.

## License

Free for noncommercial use. Please don't sell it, or anything made with it.

- **Program code:** [PolyForm Noncommercial 1.0.0](LICENSE.md).
- **Figures:** the shapes and poses the program contains or makes are only under [CC BY-NC-SA 4.0](LICENSE-FIGURES.txt), also where they are written as code. That is the bodies
  (such as `src/skin2/looks/`), clothes, costumes, hair, props and poses, pictures of them, and every STL the app exports. Print, share and remix them with credit to Mini Muster,
  under the same license. Selling the files or the prints is not allowed.
- **Changed versions of the app** hold both. You may share them for noncommercial use, each part under its own license.
- **Other people's work inside:** three.js (MIT), manifold-3d (Apache 2.0) and the font Barlow Semi Condensed (SIL Open Font License) keep their own licenses, see
  [THIRD-PARTY-NOTICES.txt](THIRD-PARTY-NOTICES.txt).

Pull requests are not accepted for now, so that all of it stays under one owner. Ideas and bug reports are welcome as issues.

Required Notice: Copyright 2026 Mario Baez
