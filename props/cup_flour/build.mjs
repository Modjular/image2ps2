// Flour (25 cm), generated front view: node tools/gen.mjs flour --redo
import { buildFrontBox } from '../../tools/lib.mjs';
const here = new URL('.', import.meta.url).pathname;
console.log('cup_flour', await buildFrontBox({
  name: 'cup_flour', out: here + '../../assets/cup_flour.glb', dir: here, src: here + 'concept.png', key: true, frontCell: { x: 4, y: 4, w: 504, h: 760 },
  length: 0.25, depth:0.5,bulge:0.012,
}));
