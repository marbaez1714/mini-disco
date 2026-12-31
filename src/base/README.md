# Base model (Blender)

## Base bodies, modelled by hand (`bases/`)

Male, female and heavyweight bodies, each placed point by point from the front and side references in `docs/refs/bases/`.
All three are the same mesh (2,711 points, 5,418 triangles, same order), so they blend into each other and share one rig.
948 of the points are placed by hand; `refine.py` halves whole rows of the faces between them (hands, feet, ears, nose and the
fold between the legs stay as placed), so the facets run in even bands along and round the body instead of a random scatter. It then evens the rows out and makes each
four-sided face flat. A coarser or finer body is one number, `LEAST` (rows with edges longer than this, in cm, are halved): change it, then run `export.py` and `bake.py`.
A-pose, facing -Y, feet on the floor. The facets are only the control mesh: the app makes a smooth surface of them (`src/skin2/smooth.js`) and first eases out the ridges between them (`calm`; not on hands, feet and face). Back views are not referenced: they were designed here.
The woman's neck is 3 cm shorter than her reference: `NECK` in `female.py`. The head comes down whole and nothing below the neck changes; lower her height in `BODIES` by the same share (`build.py`). It is taken
out after `refine.py` has cut the mesh, so the other bodies stay exactly as they are.
Her arms and legs are thickened for printing in the same way, loop by loop: `THICK` in `female.py`. At 32 mm (the man's height) her elbows and ankles are 1.6 mm thick, her knees 1.7 mm and her wrists
1.5 mm, much like his. The wrist loop (`R`) is also the root of the thumb: much more than 1.05 there changes how she holds a shield (`node test/grip.mjs`).
The drawings are fashion and hero figures: pinched waists, short upper arms, long forearms, shins like pipes. `FORM` in each body's file (`proportion.py`, the last step, after `refine.py`) evens that out: knee at about 0.30 of the height, crotch at
0.49 (0.52 on the woman), about seven and a half heads to the height. These are still a little longer in the leg than real people: with average measurements the figures looked squat and droopy. Change a body's proportions there; `FORM=0` in the environment leaves it out.
Shoulders: `rig.py` puts the joint in the middle of the arm's own thickness (`sh.x`), and the side of the chest follows the arm only a little (`ax`, `am`, `l1`, `r3`, `s22` in the weights). Farther out, or tied closer, a raised arm sinks into a dent below the shoulder and pulls a flap of skin along under the armpit.
`cap`, `top` and `shoulder` in `FORM` shape the muscle and the bone over the joint; much more `cap` gives a hanging arm the look of an ape's. After any change look at the figure in a T-pose and with the arms up, dressed and in colour, next to the old one: standing, these faults do not show.
Below the calf the leg narrows to the ankle, but only as far as prints allow: 1.5 mm at 32 mm on the thinnest (the man). Do not go thinner in `loops`.
Feet are about 31 cm long with a low forefoot, a leading big toe and five toes (`TOES`): shorter, or with a single gap in front, they look like hoofs.
Face points are named `X…` (eyes, mouth, lips, chin, jaw, ear hollow), the finer hand points `H…` (knuckles, pads, finger and thumb rings); `refine.py` leaves both uncut.
Keep the eyes' mean height where it is (167.22 on the man): the app takes its scale from it.
Hands are plain: boxy two-joint fingers and a square thumb, their edges and tips slightly bevelled (`BEVEL` in `build.py`, in cm). The finer hand points `H…` lie flat on those shapes; `src/skin2/grip.js` bends the fingers by these points. `bake.py` looks them up by name (`HAND`) and writes their numbers into the app, so points may be added or renumbered; if one of these goes, say there what took its place.
Wrists (`S`, `R`) and the palm root (`pb`, `pp`) are thickened for printing too: about 1.3 mm at 32 mm tall.

To pose: select a rig, Pose Mode, rotate bones (R). Hands are rigid (no finger bones). Deep bends make the skin overlap itself in
the crease, so a figure posed in Blender needs a union before printing (the app's export does that); the STLs in `out/` are the A-pose.

In the app a pose is skinned first and then settled (`src/skin2/bend.js`): near a joint every edge keeps its length and direction as well as it can, and
struts through the body keep its thickness, so armpits, groins, hips, elbows and knees bend without creases or dents. Clothes go along with the skin under
them. Where a raised arm meets the trunk the skin is eased out as well (`easeArms`), or it would keep the fold of the armpit and the arm would look plugged in. `docs/base/bending-before-after.png` shows the difference. The screen, the export and the poses all use that same shape.

In the app these are the only bodies: pick Male, Female or Heavyweight under Body (`?look=Male`, `Female`, `Heavy`). The clothed
classic figure is behind `?classic=1`; the earlier models (app data, GLB exports and `mm-base.blend`) were deleted on 2026-12-21, so the notes on them
below only describe what their scripts made. After a change run
`export.py`, `bake.py`, then `npm run build`. Check with `BODY=Male node test/skin2.mjs --all`.
Poses are in `src/skin2/library.js` (26 everyday, 20 silly), written with the helpers in `kit.js` in the body's own terms (feet on the floor,
palm on the hip), so each one fits all three bodies. To add one, add a line to `BASIC` or `FUN`.
The export there is the bare figure at one size (the male standing is 32 mm): no base, supports or scale choice, the slicer does those.

| File | What it is |
|---|---|
| `bases/topology.py` | The named points and the faces between them, shared by every body |
| `bases/male.py`, `female.py`, `heavy.py` | Where each point sits, in cm on a 180 cm figure. Edit these to change a shape |
| `bases/proportion.py` | Gives the finished bodies the proportions of people (`FORM` in each body's file) |
| `bases/fit.py` | Fits the male's limb loops to the female and heavy outlines |
| `bases/build.py` | Builds and checks a mesh; `BODIES` holds the standing heights |
| `bases/rig.py` | The skeleton (the app's 23 bones, `MM_Rig_Male/Female/Heavy`): joints from each body's loops, one set of hand-set weights for all three |
| `bases/bake.py` | Writes the three bodies into the app (`src/skin2/looks/Male.js`, `Female.js`, `Heavy.js`) |
| `bases/test_poses.py` | Bend tests, rendered to `docs/base/bases-poses.png` |
| `bases/export.py` | `blender -b --factory-startup -P export.py` writes everything in `bases/out/` and `docs/base/bases.png` |

## Clothes for the base bodies (`src/skin2/costumes.js`)

Three tops (T-shirt, long sleeves, hoodie), an open jacket, a gilet or a long coat, shorts, trousers or a skirt, shoes, ankle boots or wellies, three hairstyles, three helmets
and a one-piece hazmat suit, on all three bodies (Clothes in the app, or `?wear=longsleeve,trousers,shoes,bob`). One of each row at a time, in
any combination; the hazmat suit takes the place of everything else, and taking it off brings the earlier clothes back. A garment is part of
the body's mesh: the skin is cut along the hems, the covered part is pushed out into cloth, and a ledge joins cloth to skin. So no skin
is left underneath to poke through, the export stays one closed piece, and the cloth bends with the body's own weights. No Blender step.

**To add a garment**, add an entry to `GARMENTS` in `costumes.js`; the app's button and the tests pick it up. Lengths are in cm on the
180 cm man, measured from joints, so one entry fits every body:

- Where it stops: `neck: true` (to the ring round the neck) or `top` (height above the hip joints); `bottom` for a hem round the hips, or `leg`
  (0 hip, 1 knee, 2 ankle) for two legs; `sleeve` (0 shoulder, 1 elbow, 2 wrist) for sleeves. Hems are cut straight at any height.
- `slot`: one of `SLOTS` (`outfit`, `head`, `eyes`, `back`, `over`, `top`, `bottom`, `feet`, `hair`, `beard`). Putting on a garment takes off the other one in its slot. The app shows a row per slot.
- How it hangs: `ease` (cloth thickness, keep it 1 or more so it prints), `hang` and `legHang` (0 follows the body, 1 falls straight),
  `flare` (wider at the end of a sleeve or leg), `drop` (how low the crotch hangs).
- Order in the list is the order of wear, outermost first. An outer garment stands at least 1.1 cm off the one under it. Two hems may run at
  different heights but must not cross each other. `over` is how far it stands off instead of 1.1.
- `parts`: a garment made of several layers (the hoodie is a body, a pocket and a hood), each written like a garment of its own.
- `open`: a front opening, as [height, half width] points, with sleeves (jacket) or with the armholes of a `vest` (gilet; its `top` only says from how high up the cloth hangs); `panel`: the same for a piece sewn on in front (a pocket). `from` with `sleeve`: a
  cuff, from there down to the sleeve's end.

Hems that are not a straight line round the body (`src/skin2/cuts.js`): `vest` (neckline and armholes of the tank top and the dress), `bib` and `strap` (dungarees, the
backpack's straps). They are drawn as seen from the front, as shares of the way out and up to the shoulder joint, so they fit every body.
`also`: a second slot a garment takes up (a dress is top and bottom). The tails of the long coat are a `skirt` patch over the trousers (`LEGS` in `drape.js`
is the extra room for them); over a skirt or a dress there is no room for a second one, so there the coat ends at the hips.
The backpack and the coat's buttons are hard pieces, in `src/skin2/gear-packs.js`.

Cloth has facets as big as the body's, but calmer: `soften()` eases the creases out on a finely split copy, then `planes()` lays the few big facets
on that shape and `level()` turns neighbours that face nearly the same way into one plane, so that a facet is only seen where the cloth really bends. Hems that run all the way round are smoothed, and bare skin is not touched. Long sleeves run straight past the elbow (`straight()`). `PASSES` sets how calm the shape is, `FACET` how big the facets are at least, `LEVEL` and `ALIKE` how much is made flat.

Past the knee or elbow (`leg` or `sleeve` over 1) a garment gets extra rules: trousers fall straight from the knee, the cloth follows the shin
or forearm and not the foot or hand, and the rings of points round the joint are never merged or re-cut, so it bends like the body does.
Sleeve points that follow different bones are not merged either (`PULL`), or the armpit would cut into the arm when it is raised.

### Shoes and hair (`src/skin2/patches.js`)

These have shapes of their own, so the skin inside the hem is taken away and a few hand-placed rings of points are sewn to the cut edge:
still one closed surface, nothing hidden inside, without the softening that cloth gets.

- **Shoes** (`patch: 'shoe'`): outline taken from the body's own foot (`LAST`: tip over the big toe, narrow waist), a low toe cap with the instep rising behind it (`vamp`: heights of cap tip, cap sides, instep front, instep sides), and a heel (`arch`: how far the sole lifts in front of it). The sole has its own colour (`shoes.sole`). The underside of the sole is where the bare sole
  was, so poses and the figure's height do not change; the sole's thickness is in the side wall. A toe or heel that reaches past the bare
  foot is pressed flat on the floor; a short toe and a slightly raised tip (`spring`) keep that small on tiptoe. The leg is not touched above the opening. Trousers go over the shoes: the shoe then runs on up to the
  trouser hem, so there is never a strip of ankle between them.
- **Hair** (`patch: 'hair'`): `HAIRLINE` (or a style's own `line`) says where the skin is cut, by direction round the head; `rows` and
  `columns` place the points as thickness over the skull. The bob covers the ears, so its `line` runs
  down in front of them and round the neck; its lower edge is placed outright, close to that line, and `pins` ties its corners to it. Sizes follow each
  head's height and width. Hair is carried by the head bone alone. Keep free-standing parts 4.5 cm thick or more (0.8 mm at 32 mm).
- Hair gives way under a hand, and rests on whatever part of the figure it would sink into (upper back, shoulder, sleeve, arm): `pressCloth`
  moves it towards the head up to where they meet. The bun (`lump`) moves into the head as one piece when a hand or the floor pushes on it.

To add a hairstyle, copy a `hair` entry and change the numbers. `other` gives the right side numbers of its own (side sweep), `puff` is how thick hair may be below a hat (afro).

More hair and the beards are in `src/skin2/hair-more.js`: the ponytail's tail and the mohawk's crest are closed solids, long hair is a curtain grown out of the cap (`fall`).
`fallHair` lays the tail (one piece, swinging round its tie) and the curtain against the posed figure. Beards have a slot of their own (`beard`) and find nose, mouth, chin and jaw on the
body's surface (`face`), so they follow a changed face. Solids with `lump` 200 to 253 and a `least` move aside whole when something touches them (`piecesOf` in costumes.js), without one they stay put, 254 is the tail; only lumps below 200 lift the figure (fit.js).

- **Skirt** (`patch: 'skirt'`): below the hips the skin of both legs is taken away and one tube goes round the two of them, closed underneath by a second
  layer. That layer spans the hem, so the skirt is solid inside and prints without a hollow, in lifted and spread legs too. Only where the cloth lies lower than its hem
  (splits, sitting cross-legged; `SAG` in `drape.js`) is it a lining under the cloth instead. Both legs are a solid of their own that goes up into it; the export joins the two. Standing and walking it goes along with hips and thighs.
  Once the thighs part or lift, `src/skin2/drape.js` lays it like cloth: the legs move into the pose underneath it, it slides over them and falls between
  them (3 to 4 ms a pose, always the same folds). Its numbers are at the top of the file. After changing it, run
  `BODY=Female node test/costumes-inside.mjs skirt,skirt+boots` (says where the inside of any cloth shows, in every pose; also `Male`, `Heavy`).
  `BODY=Female node test/costumes-through.mjs skirt+shoes` says where leg skin comes out through the skirt.
- **Boots** are shoes with `tall` and a `shaft`; long trousers end just below their top, so the boot shows.
- **Wellies** reach up the calf and have `tucks` as well: long legs go into them instead of over them. They stand above the trousers in `GARMENTS`, their rim is level and goes round the shin,
  and the trouser leg narrows from the knee down to fit inside (`tuck` in `costumes.js`). The rows of a `shaft` go from the top down.
- **Hood of the hazmat suit** (`patch: 'hood'`): shares its lower edge with the suit (`joins`), so there is no ledge at the neck. Its opening ends on the gas mask's outline
  (`MASK` in `src/skin2/patches.js`, used by both), just under the mask's front, so one runs into the other without a rim.

### Hard pieces (`src/skin2/gear.js`)

Helmets, the gas mask, knee pads, the hood down the back and the jacket's collar are closed solids of their own (`solid`), sunk into what they
sit on; the export joins them. Each follows its bone as one piece and keeps its shape in every pose (`lump` over 1; `bend.js` leaves those alone).
What still reaches the floor is cut flat there (a few millimetres at most); where a hand or shoulder meets one, the two overlap a little and are joined.

- Poses are worked out on the bare body, so `src/skin2/fit.js` makes room: the dressed figure rises onto its knee pads or helmet, with hands and
  feet staying on the floor, and a hand or forearm that would be inside a helmet moves out to its surface. The saved pose does not change.
  Anything else that touches the dressed figure (props) has to be worked out inside `body.fitted(() => ...)`.
- Hair under a helmet is trimmed to the helmet's `rim`, or left out if the helmet `hides` it. It comes back when the helmet comes off.
- The collar of the jacket, the gilet and the coat is left out over a hoodie: the hood lies over it.
- Check them with `BODY=Male node test/gear.mjs`: change of shape, what the floor takes off, and how deep hands and shoulders go in.
- Baseball cap, beanie, cowboy hat, wizard hat, knight's helmet, chef's hat and glasses are in `src/skin2/gear-hats.js`. Glasses have a slot of their own (`eyes`), so they go with any hat. Free brims are 4.5 cm thick (`THICK`).
- Sombrero, viking helmet, crown, propeller cap, saucepan, traffic cone, tricorn, jester's cap, lampshade, rubber duck and cake are in `src/skin2/gear-hats-wild.js`, built with the shapes of `gear-hats.js`.
- To add one, write a function in `gear.js` that returns closed meshes, add it to `GEAR`, and name it in a `GARMENTS` entry with `slot: 'head'`.

Loose cloth gives way under a resting hand (`pressCloth`) and is pressed flat on the floor. Poses and the floor are always worked out on the bare
body, so clothes never change a pose.

Check a change with `BODY=Male node test/costumes.mjs --all` (every pose exports as one closed piece, with the app's settings, for each
piece alone and the mixes that touch each other; `--every` does all combinations, which is thousands)
and `BODY=Male node test/costumes-poke.mjs longsleeve+trousers` (nothing comes through); same for `Female` and `Heavy`. Grey renders: `bases/costume_sheet.py`
(how to run it is at its top); the current ones are `docs/base/costumes.png`, `costumes-poses.png`,
`costumes-poses-long.png`, `costumes-shoes-hair.png`, `costumes-shoes-hair-poses.png`, `costumes-hair.png` and `costumes-gear.png` (hazmat suit, helmets, hoodie, jacket, skirt, boots); `skirt-before-after.png` shows the skirt in the splits and Meditating.

## Earlier: realistic low-poly people (`realistic.py`)

After the printed figures the owner liked (MakerWorld "1300 Miniature People", style reference only): an MPFB body
dressed in MakeHuman CC0 clothes and hair, posed, then fused into one watertight solid and reduced to about 5,000
flat-shaded triangles. Poses place each hand on a named spot (pocket, hip, ear, chest, behind the back) and solve the arm.
Needs the MakeHuman CC0 asset packs in MPFB (system assets, shirts01, pants01, shoes01, skirts01).

```
R = realistic.py;  body, rig = R.make("A", "M", 0.0, wear=["male_casualsuit02", "shoes01"], hair="short02")
R.pose(rig, "pockets");  R.bake(rig, tris=5000)      # -> MM_Baked_A in collection "MM Real Baked"
```
Renders `docs/base/real.png`, `real-front.png`; test prints `docs/base/real-stl/*.stl` (eyes at 8 mm).

## Earlier: the low-poly game-style builder (`lowpoly.py`)

Two low-poly bodies, a man and a woman, each one continuous flat-shaded mesh of about 2,900 triangles (loops of 24 points round the body, neck and head, 14 round the limbs; dressed figures 2,900-3,300) with the same
topology, on the same 23-bone skeleton (bone names match the app: `pelvis`, `spine_01`…, `upperarm_l`…, plus `Root`
and `ball_l/r`). Hands are mitts with a thumb; feet are shoe blocks; the head is a modelled mannequin head (brow, nose,
cheekbones, jaw). Facets are meant to stay in the print: nothing is smoothed on export.

Shoulders: the bodies are modelled with the arms most of the way down (`source.ARM_DROP`, about 70 degrees below
level) and with shorter collarbones than MakeHuman's (`source.CLAV_LEN`, for realistic shoulder width), the arm joins the trunk through an upright oval armhole seam (`SHOULDER` in `lowpoly.py`), a deltoid loop
rounds the top of the arm, and the shoulder's skin weights are smoothed. Posing drops or lifts the collarbone with the
arm (`realistic.CLAV`). `rebuild.py` rebuilds everything and renders the grey review sheet `docs/base/builder-clay.png`.

| File | What it is |
|---|---|
| `mm-base.blend` | (Deleted) The working file. Select `MM_Rig_M` or `MM_Rig_F`, Pose Mode, rotate bones (R) to pose |
| `mm-male.glb`, `mm-female.glb` | The bare bodies, exported for the app (skinned, 4 bones a vertex at most); deleted |
| `looks/*.glb` | (Deleted) Six dressed figures (`LOOKS` in `lowpoly.py`), one mesh each with colour slots skin, hair, top, bottom, shoe, sole, under |
| `source.py` | Realistic MPFB (MakeHuman, CC0) source bodies, posed straight-armed and frozen (collection `MM Source`, hidden) |
| `lowpoly.py` | Builds the low-poly bodies: loops sampled from the source surface, modelled head, hands and feet, weights copied from the source. Clothes (`GARMENTS`) and hair (`HAIR`) are part of the same mesh |
| `poses.py` | Test poses (stand, walk, wave, arms up, crouch, sit, point) |
| `preview.py` | Workbench renders into `docs/base/` from a temporary scene |
| `build_base.py`, `finish.py` | The earlier high-poly attempt (collection `MM Base`, excluded; renders in `docs/base/old/`) |

Rebuild in Blender (Python console or the MCP add-on): run `make("M")` and `make("F")` from `source.py`, then
`make("M", 0.0)` and `make("F", 0.85)` from `lowpoly.py`. Shape knobs: `MACROS` in `source.py` (build, height,
proportions), the loop heights in `build()`, the `HEAD` table, and the hand and foot sizes in `hand()` and `foot()`.

## Clothes

A garment pushes out the loops it covers (`thickness`), can hang straight down from the chest or the top of a sleeve
(`hang`), and gets a hem: a second loop a centimetre along that makes a small step where it ends. Hair pushes out the
head's points. A skirt and long hair are separate closed pieces in the same object, with their own weights. Garments now:
t-shirt, sweater, open jacket; jeans, shorts, skirt; sneakers, boots. Hair: short, bob, long. Build a look with
`make(sex, x, LOOKS["M1"], "M1", "MM Outfits")`. Renders: `docs/base/outfits.png`, `docs/base/outfits-poses.png`.

Known: the skirt is rigid-ish (pelvis and thighs), so a big stride or sitting pushes a knee through it.

Units are metres, Z up, facing -Y. The man stands 1.79 m, the woman 1.60 m. Renders: `docs/base/lowpoly.png`,
`lowpoly-poses.png`, `lowpoly-head-m.png`, `lowpoly-head-f.png`. References: `docs/refs/lowpoly.html`.

**Proportions.** `source.CLAV_LEN` and `source.ARM_LEN` set collarbone and arm lengths per sex (MakeHuman's women
have short arms and narrow shoulders; rebuild the sources after changing them). In `lowpoly.py`, `LIMB` thickens arms
and legs toward the wrists and ankles so they print at 8 mm, `WAIST` widens MakeHuman's pinched waist, and `NECK_W`
narrows the neck into a column; `HEAD_SIZE` and `source.LEG_LEN` give the men a bigger head and shorter legs
(about 7.3 heads tall). `realistic.pose(rig, "tpose")` puts a figure in a T-pose for checking proportions.

**Detail.** 32/18 points per loop with extra loops along the limbs and lower trunk (about 4,900-5,400 triangles
dressed). `BUMPS` adds anatomy (chest, shoulder blades, buttocks, biceps, elbows, knees, calves), `FACE` a nose, chin,
brow and eye sockets, and `GARMENT_BUMPS` clothing detail (jacket collar and lapels, pockets, creases at elbows, knees
and ankles). `SMOOTH` evens out the sampled surface (Taubin, so it keeps its size) but leaves hems, creases, colour
edges, the head, hands and feet alone. Hands are curled mitts with a solid thumb (`HAND_GROUPS` splits the fingers into
blocks; off, it read crude). Previews have cavity shading off: it drew every facet edge as a white line.

## In the app (no longer: the app has only the base bodies)

`bake_app.py` bakes the figures into the skinned-body app (`?skin=1`) as `src/skin2/looks/<id>.js`: rest-pose mesh,
weights (Root and toe bones folded into pelvis and feet), bone joints and marks (eyes, fingertips, knuckles, balls of
the feet), flat-shaded in one clay grey. All share one scale (the man's eyes at 89.5 units), so the women print
shorter. With `mm-base.blend` open in Blender: `exec(open(".../src/base/bake_app.py").read()); bake_all()`, then
`npm run build`. Pick a figure under Body, or open `?skin=1&look=M1` (ids `M F M1 M2 M3 F1 F2 F3`).

## PSX base (`psx.py`)

A bare, faceted mannequin after `docs/refs/psx-target.png`, modelled by hand: every loop of points is a table in
`psx.py` (`TRUNK`, `HEAD`, `ARM`, `HAND`, `LEG`, `FOOT`), nothing is sampled. About 1,300 triangles, flat-shaded, A-pose
as the rest pose, its own skeleton with the app's bone names. `make()` builds `MM_Body_PSX` on `MM_Rig_PSX` in
collection "MM PSX"; `bake_all()` in `bake_app.py` also writes it to `src/skin2/looks/PSX.js` (`?skin=1&look=PSX`).
Export: `mm-psx.glb`. Render: `docs/base/psx.png`.
