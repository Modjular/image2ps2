// Ketchup (20 cm), generated front view: node tools/gen.mjs ketchup --redo
import { buildPhotoProp } from '../../tools/lib.mjs';
const here = new URL('.', import.meta.url).pathname;
console.log('cup_ketchup', await buildPhotoProp({
  name: 'cup_ketchup', out: here + '../../assets/cup_ketchup.glb', dir: here, src: here + 'concept.png', key: true, frontCell: { x: 4, y: 4, w: 504, h: 760 },
  length: 0.2, scale: 0.4, eps:3,
}));
