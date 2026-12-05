// Green tea (11 cm), generated front view: node tools/gen.mjs green tea --redo
import { buildPhotoProp } from '../../tools/lib.mjs';
const here = new URL('.', import.meta.url).pathname;
console.log('cup_green_tea', await buildPhotoProp({
  name: 'cup_green_tea', out: here + '../../assets/cup_green_tea.glb', dir: here, src: here + 'concept.png', key: true, frontCell: { x: 4, y: 4, w: 504, h: 760 },
  length: 0.11, scale: 0.4, eps:3,
}));
