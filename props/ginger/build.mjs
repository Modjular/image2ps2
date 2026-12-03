// Ginger root, 12 cm (photo sheet 7: cols Front|Side|Back|Top, magenta key). Side photo -> elliptical sections. Run: node props/ginger/build.mjs
import { buildPhotoProp } from '../../tools/lib.mjs';
const here = new URL('.', import.meta.url).pathname;
console.log('ginger', await buildPhotoProp({
  name: 'ginger', out: here + '../../assets/ginger.glb', dir: here, src: here + '../sheet7.jpg', key: true,
  frontCell: { x: 4, y: 604, w: 214, h: 290 }, sideCell: { x: 230, y: 604, w: 214, h: 290 }, backCell: { x: 454, y: 604, w: 214, h: 290 },
  length: 0.12, scale: 1, eps: 3, alphaCut: true,
}));
