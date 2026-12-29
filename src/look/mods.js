// Mods: changes laid over a whole outfit (index.js explains what a mod may do). Each lives in its own module:
//   clown   mods-clown.js    red nose, ruff, tufts, pom-poms, clown shoes
//   zombie  mods-zombie.js   grey-green skin, sunken eyes, tears with ribs, stumps for options.missing
import { CLOWN } from './mods-clown.js';
import { ZOMBIE } from './mods-zombie.js';

export { ROT } from './mods-zombie.js';

/** What a zombie can lose, with names for the picker: [id, name]. */
export const ZOMBIE_BITS = [
  ['handL', 'Left hand'], ['handR', 'Right hand'], ['foreL', 'Left forearm'], ['foreR', 'Right forearm'],
  ['shinL', 'Left leg'], ['shinR', 'Right leg'], ['jaw', 'Jaw'], ['earL', 'Left ear'], ['earR', 'Right ear'],
];

export const MODS = { clown: CLOWN, zombie: ZOMBIE };
