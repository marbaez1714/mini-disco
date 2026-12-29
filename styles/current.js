import { gearFor, partsFor } from '../src/wardrobe.js';
const outfit = { hair: 'crop', hat: 'cap', top: 'jacket', bottom: 'trousers', shoes: 'boots', extra: 'satchel', build: 'average' };
export default { name: 'Current', crease: 0, parts: partsFor(outfit), clear: gearFor(outfit) };
