// Peas (10.5 cm), generated front view: node tools/gen.mjs peas --redo
import { buildPhotoProp } from '../../tools/lib.mjs';
const here = new URL('.', import.meta.url).pathname;
console.log('cup_peas', await buildPhotoProp({
  name: 'cup_peas', out: here + '../../assets/cup_peas.glb', dir: here, src: here + 'concept.png', key: true, frontCell: { x: 4, y: 4, w: 504, h: 760 },
  length: 0.105, scale: 0.4, eps:3,
}));
