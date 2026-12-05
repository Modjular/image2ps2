// Strawberry jam (11 cm), generated front view: node tools/gen.mjs strawberry jam --redo
import { buildPhotoProp } from '../../tools/lib.mjs';
const here = new URL('.', import.meta.url).pathname;
console.log('cup_strawberry_jam', await buildPhotoProp({
  name: 'cup_strawberry_jam', out: here + '../../assets/cup_strawberry_jam.glb', dir: here, src: here + 'concept.png', key: true, frontCell: { x: 4, y: 4, w: 504, h: 760 },
  length: 0.11, scale: 0.4, eps:3,
}));
