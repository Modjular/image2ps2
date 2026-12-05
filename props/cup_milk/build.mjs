// Milk (24 cm), generated front view: node tools/gen.mjs milk --redo
import { buildFrontBox } from '../../tools/lib.mjs';
const here = new URL('.', import.meta.url).pathname;
console.log('cup_milk', await buildFrontBox({
  name: 'cup_milk', out: here + '../../assets/cup_milk.glb', dir: here, src: here + 'concept.png', key: true, frontCell: { x: 4, y: 4, w: 504, h: 760 },
  length: 0.24, depth:0.9,
}));
