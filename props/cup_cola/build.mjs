// Cola (12.2 cm), generated front view: node tools/gen.mjs cola --redo
import { buildPhotoProp } from '../../tools/lib.mjs';
const here = new URL('.', import.meta.url).pathname;
console.log('cup_cola', await buildPhotoProp({
  name: 'cup_cola', out: here + '../../assets/cup_cola.glb', dir: here, src: here + 'concept.png', key: true, frontCell: { x: 4, y: 4, w: 504, h: 760 },
  length: 0.122, scale: 0.4, eps:3,
}));
