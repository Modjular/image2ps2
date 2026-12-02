// Scallions as crossed alpha cards, 37.5 cm (sheet 4: front=col0 side=col1 back=col2). Run: node props/scallion/build.mjs
import { buildCardProp } from '../../tools/lib.mjs';
const here = new URL('.', import.meta.url).pathname;
console.log('scallion', await buildCardProp({
  name: 'scallions', out: here + '../../assets/scallions.glb', dir: here, src: here + '../sheet4.jpg',
  frontCell: { x: 8, y: 8, w: 240, h: 240 }, sideCell: { x: 264, y: 8, w: 240, h: 240 }, backCell: { x: 520, y: 8, w: 240, h: 240 }, length: 0.375,
}));
