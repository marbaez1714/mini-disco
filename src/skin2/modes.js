// The modes: whole costumes for a laugh, one at a time. They are garments like the others (costumes.js) with slot 'mode', and may also say:
//   hides    slots whose clothes stay off while it is on (they come back afterwards)
//   hat      { size, up }: headwear is blown up to fit this head (`size`) and sits this much higher (`up`); helmets stay off. false: no headwear. `eyes`: the same for glasses
//   frame    another build for the body (framed in shape.js), as shares of its own;  hands: fatter hands (hands.js);  limbs: arms and legs can be taken off (limbs.js), and these are to begin with
//   gaze     true: the eyes of its part `head` are made by eyes.js and can be shuffled
//   skin     the colour of bare skin; in `colours`, `hands`, `tips` (fingertips), `legs` (below the knee) and `trunk` are those of its parts;  colours: the parts, for the screen only
//   ragged   how torn the ends of sleeves and legs of other clothes are, in cm
//   pose, cries, sound, boop      the pose it strikes, what it says, how it sounds (sound.js), and which piece of which part to click for that. Leave out the last three for a quiet one, like the zombie
// A part with `bare: 'top'` (or 'bottom', 'head', 'any') is left out when something is worn there.
import { CLOWN, CLOWN_MODE } from './gear-clown.js';
import { MASCOT, MASCOT_MODE } from './gear-mascot.js';
import { MASCOTS, MASCOT_MODES } from './gear-mascots.js';
import { MONSTERS, MONSTER_MODES } from './gear-monsters.js';
import { PEOPLE, PEOPLE_MODES } from './gear-people.js';
import { WAIFU, WAIFU_MODES } from './gear-waifu.js';

export const MODES = { mascot: MASCOT_MODE, ...MASCOT_MODES, clown: CLOWN_MODE, ...MONSTER_MODES, ...PEOPLE_MODES, ...WAIFU_MODES };
export const MODE_SOLIDS = { ...CLOWN, ...MASCOT, ...MASCOTS, ...MONSTERS, ...PEOPLE, ...WAIFU };
