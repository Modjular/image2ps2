// Napa cabbage 2, 35 cm (photo sheet 8: labelled grid, cols Front|Back|Side|Top, magenta key). Run: node props/napa2/build.mjs
import { buildPhotoProp } from '../../tools/lib.mjs';
const here = new URL('.', import.meta.url).pathname;
console.log('napa2', await buildPhotoProp({
  name: 'napa_cabbage_2', out: here + '../../assets/napa-cabbage-2.glb', dir: here, src: here + '../sheet8.jpg', key: true,
  frontCell: { x: 202, y: 338, w: 160, h: 304 }, backCell: { x: 378, y: 338, w: 160, h: 304 },
  length: 0.35, scale: 1, eps: 1.8, zScale: 0.85, domeTop: 0.2,
}));
