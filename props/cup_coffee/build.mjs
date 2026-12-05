// Coffee (16 cm), generated front view: node tools/gen.mjs coffee --redo
import { buildPhotoProp } from '../../tools/lib.mjs';
const here = new URL('.', import.meta.url).pathname;
console.log('cup_coffee', await buildPhotoProp({
  name: 'cup_coffee', out: here + '../../assets/cup_coffee.glb', dir: here, src: here + 'concept.png', key: true, frontCell: { x: 4, y: 4, w: 504, h: 760 },
  length: 0.16, scale: 0.4, eps:3,
}));
