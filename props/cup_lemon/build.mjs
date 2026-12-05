// Lemon (6 cm), generated front view: node tools/gen.mjs lemon --redo
import { buildPhotoProp } from '../../tools/lib.mjs';
const here = new URL('.', import.meta.url).pathname;
console.log('cup_lemon', await buildPhotoProp({
  name: 'cup_lemon', out: here + '../../assets/cup_lemon.glb', dir: here, src: here + 'concept.png', key: true, frontCell: { x: 4, y: 4, w: 504, h: 760 },
  length: 0.06, scale: 0.4, eps:3,
}));
