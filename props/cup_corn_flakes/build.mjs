// Corn flakes (30 cm), generated front view: node tools/gen.mjs corn flakes --redo
import { buildFrontBox } from '../../tools/lib.mjs';
const here = new URL('.', import.meta.url).pathname;
console.log('cup_corn_flakes', await buildFrontBox({
  name: 'cup_corn_flakes', out: here + '../../assets/cup_corn_flakes.glb', dir: here, src: here + 'concept.png', key: true, frontCell: { x: 4, y: 4, w: 504, h: 760 },
  length: 0.3, depth:0.33,
}));
